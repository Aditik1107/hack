/**
 * Idempotent MeritIQ Dummy Data Seeder
 * Seeds 20 synthetic applicants, 6 synthetic companies, 8 hiring campaigns,
 * ~40 applications, assignment submissions, AI evaluations, personalized questions,
 * candidate rankings, shortlist records, interviews, and hiring decisions.
 *
 * Usage:
 *   $env:SUPABASE_SECRET_KEY="sb_secret_..."
 *   node scripts/seed-dummy-data.mjs
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvLocal() {
  const envPath = path.join(ROOT_DIR, '.env.local');
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return out;
}

const envLocal = loadEnvLocal();
const SUPABASE_URL = (process.env.SUPABASE_URL || envLocal.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_KEY = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL (or .env.local VITE_SUPABASE_URL) or SUPABASE_SECRET_KEY env var.');
  process.exit(1);
}

const DEFAULT_PASSWORD = process.env.DUMMY_USER_PASSWORD || 'MeritIQ2026!';

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
};

async function api(pathname, options = {}) {
  const res = await fetch(`${SUPABASE_URL}${pathname}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${options.method || 'GET'} ${pathname}: ${typeof json === 'string' ? json : JSON.stringify(json)}`);
  }
  return json;
}

async function listAllAuthUsers() {
  const users = [];
  for (let page = 1; page <= 10; page += 1) {
    const data = await api(`/auth/v1/admin/users?page=${page}&per_page=100`);
    const batch = Array.isArray(data?.users) ? data.users : [];
    users.push(...batch);
    if (batch.length < 100) break;
  }
  return users;
}

async function ensureAuthUser({ email, userMetadata }) {
  const existing = existingAuthByEmail.get(email.toLowerCase());
  if (existing) return existing.id;

  const created = await api('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password: DEFAULT_PASSWORD,
      email_confirm: true,
      user_metadata: userMetadata,
    }),
  });
  const userId = created.id || created.user?.id;
  if (!userId) throw new Error(`No user ID returned for ${email}`);
  existingAuthByEmail.set(email.toLowerCase(), { id: userId, email });
  return userId;
}

async function restSelect(table, query) {
  return api(`/rest/v1/${table}?${query}`);
}

async function restUpsert(table, row, onConflict) {
  const q = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
  return api(`/rest/v1/${table}${q}`, {
    method: 'POST',
    headers: {
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify(row),
  });
}

function makeAnonId(seedKey) {
  const hex = crypto.createHash('sha256').update(seedKey).digest('hex').slice(0, 8).toUpperCase();
  return `MI-${hex}`;
}

function futureDateISO(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function offsetIso(hoursOffset) {
  return new Date(Date.now() + hoursOffset * 3600000).toISOString();
}

// ============================================================================
// 20 SYNTHETIC APPLICANTS
// ============================================================================
const DUMMY_APPLICANTS = [
  {
    email: 'applicant01@meritiq.test',
    full_name: 'Rohan Kulkarni',
    phone: '+91 9820110001',
    location: 'Bengaluru, Karnataka',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'COEP Technological University',
    graduation_year: 2024,
    cgpa: 8.6,
    preferred_role: 'Backend Systems Engineer',
    experience_level: '1-3 Years',
    profile_completion: 95,
    bio: 'Distributed systems builder focused on resilient REST/gRPC APIs, Postgres query tuning, and idempotent event pipelines.',
    skills: [
      ['TypeScript', 'Expert', 3],
      ['Node.js', 'Expert', 3],
      ['PostgreSQL', 'Advanced', 2.5],
      ['Docker', 'Advanced', 2],
      ['Redis', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'Idempotent Ledger Queue',
        desc: 'Exactly-once webhook processor using PostgreSQL advisory locks, exponential backoff, and dead-letter replay.',
        tech: ['TypeScript', 'Node.js', 'PostgreSQL', 'Docker'],
        url: 'https://demo.meritiq.test/ledger-queue',
        github: 'https://github.com/example/ledger-queue',
      },
      {
        title: 'PG Index Advisor CLI',
        desc: 'Static & runtime EXPLAIN ANALYZE parser suggesting composite B-Tree and partial indexes.',
        tech: ['PostgreSQL', 'Node.js'],
        url: null,
        github: 'https://github.com/example/pg-index-cli',
      },
    ],
  },
  {
    email: 'applicant02@meritiq.test',
    full_name: 'Ananya Deshmukh',
    phone: '+91 9820110002',
    location: 'Pune, Maharashtra',
    education: "Bachelor's",
    degree: 'B.E.',
    specialization: 'Information Technology',
    college_name: 'Pune Institute of Computer Technology',
    graduation_year: 2025,
    cgpa: 9.1,
    preferred_role: 'Full Stack Engineer',
    experience_level: 'Entry Level (0-1 yr)',
    profile_completion: 90,
    bio: 'Full-stack TypeScript engineer obsessed with accessible design systems, clean database schemas, and crisp API contracts.',
    skills: [
      ['React', 'Expert', 2],
      ['TypeScript', 'Advanced', 2],
      ['PostgreSQL', 'Intermediate', 1.5],
      ['Tailwind CSS', 'Expert', 2],
      ['Node.js', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'Accessibility Audit Sandbox',
        desc: 'Browser & React hook suite detecting ARIA contrast, focus-trap, and keyboard navigation regressions automatically.',
        tech: ['React', 'TypeScript', 'Tailwind CSS'],
        url: 'https://demo.meritiq.test/a11y-sandbox',
        github: 'https://github.com/example/a11y-sandbox',
      },
      {
        title: 'Realtime Kanban Sync',
        desc: 'Offline-first team board with optimistic CRDT conflict reconciliation over WebSockets.',
        tech: ['React', 'Node.js', 'PostgreSQL'],
        url: null,
        github: 'https://github.com/example/kanban-crdt',
      },
    ],
  },
  {
    email: 'applicant03@meritiq.test',
    full_name: 'Vikramaditya Nair',
    phone: '+91 9820110003',
    location: 'Kochi, Kerala',
    education: "Master's",
    degree: 'M.Tech',
    specialization: 'Distributed Computing',
    college_name: 'CUSAT School of Engineering',
    graduation_year: 2023,
    cgpa: 8.8,
    preferred_role: 'Backend Systems Engineer',
    experience_level: '2-4 Years',
    profile_completion: 95,
    bio: 'Go and Node.js backend architect working on low-latency telemetry ingestion, connection pooling, and multi-tenant isolation.',
    skills: [
      ['Go', 'Expert', 3],
      ['PostgreSQL', 'Expert', 3.5],
      ['TypeScript', 'Advanced', 2],
      ['Kafka', 'Advanced', 2],
      ['Kubernetes', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'StreamPulse Collector',
        desc: 'High-throughput telemetry router handling 45k events/sec with bounded ring buffers and backpressure shedding.',
        tech: ['Go', 'Kafka', 'PostgreSQL'],
        url: 'https://demo.meritiq.test/streampulse',
        github: 'https://github.com/example/streampulse',
      },
      {
        title: 'Tenant RLS Policy Tester',
        desc: 'Automated harness spawning JWT claims across roles to catch cross-tenant SQL data leaks.',
        tech: ['PostgreSQL', 'TypeScript'],
        url: null,
        github: 'https://github.com/example/rls-tester',
      },
    ],
  },
  {
    email: 'applicant04@meritiq.test',
    full_name: 'Meera Iyer',
    phone: '+91 9820110004',
    location: 'Chennai, Tamil Nadu',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'SSN College of Engineering',
    graduation_year: 2024,
    cgpa: 8.9,
    preferred_role: 'ML & Data Engineer',
    experience_level: '1-3 Years',
    profile_completion: 90,
    bio: 'Applied ML & Python backend engineer building deterministic evaluation pipelines, embeddings retrieval, and structured parsers.',
    skills: [
      ['Python', 'Expert', 3],
      ['FastAPI', 'Advanced', 2],
      ['PostgreSQL', 'Advanced', 2],
      ['PyTorch', 'Intermediate', 1.5],
      ['Docker', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'DocuGraph RAG Evaluator',
        desc: 'Automated faithfulness & citation grounding harness comparing chunking strategies across technical PDFs.',
        tech: ['Python', 'FastAPI', 'PostgreSQL'],
        url: 'https://demo.meritiq.test/docugraph',
        github: 'https://github.com/example/docugraph',
      },
      {
        title: 'Vector Quantizer Bench',
        desc: 'Memory-vs-recall benchmark comparing HNSW and IVFFlat indexes under filtered queries.',
        tech: ['Python', 'PostgreSQL'],
        url: null,
        github: 'https://github.com/example/vec-bench',
      },
    ],
  },
  {
    email: 'applicant05@meritiq.test',
    full_name: 'Kabir Malhotra',
    phone: '+91 9820110005',
    location: 'Gurugram, Haryana',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Software Engineering',
    college_name: 'Delhi Technological University',
    graduation_year: 2024,
    cgpa: 8.3,
    preferred_role: 'Full Stack Engineer',
    experience_level: '1-3 Years',
    profile_completion: 85,
    bio: 'Product-focused engineer turning ambiguous specs into reliable React + TypeScript workflows and clean SQL migrations.',
    skills: [
      ['React', 'Advanced', 2.5],
      ['TypeScript', 'Advanced', 2.5],
      ['Node.js', 'Advanced', 2],
      ['PostgreSQL', 'Intermediate', 1.5],
      ['GraphQL', 'Intermediate', 1],
    ],
    projects: [
      {
        title: 'InvoiceFlow B2B Portal',
        desc: 'Multi-currency invoicing and GST reconciliation engine with downloadable audit PDFs.',
        tech: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
        url: 'https://demo.meritiq.test/invoiceflow',
        github: 'https://github.com/example/invoiceflow',
      },
      {
        title: 'FeatureFlag Edge SDK',
        desc: 'Zero-dependency deterministic rollout evaluator using MurmurHash3.',
        tech: ['TypeScript'],
        url: null,
        github: 'https://github.com/example/edge-flags',
      },
    ],
  },
  {
    email: 'applicant06@meritiq.test',
    full_name: 'Sneha Chatterjee',
    phone: '+91 9820110006',
    location: 'Kolkata, West Bengal',
    education: "Master's",
    degree: 'MCA',
    specialization: 'Computer Applications',
    college_name: 'Jadavpur University',
    graduation_year: 2024,
    cgpa: 8.7,
    preferred_role: 'Frontend React Engineer',
    experience_level: '1-3 Years',
    profile_completion: 90,
    bio: 'UI architecture specialist building 60fps virtualized data tables, Three.js canvases, and responsive SaaS workspaces.',
    skills: [
      ['React', 'Expert', 3],
      ['TypeScript', 'Advanced', 2.5],
      ['Tailwind CSS', 'Expert', 3],
      ['Three.js', 'Intermediate', 1.5],
      ['API Design', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'GridScale 100k Table',
        desc: 'Virtualized React grid rendering 100,000 financial ledger rows with sticky columns and instant fuzzy search.',
        tech: ['React', 'TypeScript', 'Tailwind CSS'],
        url: 'https://demo.meritiq.test/gridscale',
        github: 'https://github.com/example/gridscale',
      },
      {
        title: 'ShaderMotion UI Kit',
        desc: 'Accessible motion primitives with automatic prefers-reduced-motion degradation.',
        tech: ['React', 'Three.js', 'TypeScript'],
        url: null,
        github: 'https://github.com/example/shadermotion',
      },
    ],
  },
  {
    email: 'applicant07@meritiq.test',
    full_name: 'Arjun Reddy',
    phone: '+91 9820110007',
    location: 'Hyderabad, Telangana',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Electronics & CS',
    college_name: 'CVR College of Engineering',
    graduation_year: 2023,
    cgpa: 7.9,
    preferred_role: 'DevOps & Cloud Engineer',
    experience_level: '2-4 Years',
    profile_completion: 85,
    bio: 'Infrastructure automation engineer focused on Terraform IaC, Kubernetes observability, and zero-downtime Postgres rollouts.',
    skills: [
      ['Docker', 'Expert', 3],
      ['Kubernetes', 'Advanced', 2.5],
      ['Terraform', 'Advanced', 2],
      ['Python', 'Intermediate', 2],
      ['PostgreSQL', 'Intermediate', 2],
    ],
    projects: [
      {
        title: 'KubeGuard Canary Controller',
        desc: 'Prometheus error-budget watcher triggering automatic Helm rollbacks on p99 latency spikes.',
        tech: ['Kubernetes', 'Docker', 'Python'],
        url: 'https://demo.meritiq.test/kubeguard',
        github: 'https://github.com/example/kubeguard',
      },
      {
        title: 'Zero-Downtime Schema Runner',
        desc: 'Expand-and-contract migration linter checking lock timeouts before CI merge.',
        tech: ['PostgreSQL', 'Python'],
        url: null,
        github: 'https://github.com/example/schema-runner',
      },
    ],
  },
  {
    email: 'applicant08@meritiq.test',
    full_name: 'Ishita Bansal',
    phone: '+91 9820110008',
    location: 'Jaipur, Rajasthan',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'LNMIIT Jaipur',
    graduation_year: 2025,
    cgpa: 8.5,
    preferred_role: 'Backend Systems Engineer',
    experience_level: 'Entry Level (0-1 yr)',
    profile_completion: 85,
    bio: 'Self-taught systems programmer passionate about rate limiters, distributed locks, and clean automated test suites.',
    skills: [
      ['Node.js', 'Advanced', 2],
      ['TypeScript', 'Advanced', 2],
      ['PostgreSQL', 'Advanced', 1.5],
      ['Redis', 'Intermediate', 1],
      ['API Design', 'Advanced', 1.5],
    ],
    projects: [
      {
        title: 'TokenBucket Edge Limiter',
        desc: 'Sliding-window Redis + Lua rate limiter middleware with per-tenant burst quotas.',
        tech: ['Node.js', 'TypeScript', 'Redis'],
        url: 'https://demo.meritiq.test/tokenbucket',
        github: 'https://github.com/example/tokenbucket',
      },
      {
        title: 'Webhook Signature Verifier',
        desc: 'Timing-safe HMAC SHA-256 verification kit with replay-window defense.',
        tech: ['TypeScript', 'Node.js'],
        url: null,
        github: 'https://github.com/example/hmac-kit',
      },
    ],
  },
  {
    email: 'applicant09@meritiq.test',
    full_name: 'Devansh Patel',
    phone: '+91 9820110009',
    location: 'Ahmedabad, Gujarat',
    education: "Bachelor's",
    degree: 'B.E.',
    specialization: 'Computer Engineering',
    college_name: 'LD College of Engineering',
    graduation_year: 2024,
    cgpa: 7.7,
    preferred_role: 'Full Stack Engineer',
    experience_level: '1-3 Years',
    profile_completion: 80,
    bio: 'Pragmatic full-stack builder shipping FinTech payment links, double-entry ledgers, and reliable Playwright tests.',
    skills: [
      ['TypeScript', 'Advanced', 2],
      ['React', 'Advanced', 2],
      ['Node.js', 'Intermediate', 2],
      ['PostgreSQL', 'Intermediate', 1.5],
      ['Docker', 'Intermediate', 1],
    ],
    projects: [
      {
        title: 'SplitLedger Payouts',
        desc: 'Double-entry marketplace settlement ledger enforcing invariant sum-zero transactions.',
        tech: ['PostgreSQL', 'Node.js', 'TypeScript'],
        url: 'https://demo.meritiq.test/splitledger',
        github: 'https://github.com/example/splitledger',
      },
      {
        title: 'UPI Reconciliation Parser',
        desc: 'Streaming CSV/ISO-20022 bank statement matcher flagging orphaned settlements.',
        tech: ['TypeScript', 'React'],
        url: null,
        github: 'https://github.com/example/upi-recon',
      },
    ],
  },
  {
    email: 'applicant10@meritiq.test',
    full_name: 'Nandini Rao',
    phone: '+91 9820110010',
    location: 'Bengaluru, Karnataka',
    education: "Bachelor's",
    degree: 'B.E.',
    specialization: 'Information Science',
    college_name: 'BMS College of Engineering',
    graduation_year: 2023,
    cgpa: 9.0,
    preferred_role: 'ML & Data Engineer',
    experience_level: '2-4 Years',
    profile_completion: 95,
    bio: 'Data platform engineer designing streaming ETL jobs, schema-enforced Parquet lakes, and SQL anomaly detectors.',
    skills: [
      ['Python', 'Expert', 3],
      ['PostgreSQL', 'Expert', 3],
      ['SQL', 'Expert', 3],
      ['FastAPI', 'Advanced', 2],
      ['Apache Spark', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'DriftWatch Pipeline',
        desc: 'Real-time schema drift & null-spike monitor alerting Slack before downstream dashboards break.',
        tech: ['Python', 'PostgreSQL', 'FastAPI'],
        url: 'https://demo.meritiq.test/driftwatch',
        github: 'https://github.com/example/driftwatch',
      },
      {
        title: 'Clinical Cohort Builder',
        desc: 'De-identified SQL query AST generator filtering patient cohorts without exposing PHI.',
        tech: ['Python', 'SQL'],
        url: null,
        github: 'https://github.com/example/cohort-ast',
      },
    ],
  },
  {
    email: 'applicant11@meritiq.test',
    full_name: 'Siddharth Verma',
    phone: '+91 9820110011',
    location: 'Lucknow, Uttar Pradesh',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'IET Lucknow',
    graduation_year: 2025,
    cgpa: 8.1,
    preferred_role: 'Backend Systems Engineer',
    experience_level: 'Entry Level (0-1 yr)',
    profile_completion: 85,
    bio: 'Focused on clean REST APIs, database transactions, and writing defensive input validation.',
    skills: [
      ['Node.js', 'Advanced', 1.5],
      ['PostgreSQL', 'Intermediate', 1.5],
      ['TypeScript', 'Intermediate', 1.5],
      ['API Design', 'Intermediate', 1],
      ['Technical Writing', 'Intermediate', 1],
    ],
    projects: [
      {
        title: 'RateSafe Proxy',
        desc: 'Configurable reverse proxy enforcing per-IP circuit breakers and structured JSON access logs.',
        tech: ['Node.js', 'TypeScript'],
        url: null,
        github: 'https://github.com/example/ratesafe',
      },
      {
        title: 'ExamQueue Worker',
        desc: 'Priority job queue handling timed grading bursts without dropping callbacks.',
        tech: ['PostgreSQL', 'Node.js'],
        url: null,
        github: 'https://github.com/example/examqueue',
      },
    ],
  },
  {
    email: 'applicant12@meritiq.test',
    full_name: 'Tanvi Joshi',
    phone: '+91 9820110012',
    location: 'Nagpur, Maharashtra',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'VNIT Nagpur',
    graduation_year: 2024,
    cgpa: 8.4,
    preferred_role: 'Frontend React Engineer',
    experience_level: '1-3 Years',
    profile_completion: 90,
    bio: 'Frontend performance specialist focused on Core Web Vitals, React Server/Client boundaries, and SVG data visualizations.',
    skills: [
      ['React', 'Expert', 2.5],
      ['TypeScript', 'Advanced', 2.5],
      ['Tailwind CSS', 'Advanced', 2],
      ['Node.js', 'Intermediate', 1],
      ['SQL', 'Beginner', 1],
    ],
    projects: [
      {
        title: 'FunnelViz Charting',
        desc: 'Zero-dependency responsive SVG conversion funnel and cohort retention library.',
        tech: ['React', 'TypeScript', 'Tailwind CSS'],
        url: 'https://demo.meritiq.test/funnelviz',
        github: 'https://github.com/example/funnelviz',
      },
      {
        title: 'PWA Offline Draft Sync',
        desc: 'IndexedDB queue syncing long-form candidate answers reliably across flaky mobile connections.',
        tech: ['TypeScript', 'React'],
        url: null,
        github: 'https://github.com/example/pwa-sync',
      },
    ],
  },
  {
    email: 'applicant13@meritiq.test',
    full_name: 'Karanveer Singh',
    phone: '+91 9820110013',
    location: 'Chandigarh',
    education: "Bachelor's",
    degree: 'B.E.',
    specialization: 'Computer Science',
    college_name: 'UIET Panjab University',
    graduation_year: 2024,
    cgpa: 7.8,
    preferred_role: 'Backend Systems Engineer',
    experience_level: '1-3 Years',
    profile_completion: 80,
    bio: 'Curious problem solver specializing in Node.js streams, auth hardening, and high-reliability background workers.',
    skills: [
      ['Node.js', 'Advanced', 2],
      ['TypeScript', 'Intermediate', 1.5],
      ['PostgreSQL', 'Intermediate', 1.5],
      ['Docker', 'Intermediate', 1.5],
      ['Python', 'Beginner', 1],
    ],
    projects: [
      {
        title: 'StreamZip Scanner',
        desc: 'Constant-memory zip/tar archive inspector blocking zip-bombs before extraction.',
        tech: ['Node.js', 'TypeScript'],
        url: null,
        github: 'https://github.com/example/streamzip',
      },
      {
        title: 'AuditChain Logger',
        desc: 'Tamper-evident SHA-256 hash-chained activity ledger for compliance audits.',
        tech: ['PostgreSQL', 'Node.js'],
        url: null,
        github: 'https://github.com/example/auditchain',
      },
    ],
  },
  {
    email: 'applicant14@meritiq.test',
    full_name: 'Pooja Krishnan',
    phone: '+91 9820110014',
    location: 'Coimbatore, Tamil Nadu',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'AI & Data Science',
    college_name: 'PSG College of Technology',
    graduation_year: 2025,
    cgpa: 9.2,
    preferred_role: 'ML & Data Engineer',
    experience_level: 'Entry Level (0-1 yr)',
    profile_completion: 95,
    bio: 'Building interpretable scoring rubrics, anomaly detection pipelines, and reproducible Python microservices.',
    skills: [
      ['Python', 'Expert', 2.5],
      ['FastAPI', 'Advanced', 2],
      ['SQL', 'Advanced', 2],
      ['TypeScript', 'Intermediate', 1],
      ['Docker', 'Intermediate', 1],
    ],
    projects: [
      {
        title: 'RubricAlign Scorer',
        desc: 'Evidence-grounded structured grader mapping unit-test assertions to rubric competencies.',
        tech: ['Python', 'FastAPI'],
        url: 'https://demo.meritiq.test/rubricalign',
        github: 'https://github.com/example/rubricalign',
      },
      {
        title: 'SensorAnomaly Edge',
        desc: 'Sliding z-score & EWMA detector running under 15MB RAM on ARM edge nodes.',
        tech: ['Python', 'Docker'],
        url: null,
        github: 'https://github.com/example/sensor-edge',
      },
    ],
  },
  {
    email: 'applicant15@meritiq.test',
    full_name: 'Harshvardhan Tiwari',
    phone: '+91 9820110015',
    location: 'Indore, Madhya Pradesh',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Information Technology',
    college_name: 'SGSITS Indore',
    graduation_year: 2023,
    cgpa: 7.6,
    preferred_role: 'Full Stack Engineer',
    experience_level: '2-4 Years',
    profile_completion: 85,
    bio: 'Shipping end-to-end B2B logistics dashboards, route optimization workers, and clean PostgreSQL views.',
    skills: [
      ['React', 'Advanced', 3],
      ['Node.js', 'Advanced', 2.5],
      ['PostgreSQL', 'Advanced', 2.5],
      ['TypeScript', 'Advanced', 2],
      ['Redis', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'FleetEta Tracker',
        desc: 'Live dispatch board computing geofenced ETA updates for 1,200 concurrent delivery vans.',
        tech: ['React', 'Node.js', 'PostgreSQL', 'Redis'],
        url: 'https://demo.meritiq.test/fleeteta',
        github: 'https://github.com/example/fleeteta',
      },
      {
        title: 'CSV Bulk Importer',
        desc: 'Streaming validator supporting 200k-row warehouse manifests with row-level error downloads.',
        tech: ['TypeScript', 'Node.js'],
        url: null,
        github: 'https://github.com/example/csv-stream',
      },
    ],
  },
  {
    email: 'applicant16@meritiq.test',
    full_name: 'Aishwarya Menon',
    phone: '+91 9820110016',
    location: 'Thiruvananthapuram, Kerala',
    education: "Master's",
    degree: 'M.Sc',
    specialization: 'Computer Science',
    college_name: 'University of Kerala',
    graduation_year: 2024,
    cgpa: 8.8,
    preferred_role: 'Frontend React Engineer',
    experience_level: '1-3 Years',
    profile_completion: 90,
    bio: 'Detail-oriented UI engineer specializing in keyboard-first enterprise workflows, React Hook Form + Zod, and dark/light theming.',
    skills: [
      ['React', 'Expert', 2.5],
      ['TypeScript', 'Advanced', 2.5],
      ['Tailwind CSS', 'Expert', 2.5],
      ['GraphQL', 'Intermediate', 1.5],
      ['Technical Writing', 'Advanced', 2],
    ],
    projects: [
      {
        title: 'CommandPalette Engine',
        desc: 'Fuzzy multi-tenant command palette with scoped shortcut registration.',
        tech: ['React', 'TypeScript', 'Tailwind CSS'],
        url: 'https://demo.meritiq.test/cmdk-engine',
        github: 'https://github.com/example/cmdk-engine',
      },
      {
        title: 'SchemaForm Builder',
        desc: 'Zod-driven dynamic multi-step wizard generator with step validation.',
        tech: ['React', 'TypeScript'],
        url: null,
        github: 'https://github.com/example/schemaform',
      },
    ],
  },
  {
    email: 'applicant17@meritiq.test',
    full_name: 'Pranav Gokhale',
    phone: '+91 9820110017',
    location: 'Pune, Maharashtra',
    education: "Bachelor's",
    degree: 'B.E.',
    specialization: 'Computer Engineering',
    college_name: 'MIT World Peace University',
    graduation_year: 2025,
    cgpa: 8.0,
    preferred_role: 'DevOps & Cloud Engineer',
    experience_level: 'Entry Level (0-1 yr)',
    profile_completion: 80,
    bio: 'Cloud-native builder automating container security scanning, CI pipelines, and structured Prometheus metrics.',
    skills: [
      ['Docker', 'Advanced', 2],
      ['Kubernetes', 'Intermediate', 1.5],
      ['Go', 'Intermediate', 1.5],
      ['Python', 'Intermediate', 1.5],
      ['Linux', 'Advanced', 2],
    ],
    projects: [
      {
        title: 'SBOM Gatekeeper',
        desc: 'GitHub Action generating CycloneDX SBOMs and blocking critical CVE base images.',
        tech: ['Docker', 'Go'],
        url: null,
        github: 'https://github.com/example/sbom-gatekeeper',
      },
      {
        title: 'TailLog Aggregator',
        desc: 'Lightweight Go daemon shipping JSON logs with PII regex redaction.',
        tech: ['Go', 'Docker'],
        url: null,
        github: 'https://github.com/example/taillog',
      },
    ],
  },
  {
    email: 'applicant18@meritiq.test',
    full_name: 'Zoya Siddiqui',
    phone: '+91 9820110018',
    location: 'Noida, Uttar Pradesh',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'JSS Academy of Technical Education',
    graduation_year: 2024,
    cgpa: 8.5,
    preferred_role: 'Backend Systems Engineer',
    experience_level: '1-3 Years',
    profile_completion: 90,
    bio: 'Security-minded backend engineer passionate about Row Level Security, OAuth flows, and fault-tolerant webhooks.',
    skills: [
      ['TypeScript', 'Advanced', 2.5],
      ['PostgreSQL', 'Advanced', 2],
      ['Node.js', 'Advanced', 2],
      ['API Design', 'Advanced', 2],
      ['Docker', 'Intermediate', 1],
    ],
    projects: [
      {
        title: 'VaultSign Presigner',
        desc: 'Short-lived signed document gateway with immutable audit log verification.',
        tech: ['TypeScript', 'Node.js', 'PostgreSQL'],
        url: 'https://demo.meritiq.test/vaultsign',
        github: 'https://github.com/example/vaultsign',
      },
      {
        title: 'SSRF-Safe Fetcher',
        desc: 'DNS-pinning outbound HTTP client blocking private CIDR & cloud metadata redirects.',
        tech: ['Node.js', 'TypeScript'],
        url: null,
        github: 'https://github.com/example/ssrf-safe',
      },
    ],
  },
  {
    email: 'applicant19@meritiq.test',
    full_name: 'Manav Sengupta',
    phone: '+91 9820110019',
    location: 'Bhubaneswar, Odisha',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'CET Bhubaneswar',
    graduation_year: 2023,
    cgpa: 8.2,
    preferred_role: 'Full Stack Engineer',
    experience_level: '2-4 Years',
    profile_completion: 85,
    bio: 'Full-stack engineer building healthcare scheduling workflows, FHIR validators, and resilient Node APIs.',
    skills: [
      ['React', 'Advanced', 3],
      ['TypeScript', 'Advanced', 2.5],
      ['Node.js', 'Advanced', 2.5],
      ['PostgreSQL', 'Intermediate', 2],
      ['Python', 'Intermediate', 1],
    ],
    projects: [
      {
        title: 'ClinicSlot Conflict Engine',
        desc: 'Timezone-aware appointment scheduler preventing double-booked clinicians via PostgreSQL exclusion constraints.',
        tech: ['PostgreSQL', 'TypeScript', 'React'],
        url: 'https://demo.meritiq.test/clinicslot',
        github: 'https://github.com/example/clinicslot',
      },
      {
        title: 'FHIR Bundle Sanitizer',
        desc: 'Diagnostic payload anonymizer stripping direct patient identifiers pre-review.',
        tech: ['TypeScript', 'Node.js'],
        url: null,
        github: 'https://github.com/example/fhir-anon',
      },
    ],
  },
  {
    email: 'applicant20@meritiq.test',
    full_name: 'Riya Agarwal',
    phone: '+91 9820110020',
    location: 'Bengaluru, Karnataka',
    education: "Bachelor's",
    degree: 'B.Tech',
    specialization: 'Computer Science',
    college_name: 'PES University',
    graduation_year: 2025,
    cgpa: 9.0,
    preferred_role: 'ML & Data Engineer',
    experience_level: 'Entry Level (0-1 yr)',
    profile_completion: 90,
    bio: 'Working on streaming feature stores, FastAPI inference services, and transparent evaluation metrics.',
    skills: [
      ['Python', 'Expert', 2.5],
      ['PostgreSQL', 'Advanced', 2],
      ['FastAPI', 'Advanced', 2],
      ['Kafka', 'Intermediate', 1],
      ['Docker', 'Intermediate', 1.5],
    ],
    projects: [
      {
        title: 'FeaturePulse Store',
        desc: 'Dual online/offline feature store backed by Redis + Parquet with point-in-time joins.',
        tech: ['Python', 'FastAPI', 'PostgreSQL'],
        url: 'https://demo.meritiq.test/featurepulse',
        github: 'https://github.com/example/featurepulse',
      },
      {
        title: 'PromptRegression CI',
        desc: 'Deterministic JSON-schema assertion suite for LLM structured outputs.',
        tech: ['Python', 'Docker'],
        url: null,
        github: 'https://github.com/example/prompt-ci',
      },
    ],
  },
];

// ============================================================================
// 6 SYNTHETIC COMPANIES (+ Existing Kestrel Systems makes 7 total)
// ============================================================================
const DUMMY_COMPANIES = [
  {
    email: 'company01@meritiq.test',
    company_name: 'NovaGrid Cloud',
    industry: 'Cloud Infrastructure & Observability',
    company_website: 'https://novagrid.example.com',
    company_description: 'High-throughput distributed tracing and Kubernetes cost-intelligence platform built in Bengaluru.',
    company_size: '51-200',
    location: 'Bengaluru, India',
    recruiter_name: 'Anirudh Venkatesh',
    recruiter_designation: 'VP of Platform Engineering',
    contact_number: '+91 8041110001',
    verification_status: 'verified',
    profile_completion: 95,
  },
  {
    email: 'company02@meritiq.test',
    company_name: 'Veloce Pay',
    industry: 'FinTech & Real-Time Payments',
    company_website: 'https://velocepay.example.com',
    company_description: 'Instant B2B treasury, automated reconciliation, and fault-tolerant ledger rails for high-growth merchants.',
    company_size: '201-500',
    location: 'Mumbai, India',
    recruiter_name: 'Shruti Deshpande',
    recruiter_designation: 'Head of Engineering Talent',
    contact_number: '+91 2241110002',
    verification_status: 'verified',
    profile_completion: 95,
  },
  {
    email: 'company03@meritiq.test',
    company_name: 'Aether Robotics',
    industry: 'Autonomous Systems & Edge AI',
    company_website: 'https://aetherrobotics.example.com',
    company_description: 'Warehouse navigation stacks, real-time sensor fusion, and fleet orchestration APIs.',
    company_size: '11-50',
    location: 'Pune, India',
    recruiter_name: 'Raghavendra Joshi',
    recruiter_designation: 'CTO & Co-Founder',
    contact_number: '+91 2041110003',
    verification_status: 'verified',
    profile_completion: 90,
  },
  {
    email: 'company04@meritiq.test',
    company_name: 'Nimbly Logistics',
    industry: 'Supply Chain SaaS',
    company_website: 'https://nimblylogistics.example.com',
    company_description: 'Predictive dispatch, warehouse telemetry, and multi-carrier route optimization software.',
    company_size: '51-200',
    location: 'Hyderabad, India',
    recruiter_name: 'Kavya Reddy',
    recruiter_designation: 'Director of Engineering',
    contact_number: '+91 4041110004',
    verification_status: 'verified',
    profile_completion: 90,
  },
  {
    email: 'company05@meritiq.test',
    company_name: 'Helios Clinical AI',
    industry: 'HealthTech & Diagnostics',
    company_website: 'https://heliosclinical.example.com',
    company_description: 'Privacy-preserving clinical workflow intelligence and structured medical triage tooling.',
    company_size: '51-200',
    location: 'Gurugram, India',
    recruiter_name: 'Dr. Sameer Kapoor',
    recruiter_designation: 'Principal Systems Architect',
    contact_number: '+91 1241110005',
    verification_status: 'under_review',
    profile_completion: 85,
  },
  {
    email: 'company06@meritiq.test',
    company_name: 'Prism Dataworks',
    industry: 'Streaming Analytics & Data Infrastructure',
    company_website: 'https://prismdataworks.example.com',
    company_description: 'Sub-second analytical query engines and event-driven lakehouse pipelines.',
    company_size: '11-50',
    location: 'Chennai, India',
    recruiter_name: 'Deepak Subramanian',
    recruiter_designation: 'Engineering Lead',
    contact_number: '+91 4441110006',
    verification_status: 'verified',
    profile_completion: 95,
  },
];

// ============================================================================
// HIRING CAMPAIGNS ACROSS THE 6 NEW COMPANIES
// ============================================================================
const DUMMY_CAMPAIGNS = [
  {
    companyEmail: 'company01@meritiq.test',
    job_title: 'Senior Full Stack Telemetry Engineer',
    job_description: 'Build high-density observability consoles in React & TypeScript paired with fault-tolerant Node.js + PostgreSQL ingestion endpoints. Candidates are ranked purely on practical architecture and edge-case rigor.',
    department: 'Observability Console',
    job_type: 'Full-time',
    work_mode: 'Hybrid',
    job_location: 'Bengaluru, India',
    vacancies: 3,
    deadlineDays: 28,
    min_experience_years: 1,
    max_shortlist_size: 6,
    min_qualifying_score: 72,
    status: 'published',
    skills: [
      ['React', 'required_technical'],
      ['TypeScript', 'required_technical'],
      ['PostgreSQL', 'required_technical'],
      ['Node.js', 'preferred_technical'],
      ['Docker', 'preferred_technical'],
      ['Clear technical writing', 'soft_skill'],
    ],
    assignment_title: 'Design & Implement a Multi-Tenant Log Filter Console',
    assignment_instructions: 'Implement a filterable telemetry table + backend query parser preventing SQL injection and supporting cursor pagination. Submit code + architectural trade-off notes.',
    rubric: 'Type safety & query safety (35%), state & rendering clarity (35%), edge-case handling & tests (30%).',
  },
  {
    companyEmail: 'company01@meritiq.test',
    job_title: 'Site Reliability & Kubernetes Engineer',
    job_description: 'Automate canary rollouts, database migration safety checks, and cluster autoscaling with deterministic alert runbooks.',
    department: 'Cloud Infrastructure',
    job_type: 'Full-time',
    work_mode: 'Remote',
    job_location: 'Remote (India)',
    vacancies: 2,
    deadlineDays: 35,
    min_experience_years: 1.5,
    max_shortlist_size: 5,
    min_qualifying_score: 70,
    status: 'published',
    skills: [
      ['Docker', 'required_technical'],
      ['Kubernetes', 'required_technical'],
      ['Go', 'preferred_technical'],
      ['Terraform', 'preferred_technical'],
      ['Incident root-cause clarity', 'soft_skill'],
    ],
    assignment_title: 'Zero-Downtime Rollout & Error-Budget Controller',
    assignment_instructions: 'Write a small Go or Python script monitoring simulated HTTP 5xx burn rate and triggering clean rollback hooks with structured audit logs.',
    rubric: 'Fault isolation (40%), idempotency (30%), observability & docs (30%).',
  },
  {
    companyEmail: 'company02@meritiq.test',
    job_title: 'Payments Ledger Backend Engineer',
    job_description: 'Architect double-entry settlement APIs with strict idempotency keys, PostgreSQL serializable guarantees, and webhook verification.',
    department: 'Core Ledger',
    job_type: 'Full-time',
    work_mode: 'Hybrid',
    job_location: 'Mumbai, India',
    vacancies: 2,
    deadlineDays: 25,
    min_experience_years: 1,
    max_shortlist_size: 5,
    min_qualifying_score: 75,
    status: 'published',
    skills: [
      ['PostgreSQL', 'required_technical'],
      ['Node.js', 'required_technical'],
      ['TypeScript', 'required_technical'],
      ['Redis', 'preferred_technical'],
      ['API Design', 'preferred_technical'],
      ['Security ownership', 'soft_skill'],
    ],
    assignment_title: 'Idempotent Double-Entry Transfer Endpoint',
    assignment_instructions: 'Implement an atomic fund-transfer service guaranteeing zero double-spends under concurrent retries and returning deterministic idempotency receipts.',
    rubric: 'Concurrency correctness (45%), schema & constraint design (35%), failure recovery notes (20%).',
  },
  {
    companyEmail: 'company03@meritiq.test',
    job_title: 'Applied ML & Edge Inference Engineer',
    job_description: 'Build FastAPI + Python inference pipelines for warehouse anomaly detection with deterministic evaluation harnesses and low memory overhead.',
    department: 'Edge Intelligence',
    job_type: 'Full-time',
    work_mode: 'On-site',
    job_location: 'Pune, India',
    vacancies: 2,
    deadlineDays: 30,
    min_experience_years: 0.5,
    max_shortlist_size: 5,
    min_qualifying_score: 70,
    status: 'published',
    skills: [
      ['Python', 'required_technical'],
      ['FastAPI', 'required_technical'],
      ['Docker', 'required_technical'],
      ['PostgreSQL', 'preferred_technical'],
      ['Clear benchmark reporting', 'soft_skill'],
    ],
    assignment_title: 'Deterministic Sensor Anomaly Scoring Microservice',
    assignment_instructions: 'Create a FastAPI service ingesting batched telemetry windows, scoring anomalies, and reporting latency p95 + precision metrics.',
    rubric: 'Algorithm clarity (35%), API validation & tests (35%), memory/latency discipline (30%).',
  },
  {
    companyEmail: 'company04@meritiq.test',
    job_title: 'Frontend Product & Design Systems Engineer',
    job_description: 'Own responsive React + TypeScript dispatch maps, accessible tables, and zero-jank state updates for logistics operators.',
    department: 'Dispatch Experience',
    job_type: 'Full-time',
    work_mode: 'Remote',
    job_location: 'Remote (India)',
    vacancies: 2,
    deadlineDays: 22,
    min_experience_years: 0.5,
    max_shortlist_size: 5,
    min_qualifying_score: 70,
    status: 'published',
    skills: [
      ['React', 'required_technical'],
      ['TypeScript', 'required_technical'],
      ['Tailwind CSS', 'required_technical'],
      ['GraphQL', 'preferred_technical'],
      ['UX empathy', 'soft_skill'],
    ],
    assignment_title: 'Keyboard-First Shipment Exception Triage Board',
    assignment_instructions: 'Build an accessible React + TypeScript triage UI supporting keyboard shortcuts, optimistic status transitions, and offline draft persistence.',
    rubric: 'Accessibility & keyboard flow (35%), React state architecture (35%), visual polish (30%).',
  },
  {
    companyEmail: 'company05@meritiq.test',
    job_title: 'Clinical Data Security & API Intern',
    job_description: 'Assist our platform security team with de-identification pipelines, Postgres RLS verification tests, and audit log exports.',
    department: 'Trust & Security',
    job_type: 'Internship',
    work_mode: 'Hybrid',
    job_location: 'Gurugram, India',
    vacancies: 3,
    deadlineDays: 20,
    min_experience_years: 0,
    max_shortlist_size: 6,
    min_qualifying_score: 68,
    status: 'published',
    skills: [
      ['Python', 'required_technical'],
      ['SQL', 'required_technical'],
      ['TypeScript', 'preferred_technical'],
      ['Technical Writing', 'soft_skill'],
    ],
    assignment_title: 'PII Field Scrubber & Verification Harness',
    assignment_instructions: 'Write a strict payload sanitizer that strips direct identifiers while preserving clinical timestamps and category counts.',
    rubric: 'Zero-leak guarantee (45%), edge-case coverage (35%), readable documentation (20%).',
  },
  {
    companyEmail: 'company05@meritiq.test',
    job_title: 'Staff FHIR Integration Engineer (Draft)',
    job_description: 'Upcoming campaign to design bidirectional HL7/FHIR sync connectors with retry queues.',
    department: 'Interoperability',
    job_type: 'Full-time',
    work_mode: 'Hybrid',
    job_location: 'Gurugram, India',
    vacancies: 1,
    deadlineDays: 45,
    min_experience_years: 3,
    max_shortlist_size: 4,
    min_qualifying_score: 78,
    status: 'draft',
    skills: [
      ['TypeScript', 'required_technical'],
      ['PostgreSQL', 'required_technical'],
      ['API Design', 'required_technical'],
    ],
    assignment_title: 'FHIR Bundle Idempotent Upsert Design',
    assignment_instructions: 'Draft design doc + prototype validating resource references.',
    rubric: 'Correctness (50%), schema resilience (50%).',
  },
  {
    companyEmail: 'company06@meritiq.test',
    job_title: 'Real-Time Streaming Pipeline Engineer',
    job_description: 'Build sub-second Kafka + PostgreSQL + Python analytical ingestion workers with strict backpressure and schema evolution guards.',
    department: 'Data Engine',
    job_type: 'Full-time',
    work_mode: 'Remote',
    job_location: 'Chennai / Remote',
    vacancies: 2,
    deadlineDays: 14,
    min_experience_years: 1,
    max_shortlist_size: 3,
    min_qualifying_score: 72,
    status: 'closed',
    skills: [
      ['Python', 'required_technical'],
      ['PostgreSQL', 'required_technical'],
      ['Kafka', 'preferred_technical'],
      ['Docker', 'preferred_technical'],
      ['Structured communication', 'soft_skill'],
    ],
    assignment_title: 'Windowed Event Aggregator with Dead-Letter Recovery',
    assignment_instructions: 'Build an out-of-order event aggregator supporting late arrival watermarks and clean replay.',
    rubric: 'Correctness under out-of-order events (40%), throughput & memory bounds (35%), test suite (25%).',
  },
];

// ============================================================================
// MAIN SEEDER
// ============================================================================
let existingAuthByEmail = new Map();

async function main() {
  console.log(`Connecting to Supabase: ${SUPABASE_URL}`);
  const authUsers = await listAllAuthUsers();
  existingAuthByEmail = new Map(authUsers.map((u) => [String(u.email || '').toLowerCase(), u]));
  console.log(`Found ${authUsers.length} existing auth accounts.`);

  // 1. Seed 20 Dummy Applicants
  const applicantMap = new Map(); // email -> { userId, profileId, data }
  for (const app of DUMMY_APPLICANTS) {
    const userId = await ensureAuthUser({
      email: app.email,
      userMetadata: {
        intended_role: 'applicant',
        full_name: app.full_name,
        preferred_job_role: app.preferred_role,
        college_name: app.college_name,
      },
    });

    await restUpsert('users', {
      id: userId,
      role: 'applicant',
      email: app.email,
      account_status: 'active',
      onboarding_completed: true,
    }, 'id');

    await restUpsert('profiles', {
      id: userId,
      full_name: app.full_name,
    }, 'id');

    const [apRow] = await restUpsert('applicant_profiles', {
      user_id: userId,
      full_name: app.full_name,
      phone: app.phone,
      location: app.location,
      current_location: app.location,
      education: app.education,
      education_level: app.education,
      degree: app.degree,
      specialization: app.specialization,
      college_name: app.college_name,
      graduation_year: app.graduation_year,
      cgpa: app.cgpa,
      bio: app.bio,
      preferred_role: app.preferred_role,
      preferred_job_roles: [app.preferred_role],
      experience_level: app.experience_level,
      profile_completion: app.profile_completion,
    }, 'user_id');

    const applicantId = apRow.id;

    // Replace/upsert skills idempotently
    const existingSkills = await restSelect('applicant_skills', `applicant_id=eq.${applicantId}&select=skill_name`);
    const skillSet = new Set(existingSkills.map((s) => s.skill_name.toLowerCase()));
    for (const [skillName, proficiencyLevel, years] of app.skills) {
      if (!skillSet.has(skillName.toLowerCase())) {
        await api('/rest/v1/applicant_skills', {
          method: 'POST',
          body: JSON.stringify({
            applicant_id: applicantId,
            skill_name: skillName,
            proficiency_level: proficiencyLevel,
            years_of_experience: years,
          }),
        });
      }
    }

    // Insert projects if absent by title
    const existingProjects = await restSelect('applicant_projects', `applicant_id=eq.${applicantId}&select=project_title`);
    const projectSet = new Set(existingProjects.map((p) => p.project_title.toLowerCase()));
    for (const proj of app.projects) {
      if (!projectSet.has(proj.title.toLowerCase())) {
        await api('/rest/v1/applicant_projects', {
          method: 'POST',
          body: JSON.stringify({
            applicant_id: applicantId,
            project_title: proj.title,
            description: proj.desc,
            project_description: proj.desc,
            technologies: proj.tech,
            project_url: proj.url,
            github_url: proj.github,
          }),
        });
      }
    }

    applicantMap.set(app.email, { userId, applicantId, data: app });
  }
  console.log(`Seeded/verified ${applicantMap.size} synthetic applicants.`);

  // 2. Seed 6 Dummy Companies
  const companyMap = new Map(); // email -> { userId, companyId, data }
  for (const comp of DUMMY_COMPANIES) {
    const userId = await ensureAuthUser({
      email: comp.email,
      userMetadata: {
        intended_role: 'company',
        company_name: comp.company_name,
        recruiter_name: comp.recruiter_name,
      },
    });

    await restUpsert('users', {
      id: userId,
      role: 'company',
      email: comp.email,
      account_status: 'active',
      onboarding_completed: true,
    }, 'id');

    await restUpsert('profiles', {
      id: userId,
      full_name: comp.recruiter_name,
    }, 'id');

    const [compRow] = await restUpsert('companies', {
      user_id: userId,
      company_name: comp.company_name,
      industry: comp.industry,
      company_website: comp.company_website,
      company_description: comp.company_description,
      company_size: comp.company_size,
      location: comp.location,
      recruiter_name: comp.recruiter_name,
      recruiter_designation: comp.recruiter_designation,
      official_email: comp.email,
      contact_number: comp.contact_number,
      verification_status: comp.verification_status,
      profile_completion: comp.profile_completion,
    }, 'user_id');

    companyMap.set(comp.email, { userId, companyId: compRow.id, data: comp });
  }
  console.log(`Seeded/verified ${companyMap.size} synthetic companies.`);

  // 3. Seed 8 Campaigns across the 6 Companies
  const seededCampaigns = []; // { id, companyId, companyUserId, spec }
  for (const spec of DUMMY_CAMPAIGNS) {
    const comp = companyMap.get(spec.companyEmail);
    const existing = await restSelect(
      'hiring_campaigns',
      `company_id=eq.${comp.companyId}&job_title=eq.${encodeURIComponent(spec.job_title)}&select=*`
    );

    let campaignId;
    if (existing.length > 0) {
      campaignId = existing[0].id;
    } else {
      const [created] = await api('/rest/v1/hiring_campaigns', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          company_id: comp.companyId,
          company_name_snapshot: comp.data.company_name,
          job_title: spec.job_title,
          job_description: spec.job_description,
          department: spec.department,
          job_type: spec.job_type,
          work_mode: spec.work_mode,
          job_location: spec.job_location,
          vacancies: spec.vacancies,
          application_deadline: futureDateISO(spec.deadlineDays),
          min_experience_years: spec.min_experience_years,
          max_shortlist_size: spec.max_shortlist_size,
          min_qualifying_score: spec.min_qualifying_score,
          require_technical_questions: true,
          status: spec.status,
          published_at: spec.status !== 'draft' ? offsetIso(-240) : null,
          closed_at: spec.status === 'closed' ? offsetIso(-12) : null,
        }),
      });
      campaignId = created.id;
    }

    // Campaign skills
    const curSkills = await restSelect('campaign_skills', `campaign_id=eq.${campaignId}&select=skill_name,skill_category`);
    const curSkillKeys = new Set(curSkills.map((s) => `${s.skill_category}:${s.skill_name.toLowerCase()}`));
    for (const [skillName, category] of spec.skills) {
      if (!curSkillKeys.has(`${category}:${skillName.toLowerCase()}`)) {
        await api('/rest/v1/campaign_skills', {
          method: 'POST',
          body: JSON.stringify({
            campaign_id: campaignId,
            skill_name: skillName,
            skill_category: category,
          }),
        });
      }
    }

    // Assignment & criteria & ranking config
    await restUpsert('campaign_assignments', {
      campaign_id: campaignId,
      assignment_title: spec.assignment_title,
      instructions: spec.assignment_instructions,
      submission_deadline: offsetIso(spec.deadlineDays * 24),
      accepted_formats: ['GitHub Repository', 'PDF Report', 'ZIP Archive'],
      evaluation_rubric: spec.rubric,
    }, 'campaign_id');

    await restUpsert('campaign_evaluation_criteria', {
      campaign_id: campaignId,
      required_capabilities: spec.rubric,
      problem_solving_expectations: 'Clean handling of boundary cases, concurrency, and failure modes.',
      project_requirements: 'Runnable project with README explaining design decisions.',
      evaluation_parameters: [
        { name: 'Technical Correctness', weight: 40 },
        { name: 'Problem Solving & Edge Cases', weight: 35 },
        { name: 'Clarity & Documentation', weight: 25 },
      ],
      submission_format: 'GitHub Repository or ZIP Archive',
      internal_reviewer_notes: 'Focus strictly on engineering evidence and trade-off explanations.',
    }, 'campaign_id');

    await restUpsert('campaign_ranking_configs', {
      campaign_id: campaignId,
      assignment_weight: 35,
      technical_skill_weight: 25,
      problem_solving_weight: 15,
      question_performance_weight: 15,
      skill_match_weight: 10,
      minimum_qualifying_score: spec.min_qualifying_score,
      maximum_shortlist_size: spec.max_shortlist_size,
      require_evaluation_completion: true,
    }, 'campaign_id');

    seededCampaigns.push({ id: campaignId, companyId: comp.companyId, companyUserId: comp.userId, spec });
  }
  console.log(`Seeded/verified ${seededCampaigns.length} campaigns.`);

  // Helper to seed an application + submission + evaluation + 5 personalized questions + ranking
  async function seedApplicationFlow({
    campaignId,
    companyUserId,
    applicantEmail,
    status,
    submitted,
    scores,
    rankPos,
    questionReviewedCount = 3,
    reviewerScore = null,
    finalReviewStatus = 'verified',
  }) {
    const appInfo = applicantMap.get(applicantEmail);
    if (!appInfo) return null;

    const anonId = makeAnonId(`${campaignId}:${appInfo.applicantId}`);
    const [application] = await restUpsert('applications', {
      campaign_id: campaignId,
      applicant_id: appInfo.applicantId,
      anonymous_applicant_id: anonId,
      application_status: status,
      applied_at: offsetIso(-120),
    }, 'campaign_id,applicant_id');

    const historyRows = await restSelect('application_status_history', `application_id=eq.${application.id}&select=id`);
    if (historyRows.length === 0) {
      await api('/rest/v1/application_status_history', {
        method: 'POST',
        body: JSON.stringify({
          application_id: application.id,
          previous_status: null,
          new_status: status,
          changed_at: offsetIso(-118),
        }),
      });
    }

    if (!submitted) {
      return { application, anonId, appInfo };
    }

    const [submission] = await restUpsert('assignment_submissions', {
      application_id: application.id,
      submission_text: `Architecture summary by ${anonId}: Built modular components with strict TypeScript/SQL boundaries, transaction-safe mutations, automated edge-case tests, and explicit error propagation.`,
      submission_url: `https://github.com/meritiq-blind/${anonId.toLowerCase()}-solution`,
      submission_status: 'submitted',
      integrity_signals: {
        tab_switches: rankPos % 3,
        submission_attempts: 1,
        active_editing_seconds: 2400 + rankPos * 180,
        disclosure_acknowledged: true,
      },
      submitted_at: offsetIso(-96),
    }, 'application_id');

    if (!scores) {
      return { application, submission, anonId, appInfo };
    }

    const { assignment, technical, problemSolving, completeness, skillMatch } = scores;
    const [evaluation] = await restUpsert('assignment_evaluations', {
      submission_id: submission.id,
      overall_score: assignment,
      technical_score: technical,
      problem_solving_score: problemSolving,
      completeness_score: completeness,
      confidence: assignment >= 80 ? 'high' : 'medium',
      evaluation_status: 'completed',
      evaluation_report: {
        evaluation_mode: 'mock_demo',
        provider_status: 'connected',
        model_used: 'meritiq-seeded-rubric-v1',
        requirement_coverage: completeness,
        matched_skills: appInfo.data.skills.slice(0, 3).map((s) => s[0]),
        missing_skills: [],
        strengths: [
          'Clear separation between domain validation and persistence layer',
          'Handles boundary and empty states explicitly without silent fallbacks',
        ],
        areas_needing_clarification: [
          'Trade-offs around horizontal read scaling under burst load',
        ],
        evidence_items: [
          `Verified repository submission at https://github.com/meritiq-blind/${anonId.toLowerCase()}-solution`,
          'Observed clean error handling and idempotent write patterns',
        ],
        score_explanations: {
          overall: 'Strong practical architecture and consistent adherence to prompt requirements.',
          technical: 'Idiomatic code structure, sound data modeling, and typed boundaries.',
          problem_solving: 'Thoughtful handling of concurrency and edge-case failure modes.',
          completeness: 'All core requirements and README architecture notes delivered.',
        },
      },
    }, 'submission_id');

    // Seed 5 personalized questions per evaluation
    const existingQs = await restSelect('personalized_questions', `evaluation_id=eq.${evaluation.id}&select=id`);
    const questionPrompts = [
      ['Architecture Decision', 'Why did you partition state validation from your database/persistence layer in this module?', 'System Design', 'medium'],
      ['Edge Case Handling', 'Walk through what happens when two concurrent requests race on the same resource key.', 'Concurrency', 'advanced'],
      ['Error Recovery', 'How does your error path avoid leaking internal stack details while staying debuggable?', 'Reliability', 'medium'],
      ['Performance', 'Which query or hot-path loop becomes the bottleneck at 50x payload scale, and how would you index or cache it?', 'Scalability', 'advanced'],
      ['Improvement Plan', 'If given another day, what test coverage or observability metric would you add first?', 'Engineering Rigor', 'foundational'],
    ];

    const questionIds = existingQs.map((q) => q.id);
    if (questionIds.length === 0) {
      for (let idx = 0; idx < questionPrompts.length; idx += 1) {
        const [category, qText, competency, difficulty] = questionPrompts[idx];
        const [createdQ] = await api('/rest/v1/personalized_questions', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            evaluation_id: evaluation.id,
            question_order: idx + 1,
            category,
            question_text: qText,
            competency,
            difficulty,
            evidence_reference: `Submission ${anonId} section ${idx + 1}`,
            expected_answer_outline: 'Explains invariants, locking/validation strategy, and measurable trade-offs.',
          }),
        });
        questionIds.push(createdQ.id);
      }
    }

    let satCount = 0;
    let partialCount = 0;
    for (let i = 0; i < Math.min(questionReviewedCount, questionIds.length); i += 1) {
      const reviewStatus = i === questionReviewedCount - 1 && assignment < 78 ? 'partially_satisfactory' : 'satisfactory';
      if (reviewStatus === 'satisfactory') satCount += 1;
      else partialCount += 1;

      await restUpsert('candidate_question_responses', {
        question_id: questionIds[i],
        response_text: 'Candidate explained lock boundaries, idempotency keys, and index cardinality trade-offs clearly.',
        reviewer_notes: 'Sound practical reasoning backed by submitted code.',
        review_status: reviewStatus,
      }, 'question_id');
    }

    const qPerfScore = questionReviewedCount > 0
      ? Math.round(((satCount * 100 + partialCount * 65) / questionReviewedCount) * 100) / 100
      : null;

    if (reviewerScore !== null && companyUserId) {
      await restUpsert('reviewer_evaluations', {
        evaluation_id: evaluation.id,
        reviewer_id: companyUserId,
        reviewer_score: reviewerScore,
        reviewer_notes: 'Reviewed code structure and technical explanations blindly; zero PII accessed.',
        final_review_status: finalReviewStatus,
      }, 'evaluation_id,reviewer_id');
    }

    const isProvisional = qPerfScore === null;
    const weightedOverall = isProvisional
      ? Math.round(((assignment * 0.35 + technical * 0.25 + problemSolving * 0.15 + skillMatch * 0.10) / 0.85) * 100) / 100
      : Math.round((assignment * 0.35 + technical * 0.25 + problemSolving * 0.15 + qPerfScore * 0.15 + skillMatch * 0.10) * 100) / 100;

    await restUpsert('candidate_rankings', {
      application_id: application.id,
      campaign_id: campaignId,
      overall_score: weightedOverall,
      ranking_position: rankPos,
      evaluation_status: isProvisional ? 'provisional' : 'complete',
      explanation: `Weighted skill score ${weightedOverall}/100 grounded in submission quality (${assignment}), technical execution (${technical}), problem solving (${problemSolving}), and skill match (${skillMatch}).`,
      score_breakdown: {
        stale: false,
        config_version: 1,
        is_provisional: isProvisional,
        shortlist_eligible: !isProvisional && weightedOverall >= 70,
        assignment_score: assignment,
        technical_skill_score: technical,
        problem_solving_score: problemSolving,
        question_performance_score: qPerfScore,
        skill_match_score: skillMatch,
        evaluation_completeness: isProvisional ? 85 : 100,
        missing_components: isProvisional ? ['Personalized questions'] : [],
        weights: {
          assignment_weight: 35,
          technical_skill_weight: 25,
          problem_solving_weight: 15,
          question_performance_weight: 15,
          skill_match_weight: 10,
        },
        question_stats: {
          score: qPerfScore,
          totalCount: questionIds.length,
          reviewedCount: questionReviewedCount,
          satisfactoryCount: satCount,
          partialCount,
          needsClarificationCount: 0,
        },
        skill_match_details: {
          total: 5,
          matched: appInfo.data.skills.slice(0, 4).map((s) => s[0]),
          missing: [],
        },
        reviewer_feedback: reviewerScore !== null ? {
          reviewer_score: reviewerScore,
          reviewer_notes: 'Sound engineering decisions validated.',
          final_review_status: finalReviewStatus,
        } : null,
        evidence_highlights: [
          'Delivered modular, testable assignment implementation',
          'Demonstrated clear debugging & edge-case reasoning',
        ],
      },
    }, 'application_id');

    return { application, submission, evaluation, anonId, appInfo };
  }

  // 4. Populate Existing Kestrel Systems Campaign (company@meritiq.demo) with 12 applicants
  const existingCampaigns = await restSelect('hiring_campaigns', `company_id=eq.b66f6920-5284-401f-a04c-e3a0382cba22&select=id,company_id,job_title`);
  const kestrelCampaign = existingCampaigns[0];
  if (kestrelCampaign) {
    const kestrelCompanyUserId = '82aa6385-5d96-4e3d-a543-e79b7f98991e';
    const kestrelApplicants = [
      { email: 'applicant01@meritiq.test', status: 'Shortlisted', submitted: true, rankPos: 1, qRev: 5, rev: 93, revStatus: 'ready_for_shortlist', scores: { assignment: 94, technical: 92, problemSolving: 91, completeness: 96, skillMatch: 95 } },
      { email: 'applicant03@meritiq.test', status: 'Shortlisted', submitted: true, rankPos: 2, qRev: 5, rev: 90, revStatus: 'ready_for_shortlist', scores: { assignment: 91, technical: 90, problemSolving: 89, completeness: 92, skillMatch: 90 } },
      { email: 'applicant18@meritiq.test', status: 'Under Review', submitted: true, rankPos: 3, qRev: 4, rev: 87, revStatus: 'verified', scores: { assignment: 88, technical: 87, problemSolving: 86, completeness: 90, skillMatch: 90 } },
      { email: 'applicant08@meritiq.test', status: 'Under Review', submitted: true, rankPos: 4, qRev: 4, rev: 84, revStatus: 'verified', scores: { assignment: 85, technical: 84, problemSolving: 83, completeness: 88, skillMatch: 85 } },
      { email: 'applicant02@meritiq.test', status: 'Under Review', submitted: true, rankPos: 5, qRev: 3, rev: 81, revStatus: 'in_review', scores: { assignment: 82, technical: 81, problemSolving: 80, completeness: 85, skillMatch: 82 } },
      { email: 'applicant05@meritiq.test', status: 'Submitted', submitted: true, rankPos: 6, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 80, technical: 79, problemSolving: 78, completeness: 84, skillMatch: 80 } },
      { email: 'applicant15@meritiq.test', status: 'Submitted', submitted: true, rankPos: 7, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 77, technical: 76, problemSolving: 75, completeness: 80, skillMatch: 78 } },
      { email: 'applicant09@meritiq.test', status: 'Under Review', submitted: true, rankPos: 8, qRev: 2, rev: 74, revStatus: 'in_review', scores: { assignment: 75, technical: 74, problemSolving: 73, completeness: 78, skillMatch: 75 } },
      { email: 'applicant11@meritiq.test', status: 'Submitted', submitted: true, rankPos: 9, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 71, technical: 70, problemSolving: 69, completeness: 74, skillMatch: 72 } },
      { email: 'applicant13@meritiq.test', status: 'Not Selected', submitted: true, rankPos: 10, qRev: 2, rev: 58, revStatus: 'needs_clarification', scores: { assignment: 59, technical: 60, problemSolving: 58, completeness: 65, skillMatch: 62 } },
      { email: 'applicant19@meritiq.test', status: 'Assignment Pending', submitted: false, rankPos: 11, qRev: 0, rev: null, revStatus: 'pending', scores: null },
      { email: 'applicant10@meritiq.test', status: 'Applied', submitted: false, rankPos: 12, qRev: 0, rev: null, revStatus: 'pending', scores: null },
    ];

    await restUpsert('campaign_ranking_configs', {
      campaign_id: kestrelCampaign.id,
      assignment_weight: 35,
      technical_skill_weight: 25,
      problem_solving_weight: 15,
      question_performance_weight: 15,
      skill_match_weight: 10,
      minimum_qualifying_score: 70,
      maximum_shortlist_size: 10,
      require_evaluation_completion: true,
    }, 'campaign_id');

    for (const item of kestrelApplicants) {
      await seedApplicationFlow({
        campaignId: kestrelCampaign.id,
        companyUserId: kestrelCompanyUserId,
        applicantEmail: item.email,
        status: item.status,
        submitted: item.submitted,
        scores: item.scores,
        rankPos: item.rankPos,
        questionReviewedCount: item.qRev,
        reviewerScore: item.rev,
        finalReviewStatus: item.revStatus,
      });
    }
    console.log('Populated 12 dummy applicants into existing Kestrel Systems campaign.');
  }

  // 5. Distribute Applicants Across the 6 New Companies' Campaigns
  const campaignAssignments = [
    // Campaign 0: NovaGrid Cloud - Senior Full Stack Telemetry Engineer
    {
      idx: 0,
      apps: [
        { email: 'applicant02@meritiq.test', status: 'Under Review', submitted: true, rankPos: 1, qRev: 5, rev: 91, revStatus: 'ready_for_shortlist', scores: { assignment: 92, technical: 90, problemSolving: 89, completeness: 94, skillMatch: 92 } },
        { email: 'applicant06@meritiq.test', status: 'Under Review', submitted: true, rankPos: 2, qRev: 4, rev: 88, revStatus: 'ready_for_shortlist', scores: { assignment: 89, technical: 88, problemSolving: 85, completeness: 90, skillMatch: 88 } },
        { email: 'applicant12@meritiq.test', status: 'Submitted', submitted: true, rankPos: 3, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 84, technical: 83, problemSolving: 80, completeness: 86, skillMatch: 85 } },
        { email: 'applicant16@meritiq.test', status: 'Submitted', submitted: true, rankPos: 4, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 81, technical: 82, problemSolving: 79, completeness: 85, skillMatch: 84 } },
        { email: 'applicant05@meritiq.test', status: 'Assignment Pending', submitted: false, rankPos: 5, qRev: 0, rev: null, revStatus: 'pending', scores: null },
      ],
    },
    // Campaign 1: NovaGrid Cloud - SRE & Kubernetes Engineer
    {
      idx: 1,
      apps: [
        { email: 'applicant07@meritiq.test', status: 'Under Review', submitted: true, rankPos: 1, qRev: 5, rev: 92, revStatus: 'ready_for_shortlist', scores: { assignment: 93, technical: 91, problemSolving: 90, completeness: 94, skillMatch: 95 } },
        { email: 'applicant17@meritiq.test', status: 'Under Review', submitted: true, rankPos: 2, qRev: 3, rev: 83, revStatus: 'verified', scores: { assignment: 84, technical: 82, problemSolving: 81, completeness: 86, skillMatch: 85 } },
        { email: 'applicant03@meritiq.test', status: 'Submitted', submitted: true, rankPos: 3, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 86, technical: 85, problemSolving: 84, completeness: 88, skillMatch: 80 } },
      ],
    },
    // Campaign 2: Veloce Pay - Payments Ledger Backend Engineer
    {
      idx: 2,
      apps: [
        { email: 'applicant01@meritiq.test', status: 'Under Review', submitted: true, rankPos: 1, qRev: 5, rev: 95, revStatus: 'ready_for_shortlist', scores: { assignment: 95, technical: 94, problemSolving: 93, completeness: 97, skillMatch: 96 } },
        { email: 'applicant09@meritiq.test', status: 'Under Review', submitted: true, rankPos: 2, qRev: 4, rev: 85, revStatus: 'verified', scores: { assignment: 86, technical: 84, problemSolving: 83, completeness: 88, skillMatch: 86 } },
        { email: 'applicant18@meritiq.test', status: 'Under Review', submitted: true, rankPos: 3, qRev: 4, rev: 89, revStatus: 'ready_for_shortlist', scores: { assignment: 90, technical: 89, problemSolving: 87, completeness: 91, skillMatch: 90 } },
        { email: 'applicant08@meritiq.test', status: 'Submitted', submitted: true, rankPos: 4, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 82, technical: 81, problemSolving: 80, completeness: 85, skillMatch: 84 } },
      ],
    },
    // Campaign 3: Aether Robotics - Applied ML & Edge Inference Engineer
    {
      idx: 3,
      apps: [
        { email: 'applicant04@meritiq.test', status: 'Under Review', submitted: true, rankPos: 1, qRev: 5, rev: 91, revStatus: 'ready_for_shortlist', scores: { assignment: 92, technical: 90, problemSolving: 91, completeness: 94, skillMatch: 93 } },
        { email: 'applicant14@meritiq.test', status: 'Under Review', submitted: true, rankPos: 2, qRev: 4, rev: 89, revStatus: 'ready_for_shortlist', scores: { assignment: 90, technical: 89, problemSolving: 88, completeness: 92, skillMatch: 92 } },
        { email: 'applicant20@meritiq.test', status: 'Submitted', submitted: true, rankPos: 3, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 85, technical: 84, problemSolving: 83, completeness: 87, skillMatch: 86 } },
        { email: 'applicant10@meritiq.test', status: 'Assignment Pending', submitted: false, rankPos: 4, qRev: 0, rev: null, revStatus: 'pending', scores: null },
      ],
    },
    // Campaign 4: Nimbly Logistics - Frontend Product & Design Systems Engineer
    {
      idx: 4,
      apps: [
        { email: 'applicant06@meritiq.test', status: 'Under Review', submitted: true, rankPos: 1, qRev: 5, rev: 92, revStatus: 'ready_for_shortlist', scores: { assignment: 93, technical: 91, problemSolving: 89, completeness: 95, skillMatch: 94 } },
        { email: 'applicant16@meritiq.test', status: 'Under Review', submitted: true, rankPos: 2, qRev: 4, rev: 87, revStatus: 'verified', scores: { assignment: 88, technical: 86, problemSolving: 85, completeness: 90, skillMatch: 90 } },
        { email: 'applicant12@meritiq.test', status: 'Submitted', submitted: true, rankPos: 3, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 83, technical: 82, problemSolving: 80, completeness: 86, skillMatch: 85 } },
        { email: 'applicant15@meritiq.test', status: 'Applied', submitted: false, rankPos: 4, qRev: 0, rev: null, revStatus: 'pending', scores: null },
      ],
    },
    // Campaign 5: Helios Clinical AI - Clinical Data Security & API Intern
    {
      idx: 5,
      apps: [
        { email: 'applicant11@meritiq.test', status: 'Submitted', submitted: true, rankPos: 1, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 79, technical: 78, problemSolving: 77, completeness: 82, skillMatch: 80 } },
        { email: 'applicant13@meritiq.test', status: 'Assignment Pending', submitted: false, rankPos: 2, qRev: 0, rev: null, revStatus: 'pending', scores: null },
        { email: 'applicant19@meritiq.test', status: 'Submitted', submitted: true, rankPos: 3, qRev: 0, rev: null, revStatus: 'pending', scores: { assignment: 81, technical: 80, problemSolving: 79, completeness: 84, skillMatch: 82 } },
      ],
    },
  ];

  for (const group of campaignAssignments) {
    const camp = seededCampaigns[group.idx];
    for (const item of group.apps) {
      await seedApplicationFlow({
        campaignId: camp.id,
        companyUserId: camp.companyUserId,
        applicantEmail: item.email,
        status: item.status,
        submitted: item.submitted,
        scores: item.scores,
        rankPos: item.rankPos,
        questionReviewedCount: item.qRev,
        reviewerScore: item.rev,
        finalReviewStatus: item.revStatus,
      });
    }
  }

  // 6. Seed End-to-End Closed/Shortlisted/Interview/Decision Pipeline on Campaign 7 (Prism Dataworks)
  const prismCamp = seededCampaigns[7];
  const prismResults = [];
  const prismSpec = [
    { email: 'applicant10@meritiq.test', status: 'Selected', rankPos: 1, scores: { assignment: 94, technical: 93, problemSolving: 92, completeness: 96, skillMatch: 95 }, rev: 94 },
    { email: 'applicant04@meritiq.test', status: 'Shortlisted', rankPos: 2, scores: { assignment: 89, technical: 88, problemSolving: 87, completeness: 91, skillMatch: 90 }, rev: 89 },
    { email: 'applicant20@meritiq.test', status: 'Waitlisted', rankPos: 3, scores: { assignment: 83, technical: 82, problemSolving: 81, completeness: 85, skillMatch: 84 }, rev: 83 },
    { email: 'applicant14@meritiq.test', status: 'Not Shortlisted', rankPos: 4, scores: { assignment: 74, technical: 75, problemSolving: 73, completeness: 78, skillMatch: 75 }, rev: 74 },
  ];

  for (const item of prismSpec) {
    const res = await seedApplicationFlow({
      campaignId: prismCamp.id,
      companyUserId: prismCamp.companyUserId,
      applicantEmail: item.email,
      status: item.status,
      submitted: true,
      scores: item.scores,
      rankPos: item.rankPos,
      questionReviewedCount: 5,
      reviewerScore: item.rev,
      finalReviewStatus: item.rankPos <= 3 ? 'ready_for_shortlist' : 'verified',
    });
    if (res) prismResults.push({ ...res, spec: item });
  }

  // Create shortlist_records & locked snapshot if missing
  const existingSnap = await restSelect('shortlist_snapshots', `campaign_id=eq.${prismCamp.id}&status=eq.locked&select=id`);
  const shortlistedItems = prismResults.filter((r) => r.spec.rankPos <= 3);
  for (const r of prismResults) {
    await restUpsert('shortlist_records', {
      campaign_id: prismCamp.id,
      application_id: r.application.id,
      shortlist_status: r.spec.rankPos <= 3 ? 'locked' : 'rejected_from_shortlist',
      approved_by: prismCamp.companyUserId,
      approved_at: offsetIso(-36),
      reviewer_confirmation_note: r.spec.rankPos <= 3 ? 'Approved blind shortlist entry.' : 'Ranked below top 3 shortlist cap.',
    }, 'application_id');
  }

  if (existingSnap.length === 0) {
    await api('/rest/v1/shortlist_snapshots', {
      method: 'POST',
      body: JSON.stringify({
        campaign_id: prismCamp.id,
        ranking_config_version: 1,
        shortlist_size: shortlistedItems.length,
        finalized_by: prismCamp.companyUserId,
        finalized_at: offsetIso(-36),
        status: 'locked',
        snapshot_data: {
          shortlisted_anonymous_ids: shortlistedItems.map((s) => s.anonId),
          total_evaluated: prismResults.length,
        },
      }),
    });
  }

  // Interviews & final hiring decisions for shortlisted candidates
  for (const s of shortlistedItems) {
    const isSelected = s.spec.status === 'Selected';
    const isWaitlisted = s.spec.status === 'Waitlisted';
    await restUpsert('interview_records', {
      campaign_id: prismCamp.id,
      application_id: s.application.id,
      interview_status: isSelected || isWaitlisted ? 'completed' : 'scheduled',
      interview_date: futureDateISO(isSelected ? -1 : 3),
      start_time: '11:00:00',
      end_time: '12:00:00',
      scheduled_at: offsetIso(isSelected ? -20 : 72),
      scheduled_end_at: offsetIso(isSelected ? -19 : 73),
      timezone: 'Asia/Kolkata',
      interview_type: 'Online',
      meeting_url_or_location: 'https://meet.meritiq.test/prism-dataworks',
      interviewer_name: 'Deepak Subramanian',
      interviewer_email: 'company06@meritiq.test',
      instructions: 'Live walkthrough of your windowed event aggregator submission.',
    }, 'application_id');

    if (isSelected || isWaitlisted) {
      await restUpsert('hiring_decisions', {
        campaign_id: prismCamp.id,
        application_id: s.application.id,
        decision_status: isSelected ? 'Selected' : 'Waitlisted',
        decision_reason: isSelected
          ? 'Highest verified score across streaming watermark handling and SQL index rigor.'
          : 'Strong technical fundamentals; held on waitlist pending second opening.',
        applicant_feedback: isSelected
          ? 'Outstanding watermark logic and clean dead-letter recovery test coverage.'
          : 'Solid submission; strong clarity on core pipeline partitioning.',
        reviewer_notes: 'Human-approved final hiring decision.',
        decided_by: prismCamp.companyUserId,
        decided_at: offsetIso(-14),
      }, 'application_id');
    }
  }

  if (shortlistedItems[0]) {
    await restUpsert('offer_records', {
      campaign_id: prismCamp.id,
      application_id: shortlistedItems[0].application.id,
      offer_status: 'Offer Sent',
      offer_summary: 'Real-Time Streaming Pipeline Engineer — INR 22 LPA + ESOPs (Non-binding preview offer)',
      next_steps_instructions: 'Non-binding MeritIQ workflow offer record for testing. Review terms and reply in dashboard.',
      expires_at: futureDateISO(14),
      created_by: prismCamp.companyUserId,
      sent_at: offsetIso(-10),
    }, 'application_id');
  }

  console.log('Seed complete! Verifying final counts...');
  for (const t of ['users', 'applicant_profiles', 'applicant_skills', 'applicant_projects', 'companies', 'hiring_campaigns', 'applications', 'assignment_submissions', 'assignment_evaluations', 'personalized_questions', 'candidate_rankings', 'shortlist_records', 'interview_records', 'hiring_decisions']) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${t}?select=id&limit=1`, {
      headers: { ...headers, Prefer: 'count=exact' },
    });
    console.log(`  ${t}: ${res.headers.get('content-range')}`);
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
