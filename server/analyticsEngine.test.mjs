import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertCompanyAnalyticsAccess,
  buildAnalyticsCsv,
  buildRecruitmentSummaryMarkdown,
  computeCompanyAnalytics,
  sanitizeCsvCell,
} from './analyticsEngine.mjs';

const COMPANY_A = { id: 'comp-a', company_name: 'Merit Labs' };
const COMPANY_B = { id: 'comp-b', company_name: 'Other Org' };

const CAMPAIGNS = [
  {
    id: 'camp-1',
    company_id: 'comp-a',
    job_title: 'Backend Engineer',
    department: 'Platform',
    status: 'closed',
    created_at: '2026-10-01T09:00:00Z',
    published_at: '2026-10-02T09:00:00Z',
    closed_at: '2026-10-12T09:00:00Z',
  },
  {
    id: 'camp-2',
    company_id: 'comp-a',
    job_title: 'Frontend Engineer',
    department: 'Product',
    status: 'published',
    created_at: '2026-11-01T09:00:00Z',
    published_at: '2026-11-01T12:00:00Z',
    closed_at: null,
  },
  {
    id: 'camp-foreign',
    company_id: 'comp-b',
    job_title: 'Security Architect',
    department: 'Infra',
    status: 'published',
    created_at: '2026-11-01T09:00:00Z',
  },
];

const APPLICATIONS = [
  { id: 'app-1', campaign_id: 'camp-1', application_status: 'Selected', applied_at: '2026-10-03T10:00:00Z', anonymous_applicant_id: 'MIQ-111' },
  // Duplicate app-1 row to verify deduplication prevents double counting
  { id: 'app-1', campaign_id: 'camp-1', application_status: 'Selected', applied_at: '2026-10-03T10:00:00Z', anonymous_applicant_id: 'MIQ-111' },
  { id: 'app-2', campaign_id: 'camp-1', application_status: 'Interview Completed', applied_at: '2026-10-04T10:00:00Z', anonymous_applicant_id: 'MIQ-222' },
  { id: 'app-3', campaign_id: 'camp-1', application_status: 'Under Review', applied_at: '2026-10-05T10:00:00Z', anonymous_applicant_id: 'MIQ-333' },
  { id: 'app-4', campaign_id: 'camp-2', application_status: 'Applied', applied_at: '2026-11-05T10:00:00Z', anonymous_applicant_id: 'MIQ-444' },
  { id: 'app-foreign', campaign_id: 'camp-foreign', application_status: 'Selected', applied_at: '2026-11-05T10:00:00Z', anonymous_applicant_id: 'MIQ-999' },
];

const SUBMISSIONS = [
  { id: 'sub-1', application_id: 'app-1', submission_status: 'submitted' },
  { id: 'sub-2', application_id: 'app-2', submission_status: 'submitted' },
  { id: 'sub-3', application_id: 'app-3', submission_status: 'submitted' },
  { id: 'sub-4', application_id: 'app-4', submission_status: 'draft' },
];

const EVALUATIONS = [
  {
    id: 'eval-1',
    submission_id: 'sub-1',
    overall_score: 92,
    technical_score: 94,
    problem_solving_score: 90,
    completeness_score: 91,
    evaluation_status: 'completed',
    evaluation_report: {
      evaluation_mode: 'live_ai',
      matched_skills: ['TypeScript', 'PostgreSQL'],
      missing_skills: ['Redis'],
    },
  },
  {
    id: 'eval-2',
    submission_id: 'sub-2',
    overall_score: 78,
    technical_score: 80,
    problem_solving_score: 76,
    completeness_score: 77,
    evaluation_status: 'mock_completed',
    evaluation_report: {
      evaluation_mode: 'mock_demo',
      matched_skills: ['TypeScript', 'REST APIs'],
      missing_skills: ['Docker', 'Redis'],
    },
  },
  // Pending / incomplete evaluation should not pull down average scores
  {
    id: 'eval-3',
    submission_id: 'sub-3',
    overall_score: 0,
    technical_score: 0,
    problem_solving_score: 0,
    completeness_score: 0,
    evaluation_status: 'pending',
    evaluation_report: {},
  },
];

const SHORTLISTS = [
  { application_id: 'app-1', shortlist_status: 'locked' },
  { application_id: 'app-2', shortlist_status: 'locked' },
];

const INTERVIEWS = [
  { application_id: 'app-1', interview_status: 'completed' },
  { application_id: 'app-2', interview_status: 'completed' },
];

const INTERVIEW_FEEDBACK = [
  {
    application_id: 'app-1',
    technical_knowledge: 5,
    problem_solving: 5,
    role_specific_skills: 4,
    job_relevant_communication: 5,
    overall_assessment: 5,
    recommendation: 'strong_select',
  },
  {
    application_id: 'app-2',
    technical_knowledge: 4,
    problem_solving: 3,
    role_specific_skills: 4,
    job_relevant_communication: 4,
    overall_assessment: 4,
    recommendation: 'select',
  },
];

const DECISIONS = [
  { application_id: 'app-1', decision_status: 'Selected' },
  { application_id: 'app-2', decision_status: 'Waitlisted' },
];

const OFFERS = [
  { application_id: 'app-1', offer_status: 'Accepted' },
];

test('1. Analytics engine deduplicates applications, excludes foreign company data, and builds monotonic funnel', () => {
  const snap = computeCompanyAnalytics({
    company: COMPANY_A,
    campaigns: CAMPAIGNS,
    applications: APPLICATIONS,
    submissions: SUBMISSIONS,
    evaluations: EVALUATIONS,
    shortlists: SHORTLISTS,
    interviews: INTERVIEWS,
    interviewFeedback: INTERVIEW_FEEDBACK,
    decisions: DECISIONS,
    offers: OFFERS,
    nowIso: '2026-11-11T12:00:00Z',
  });

  assert.equal(snap.kpis.total_campaigns, 2);
  assert.equal(snap.kpis.active_campaigns, 1);
  assert.equal(snap.kpis.closed_campaigns, 1);
  assert.equal(snap.kpis.applications_received, 4); // deduplicated & excludes app-foreign
  assert.equal(snap.kpis.assignments_submitted, 3);
  assert.equal(snap.kpis.under_evaluation, 3);
  assert.equal(snap.kpis.candidates_shortlisted, 2);
  assert.equal(snap.kpis.interviews_completed, 2);
  assert.equal(snap.kpis.candidates_selected, 1);
  assert.equal(snap.kpis.waitlisted_count, 1);
  assert.equal(snap.kpis.offers_accepted, 1);

  assert.equal(snap.funnel[0].conversion_from_start_pct, 100);
  assert.equal(snap.funnel[1].conversion_from_start_pct, 75);
  assert.equal(snap.funnel[5].conversion_from_start_pct, 25);

  // Pending eval (eval-3 score=0) is excluded; avg of 92 and 78 = 85.0
  assert.equal(snap.candidate_insights.evaluated_count, 2);
  assert.equal(snap.candidate_insights.avg_overall_score, 85);
  assert.equal(snap.candidate_insights.live_evaluated_count, 1);
  assert.equal(snap.candidate_insights.mock_evaluated_count, 1);
  assert.equal(snap.candidate_insights.top_demonstrated_skills[0].skill, 'TypeScript');
  assert.equal(snap.candidate_insights.observed_skill_gaps[0].skill, 'Redis');
});

test('2 & 3. Campaign and date filters isolate subsets cleanly and handle missing evaluations honestly', () => {
  const camp2Snap = computeCompanyAnalytics({
    company: COMPANY_A,
    campaigns: CAMPAIGNS,
    applications: APPLICATIONS,
    submissions: SUBMISSIONS,
    evaluations: EVALUATIONS,
    filters: { campaignId: 'camp-2', startDate: '2026-11-01', endDate: '2026-11-30' },
    nowIso: '2026-11-11T12:00:00Z',
  });

  assert.equal(camp2Snap.filters.campaign_name, 'Frontend Engineer');
  assert.equal(camp2Snap.kpis.applications_received, 1);
  assert.equal(camp2Snap.kpis.assignments_submitted, 0);
  assert.equal(camp2Snap.candidate_insights.avg_overall_score, null);
  assert.equal(camp2Snap.campaign_performance[0].interview_completion_rate, null);
});

test('4. Empty database state returns zeroed counts and null averages without fabricated stats', () => {
  const emptySnap = computeCompanyAnalytics({
    company: COMPANY_A,
    campaigns: [],
    applications: [],
  });

  assert.equal(emptySnap.kpis.total_campaigns, 0);
  assert.equal(emptySnap.kpis.applications_received, 0);
  assert.equal(emptySnap.funnel[0].count, 0);
  assert.equal(emptySnap.funnel[0].conversion_from_start_pct, 0);
  assert.equal(emptySnap.candidate_insights.avg_overall_score, null);
  assert.equal(emptySnap.score_distribution.length, 5);
});

test('5. CSV & summary exports include filter context, escape formulas, and never leak anonymous IDs or PII', () => {
  const evilCompany = { id: 'comp-a', company_name: '=HYPERLINK("http://evil")' };
  const snap = computeCompanyAnalytics({
    company: evilCompany,
    campaigns: CAMPAIGNS,
    applications: APPLICATIONS,
    submissions: SUBMISSIONS,
    evaluations: EVALUATIONS,
    shortlists: SHORTLISTS,
    interviews: INTERVIEWS,
    interviewFeedback: INTERVIEW_FEEDBACK,
    decisions: DECISIONS,
    offers: OFFERS,
    filters: { campaignId: 'camp-1', startDate: '2026-10-01', endDate: '2026-10-31' },
  });

  assert.equal(sanitizeCsvCell('=CMD()'), `"'=CMD()"`);
  const csv = buildAnalyticsCsv(snap);
  assert.ok(csv.includes('Backend Engineer'));
  assert.ok(csv.includes('2026-10-01 to 2026-10-31'));
  assert.ok(!csv.includes('MIQ-111'));
  assert.ok(!csv.includes('MIQ-222'));

  const md = buildRecruitmentSummaryMarkdown(snap, '2026-12-18T10:00:00Z');
  assert.ok(md.includes('Backend Engineer'));
  assert.ok(md.includes('2026-10-01 to 2026-10-31'));
  assert.ok(!md.includes('MIQ-111'));
});

test('6. Company-level access restriction blocks cross-company campaign access', () => {
  assert.throws(
    () =>
      assertCompanyAnalyticsAccess({
        companyId: COMPANY_B.id,
        campaigns: CAMPAIGNS,
        selectedCampaignId: 'camp-1',
      }),
    /Not authorized/
  );
  assert.throws(
    () =>
      assertCompanyAnalyticsAccess({
        companyId: null,
        campaigns: CAMPAIGNS,
      }),
    /Company account required/
  );
});
