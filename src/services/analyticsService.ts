import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { fetchCompanyBlindApplications } from '@/services/applicationService';
import { fetchCompanyCampaigns } from '@/services/campaignService';
import { fetchCompanyEvaluations } from '@/services/evaluationService';
import type {
  AnalyticsCampaignOption,
  CampaignPerformanceRow,
  CompanyAnalyticsSnapshot,
  DailyApplicationPoint,
  RecruitmentFunnelStage,
  SkillFrequencyItem,
} from '@/types/analytics';
import type { AuthServiceResponse } from '@/types/auth';

function isMissingRpcOrTableError(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function avgOrNull(values: number[]): number | null {
  const valid = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  return round1(valid.reduce((acc, n) => acc + n, 0) / valid.length);
}

/**
 * Fetches server-side aggregated, zero-PII company recruitment analytics.
 * If 011_meritiq_step20_analytics.sql has not been executed yet, safely falls back
 * to RLS-scoped company queries without fabricating any missing metrics.
 */
export async function fetchCompanyAnalyticsSnapshot(filters: {
  campaignId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
} = {}): Promise<AuthServiceResponse<CompanyAnalyticsSnapshot>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const campaignId = filters.campaignId?.trim() || null;
  const startDate = filters.startDate?.trim() || null;
  const endDate = filters.endDate?.trim() || null;

  const { data, error } = await supabase.rpc('get_company_analytics_snapshot', {
    p_campaign_id: campaignId,
    p_start_date: startDate,
    p_end_date: endDate,
  });

  if (!error && data) {
    return {
      ok: true,
      message: 'Company recruitment analytics loaded.',
      data: data as CompanyAnalyticsSnapshot,
    };
  }

  if (error && !isMissingRpcOrTableError(error)) {
    return {
      ok: false,
      code: 'network_error',
      message: error.message || 'Unable to load recruitment analytics.',
    };
  }

  // Fallback aggregation using existing RLS-protected company tables (strictly owned by caller)
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id;
  if (!userId) {
    return { ok: false, code: 'auth_error', message: 'Authentication required.' };
  }

  const { data: companyRow, error: compErr } = await supabase
    .from('companies')
    .select('id, company_name')
    .eq('user_id', userId)
    .maybeSingle();

  if (compErr || !companyRow) {
    return {
      ok: false,
      code: 'auth_error',
      message: compErr?.message || 'Company profile not found.',
    };
  }

  const [campRes, appsRes, evalRes] = await Promise.all([
    fetchCompanyCampaigns(companyRow.id),
    fetchCompanyBlindApplications(),
    fetchCompanyEvaluations(),
  ]);

  const rawCampaigns = campRes.ok && campRes.data ? campRes.data : [];
  if (campaignId && !rawCampaigns.some((c) => c.campaign.id === campaignId)) {
    return {
      ok: false,
      code: 'auth_error',
      message: 'Not authorized to view analytics for this campaign.',
    };
  }

  const ownedCampaignOptions: AnalyticsCampaignOption[] = rawCampaigns.map((c) => ({
    id: c.campaign.id,
    job_title: c.campaign.job_title,
    department: c.campaign.department,
    status: c.campaign.status,
    created_at: c.campaign.created_at,
    published_at: c.campaign.published_at ?? null,
    closed_at: c.campaign.closed_at ?? null,
  }));

  const scopedCampaigns = campaignId
    ? ownedCampaignOptions.filter((c) => c.id === campaignId)
    : ownedCampaignOptions;
  const scopedCampaignIds = new Set(scopedCampaigns.map((c) => c.id));
  const selectedCampaign = campaignId
    ? ownedCampaignOptions.find((c) => c.id === campaignId)
    : null;

  const blindApps = appsRes.ok && appsRes.data ? appsRes.data : [];
  const evalMap = evalRes.ok && evalRes.data ? evalRes.data : {};

  // Deduplicate by application_id and exclude any identity field
  const seenApps = new Set<string>();
  const scopedItems = blindApps.filter((item) => {
    const id = item.application_id;
    if (seenApps.has(id)) return false;
    if (!scopedCampaignIds.has(item.campaign_id)) return false;
    const day = item.applied_at.slice(0, 10);
    if (startDate && day < startDate) return false;
    if (endDate && day > endDate) return false;
    seenApps.add(id);
    return true;
  });

  const classified = scopedItems.map((item) => {
    const status = item.application_status as string;
    const ev = item.submission_id ? evalMap[item.submission_id]?.evaluation : null;
    const isSelected = status === 'Selected';
    const isWaitlisted = status === 'Waitlisted';
    const isNotSelected = status === 'Not Selected';
    const isInterviewCompleted = status === 'Interview Completed' || isSelected;
    const isShortlisted =
      ['Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Waitlisted'].includes(
        status
      ) || isInterviewCompleted;
    const isUnderEvaluation =
      Boolean(ev) ||
      ['Under Review', 'Not Shortlisted', 'Awaiting Final Review'].includes(status) ||
      isShortlisted;
    const rawSubmitted = item.submission_status === 'submitted';
    const isSubmitted = rawSubmitted || isUnderEvaluation;

    return {
      item,
      ev,
      rawSubmitted,
      isSubmitted,
      isUnderEvaluation,
      isShortlisted,
      isInterviewCompleted,
      isSelected,
      isWaitlisted,
      isNotSelected,
    };
  });

  const appsReceived = classified.length;
  const assignmentsSubmitted = classified.filter((c) => c.isSubmitted).length;
  const underEvaluation = classified.filter((c) => c.isUnderEvaluation).length;
  const shortlistedCount = classified.filter((c) => c.isShortlisted).length;
  const interviewsCompleted = classified.filter((c) => c.isInterviewCompleted).length;
  const selectedCount = classified.filter((c) => c.isSelected).length;
  const waitlistedCount = classified.filter((c) => c.isWaitlisted).length;
  const notSelectedCount = classified.filter((c) => c.isNotSelected).length;
  const pendingDecision = Math.max(shortlistedCount - (selectedCount + waitlistedCount), 0);

  const pct = (num: number, den: number) => (den > 0 ? round1((num / den) * 100) : 0);

  const funnel: RecruitmentFunnelStage[] = [
    {
      stage: 'Applications Received',
      count: appsReceived,
      conversion_from_start_pct: appsReceived > 0 ? 100 : 0,
      conversion_from_prev_pct: appsReceived > 0 ? 100 : 0,
    },
    {
      stage: 'Assignments Submitted',
      count: assignmentsSubmitted,
      conversion_from_start_pct: pct(assignmentsSubmitted, appsReceived),
      conversion_from_prev_pct: pct(assignmentsSubmitted, appsReceived),
    },
    {
      stage: 'Under Evaluation',
      count: underEvaluation,
      conversion_from_start_pct: pct(underEvaluation, appsReceived),
      conversion_from_prev_pct: pct(underEvaluation, assignmentsSubmitted),
    },
    {
      stage: 'Candidates Shortlisted',
      count: shortlistedCount,
      conversion_from_start_pct: pct(shortlistedCount, appsReceived),
      conversion_from_prev_pct: pct(shortlistedCount, underEvaluation),
    },
    {
      stage: 'Interviews Completed',
      count: interviewsCompleted,
      conversion_from_start_pct: pct(interviewsCompleted, appsReceived),
      conversion_from_prev_pct: pct(interviewsCompleted, shortlistedCount),
    },
    {
      stage: 'Selected Candidates',
      count: selectedCount,
      conversion_from_start_pct: pct(selectedCount, appsReceived),
      conversion_from_prev_pct: pct(selectedCount, interviewsCompleted),
    },
  ];

  const nowMs = Date.now();
  const campaignPerformance: CampaignPerformanceRow[] = scopedCampaigns.map((camp) => {
    const rows = classified.filter((c) => c.item.campaign_id === camp.id);
    const total = rows.length;
    const submitted = rows.filter((r) => r.rawSubmitted).length;
    const evals = rows
      .map((r) => r.ev)
      .filter((e): e is NonNullable<typeof e> => Boolean(e && (e.evaluation_status === 'completed' || e.evaluation_status === 'mock_completed')));
    const shortlisted = rows.filter((r) => r.isShortlisted).length;
    const intDone = rows.filter((r) => r.isInterviewCompleted).length;
    const selected = rows.filter((r) => r.isSelected).length;

    const startMs = new Date(camp.published_at || camp.created_at).getTime();
    const endMs = camp.closed_at ? new Date(camp.closed_at).getTime() : nowMs;
    const days = Math.max(0, round1((endMs - startMs) / 86400000));

    return {
      campaign_id: camp.id,
      job_title: camp.job_title,
      department: camp.department,
      status: camp.status,
      created_at: camp.created_at,
      published_at: camp.published_at,
      closed_at: camp.closed_at,
      applicants_count: total,
      submitted_count: submitted,
      application_completion_rate: pct(submitted, total),
      assignment_submission_rate: pct(submitted, total),
      average_assignment_score: avgOrNull(evals.map((e) => Number(e.overall_score))),
      evaluated_count: evals.length,
      shortlisted_count: shortlisted,
      shortlisting_rate: pct(shortlisted, total),
      interview_total_count: intDone,
      interview_completed_count: intDone,
      interview_completion_rate: intDone > 0 ? 100 : null,
      selected_count: selected,
      final_selection_rate: pct(selected, total),
      recruitment_days: days,
      recruitment_time_label:
        camp.status === 'closed'
          ? `Closed in ${days} days`
          : camp.status === 'published'
            ? `Active ${days} days`
            : 'Draft (not published)',
    };
  });

  const dailyMap = new Map<string, DailyApplicationPoint>();
  for (const r of classified) {
    const day = r.item.applied_at.slice(0, 10);
    const cur = dailyMap.get(day) ?? { date: day, count: 0, submitted_count: 0 };
    cur.count += 1;
    if (r.rawSubmitted) cur.submitted_count += 1;
    dailyMap.set(day, cur);
  }
  const applicationsOverTime = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const completedEvals = classified
    .map((c) => c.ev)
    .filter((e): e is NonNullable<typeof e> => Boolean(e && (e.evaluation_status === 'completed' || e.evaluation_status === 'mock_completed')));
  const mockEvaluatedCount = completedEvals.filter(
    (e) => e.evaluation_status === 'mock_completed' || e.evaluation_report?.evaluation_mode === 'mock_demo'
  ).length;

  const bands = [
    { band: '0-39', min: 0, max: 40, count: 0 },
    { band: '40-59', min: 40, max: 60, count: 0 },
    { band: '60-74', min: 60, max: 75, count: 0 },
    { band: '75-89', min: 75, max: 90, count: 0 },
    { band: '90-100', min: 90, max: 100.001, count: 0 },
  ];
  const matchedMap = new Map<string, number>();
  const gapMap = new Map<string, number>();

  for (const ev of completedEvals) {
    const score = Number(ev.overall_score);
    const bucket = bands.find((b) => score >= b.min && score < b.max);
    if (bucket) bucket.count += 1;
    for (const sk of ev.evaluation_report?.matched_skills ?? []) {
      const t = sk.trim();
      if (t) matchedMap.set(t, (matchedMap.get(t) ?? 0) + 1);
    }
    for (const gap of ev.evaluation_report?.missing_skills ?? []) {
      const t = gap.trim();
      if (t) gapMap.set(t, (gapMap.get(t) ?? 0) + 1);
    }
  }

  const toTopList = (m: Map<string, number>): SkillFrequencyItem[] =>
    [...m.entries()]
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
      .slice(0, 10);

  return {
    ok: true,
    message: 'Fallback client RLS analytics loaded.',
    data: {
      source: 'client_fallback_rls',
      partialTablesNotice:
        'Run supabase/migrations/011_meritiq_step20_analytics.sql (after 006–010) in Supabase SQL Editor for server-side SQL aggregation, interview rubric trends, and offer analytics.',
      company: {
        id: companyRow.id,
        company_name: companyRow.company_name || 'Organization',
      },
      filters: {
        campaign_id: campaignId,
        campaign_name: selectedCampaign?.job_title || 'All Campaigns',
        start_date: startDate,
        end_date: endDate,
      },
      campaigns: ownedCampaignOptions,
      kpis: {
        total_campaigns: scopedCampaigns.length,
        active_campaigns: scopedCampaigns.filter((c) => c.status === 'published').length,
        closed_campaigns: scopedCampaigns.filter((c) => c.status === 'closed').length,
        draft_campaigns: scopedCampaigns.filter((c) => c.status === 'draft').length,
        applications_received: appsReceived,
        assignments_submitted: assignmentsSubmitted,
        under_evaluation: underEvaluation,
        candidates_shortlisted: shortlistedCount,
        interviews_completed: interviewsCompleted,
        candidates_selected: selectedCount,
        waitlisted_count: waitlistedCount,
        not_selected_count: notSelectedCount,
        offers_drafted: 0,
        offers_sent: 0,
        offers_accepted: 0,
        offers_declined: 0,
        offers_expired: 0,
      },
      funnel,
      campaign_performance: campaignPerformance,
      applications_over_time: applicationsOverTime,
      score_distribution: bands.map(({ band, count }) => ({ band, count })),
      candidate_insights: {
        evaluated_count: completedEvals.length,
        mock_evaluated_count: mockEvaluatedCount,
        live_evaluated_count: completedEvals.length - mockEvaluatedCount,
        avg_overall_score: avgOrNull(completedEvals.map((e) => Number(e.overall_score))),
        avg_technical_score: avgOrNull(completedEvals.map((e) => Number(e.technical_score))),
        avg_problem_solving_score: avgOrNull(completedEvals.map((e) => Number(e.problem_solving_score))),
        avg_completeness_score: avgOrNull(completedEvals.map((e) => Number(e.completeness_score))),
        top_demonstrated_skills: toTopList(matchedMap),
        observed_skill_gaps: toTopList(gapMap),
        interview_trends: {
          feedback_count: 0,
          avg_technical_knowledge: null,
          avg_problem_solving: null,
          avg_role_specific_skills: null,
          avg_job_relevant_communication: null,
          avg_overall_assessment: null,
          recommendations: {
            strong_select: 0,
            select: 0,
            hold: 0,
            not_selected: 0,
          },
        },
      },
      decision_offer_breakdown: {
        decisions: {
          selected: selectedCount,
          waitlisted: waitlistedCount,
          not_selected: notSelectedCount,
          pending: pendingDecision,
        },
        offers: {
          drafted: 0,
          sent: 0,
          accepted: 0,
          declined: 0,
          expired: 0,
        },
      },
    },
  };
}
