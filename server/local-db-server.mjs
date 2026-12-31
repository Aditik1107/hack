import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORAGE_DIR = path.join(DATA_DIR, 'storage');
const DB_PATH = path.join(DATA_DIR, 'meritiq.db');

const PORT = Number(process.env.LOCAL_DB_PORT || 8788);
const HOST = process.env.LOCAL_DB_HOST || '127.0.0.1';
const SIGNING_SECRET =
  process.env.LOCAL_DB_SECRET ||
  crypto.createHash('sha256').update(`meritiq-local-db:${ROOT_DIR}`).digest('hex');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(STORAGE_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const nowIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password, salt, expectedHex) {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// ============================================================================
// 1. SCHEMA INITIALIZATION (SQLite mirror of MeritIQ Supabase schema)
// ============================================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS auth_accounts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    user_metadata TEXT NOT NULL DEFAULT '{}',
    email_confirmed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS local_sessions (
    access_token TEXT PRIMARY KEY,
    refresh_token TEXT NOT NULL,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES auth_accounts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('applicant', 'company')),
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    account_status TEXT NOT NULL DEFAULT 'active',
    onboarding_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applicant_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    date_of_birth TEXT,
    current_location TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    education_level TEXT NOT NULL DEFAULT '',
    education TEXT NOT NULL DEFAULT '',
    degree TEXT NOT NULL DEFAULT '',
    specialization TEXT NOT NULL DEFAULT '',
    college_name TEXT NOT NULL DEFAULT '',
    graduation_year INTEGER,
    cgpa REAL,
    bio TEXT NOT NULL DEFAULT '',
    preferred_job_roles TEXT NOT NULL DEFAULT '[]',
    preferred_role TEXT NOT NULL DEFAULT '',
    experience_level TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    profile_completion INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applicant_skills (
    id TEXT PRIMARY KEY,
    applicant_id TEXT NOT NULL,
    skill_name TEXT NOT NULL,
    proficiency_level TEXT NOT NULL DEFAULT 'Intermediate',
    years_of_experience REAL,
    created_at TEXT NOT NULL,
    UNIQUE(applicant_id, skill_name COLLATE NOCASE)
  );

  CREATE TABLE IF NOT EXISTS applicant_projects (
    id TEXT PRIMARY KEY,
    applicant_id TEXT NOT NULL,
    project_title TEXT NOT NULL,
    project_description TEXT NOT NULL DEFAULT '',
    technologies TEXT NOT NULL DEFAULT '[]',
    project_url TEXT,
    github_url TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applicant_resumes (
    id TEXT PRIMARY KEY,
    applicant_id TEXT NOT NULL,
    file_name TEXT NOT NULL DEFAULT '',
    file_path TEXT NOT NULL DEFAULT '',
    file_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    storage_path TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    uploaded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    company_name TEXT NOT NULL DEFAULT '',
    industry TEXT NOT NULL DEFAULT '',
    company_website TEXT NOT NULL DEFAULT '',
    company_description TEXT NOT NULL DEFAULT '',
    recruiter_name TEXT NOT NULL DEFAULT '',
    recruiter_designation TEXT NOT NULL DEFAULT '',
    official_email TEXT NOT NULL DEFAULT '',
    contact_number TEXT NOT NULL DEFAULT '',
    company_size TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    logo_url TEXT NOT NULL DEFAULT '',
    verification_status TEXT NOT NULL DEFAULT 'pending',
    profile_completion INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS company_documents (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    document_name TEXT NOT NULL DEFAULT '',
    file_path TEXT NOT NULL DEFAULT '',
    document_type TEXT NOT NULL DEFAULT 'registration',
    verification_status TEXT NOT NULL DEFAULT 'pending',
    storage_path TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_size_bytes INTEGER,
    review_status TEXT NOT NULL DEFAULT 'pending',
    uploaded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS hiring_campaigns (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    company_name_snapshot TEXT NOT NULL DEFAULT '',
    job_title TEXT NOT NULL,
    job_description TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL DEFAULT '',
    job_type TEXT NOT NULL DEFAULT 'Full-time',
    work_mode TEXT NOT NULL DEFAULT 'Remote',
    job_location TEXT NOT NULL DEFAULT '',
    vacancies INTEGER NOT NULL DEFAULT 1,
    application_deadline TEXT,
    min_experience_years REAL NOT NULL DEFAULT 0,
    education_requirement TEXT,
    max_shortlist_size INTEGER NOT NULL DEFAULT 10,
    min_qualifying_score REAL NOT NULL DEFAULT 70,
    require_technical_questions INTEGER NOT NULL DEFAULT 1,
    allow_resubmission INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',
    published_at TEXT,
    closed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaign_skills (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    skill_name TEXT NOT NULL,
    skill_category TEXT NOT NULL DEFAULT 'required_technical',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaign_assignments (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL UNIQUE,
    assignment_title TEXT NOT NULL DEFAULT '',
    instructions TEXT NOT NULL DEFAULT '',
    submission_deadline TEXT,
    accepted_formats TEXT NOT NULL DEFAULT '["GitHub Repository"]',
    evaluation_rubric TEXT NOT NULL DEFAULT '',
    reference_file_path TEXT,
    reference_file_name TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaign_evaluation_criteria (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL UNIQUE,
    required_capabilities TEXT NOT NULL DEFAULT '',
    problem_solving_expectations TEXT NOT NULL DEFAULT '',
    project_requirements TEXT NOT NULL DEFAULT '',
    evaluation_parameters TEXT NOT NULL DEFAULT '[]',
    submission_format TEXT NOT NULL DEFAULT '',
    internal_reviewer_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    applicant_id TEXT NOT NULL,
    anonymous_applicant_id TEXT NOT NULL,
    application_status TEXT NOT NULL DEFAULT 'Applied',
    applied_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(campaign_id, applicant_id)
  );

  CREATE TABLE IF NOT EXISTS assignment_submissions (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL UNIQUE,
    submission_text TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    file_name TEXT,
    file_size_bytes INTEGER,
    submission_url TEXT,
    submission_status TEXT NOT NULL DEFAULT 'draft',
    integrity_signals TEXT NOT NULL DEFAULT '{}',
    submitted_at TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS application_status_history (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL,
    previous_status TEXT,
    new_status TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    changed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    application_id TEXT,
    campaign_id TEXT,
    type TEXT NOT NULL DEFAULT 'status_changed',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS assignment_evaluations (
    id TEXT PRIMARY KEY,
    submission_id TEXT NOT NULL UNIQUE,
    application_id TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    overall_score REAL NOT NULL DEFAULT 0,
    technical_score REAL NOT NULL DEFAULT 0,
    problem_solving_score REAL NOT NULL DEFAULT 0,
    completeness_score REAL NOT NULL DEFAULT 0,
    evaluation_status TEXT NOT NULL DEFAULT 'mock_completed',
    evaluation_report TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS personalized_questions (
    id TEXT PRIMARY KEY,
    evaluation_id TEXT NOT NULL,
    question_order INTEGER NOT NULL DEFAULT 1,
    question_text TEXT NOT NULL,
    expected_answer_outline TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'technical',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS candidate_question_responses (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL UNIQUE,
    response_text TEXT NOT NULL DEFAULT '',
    reviewer_notes TEXT NOT NULL DEFAULT '',
    ai_summary TEXT,
    review_status TEXT NOT NULL DEFAULT 'pending',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reviewer_evaluations (
    id TEXT PRIMARY KEY,
    evaluation_id TEXT NOT NULL,
    reviewer_id TEXT NOT NULL,
    reviewer_score REAL,
    reviewer_notes TEXT NOT NULL DEFAULT '',
    final_review_status TEXT NOT NULL DEFAULT 'pending',
    updated_at TEXT NOT NULL,
    UNIQUE(evaluation_id, reviewer_id)
  );

  CREATE TABLE IF NOT EXISTS campaign_ranking_configs (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL UNIQUE,
    assignment_weight REAL NOT NULL DEFAULT 35,
    technical_skill_weight REAL NOT NULL DEFAULT 25,
    problem_solving_weight REAL NOT NULL DEFAULT 15,
    question_performance_weight REAL NOT NULL DEFAULT 15,
    skill_match_weight REAL NOT NULL DEFAULT 10,
    minimum_qualifying_score REAL NOT NULL DEFAULT 70,
    maximum_shortlist_size INTEGER NOT NULL DEFAULT 10,
    require_evaluation_completion INTEGER NOT NULL DEFAULT 1,
    tie_breaker_order TEXT NOT NULL DEFAULT '["assignment_score","question_performance_score","technical_skill_score","problem_solving_score","skill_match_score"]',
    config_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS candidate_rankings (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL UNIQUE,
    campaign_id TEXT NOT NULL,
    overall_score REAL,
    score_breakdown TEXT NOT NULL DEFAULT '{}',
    ranking_position INTEGER,
    evaluation_status TEXT NOT NULL DEFAULT 'pending',
    explanation TEXT NOT NULL DEFAULT '',
    shortlist_status TEXT,
    shortlist_approved_at TEXT,
    reviewer_confirmation_note TEXT NOT NULL DEFAULT '',
    calculated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ranking_audit_logs (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    triggered_by TEXT,
    trigger_reason TEXT NOT NULL DEFAULT 'manual_recalculate',
    config_version INTEGER NOT NULL DEFAULT 1,
    summary TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shortlist_snapshots (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    ranking_config_version INTEGER NOT NULL DEFAULT 1,
    shortlist_size INTEGER NOT NULL DEFAULT 0,
    finalized_by TEXT NOT NULL,
    finalized_at TEXT NOT NULL,
    snapshot_data TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'locked',
    correction_reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shortlist_audit_logs (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    action TEXT NOT NULL,
    performed_by TEXT,
    reason TEXT NOT NULL DEFAULT '',
    previous_state TEXT NOT NULL DEFAULT '{}',
    new_state TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS identity_access_logs (
    id TEXT PRIMARY KEY,
    company_user_id TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    application_id TEXT NOT NULL,
    action TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT '',
    accessed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS interview_records (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL UNIQUE,
    campaign_id TEXT NOT NULL,
    interview_status TEXT NOT NULL DEFAULT 'pending_outreach',
    interview_date TEXT,
    start_time TEXT,
    end_time TEXT,
    scheduled_at TEXT,
    scheduled_end_at TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    interview_type TEXT NOT NULL DEFAULT 'Online',
    meeting_url_or_location TEXT NOT NULL DEFAULT '',
    interviewer_name TEXT NOT NULL DEFAULT '',
    interviewer_email TEXT NOT NULL DEFAULT '',
    instructions TEXT NOT NULL DEFAULT '',
    interviewer_notes TEXT NOT NULL DEFAULT '',
    cancellation_reason TEXT NOT NULL DEFAULT '',
    applicant_availability_note TEXT NOT NULL DEFAULT '',
    applicant_ready_for_interview INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS interview_feedback (
    id TEXT PRIMARY KEY,
    interview_id TEXT NOT NULL UNIQUE,
    technical_knowledge INTEGER NOT NULL DEFAULT 3,
    problem_solving INTEGER NOT NULL DEFAULT 3,
    role_specific_skills INTEGER NOT NULL DEFAULT 3,
    job_relevant_communication INTEGER NOT NULL DEFAULT 3,
    overall_assessment INTEGER NOT NULL DEFAULT 3,
    written_feedback TEXT NOT NULL DEFAULT '',
    recommendation TEXT NOT NULL DEFAULT 'select',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS interview_availability (
    id TEXT PRIMARY KEY,
    interview_id TEXT NOT NULL,
    response_type TEXT NOT NULL,
    proposed_date TEXT,
    proposed_start_time TEXT,
    proposed_end_time TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS hiring_decisions (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL UNIQUE,
    campaign_id TEXT NOT NULL,
    decision_status TEXT NOT NULL,
    decision_reason TEXT NOT NULL DEFAULT '',
    applicant_feedback TEXT NOT NULL DEFAULT '',
    reviewer_notes TEXT NOT NULL DEFAULT '',
    decided_by TEXT NOT NULL,
    decided_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL UNIQUE,
    campaign_id TEXT NOT NULL,
    offer_status TEXT NOT NULL DEFAULT 'Offer Drafted',
    offer_summary TEXT NOT NULL DEFAULT '',
    next_steps_instructions TEXT NOT NULL DEFAULT '',
    response_note TEXT NOT NULL DEFAULT '',
    expires_at TEXT,
    sent_at TEXT,
    responded_at TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaign_closure_logs (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    closed_by TEXT NOT NULL,
    closure_note TEXT NOT NULL DEFAULT '',
    summary_snapshot TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'closed',
    closed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS decision_audit_logs (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    application_id TEXT,
    action TEXT NOT NULL,
    performed_by TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    previous_state TEXT NOT NULL DEFAULT '{}',
    new_state TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
`);

// ============================================================================
// 2. SCHEMA METADATA (Whitelisted tables, JSON/Boolean serialization)
// ============================================================================
const JSON_COLUMNS = new Set([
  'preferred_job_roles',
  'technologies',
  'accepted_formats',
  'evaluation_parameters',
  'integrity_signals',
  'evaluation_report',
  'tie_breaker_order',
  'score_breakdown',
  'summary',
  'snapshot_data',
  'previous_state',
  'new_state',
  'summary_snapshot',
  'user_metadata',
]);

const BOOL_COLUMNS = new Set([
  'onboarding_completed',
  'require_technical_questions',
  'allow_resubmission',
  'is_read',
  'require_evaluation_completion',
  'applicant_ready_for_interview',
]);

const ALLOWED_TABLES = new Set([
  'users',
  'profiles',
  'applicant_profiles',
  'applicant_skills',
  'applicant_projects',
  'applicant_resumes',
  'companies',
  'company_documents',
  'hiring_campaigns',
  'campaign_skills',
  'campaign_assignments',
  'campaign_evaluation_criteria',
  'applications',
  'assignment_submissions',
  'application_status_history',
  'notifications',
  'assignment_evaluations',
  'personalized_questions',
  'candidate_question_responses',
  'reviewer_evaluations',
  'campaign_ranking_configs',
  'candidate_rankings',
  'ranking_audit_logs',
  'shortlist_snapshots',
  'shortlist_audit_logs',
  'identity_access_logs',
  'interview_records',
  'interview_feedback',
  'interview_availability',
  'hiring_decisions',
  'offers',
  'campaign_closure_logs',
  'decision_audit_logs',
]);

const applicantCols = db.prepare('PRAGMA table_info(applicant_profiles)').all().map((c) => c.name);
if (!applicantCols.includes('avatar_url')) {
  db.exec("ALTER TABLE applicant_profiles ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
}

const companyCols = db.prepare('PRAGMA table_info(companies)').all().map((c) => c.name);
if (!companyCols.includes('logo_url')) {
  db.exec("ALTER TABLE companies ADD COLUMN logo_url TEXT NOT NULL DEFAULT ''");
}

const TABLE_COLUMNS = new Map();
for (const table of ALLOWED_TABLES) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  TABLE_COLUMNS.set(table, new Set(cols));
}

function serializeValue(col, val) {
  if (val === undefined) return null;
  if (val === null) return null;
  if (JSON_COLUMNS.has(col)) {
    return typeof val === 'string' ? val : JSON.stringify(val);
  }
  if (BOOL_COLUMNS.has(col)) {
    return val ? 1 : 0;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'object') return JSON.stringify(val);
  return val;
}

function deserializeRow(row) {
  if (!row) return null;
  const out = {};
  for (const [col, val] of Object.entries(row)) {
    if (val === null || val === undefined) {
      out[col] = null;
    } else if (JSON_COLUMNS.has(col) && typeof val === 'string') {
      try {
        out[col] = JSON.parse(val);
      } catch {
        out[col] = val;
      }
    } else if (BOOL_COLUMNS.has(col)) {
      out[col] = Boolean(val);
    } else {
      out[col] = val;
    }
  }
  return out;
}

function getSafeColumns(table, requestedSelect) {
  const validCols = TABLE_COLUMNS.get(table);
  if (!validCols) return null;
  if (!requestedSelect || requestedSelect.trim() === '*') return '*';
  const parts = requestedSelect
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && validCols.has(s));
  return parts.length > 0 ? parts.join(', ') : '*';
}

// ============================================================================
// 3. SEED DEMO DATA (Only once when database has zero accounts)
// ============================================================================
function seedInitialDemoData() {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM auth_accounts').get();
  if (existing && existing.cnt > 0) return;

  const ts = nowIso();

  // 1) Demo Applicant Account
  const appUserId = '11111111-1111-4111-8111-111111111111';
  const appProfileId = '22222222-2222-4222-8222-222222222222';
  const appPw = hashPassword('MeritIQ2026!');

  db.prepare(`
    INSERT INTO auth_accounts (id, email, password_hash, password_salt, user_metadata, email_confirmed_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    appUserId,
    'applicant@meritiq.demo',
    appPw.hash,
    appPw.salt,
    JSON.stringify({ intended_role: 'applicant', full_name: 'Aarav Sharma' }),
    ts,
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO users (id, role, email, account_status, onboarding_completed, created_at, updated_at)
    VALUES (?, 'applicant', ?, 'active', 1, ?, ?)
  `).run(appUserId, 'applicant@meritiq.demo', ts, ts);

  db.prepare(`INSERT INTO profiles (id, full_name, created_at, updated_at) VALUES (?, ?, ?, ?)`).run(
    appUserId,
    'Aarav Sharma',
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO applicant_profiles (
      id, user_id, full_name, phone, current_location, location, education_level, education,
      degree, specialization, college_name, graduation_year, bio, preferred_job_roles,
      preferred_role, experience_level, profile_completion, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    appProfileId,
    appUserId,
    'Aarav Sharma',
    '+91 9876543210',
    'Bengaluru, India',
    'Bengaluru, India',
    "Bachelor's",
    "Bachelor's",
    'B.Tech',
    'Computer Science',
    'National Institute of Engineering',
    2025,
    'Full-stack engineer focused on TypeScript, React, SQL, and pragmatic product architecture.',
    JSON.stringify(['Full Stack Developer', 'Frontend Engineer']),
    'Full Stack Developer',
    'Entry Level (0-2 yrs)',
    85,
    ts,
    ts
  );

  const demoSkills = [
    ['TypeScript', 'Advanced', 2],
    ['React', 'Advanced', 2],
    ['SQL', 'Intermediate', 1.5],
    ['Node.js', 'Intermediate', 1.5],
  ];
  for (const [name, level, years] of demoSkills) {
    db.prepare(`
      INSERT INTO applicant_skills (id, applicant_id, skill_name, proficiency_level, years_of_experience, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uuid(), appProfileId, name, level, years, ts);
  }

  db.prepare(`
    INSERT INTO applicant_projects (id, applicant_id, project_title, project_description, technologies, project_url, github_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuid(),
    appProfileId,
    'Realtime SQL Query Profiler',
    'Built a lightweight browser & Node profiler that visualizes query plans, detects N+1 patterns, and exports index recommendations.',
    JSON.stringify(['TypeScript', 'React', 'Node.js', 'SQLite']),
    'https://sql-profiler.example.com',
    'https://github.com/example/sql-profiler',
    ts,
    ts
  );

  // 2) Demo Company Account
  const compUserId = '33333333-3333-4333-8333-333333333333';
  const compId = '44444444-4444-4444-8444-444444444444';
  const compPw = hashPassword('MeritIQ2026!');

  db.prepare(`
    INSERT INTO auth_accounts (id, email, password_hash, password_salt, user_metadata, email_confirmed_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    compUserId,
    'company@meritiq.demo',
    compPw.hash,
    compPw.salt,
    JSON.stringify({
      intended_role: 'company',
      company_name: 'Kestrel Systems',
      recruiter_name: 'Priya Menon',
    }),
    ts,
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO users (id, role, email, account_status, onboarding_completed, created_at, updated_at)
    VALUES (?, 'company', ?, 'active', 1, ?, ?)
  `).run(compUserId, 'company@meritiq.demo', ts, ts);

  db.prepare(`INSERT INTO profiles (id, full_name, created_at, updated_at) VALUES (?, ?, ?, ?)`).run(
    compUserId,
    'Priya Menon',
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO companies (
      id, user_id, company_name, industry, company_website, company_description,
      recruiter_name, recruiter_designation, official_email, contact_number,
      company_size, location, verification_status, profile_completion, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 90, ?, ?)
  `).run(
    compId,
    compUserId,
    'Kestrel Systems',
    'Developer Tools & Cloud Infrastructure',
    'https://kestrelsystems.example.com',
    'Engineering-led product team building real-time observability and workflow tooling with blind, skill-first hiring.',
    'Priya Menon',
    'Head of Engineering Hiring',
    'company@meritiq.demo',
    '+91 9000012345',
    '51-200',
    'Bengaluru / Remote',
    ts,
    ts
  );

  // 3) Seed 2 Published Hiring Campaigns
  const deadline = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const camp1Id = '55555555-5555-4555-8555-555555555551';
  const camp2Id = '55555555-5555-4555-8555-555555555552';

  db.prepare(`
    INSERT INTO hiring_campaigns (
      id, company_id, company_name_snapshot, job_title, job_description, department,
      job_type, work_mode, job_location, vacancies, application_deadline,
      min_experience_years, education_requirement, max_shortlist_size, min_qualifying_score,
      require_technical_questions, status, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'Full-time', 'Remote', ?, 3, ?, 0, NULL, 10, 70, 1, 'published', ?, ?, ?)
  `).run(
    camp1Id,
    compId,
    'Kestrel Systems',
    'Frontend Product Engineer',
    'Build fast, accessible TypeScript + React interfaces for developer telemetry dashboards. Evaluated strictly on practical component architecture and state clarity.',
    'Engineering',
    'Remote (India)',
    deadline,
    ts,
    ts,
    ts
  );

  for (const [skill, cat] of [
    ['React', 'required_technical'],
    ['TypeScript', 'required_technical'],
    ['Tailwind CSS', 'preferred_technical'],
    ['Clear technical writing', 'soft_skill'],
  ]) {
    db.prepare(`
      INSERT INTO campaign_skills (id, campaign_id, skill_name, skill_category, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(uuid(), camp1Id, skill, cat, ts);
  }

  db.prepare(`
    INSERT INTO campaign_assignments (
      id, campaign_id, assignment_title, instructions, submission_deadline,
      accepted_formats, evaluation_rubric, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuid(),
    camp1Id,
    'Build a Keyboard-Accessible Filterable Metrics Table',
    'Create a small React + TypeScript table component supporting multi-column sorting, search filtering, and empty-state clarity. Share your GitHub repository or attach a zip/markdown walkthrough explaining state choices.',
    new Date(Date.now() + 21 * 86400000).toISOString(),
    JSON.stringify(['GitHub Repository', 'ZIP Archive', 'Markdown / Write-up']),
    'Evaluated on TypeScript correctness (35%), state clarity & edge cases (35%), accessibility & UX polish (30%).',
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO campaign_evaluation_criteria (
      id, campaign_id, required_capabilities, problem_solving_expectations, project_requirements,
      evaluation_parameters, submission_format, internal_reviewer_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuid(),
    camp1Id,
    'Clean React hooks, strict TypeScript typing, keyboard accessibility.',
    'Handles empty/large datasets cleanly without unnecessary re-renders.',
    'Working demo or repository with concise README.',
    JSON.stringify([
      { name: 'Code Quality', weight: 40 },
      { name: 'Problem Solving', weight: 35 },
      { name: 'UX & Accessibility', weight: 25 },
    ]),
    'GitHub URL or ZIP upload',
    'Focus on clarity over external UI library weight.',
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO hiring_campaigns (
      id, company_id, company_name_snapshot, job_title, job_description, department,
      job_type, work_mode, job_location, vacancies, application_deadline,
      min_experience_years, education_requirement, max_shortlist_size, min_qualifying_score,
      require_technical_questions, status, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'Full-time', 'Hybrid', ?, 2, ?, 0, NULL, 8, 72, 1, 'published', ?, ?, ?)
  `).run(
    camp2Id,
    compId,
    'Kestrel Systems',
    'Junior Data Analyst',
    'Turn raw product event logs into clean SQL cohorts, funnel diagnostics, and actionable weekly briefs.',
    'Analytics',
    'Bengaluru',
    deadline,
    ts,
    ts,
    ts
  );

  for (const [skill, cat] of [
    ['SQL', 'required_technical'],
    ['Python', 'required_technical'],
    ['Data Visualization', 'preferred_technical'],
    ['Structured Storytelling', 'soft_skill'],
  ]) {
    db.prepare(`
      INSERT INTO campaign_skills (id, campaign_id, skill_name, skill_category, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(uuid(), camp2Id, skill, cat, ts);
  }

  db.prepare(`
    INSERT INTO campaign_assignments (
      id, campaign_id, assignment_title, instructions, submission_deadline,
      accepted_formats, evaluation_rubric, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuid(),
    camp2Id,
    'Retention Cohort & Funnel Anomaly Analysis',
    'Write SQL queries and a concise 1-page analysis explaining a sudden drop in week-2 activation across mobile signups. Outline concrete hypotheses and validation queries.',
    new Date(Date.now() + 21 * 86400000).toISOString(),
    JSON.stringify(['SQL Script', 'PDF Report', 'Jupyter Notebook']),
    'SQL accuracy (40%), analytical reasoning (35%), executive clarity (25%).',
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO campaign_evaluation_criteria (
      id, campaign_id, required_capabilities, problem_solving_expectations, project_requirements,
      evaluation_parameters, submission_format, internal_reviewer_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuid(),
    camp2Id,
    'Window functions, CTEs, cohort math, clear charts.',
    'Distinguishes instrumentation bugs from user-behavior shifts.',
    'Readable SQL + short summary report.',
    JSON.stringify([
      { name: 'SQL Accuracy', weight: 40 },
      { name: 'Analytical Depth', weight: 35 },
      { name: 'Communication', weight: 25 },
    ]),
    'SQL / PDF / Notebook',
    'Reward clear edge-case handling over fancy formatting.',
    ts,
    ts
  );
}

seedInitialDemoData();

// ============================================================================
// 4. AUTH & SESSION HELPERS
// ============================================================================
function buildSupabaseUser(acctRow) {
  const meta =
    typeof acctRow.user_metadata === 'string'
      ? JSON.parse(acctRow.user_metadata || '{}')
      : acctRow.user_metadata || {};

  return {
    id: acctRow.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: acctRow.email,
    email_confirmed_at: acctRow.email_confirmed_at || acctRow.created_at,
    confirmed_at: acctRow.email_confirmed_at || acctRow.created_at,
    created_at: acctRow.created_at,
    updated_at: acctRow.updated_at,
    user_metadata: meta,
    app_metadata: { provider: 'email', providers: ['email'] },
    identities: [{ id: acctRow.id, user_id: acctRow.id, provider: 'email' }],
  };
}

function createSessionForAccount(acctRow) {
  const accessToken = crypto.randomBytes(32).toString('hex');
  const refreshToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14; // 14 days
  const ts = nowIso();

  db.prepare(`
    INSERT INTO local_sessions (access_token, refresh_token, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(accessToken, refreshToken, acctRow.id, expiresAt, ts);

  const user = buildSupabaseUser(acctRow);
  return {
    user,
    session: {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'bearer',
      expires_in: 60 * 60 * 24 * 14,
      expires_at: expiresAt,
      user,
    },
  };
}

function getAuthContext(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const sess = db
    .prepare('SELECT * FROM local_sessions WHERE access_token = ?')
    .get(token);
  if (!sess) return null;
  if (sess.expires_at < Math.floor(Date.now() / 1000)) {
    db.prepare('DELETE FROM local_sessions WHERE access_token = ?').run(token);
    return null;
  }

  const acct = db.prepare('SELECT * FROM auth_accounts WHERE id = ?').get(sess.user_id);
  if (!acct) return null;

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(sess.user_id);
  const user = buildSupabaseUser(acct);
  return {
    token,
    user,
    userRow: deserializeRow(userRow),
    session: {
      access_token: sess.access_token,
      refresh_token: sess.refresh_token,
      token_type: 'bearer',
      expires_in: Math.max(60, sess.expires_at - Math.floor(Date.now() / 1000)),
      expires_at: sess.expires_at,
      user,
    },
  };
}

// ============================================================================
// 5. HTTP HELPERS
// ============================================================================
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function readBinaryBody(req, maxBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('File exceeds maximum allowed size'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

// ============================================================================
// 6. AUTH HANDLERS
// ============================================================================
async function handleAuth(req, res, subPath) {
  if (subPath === '/signup' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const meta = body.options?.data || body.data || {};

    if (!email || !email.includes('@')) {
      return sendJson(res, 400, { data: { user: null, session: null }, error: { message: 'Valid email is required.' } });
    }
    if (password.length < 8) {
      return sendJson(res, 400, { data: { user: null, session: null }, error: { message: 'Password is too weak. Use at least 8 characters.' } });
    }

    const existing = db.prepare('SELECT id FROM auth_accounts WHERE email = ?').get(email);
    if (existing) {
      return sendJson(res, 400, { data: { user: null, session: null }, error: { message: 'User already registered' } });
    }

    const role = meta.intended_role === 'company' ? 'company' : 'applicant';
    const userId = uuid();
    const ts = nowIso();
    const { hash, salt } = hashPassword(password);

    db.prepare(`
      INSERT INTO auth_accounts (id, email, password_hash, password_salt, user_metadata, email_confirmed_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, email, hash, salt, JSON.stringify(meta), ts, ts, ts);

    db.prepare(`
      INSERT INTO users (id, role, email, account_status, onboarding_completed, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, ?, ?)
    `).run(userId, role, email, role === 'company' ? 'pending_verification' : 'active', ts, ts);

    const displayName = String(meta.full_name || meta.recruiter_name || meta.company_name || '').trim();
    db.prepare(`
      INSERT INTO profiles (id, full_name, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(userId, displayName, ts, ts);

    if (role === 'applicant') {
      const rolesArr = Array.isArray(meta.preferred_job_roles) ? meta.preferred_job_roles : [];
      db.prepare(`
        INSERT INTO applicant_profiles (
          id, user_id, full_name, phone, current_location, location,
          education_level, education, degree, specialization, college_name,
          bio, preferred_job_roles, preferred_role, experience_level,
          profile_completion, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 35, ?, ?)
      `).run(
        uuid(),
        userId,
        String(meta.full_name || '').trim(),
        String(meta.phone_number || meta.phone || '').trim(),
        String(meta.current_location || '').trim(),
        String(meta.current_location || '').trim(),
        String(meta.education_level || '').trim(),
        String(meta.education_level || '').trim(),
        String(meta.degree || '').trim(),
        String(meta.specialization || '').trim(),
        String(meta.college_name || '').trim(),
        String(meta.bio || '').trim(),
        JSON.stringify(rolesArr),
        String(rolesArr[0] || ''),
        '',
        ts,
        ts
      );
    } else {
      db.prepare(`
        INSERT INTO companies (
          id, user_id, company_name, industry, company_website, company_description,
          recruiter_name, recruiter_designation, official_email, contact_number,
          company_size, location, verification_status, profile_completion, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'pending', 40, ?, ?)
      `).run(
        uuid(),
        userId,
        String(meta.company_name || '').trim(),
        String(meta.industry || '').trim(),
        String(meta.company_website || '').trim(),
        String(meta.company_description || '').trim(),
        String(meta.recruiter_name || '').trim(),
        String(meta.recruiter_designation || '').trim(),
        email,
        String(meta.contact_number || '').trim(),
        String(meta.company_size || '').trim(),
        ts,
        ts
      );
    }

    const acct = db.prepare('SELECT * FROM auth_accounts WHERE id = ?').get(userId);
    const { user, session } = createSessionForAccount(acct);
    return sendJson(res, 200, { data: { user, session }, error: null });
  }

  if (subPath === '/login' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const acct = db.prepare('SELECT * FROM auth_accounts WHERE email = ?').get(email);
    if (!acct || !verifyPassword(password, acct.password_salt, acct.password_hash)) {
      return sendJson(res, 401, {
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      });
    }

    const { user, session } = createSessionForAccount(acct);
    return sendJson(res, 200, { data: { user, session }, error: null });
  }

  if (subPath === '/logout' && req.method === 'POST') {
    const auth = getAuthContext(req);
    if (auth) {
      db.prepare('DELETE FROM local_sessions WHERE access_token = ?').run(auth.token);
    }
    return sendJson(res, 200, { error: null });
  }

  if (subPath === '/session' && req.method === 'GET') {
    const auth = getAuthContext(req);
    return sendJson(res, 200, { data: { session: auth ? auth.session : null }, error: null });
  }

  if (subPath === '/user' && req.method === 'GET') {
    const auth = getAuthContext(req);
    return sendJson(res, 200, { data: { user: auth ? auth.user : null }, error: null });
  }

  if (subPath === '/update-user' && req.method === 'POST') {
    const auth = getAuthContext(req);
    if (!auth) {
      return sendJson(res, 401, { data: { user: null }, error: { message: 'Not authenticated' } });
    }
    const body = await readJsonBody(req);
    if (body.password) {
      const { hash, salt } = hashPassword(String(body.password));
      db.prepare('UPDATE auth_accounts SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').run(
        hash,
        salt,
        nowIso(),
        auth.user.id
      );
    }
    const updatedAcct = db.prepare('SELECT * FROM auth_accounts WHERE id = ?').get(auth.user.id);
    return sendJson(res, 200, { data: { user: buildSupabaseUser(updatedAcct) }, error: null });
  }

  if ((subPath === '/reset-password' || subPath === '/resend') && req.method === 'POST') {
    return sendJson(res, 200, { data: {}, error: null });
  }

  return sendJson(res, 404, { error: { message: `Unknown auth route: ${subPath}` } });
}

// ============================================================================
// 7. GENERIC REST TABLE HANDLER
// ============================================================================
function buildWhereClause(table, filters = []) {
  const validCols = TABLE_COLUMNS.get(table);
  const clauses = [];
  const params = [];

  for (const f of filters) {
    if (!validCols.has(f.column)) continue;
    if (f.op === 'eq') {
      if (f.value === null) {
        clauses.push(`${f.column} IS NULL`);
      } else {
        clauses.push(`${f.column} = ?`);
        params.push(serializeValue(f.column, f.value));
      }
    } else if (f.op === 'in') {
      const arr = Array.isArray(f.value) ? f.value : [];
      if (arr.length === 0) {
        clauses.push('1 = 0');
      } else {
        clauses.push(`${f.column} IN (${arr.map(() => '?').join(', ')})`);
        for (const item of arr) params.push(serializeValue(f.column, item));
      }
    }
  }

  return {
    sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

function hydrateInsertDefaults(table, row) {
  const validCols = TABLE_COLUMNS.get(table);
  const ts = nowIso();
  const out = { ...row };
  if (validCols.has('id') && !out.id) out.id = uuid();
  if (validCols.has('created_at') && !out.created_at) out.created_at = ts;
  if (validCols.has('updated_at') && !out.updated_at) out.updated_at = ts;
  if (validCols.has('uploaded_at') && !out.uploaded_at) out.uploaded_at = ts;
  if (validCols.has('applied_at') && !out.applied_at) out.applied_at = ts;
  if (validCols.has('changed_at') && !out.changed_at) out.changed_at = ts;
  if (validCols.has('accessed_at') && !out.accessed_at) out.accessed_at = ts;
  if (validCols.has('calculated_at') && !out.calculated_at) out.calculated_at = ts;
  if (table === 'hiring_campaigns' && out.status === 'published' && !out.published_at) {
    out.published_at = ts;
  }
  return out;
}

async function handleRest(req, res, table) {
  if (!ALLOWED_TABLES.has(table)) {
    return sendJson(res, 404, { data: null, error: { code: '42P01', message: `Table ${table} does not exist` } });
  }

  const body = await readJsonBody(req);
  const auth = getAuthContext(req);
  const validCols = TABLE_COLUMNS.get(table);
  const action = body.action || 'select';
  const filters = Array.isArray(body.filters) ? [...body.filters] : [];

  // Scope applicant-owned tables cleanly when no explicit filter is passed
  if (action === 'select' && table === 'applications' && auth?.userRow?.role === 'applicant') {
    const prof = db.prepare('SELECT id FROM applicant_profiles WHERE user_id = ?').get(auth.user.id);
    if (prof && !filters.some((f) => f.column === 'applicant_id')) {
      filters.push({ op: 'eq', column: 'applicant_id', value: prof.id });
    }
  }

  try {
    if (action === 'select') {
      const selectCols = getSafeColumns(table, body.select);
      const where = buildWhereClause(table, filters);
      let sql = `SELECT ${selectCols} FROM ${table} ${where.sql}`;

      if (body.order && validCols.has(body.order.column)) {
        sql += ` ORDER BY ${body.order.column} ${body.order.ascending === false ? 'DESC' : 'ASC'}`;
      }
      if (typeof body.limit === 'number' && body.limit > 0) {
        sql += ` LIMIT ${Math.floor(body.limit)}`;
      }

      const rows = db.prepare(sql).all(...where.params).map(deserializeRow);
      if (body.single) {
        if (rows.length === 0) {
          return sendJson(res, 200, { data: null, error: { code: 'PGRST116', message: 'Row not found' } });
        }
        return sendJson(res, 200, { data: rows[0], error: null });
      }
      if (body.maybeSingle) {
        return sendJson(res, 200, { data: rows[0] ?? null, error: null });
      }
      return sendJson(res, 200, { data: rows, error: null });
    }

    if (action === 'insert' || action === 'upsert') {
      const inputRows = Array.isArray(body.payload) ? body.payload : [body.payload];
      const insertedRows = [];
      const conflictCols = String(body.onConflict || 'id')
        .split(',')
        .map((c) => c.trim())
        .filter((c) => validCols.has(c));

      for (const rawRow of inputRows) {
        const row = hydrateInsertDefaults(table, rawRow || {});
        const cols = Object.keys(row).filter((c) => validCols.has(c));
        const vals = cols.map((c) => serializeValue(c, row[c]));

        if (action === 'upsert' && conflictCols.length > 0) {
          if (body.ignoreDuplicates) {
            const sql = `INSERT OR IGNORE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
            db.prepare(sql).run(...vals);
          } else {
            const updateCols = cols.filter((c) => !conflictCols.includes(c) && c !== 'id' && c !== 'created_at');
            const setSql = updateCols.map((c) => `${c} = excluded.${c}`).join(', ');
            const conflictSql = conflictCols.join(', ');
            const sql = setSql
              ? `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ON CONFLICT(${conflictSql}) DO UPDATE SET ${setSql}`
              : `INSERT OR IGNORE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
            db.prepare(sql).run(...vals);

            // Bump config_version on ranking config updates
            if (table === 'campaign_ranking_configs' && row.campaign_id) {
              db.prepare('UPDATE campaign_ranking_configs SET config_version = config_version + 1 WHERE campaign_id = ?').run(row.campaign_id);
            }
          }

          // Re-fetch persisted row by conflict key
          const fetchWhere = conflictCols.map((c) => `${c} = ?`).join(' AND ');
          const fetchVals = conflictCols.map((c) => serializeValue(c, row[c]));
          const persisted = db.prepare(`SELECT * FROM ${table} WHERE ${fetchWhere}`).get(...fetchVals);
          if (persisted) insertedRows.push(deserializeRow(persisted));
        } else {
          const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
          db.prepare(sql).run(...vals);
          const persisted = validCols.has('id')
            ? db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(row.id)
            : row;
          insertedRows.push(deserializeRow(persisted));
        }
      }

      if (body.single) return sendJson(res, 200, { data: insertedRows[0] ?? null, error: null });
      if (body.maybeSingle) return sendJson(res, 200, { data: insertedRows[0] ?? null, error: null });
      return sendJson(res, 200, { data: insertedRows, error: null });
    }

    if (action === 'update') {
      const updates = { ...(body.payload || {}) };
      if (validCols.has('updated_at')) updates.updated_at = nowIso();
      if (table === 'hiring_campaigns' && updates.status === 'published' && !updates.published_at) {
        updates.published_at = nowIso();
      }
      if (table === 'hiring_campaigns' && updates.status === 'closed' && !updates.closed_at) {
        updates.closed_at = nowIso();
      }

      const cols = Object.keys(updates).filter((c) => validCols.has(c) && c !== 'id');
      const where = buildWhereClause(table, filters);
      if (cols.length > 0) {
        const setSql = cols.map((c) => `${c} = ?`).join(', ');
        const params = [...cols.map((c) => serializeValue(c, updates[c])), ...where.params];
        db.prepare(`UPDATE ${table} SET ${setSql} ${where.sql}`).run(...params);
      }

      const selectCols = getSafeColumns(table, body.select);
      const updated = db.prepare(`SELECT ${selectCols} FROM ${table} ${where.sql}`).all(...where.params).map(deserializeRow);
      if (body.single) {
        if (updated.length === 0) {
          return sendJson(res, 200, { data: null, error: { code: 'PGRST116', message: 'Row not found' } });
        }
        return sendJson(res, 200, { data: updated[0], error: null });
      }
      if (body.maybeSingle) return sendJson(res, 200, { data: updated[0] ?? null, error: null });
      return sendJson(res, 200, { data: updated, error: null });
    }

    if (action === 'delete') {
      const where = buildWhereClause(table, filters);
      db.prepare(`DELETE FROM ${table} ${where.sql}`).run(...where.params);
      return sendJson(res, 200, { data: null, error: null });
    }

    return sendJson(res, 400, { data: null, error: { message: `Unsupported action: ${action}` } });
  } catch (err) {
    const msg = String(err?.message || 'Database error');
    const code = msg.includes('UNIQUE constraint failed') ? '23505' : '50000';
    return sendJson(res, 200, { data: null, error: { code, message: msg } });
  }
}

// ============================================================================
// 8. RPC HANDLERS (Full Blind-Hiring & Workflow RPC Suite)
// ============================================================================
function getCallerCompany(userId) {
  return deserializeRow(db.prepare('SELECT * FROM companies WHERE user_id = ?').get(userId));
}

function getCallerApplicant(userId) {
  return deserializeRow(db.prepare('SELECT * FROM applicant_profiles WHERE user_id = ?').get(userId));
}

function createNotification(userId, { applicationId = null, campaignId = null, type = 'status_changed', title, message }) {
  if (!userId) return;
  db.prepare(`
    INSERT INTO notifications (id, user_id, application_id, campaign_id, type, title, message, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(uuid(), userId, applicationId, campaignId, type, title, message, nowIso());
}

function recordStatusHistory(applicationId, previousStatus, newStatus, reason = '') {
  db.prepare(`
    INSERT INTO application_status_history (id, application_id, previous_status, new_status, reason, changed_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(uuid(), applicationId, previousStatus, newStatus, reason, nowIso());
}

async function handleRpc(req, res, fnName) {
  const auth = getAuthContext(req);
  if (!auth) {
    return sendJson(res, 401, { data: null, error: { message: 'Authentication required.' } });
  }

  const args = await readJsonBody(req);
  const ts = nowIso();

  try {
    switch (fnName) {
      case 'apply_to_campaign': {
        const applicant = getCallerApplicant(auth.user.id);
        if (!applicant) {
          return sendJson(res, 200, { data: null, error: { message: 'Only applicants can apply to campaigns.' } });
        }
        const campaign = deserializeRow(
          db.prepare('SELECT * FROM hiring_campaigns WHERE id = ? AND status = ?').get(args.p_campaign_id, 'published')
        );
        if (!campaign) {
          return sendJson(res, 200, { data: null, error: { message: 'Campaign is not open for applications.' } });
        }
        const now = new Date();
        const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        if (campaign.application_deadline && String(campaign.application_deadline).trim() < localToday) {
          return sendJson(res, 200, { data: null, error: { message: 'The application deadline for this campaign has passed.' } });
        }
        const dup = db
          .prepare('SELECT id FROM applications WHERE campaign_id = ? AND applicant_id = ?')
          .get(campaign.id, applicant.id);
        if (dup) {
          return sendJson(res, 200, { data: null, error: { code: '23505', message: 'You have already applied to this campaign.' } });
        }

        const appId = uuid();
        const codeNum = Math.floor(1000 + Math.random() * 9000);
        const anonId = `MI-AP-${codeNum}`;
        const hasAssignment = Boolean(
          db.prepare('SELECT id FROM campaign_assignments WHERE campaign_id = ?').get(campaign.id)
        );
        const status = hasAssignment ? 'Assignment Pending' : 'Applied';

        db.prepare(`
          INSERT INTO applications (id, campaign_id, applicant_id, anonymous_applicant_id, application_status, applied_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(appId, campaign.id, applicant.id, anonId, status, ts, ts);

        recordStatusHistory(appId, null, status, 'Application created');
        createNotification(auth.user.id, {
          applicationId: appId,
          campaignId: campaign.id,
          type: 'application_submitted',
          title: `Applied to ${campaign.job_title}`,
          message: `Your anonymous candidate ID is ${anonId}.`,
        });

        return sendJson(res, 200, {
          data: [
            {
              application_id: appId,
              campaign_id: campaign.id,
              anonymous_applicant_id: anonId,
              application_status: status,
              applied_at: ts,
            },
          ],
          error: null,
        });
      }

      case 'submit_assignment_final': {
        const applicant = getCallerApplicant(auth.user.id);
        const app = deserializeRow(
          db.prepare('SELECT * FROM applications WHERE id = ? AND applicant_id = ?').get(args.p_application_id, applicant?.id)
        );
        if (!app) {
          return sendJson(res, 200, { data: null, error: { message: 'Application not found.' } });
        }
        const existingSub = deserializeRow(
          db.prepare('SELECT * FROM assignment_submissions WHERE application_id = ?').get(app.id)
        );
        if (existingSub?.submission_status === 'submitted') {
          return sendJson(res, 200, { data: null, error: { message: 'Submission is already locked.' } });
        }

        const subId = existingSub?.id || uuid();
        db.prepare(`
          INSERT INTO assignment_submissions (
            id, application_id, submission_text, file_path, file_name, file_size_bytes,
            submission_url, submission_status, integrity_signals, submitted_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?, ?)
          ON CONFLICT(application_id) DO UPDATE SET
            submission_text = excluded.submission_text,
            file_path = excluded.file_path,
            file_name = excluded.file_name,
            file_size_bytes = excluded.file_size_bytes,
            submission_url = excluded.submission_url,
            submission_status = 'submitted',
            integrity_signals = excluded.integrity_signals,
            submitted_at = excluded.submitted_at,
            updated_at = excluded.updated_at
        `).run(
          subId,
          app.id,
          String(args.p_submission_text || ''),
          args.p_file_path || null,
          args.p_file_name || null,
          args.p_file_size_bytes ?? null,
          args.p_submission_url || null,
          JSON.stringify(args.p_integrity_signals || {}),
          ts,
          ts
        );

        const prevStatus = app.application_status;
        const newStatus = 'Submitted';
        db.prepare('UPDATE applications SET application_status = ?, updated_at = ? WHERE id = ?').run(newStatus, ts, app.id);
        recordStatusHistory(app.id, prevStatus, newStatus, 'Assignment finalized');

        const camp = deserializeRow(db.prepare('SELECT * FROM hiring_campaigns WHERE id = ?').get(app.campaign_id));
        const comp = camp ? deserializeRow(db.prepare('SELECT * FROM companies WHERE id = ?').get(camp.company_id)) : null;
        if (comp?.user_id) {
          createNotification(comp.user_id, {
            applicationId: app.id,
            campaignId: app.campaign_id,
            type: 'assignment_submitted',
            title: `New Submission (${app.anonymous_applicant_id})`,
            message: `${app.anonymous_applicant_id} submitted their practical assignment for ${camp.job_title}.`,
          });
        }

        return sendJson(res, 200, {
          data: [
            {
              submission_id: subId,
              application_id: app.id,
              submitted_at: ts,
              application_status: newStatus,
            },
          ],
          error: null,
        });
      }

      case 'get_company_blind_applications': {
        const company = getCallerCompany(auth.user.id);
        if (!company) return sendJson(res, 200, { data: [], error: null });

        const rows = db.prepare(`
          SELECT
            a.id AS application_id,
            a.campaign_id,
            c.job_title,
            c.department,
            a.anonymous_applicant_id,
            a.application_status,
            a.applied_at,
            a.updated_at,
            s.id AS submission_id,
            COALESCE(s.submission_text, '') AS submission_text,
            s.file_path,
            s.file_name,
            s.file_size_bytes,
            s.submission_url,
            COALESCE(s.submission_status, 'draft') AS submission_status,
            COALESCE(s.integrity_signals, '{}') AS integrity_signals,
            s.submitted_at
          FROM applications a
          INNER JOIN hiring_campaigns c ON c.id = a.campaign_id
          LEFT JOIN assignment_submissions s ON s.application_id = a.id
          WHERE c.company_id = ?
          ORDER BY a.applied_at DESC
        `).all(company.id).map(deserializeRow);

        return sendJson(res, 200, { data: rows, error: null });
      }

      case 'company_update_application_status': {
        const company = getCallerCompany(auth.user.id);
        const app = deserializeRow(
          db.prepare(`
            SELECT a.*, c.company_id, c.job_title
            FROM applications a
            INNER JOIN hiring_campaigns c ON c.id = a.campaign_id
            WHERE a.id = ?
          `).get(args.p_application_id)
        );
        if (!app || !company || app.company_id !== company.id) {
          return sendJson(res, 200, { data: null, error: { message: 'Permission denied.' } });
        }

        db.prepare('UPDATE applications SET application_status = ?, updated_at = ? WHERE id = ?').run(
          args.p_new_status,
          ts,
          app.id
        );
        recordStatusHistory(app.id, app.application_status, args.p_new_status);

        const applicant = deserializeRow(
          db.prepare('SELECT user_id FROM applicant_profiles WHERE id = ?').get(app.applicant_id)
        );
        if (applicant?.user_id) {
          createNotification(applicant.user_id, {
            applicationId: app.id,
            campaignId: app.campaign_id,
            type: 'status_changed',
            title: `Application Status: ${args.p_new_status}`,
            message: `Your application for ${app.job_title} is now ${args.p_new_status}.`,
          });
        }
        return sendJson(res, 200, { data: args.p_new_status, error: null });
      }

      case 'get_company_ranked_candidates': {
        const company = getCallerCompany(auth.user.id);
        const camp = deserializeRow(
          db.prepare('SELECT * FROM hiring_campaigns WHERE id = ? AND company_id = ?').get(args.p_campaign_id, company?.id)
        );
        if (!camp) return sendJson(res, 200, { data: [], error: null });

        const rows = db.prepare(`
          SELECT
            COALESCE(r.id, a.id) AS ranking_id,
            a.id AS application_id,
            a.campaign_id,
            a.anonymous_applicant_id,
            a.application_status,
            r.overall_score,
            COALESCE(r.score_breakdown, '{}') AS score_breakdown,
            r.ranking_position,
            COALESCE(r.evaluation_status, 'pending') AS evaluation_status,
            COALESCE(r.explanation, '') AS explanation,
            COALESCE(r.calculated_at, a.updated_at) AS calculated_at,
            r.shortlist_status,
            r.shortlist_approved_at,
            COALESCE(r.reviewer_confirmation_note, '') AS reviewer_confirmation_note
          FROM applications a
          LEFT JOIN candidate_rankings r ON r.application_id = a.id
          WHERE a.campaign_id = ?
          ORDER BY CASE WHEN r.ranking_position IS NULL THEN 999999 ELSE r.ranking_position END ASC, a.applied_at ASC
        `).all(camp.id).map(deserializeRow);

        return sendJson(res, 200, { data: rows, error: null });
      }

      case 'finalize_company_shortlist':
      case 'lock_campaign_shortlist': {
        const company = getCallerCompany(auth.user.id);
        const camp = deserializeRow(
          db.prepare('SELECT * FROM hiring_campaigns WHERE id = ? AND company_id = ?').get(args.p_campaign_id, company?.id)
        );
        if (!camp) {
          return sendJson(res, 200, { data: null, error: { message: 'Campaign not found or unauthorized.' } });
        }

        const selectedIds = Array.isArray(args.p_selected_application_ids || args.p_application_ids)
          ? args.p_selected_application_ids || args.p_application_ids
          : [];
        const isLock = fnName === 'lock_campaign_shortlist' || Boolean(args.p_lock_shortlist);
        const note = String(args.p_confirmation_note || '');
        const cfg = deserializeRow(
          db.prepare('SELECT * FROM campaign_ranking_configs WHERE campaign_id = ?').get(camp.id)
        );
        const cfgVersion = cfg?.config_version ?? 1;

        const allApps = db.prepare('SELECT * FROM applications WHERE campaign_id = ?').all(camp.id).map(deserializeRow);
        const selectedSet = new Set(selectedIds);

        for (const app of allApps) {
          const isShortlisted = selectedSet.has(app.id);
          const nextStatus = isShortlisted ? 'Shortlisted' : 'Not Shortlisted';
          const slStatus = isShortlisted ? (isLock ? 'locked' : 'approved') : 'rejected_from_shortlist';

          db.prepare('UPDATE applications SET application_status = ?, updated_at = ? WHERE id = ?').run(nextStatus, ts, app.id);
          recordStatusHistory(app.id, app.application_status, nextStatus, note);

          db.prepare(`
            INSERT INTO candidate_rankings (
              id, application_id, campaign_id, shortlist_status, shortlist_approved_at,
              reviewer_confirmation_note, calculated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(application_id) DO UPDATE SET
              shortlist_status = excluded.shortlist_status,
              shortlist_approved_at = excluded.shortlist_approved_at,
              reviewer_confirmation_note = excluded.reviewer_confirmation_note
          `).run(uuid(), app.id, camp.id, slStatus, ts, note, ts);

          if (isShortlisted) {
            db.prepare(`
              INSERT OR IGNORE INTO interview_records (id, application_id, campaign_id, interview_status, updated_at)
              VALUES (?, ?, ?, 'pending_outreach', ?)
            `).run(uuid(), app.id, camp.id, ts);
          }

          const applicant = deserializeRow(
            db.prepare('SELECT user_id FROM applicant_profiles WHERE id = ?').get(app.applicant_id)
          );
          if (applicant?.user_id) {
            createNotification(applicant.user_id, {
              applicationId: app.id,
              campaignId: camp.id,
              type: 'status_changed',
              title: isShortlisted ? `Shortlisted for ${camp.job_title}` : `Update for ${camp.job_title}`,
              message: isShortlisted
                ? `Congratulations! You have been shortlisted for ${camp.job_title}.`
                : `Thank you for submitting your practical work for ${camp.job_title}.`,
            });
          }
        }

        const snapshotId = uuid();
        if (isLock) {
          db.prepare(`
            INSERT INTO shortlist_snapshots (
              id, campaign_id, ranking_config_version, shortlist_size, finalized_by,
              finalized_at, snapshot_data, status, correction_reason, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'locked', '', ?)
          `).run(
            snapshotId,
            camp.id,
            cfgVersion,
            selectedIds.length,
            auth.user.id,
            ts,
            JSON.stringify(args.p_snapshot_data || { selected_application_ids: selectedIds }),
            ts
          );
        }

        db.prepare(`
          INSERT INTO shortlist_audit_logs (id, campaign_id, action, performed_by, reason, previous_state, new_state, created_at)
          VALUES (?, ?, ?, ?, ?, '{}', ?, ?)
        `).run(
          uuid(),
          camp.id,
          isLock ? 'shortlist_locked' : 'shortlist_approved',
          auth.user.id,
          note,
          JSON.stringify({ shortlist_size: selectedIds.length }),
          ts
        );

        if (fnName === 'lock_campaign_shortlist') {
          return sendJson(res, 200, {
            data: [
              {
                snapshot_id: snapshotId,
                shortlist_size: selectedIds.length,
                ranking_config_version: cfgVersion,
                finalized_at: ts,
              },
            ],
            error: null,
          });
        }

        return sendJson(res, 200, {
          data: [
            {
              shortlisted_count: selectedIds.length,
              shortlist_status: isLock ? 'locked' : 'approved',
              approved_at: ts,
            },
          ],
          error: null,
        });
      }

      case 'admin_correct_locked_shortlist': {
        db.prepare(`
          UPDATE shortlist_snapshots SET status = 'reopened_admin', correction_reason = ?
          WHERE campaign_id = ? AND status = 'locked'
        `).run(String(args.p_correction_reason || ''), args.p_campaign_id);
        db.prepare(`
          INSERT INTO shortlist_audit_logs (id, campaign_id, action, performed_by, reason, previous_state, new_state, created_at)
          VALUES (?, ?, 'admin_correction_requested', ?, ?, '{}', '{}', ?)
        `).run(uuid(), args.p_campaign_id, auth.user.id, String(args.p_correction_reason || ''), ts);
        return sendJson(res, 200, { data: 'reopened', error: null });
      }

      case 'log_shortlist_audit_event': {
        db.prepare(`
          INSERT INTO shortlist_audit_logs (id, campaign_id, action, performed_by, reason, previous_state, new_state, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          uuid(),
          args.p_campaign_id,
          String(args.p_action || 'preview_generated'),
          auth.user.id,
          String(args.p_reason || ''),
          JSON.stringify(args.p_previous_state || {}),
          JSON.stringify(args.p_new_state || {}),
          ts
        );
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_shortlisted_campaign_candidates': {
        const company = getCallerCompany(auth.user.id);
        const camp = deserializeRow(
          db.prepare('SELECT * FROM hiring_campaigns WHERE id = ? AND company_id = ?').get(args.p_campaign_id, company?.id)
        );
        if (!camp) return sendJson(res, 200, { data: null, error: { message: 'Unauthorized campaign access.' } });

        const snap = deserializeRow(
          db.prepare(`
            SELECT * FROM shortlist_snapshots
            WHERE campaign_id = ? AND status = 'locked'
            ORDER BY finalized_at DESC LIMIT 1
          `).get(camp.id)
        );
        if (!snap) {
          return sendJson(res, 200, {
            data: null,
            error: { message: 'Identity reveal blocked: shortlist is not locked yet.' },
          });
        }

        const apps = db.prepare(`
          SELECT a.*, r.ranking_position, r.overall_score, COALESCE(r.score_breakdown, '{}') AS score_breakdown
          FROM applications a
          LEFT JOIN candidate_rankings r ON r.application_id = a.id
          WHERE a.campaign_id = ?
            AND a.application_status IN ('Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Waitlisted')
        `).all(camp.id).map(deserializeRow);

        const candidates = apps.map((app) => {
          const prof = deserializeRow(db.prepare('SELECT * FROM applicant_profiles WHERE id = ?').get(app.applicant_id)) || {};
          const userRow = prof.user_id ? deserializeRow(db.prepare('SELECT email FROM users WHERE id = ?').get(prof.user_id)) : null;
          const skills = db.prepare('SELECT skill_name, proficiency_level, years_of_experience FROM applicant_skills WHERE applicant_id = ?').all(app.applicant_id);
          const projects = db.prepare('SELECT project_title, project_description AS description, technologies, project_url, github_url FROM applicant_projects WHERE applicant_id = ?').all(app.applicant_id).map(deserializeRow);
          const resume = deserializeRow(db.prepare('SELECT storage_path, original_filename, file_size_bytes, uploaded_at FROM applicant_resumes WHERE applicant_id = ? ORDER BY uploaded_at DESC LIMIT 1').get(app.applicant_id));
          const iv = deserializeRow(db.prepare('SELECT * FROM interview_records WHERE application_id = ?').get(app.id));

          return {
            application_id: app.id,
            campaign_id: camp.id,
            anonymous_applicant_id: app.anonymous_applicant_id,
            applied_at: app.applied_at,
            full_name: prof.full_name || 'Candidate',
            email: userRow?.email || '',
            phone: prof.phone || '',
            location: prof.current_location || prof.location || '',
            education_level: prof.education_level || '',
            degree: prof.degree || '',
            specialization: prof.specialization || '',
            college_name: prof.college_name || '',
            graduation_year: prof.graduation_year ?? null,
            experience_level: prof.experience_level || '',
            bio: prof.bio || '',
            ranking_position: app.ranking_position ?? null,
            overall_score: app.overall_score ?? null,
            score_breakdown: app.score_breakdown || {},
            interview_status: iv?.interview_status || 'pending_outreach',
            scheduled_at: iv?.scheduled_at ?? null,
            interviewer_notes: iv?.interviewer_notes || '',
            applicant_availability_note: iv?.applicant_availability_note || '',
            applicant_ready_for_interview: Boolean(iv?.applicant_ready_for_interview),
            skills,
            projects,
            resume,
          };
        });

        return sendJson(res, 200, {
          data: {
            campaign: { id: camp.id, job_title: camp.job_title, department: camp.department, status: camp.status },
            snapshot: { id: snap.id, finalized_at: snap.finalized_at, ranking_config_version: snap.ranking_config_version },
            candidates,
          },
          error: null,
        });
      }

      case 'record_identity_access_action': {
        const logId = uuid();
        db.prepare(`
          INSERT INTO identity_access_logs (id, company_user_id, campaign_id, application_id, action, purpose, accessed_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(logId, auth.user.id, args.p_campaign_id, args.p_application_id, args.p_action, String(args.p_purpose || ''), ts);
        return sendJson(res, 200, { data: logId, error: null });
      }

      case 'company_update_interview_record': {
        db.prepare(`
          INSERT INTO interview_records (id, application_id, campaign_id, interview_status, interviewer_notes, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(application_id) DO UPDATE SET
            interview_status = excluded.interview_status,
            interviewer_notes = excluded.interviewer_notes,
            updated_at = excluded.updated_at
        `).run(uuid(), args.p_application_id, args.p_campaign_id, args.p_interview_status, String(args.p_interviewer_notes || ''), ts);
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_applicant_shortlisted_updates': {
        const applicant = getCallerApplicant(auth.user.id);
        if (!applicant) return sendJson(res, 200, { data: [], error: null });
        const rows = db.prepare(`
          SELECT
            a.id AS application_id,
            a.campaign_id,
            a.anonymous_applicant_id,
            c.job_title,
            c.department,
            c.company_name_snapshot AS company_name,
            a.updated_at AS shortlisted_at,
            COALESCE(i.interview_status, 'pending_outreach') AS interview_status,
            i.scheduled_at,
            COALESCE(i.applicant_ready_for_interview, 0) AS applicant_ready_for_interview,
            COALESCE(i.applicant_availability_note, '') AS applicant_availability_note
          FROM applications a
          INNER JOIN hiring_campaigns c ON c.id = a.campaign_id
          LEFT JOIN interview_records i ON i.application_id = a.id
          WHERE a.applicant_id = ?
            AND a.application_status IN ('Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected')
        `).all(applicant.id).map(deserializeRow);
        return sendJson(res, 200, { data: rows, error: null });
      }

      case 'applicant_update_interview_availability': {
        db.prepare(`
          UPDATE interview_records
          SET applicant_ready_for_interview = ?, applicant_availability_note = ?, updated_at = ?
          WHERE application_id = ?
        `).run(args.p_ready ? 1 : 0, String(args.p_availability_note || ''), ts, args.p_application_id);
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_company_interviews': {
        const company = getCallerCompany(auth.user.id);
        if (!company) return sendJson(res, 200, { data: [], error: null });
        const apps = db.prepare(`
          SELECT a.*, c.job_title, c.department
          FROM applications a
          INNER JOIN hiring_campaigns c ON c.id = a.campaign_id
          WHERE c.company_id = ?
            AND a.application_status IN ('Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Waitlisted')
          ORDER BY a.updated_at DESC
        `).all(company.id).map(deserializeRow);

        const items = apps.map((app) => {
          const prof = deserializeRow(db.prepare('SELECT * FROM applicant_profiles WHERE id = ?').get(app.applicant_id)) || {};
          const userRow = prof.user_id ? deserializeRow(db.prepare('SELECT email FROM users WHERE id = ?').get(prof.user_id)) : null;
          const interview = deserializeRow(db.prepare('SELECT * FROM interview_records WHERE application_id = ?').get(app.id));
          const feedback = interview
            ? deserializeRow(db.prepare('SELECT * FROM interview_feedback WHERE interview_id = ?').get(interview.id))
            : null;
          const availability = interview
            ? db.prepare('SELECT * FROM interview_availability WHERE interview_id = ? ORDER BY created_at DESC').all(interview.id).map(deserializeRow)
            : [];
          return {
            application_id: app.id,
            campaign_id: app.campaign_id,
            job_title: app.job_title,
            department: app.department,
            anonymous_applicant_id: app.anonymous_applicant_id,
            application_status: app.application_status,
            candidate_name: prof.full_name || 'Candidate',
            candidate_email: userRow?.email || '',
            candidate_phone: prof.phone || '',
            interview,
            feedback,
            availability_responses: availability,
          };
        });
        return sendJson(res, 200, { data: items, error: null });
      }

      case 'schedule_company_interview': {
        db.prepare(`
          INSERT INTO interview_records (
            id, application_id, campaign_id, interview_status, interview_date, start_time, end_time,
            scheduled_at, scheduled_end_at, timezone, interview_type, meeting_url_or_location,
            interviewer_name, interviewer_email, instructions, updated_at
          ) VALUES (?, ?, ?, 'scheduled', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(application_id) DO UPDATE SET
            interview_status = 'scheduled',
            interview_date = excluded.interview_date,
            start_time = excluded.start_time,
            end_time = excluded.end_time,
            scheduled_at = excluded.scheduled_at,
            scheduled_end_at = excluded.scheduled_end_at,
            timezone = excluded.timezone,
            interview_type = excluded.interview_type,
            meeting_url_or_location = excluded.meeting_url_or_location,
            interviewer_name = excluded.interviewer_name,
            interviewer_email = excluded.interviewer_email,
            instructions = excluded.instructions,
            updated_at = excluded.updated_at
        `).run(
          uuid(),
          args.p_application_id,
          args.p_campaign_id,
          args.p_interview_date,
          args.p_start_time,
          args.p_end_time,
          args.p_scheduled_at,
          args.p_scheduled_end_at,
          args.p_timezone || 'UTC',
          args.p_interview_type || 'Online',
          String(args.p_meeting_url_or_location || ''),
          String(args.p_interviewer_name || ''),
          String(args.p_interviewer_email || ''),
          String(args.p_instructions || ''),
          ts
        );
        db.prepare('UPDATE applications SET application_status = ?, updated_at = ? WHERE id = ?').run(
          'Interview Scheduled',
          ts,
          args.p_application_id
        );
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'cancel_company_interview': {
        db.prepare(`
          UPDATE interview_records SET interview_status = 'cancelled', cancellation_reason = ?, updated_at = ?
          WHERE id = ?
        `).run(String(args.p_reason || ''), ts, args.p_interview_id);
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'submit_interview_feedback_and_stage': {
        db.prepare(`
          INSERT INTO interview_feedback (
            id, interview_id, technical_knowledge, problem_solving, role_specific_skills,
            job_relevant_communication, overall_assessment, written_feedback, recommendation, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(interview_id) DO UPDATE SET
            technical_knowledge = excluded.technical_knowledge,
            problem_solving = excluded.problem_solving,
            role_specific_skills = excluded.role_specific_skills,
            job_relevant_communication = excluded.job_relevant_communication,
            overall_assessment = excluded.overall_assessment,
            written_feedback = excluded.written_feedback,
            recommendation = excluded.recommendation,
            updated_at = excluded.updated_at
        `).run(
          uuid(),
          args.p_interview_id,
          args.p_technical_knowledge,
          args.p_problem_solving,
          args.p_role_specific_skills,
          args.p_job_relevant_communication,
          args.p_overall_assessment,
          String(args.p_written_feedback || ''),
          args.p_recommendation || 'select',
          ts
        );

        const iv = deserializeRow(db.prepare('SELECT * FROM interview_records WHERE id = ?').get(args.p_interview_id));
        if (iv) {
          db.prepare('UPDATE interview_records SET interview_status = ?, updated_at = ? WHERE id = ?').run('completed', ts, iv.id);
          if (args.p_next_application_status) {
            db.prepare('UPDATE applications SET application_status = ?, updated_at = ? WHERE id = ?').run(
              args.p_next_application_status,
              ts,
              iv.application_id
            );
          }
        }
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_applicant_interviews': {
        const applicant = getCallerApplicant(auth.user.id);
        if (!applicant) return sendJson(res, 200, { data: [], error: null });
        const apps = db.prepare(`
          SELECT a.*, c.job_title, c.department, c.company_name_snapshot AS company_name
          FROM applications a
          INNER JOIN hiring_campaigns c ON c.id = a.campaign_id
          WHERE a.applicant_id = ?
            AND a.application_status IN ('Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected')
        `).all(applicant.id).map(deserializeRow);

        const items = apps.map((app) => {
          const interview = deserializeRow(db.prepare('SELECT * FROM interview_records WHERE application_id = ?').get(app.id));
          const availability = interview
            ? db.prepare('SELECT * FROM interview_availability WHERE interview_id = ? ORDER BY created_at DESC').all(interview.id).map(deserializeRow)
            : [];
          const history = db.prepare('SELECT * FROM application_status_history WHERE application_id = ? ORDER BY changed_at ASC').all(app.id).map(deserializeRow);
          return {
            application_id: app.id,
            campaign_id: app.campaign_id,
            anonymous_applicant_id: app.anonymous_applicant_id,
            job_title: app.job_title,
            department: app.department,
            company_name: app.company_name,
            application_status: app.application_status,
            applied_at: app.applied_at,
            interview,
            availability_responses: availability,
            status_history: history,
          };
        });
        return sendJson(res, 200, { data: items, error: null });
      }

      case 'applicant_respond_to_interview': {
        db.prepare(`
          INSERT INTO interview_availability (
            id, interview_id, response_type, proposed_date, proposed_start_time, proposed_end_time,
            timezone, reason, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          uuid(),
          args.p_interview_id,
          args.p_response_type,
          args.p_proposed_date || null,
          args.p_proposed_start_time || null,
          args.p_proposed_end_time || null,
          args.p_timezone || 'UTC',
          String(args.p_reason || ''),
          ts
        );
        const nextIvStatus =
          args.p_response_type === 'confirm'
            ? 'confirmed'
            : args.p_response_type === 'reschedule_request'
              ? 'reschedule_requested'
              : 'declined';
        db.prepare('UPDATE interview_records SET interview_status = ?, updated_at = ? WHERE id = ?').run(
          nextIvStatus,
          ts,
          args.p_interview_id
        );
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_company_decision_workspace': {
        const company = getCallerCompany(auth.user.id);
        const camp = deserializeRow(
          db.prepare('SELECT * FROM hiring_campaigns WHERE id = ? AND company_id = ?').get(args.p_campaign_id, company?.id)
        );
        if (!camp) return sendJson(res, 200, { data: null, error: { message: 'Campaign not found.' } });

        const totalApps = db.prepare('SELECT COUNT(*) AS cnt FROM applications WHERE campaign_id = ?').get(camp.id).cnt;
        const locked = Boolean(
          db.prepare("SELECT id FROM shortlist_snapshots WHERE campaign_id = ? AND status = 'locked' LIMIT 1").get(camp.id)
        );
        const apps = db.prepare(`
          SELECT a.*, r.ranking_position, r.overall_score, COALESCE(r.score_breakdown, '{}') AS score_breakdown,
                 COALESCE(r.explanation, '') AS ranking_explanation
          FROM applications a
          LEFT JOIN candidate_rankings r ON r.application_id = a.id
          WHERE a.campaign_id = ?
            AND a.application_status IN ('Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Waitlisted', 'Not Selected')
        `).all(camp.id).map(deserializeRow);

        const candidates = apps.map((app) => {
          const iv = deserializeRow(db.prepare('SELECT * FROM interview_records WHERE application_id = ?').get(app.id));
          const fb = iv ? deserializeRow(db.prepare('SELECT * FROM interview_feedback WHERE interview_id = ?').get(iv.id)) : null;
          const decision = deserializeRow(db.prepare('SELECT * FROM hiring_decisions WHERE application_id = ?').get(app.id));
          const offer = deserializeRow(db.prepare('SELECT * FROM offers WHERE application_id = ?').get(app.id));
          return {
            application_id: app.id,
            anonymous_applicant_id: app.anonymous_applicant_id,
            application_status: app.application_status,
            ranking_position: app.ranking_position ?? null,
            overall_score: app.overall_score ?? null,
            score_breakdown: app.score_breakdown || {},
            ranking_explanation: app.ranking_explanation || '',
            assignment_evaluation: null,
            interview: iv
              ? {
                  id: iv.id,
                  interview_status: iv.interview_status,
                  interview_date: iv.interview_date,
                  interview_type: iv.interview_type,
                  interviewer_name: iv.interviewer_name,
                }
              : null,
            interview_feedback: fb,
            decision,
            offer,
          };
        });

        const closureLogs = db.prepare('SELECT * FROM campaign_closure_logs WHERE campaign_id = ? ORDER BY closed_at DESC').all(camp.id).map(deserializeRow);
        const auditLogs = db.prepare('SELECT * FROM decision_audit_logs WHERE campaign_id = ? ORDER BY created_at DESC').all(camp.id).map(deserializeRow);

        return sendJson(res, 200, {
          data: {
            campaign: {
              id: camp.id,
              job_title: camp.job_title,
              department: camp.department,
              status: camp.status,
              vacancies: camp.vacancies,
              closed_at: camp.closed_at,
              shortlist_locked: locked,
              total_applications: totalApps,
            },
            shortlisted_candidates: candidates,
            closure_logs: closureLogs,
            audit_logs: auditLogs,
          },
          error: null,
        });
      }

      case 'record_company_final_decision':
      case 'correct_closed_campaign_decision': {
        db.prepare(`
          INSERT INTO hiring_decisions (
            id, application_id, campaign_id, decision_status, decision_reason,
            applicant_feedback, reviewer_notes, decided_by, decided_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(application_id) DO UPDATE SET
            decision_status = excluded.decision_status,
            decision_reason = excluded.decision_reason,
            applicant_feedback = excluded.applicant_feedback,
            reviewer_notes = excluded.reviewer_notes,
            decided_by = excluded.decided_by,
            decided_at = excluded.decided_at
        `).run(
          uuid(),
          args.p_application_id,
          args.p_campaign_id,
          args.p_decision_status,
          String(args.p_decision_reason || ''),
          String(args.p_applicant_feedback || ''),
          String(args.p_reviewer_notes || ''),
          auth.user.id,
          ts
        );
        db.prepare('UPDATE applications SET application_status = ?, updated_at = ? WHERE id = ?').run(
          args.p_decision_status,
          ts,
          args.p_application_id
        );
        db.prepare(`
          INSERT INTO decision_audit_logs (id, campaign_id, application_id, action, performed_by, reason, previous_state, new_state, created_at)
          VALUES (?, ?, ?, ?, ?, ?, '{}', ?, ?)
        `).run(
          uuid(),
          args.p_campaign_id,
          args.p_application_id,
          fnName === 'correct_closed_campaign_decision' ? 'controlled_correction' : 'decision_recorded',
          auth.user.id,
          String(args.p_correction_reason || args.p_decision_reason || ''),
          JSON.stringify({ decision_status: args.p_decision_status }),
          ts
        );
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'upsert_company_offer': {
        db.prepare(`
          INSERT INTO offers (
            id, application_id, campaign_id, offer_status, offer_summary,
            next_steps_instructions, expires_at, sent_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(application_id) DO UPDATE SET
            offer_status = excluded.offer_status,
            offer_summary = excluded.offer_summary,
            next_steps_instructions = excluded.next_steps_instructions,
            expires_at = excluded.expires_at,
            sent_at = COALESCE(offers.sent_at, excluded.sent_at),
            updated_at = excluded.updated_at
        `).run(
          uuid(),
          args.p_application_id,
          args.p_campaign_id,
          args.p_offer_status,
          String(args.p_offer_summary || ''),
          String(args.p_next_steps_instructions || ''),
          args.p_expires_at || null,
          args.p_offer_status === 'Offer Sent' ? ts : null,
          ts
        );
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'close_recruitment_campaign': {
        db.prepare("UPDATE hiring_campaigns SET status = 'closed', closed_at = ?, updated_at = ? WHERE id = ?").run(
          ts,
          ts,
          args.p_campaign_id
        );
        const total = db.prepare('SELECT COUNT(*) AS cnt FROM applications WHERE campaign_id = ?').get(args.p_campaign_id).cnt;
        db.prepare(`
          INSERT INTO campaign_closure_logs (id, campaign_id, closed_by, closure_note, summary_snapshot, status, closed_at)
          VALUES (?, ?, ?, ?, ?, 'closed', ?)
        `).run(uuid(), args.p_campaign_id, auth.user.id, String(args.p_closure_note || ''), JSON.stringify({ total_applications: total }), ts);
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_applicant_application_result': {
        const applicant = getCallerApplicant(auth.user.id);
        const app = deserializeRow(
          db.prepare(`
            SELECT a.*, c.job_title, c.department, c.company_name_snapshot AS company_name, c.status AS campaign_status
            FROM applications a
            INNER JOIN hiring_campaigns c ON c.id = a.campaign_id
            WHERE a.id = ? AND a.applicant_id = ?
          `).get(args.p_application_id, applicant?.id)
        );
        if (!app) return sendJson(res, 200, { data: null, error: { message: 'Application not found.' } });

        const decision = deserializeRow(db.prepare('SELECT decision_status, decision_reason, applicant_feedback, decided_at FROM hiring_decisions WHERE application_id = ?').get(app.id));
        const rawOffer = deserializeRow(db.prepare('SELECT * FROM offers WHERE application_id = ?').get(app.id));
        const offer = rawOffer && rawOffer.offer_status !== 'Offer Drafted' ? rawOffer : null;
        const iv = deserializeRow(db.prepare('SELECT interview_status, interview_date, start_time, timezone, interview_type FROM interview_records WHERE application_id = ?').get(app.id));
        const history = db.prepare('SELECT * FROM application_status_history WHERE application_id = ? ORDER BY changed_at ASC').all(app.id).map(deserializeRow);

        return sendJson(res, 200, {
          data: {
            application_id: app.id,
            campaign_id: app.campaign_id,
            anonymous_applicant_id: app.anonymous_applicant_id,
            job_title: app.job_title,
            department: app.department,
            company_name: app.company_name,
            campaign_status: app.campaign_status,
            application_status: app.application_status,
            applied_at: app.applied_at,
            decision,
            offer,
            interview: iv,
            status_history: history,
          },
          error: null,
        });
      }

      case 'applicant_respond_to_offer': {
        db.prepare(`
          UPDATE offers SET offer_status = ?, response_note = ?, responded_at = ?, updated_at = ?
          WHERE application_id = ?
        `).run(args.p_offer_response, String(args.p_response_note || ''), ts, ts, args.p_application_id);
        return sendJson(res, 200, { data: null, error: null });
      }

      case 'get_company_analytics_snapshot': {
        // Trigger analyticsService.ts's clean built-in RLS aggregation fallback seamlessly
        return sendJson(res, 200, {
          data: null,
          error: { code: '42883', message: 'Use client fallback aggregation' },
        });
      }

      default:
        return sendJson(res, 200, {
          data: null,
          error: { code: '42883', message: `RPC function ${fnName} not found` },
        });
    }
  } catch (err) {
    return sendJson(res, 200, { data: null, error: { message: String(err?.message || 'RPC execution failed') } });
  }
}

// ============================================================================
// 9. LOCAL PRIVATE STORAGE HANDLER
// ============================================================================
function safeStoragePath(bucket, relPath) {
  const cleanBucket = String(bucket).replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanRel = String(relPath)
    .split('/')
    .map((seg) => seg.replace(/[^a-zA-Z0-9._-]/g, '_'))
    .filter((seg) => seg && seg !== '.' && seg !== '..')
    .join(path.sep);
  const full = path.resolve(STORAGE_DIR, cleanBucket, cleanRel);
  if (!full.startsWith(STORAGE_DIR)) {
    throw new Error('Invalid storage path');
  }
  return full;
}

function signDownloadToken(bucket, relPath, expiresAtSec) {
  const payload = Buffer.from(JSON.stringify({ bucket, relPath, exp: expiresAtSec })).toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyDownloadToken(token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
  return parsed;
}

async function handleStorage(req, res, pathname, urlObj) {
  if (pathname.startsWith('/storage/download/') && req.method === 'GET') {
    const token = pathname.slice('/storage/download/'.length);
    const verified = verifyDownloadToken(token);
    if (!verified) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Link expired or invalid');
      return;
    }
    const full = safeStoragePath(verified.bucket, verified.relPath);
    if (!fs.existsSync(full)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('File not found');
      return;
    }
    const filename = path.basename(full);
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `inline; filename="${filename}"`,
    });
    fs.createReadStream(full).pipe(res);
    return;
  }

  const auth = getAuthContext(req);
  if (!auth) {
    return sendJson(res, 401, { data: null, error: { message: 'Authentication required.' } });
  }

  const parts = pathname.split('/').filter(Boolean); // ['storage', bucket, action]
  const bucket = parts[1];
  const action = parts[2];

  if (action === 'upload' && req.method === 'POST') {
    const relPath = urlObj.searchParams.get('path') || '';
    const buf = await readBinaryBody(req);
    const full = safeStoragePath(bucket, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, buf);
    return sendJson(res, 200, { data: { path: relPath }, error: null });
  }

  if (action === 'sign' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const relPath = String(body.path || '');
    const expiresIn = Math.max(30, Math.min(3600, Number(body.expiresIn) || 180));
    const full = safeStoragePath(bucket, relPath);
    if (!fs.existsSync(full)) {
      return sendJson(res, 200, { data: null, error: { message: 'File not found in local storage.' } });
    }
    const token = signDownloadToken(bucket, relPath, Math.floor(Date.now() / 1000) + expiresIn);
    return sendJson(res, 200, {
      data: { signedUrl: `/api/local-db/storage/download/${token}` },
      error: null,
    });
  }

  if (action === 'remove' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const paths = Array.isArray(body.paths) ? body.paths : [];
    for (const relPath of paths) {
      const full = safeStoragePath(bucket, relPath);
      if (fs.existsSync(full)) fs.unlinkSync(full);
    }
    return sendJson(res, 200, { data: [], error: null });
  }

  return sendJson(res, 404, { data: null, error: { message: 'Unknown storage route' } });
}

// ============================================================================
// 10. HTTP SERVER
// ============================================================================
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    });
    res.end();
    return;
  }

  const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = urlObj.pathname.replace(/^\/api\/local-db/, '') || '/';

  try {
    if (pathname === '/health' && req.method === 'GET') {
      const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
      return sendJson(res, 200, {
        ok: true,
        engine: 'node:sqlite',
        database: DB_PATH,
        users: userCount,
      });
    }

    if (pathname.startsWith('/auth/')) {
      await handleAuth(req, res, pathname.slice('/auth'.length));
      return;
    }

    if (pathname.startsWith('/rest/')) {
      const table = pathname.slice('/rest/'.length);
      await handleRest(req, res, table);
      return;
    }

    if (pathname.startsWith('/rpc/')) {
      const fnName = pathname.slice('/rpc/'.length);
      await handleRpc(req, res, fnName);
      return;
    }

    if (pathname.startsWith('/storage/')) {
      await handleStorage(req, res, pathname, urlObj);
      return;
    }

    sendJson(res, 404, { error: { message: `Not found: ${pathname}` } });
  } catch (err) {
    sendJson(res, 500, { error: { message: String(err?.message || 'Internal local database error') } });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[MeritIQ Local SQLite DB] Ready at http://${HOST}:${PORT} (db: ${DB_PATH})`);
});
