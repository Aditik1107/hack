import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';
import type {
  ActiveAssessmentSession,
  ApplicationOAUnlockState,
  AssessmentSessionSummary,
  AssessmentSnapshotPayload,
  AssessmentStage,
  CampaignAssessmentSummary,
  CampaignOAConfig,
  CandidateAssessmentAnswers,
  CompanyAssessmentReportItem,
  CompanyOAUnlockQueueItem,
  ProctorEventSeverity,
  ProctorEventType,
} from '@/types/assessment';

function mapAssessmentError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Assessment & OA tables are not installed yet. Apply migration 015 in Supabase.';
  }
  if (msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'You are not authorized to access this assessment record.';
  }
  return error.message;
}

export async function fetchCampaignOAConfig(
  campaignId: string
): Promise<AuthServiceResponse<CampaignOAConfig | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('campaign_oa_configs')
    .select('*')
    .eq('campaign_id', campaignId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to load Coding / OA configuration.'),
    };
  }

  return {
    ok: true,
    message: 'OA configuration loaded.',
    data: (data as CampaignOAConfig | null) ?? null,
  };
}

export async function saveCampaignOAConfig(
  config: CampaignOAConfig
): Promise<AuthServiceResponse<CampaignOAConfig>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const payload = {
    campaign_id: config.campaign_id,
    enabled: Boolean(config.enabled),
    oa_source: config.oa_source,
    oa_title: config.oa_title.trim(),
    oa_instructions: config.oa_instructions.trim(),
    oa_mode: config.oa_mode,
    duration_minutes: Math.max(10, Math.min(240, Math.round(Number(config.duration_minutes) || 60))),
    passing_score: Math.max(0, Math.min(100, Number(config.passing_score) || 65)),
    proctoring_level: config.proctoring_level,
    require_webcam: Boolean(config.require_webcam),
    require_fullscreen: Boolean(config.require_fullscreen),
    max_violations: Math.max(1, Math.min(50, Math.round(Number(config.max_violations) || 5))),
    auto_submit_on_max_violations: Boolean(config.auto_submit_on_max_violations),
    require_post_assignment_quiz: Boolean(config.require_post_assignment_quiz),
    post_assignment_quiz_duration_minutes: Math.max(
      5,
      Math.min(90, Math.round(Number(config.post_assignment_quiz_duration_minutes) || 15))
    ),
    require_post_oa_quiz: Boolean(config.require_post_oa_quiz),
    post_oa_quiz_duration_minutes: Math.max(
      5,
      Math.min(90, Math.round(Number(config.post_oa_quiz_duration_minutes) || 15))
    ),
    two_stage_gate_enabled: config.two_stage_gate_enabled ?? true,
    quiz_mix_preset: config.quiz_mix_preset ?? 'fh4_30_40_30',
    coding_problems: config.coding_problems ?? [],
    mcq_questions: config.mcq_questions ?? [],
  };

  const { data, error } = await supabase
    .from('campaign_oa_configs')
    .upsert(payload, { onConflict: 'campaign_id' })
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to save Coding / OA configuration.'),
    };
  }

  return {
    ok: true,
    message: 'Coding / OA configuration saved.',
    data: data as CampaignOAConfig,
  };
}

export async function fetchCampaignAssessmentSummaries(
  campaignIds: string[]
): Promise<AuthServiceResponse<Record<string, CampaignAssessmentSummary>>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }
  if (campaignIds.length === 0) {
    return { ok: true, message: 'Empty campaign list.', data: {} };
  }

  const { data, error } = await supabase.rpc('get_campaign_assessment_summary', {
    p_campaign_ids: campaignIds,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Could not load campaign assessment summaries.'),
    };
  }

  const map: Record<string, CampaignAssessmentSummary> = {};
  const list = Array.isArray(data) ? (data as CampaignAssessmentSummary[]) : [];
  for (const item of list) {
    map[item.campaign_id] = item;
  }

  return { ok: true, message: 'Assessment summaries loaded.', data: map };
}

export async function fetchApplicantAssessmentOverview(
  applicationIds: string[]
): Promise<AuthServiceResponse<AssessmentSessionSummary[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }
  if (applicationIds.length === 0) {
    return { ok: true, message: 'No applications.', data: [] };
  }

  const { data, error } = await supabase.rpc('get_applicant_assessment_overview', {
    p_application_ids: applicationIds,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to load assessment progress.'),
    };
  }

  return {
    ok: true,
    message: 'Assessment progress loaded.',
    data: Array.isArray(data) ? (data as AssessmentSessionSummary[]) : [],
  };
}

export async function startOrResumeAssessmentSession(
  applicationId: string,
  stage: AssessmentStage,
  generatedSnapshot?: AssessmentSnapshotPayload
): Promise<AuthServiceResponse<ActiveAssessmentSession>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('start_or_resume_assessment_session', {
    p_application_id: applicationId,
    p_stage: stage,
    p_generated_snapshot: generatedSnapshot ?? null,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Could not start or resume assessment session.'),
    };
  }

  return {
    ok: true,
    message: 'Assessment session ready.',
    data: data as ActiveAssessmentSession,
  };
}

export async function saveAssessmentProgress(
  sessionId: string,
  sessionNonce: string,
  answers: CandidateAssessmentAnswers
): Promise<AuthServiceResponse<{ saved_at: string; server_now: string; expires_at: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('save_assessment_progress', {
    p_session_id: sessionId,
    p_session_nonce: sessionNonce,
    p_candidate_answers: answers,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Auto-save failed.'),
    };
  }

  return {
    ok: true,
    message: 'Progress synced.',
    data: data as { saved_at: string; server_now: string; expires_at: string },
  };
}

export async function recordProctorEvent(
  sessionId: string,
  sessionNonce: string,
  eventType: ProctorEventType,
  severity: ProctorEventSeverity,
  details: Record<string, unknown> = {}
): Promise<
  AuthServiceResponse<{
    violation_count: number;
    proctor_trust_score: number;
    max_violations: number;
    should_auto_submit: boolean;
    locked: boolean;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('record_proctor_event', {
    p_session_id: sessionId,
    p_session_nonce: sessionNonce,
    p_event_type: eventType,
    p_severity: severity,
    p_details: details,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Could not log proctoring event.'),
    };
  }

  return {
    ok: true,
    message: 'Proctor event logged.',
    data: data as {
      violation_count: number;
      proctor_trust_score: number;
      max_violations: number;
      should_auto_submit: boolean;
      locked: boolean;
    },
  };
}

export async function submitAssessmentSession(
  sessionId: string,
  sessionNonce: string,
  answers: CandidateAssessmentAnswers,
  reason: 'candidate_submit' | 'timeout' | 'max_violations' = 'candidate_submit',
  codeEvalResults: Record<string, { passed: number; total: number }> = {}
): Promise<
  AuthServiceResponse<{
    session_id: string;
    stage: AssessmentStage;
    status: string;
    auto_score: number;
    coding_score: number | null;
    mcq_score: number | null;
    proctor_trust_score: number;
    violation_count: number;
    submitted_at: string;
    grading_breakdown: Record<string, unknown>;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('submit_assessment_session', {
    p_session_id: sessionId,
    p_session_nonce: sessionNonce,
    p_candidate_answers: answers,
    p_submission_reason: reason,
    p_code_eval_results: codeEvalResults,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to submit assessment.'),
    };
  }

  return {
    ok: true,
    message: 'Assessment submitted and graded securely.',
    data: data as {
      session_id: string;
      stage: AssessmentStage;
      status: string;
      auto_score: number;
      coding_score: number | null;
      mcq_score: number | null;
      proctor_trust_score: number;
      violation_count: number;
      submitted_at: string;
      grading_breakdown: Record<string, unknown>;
    },
  };
}

export async function fetchCompanyAssessmentReports(
  campaignId?: string
): Promise<AuthServiceResponse<CompanyAssessmentReportItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_company_assessment_reports', {
    p_campaign_id: campaignId ?? null,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to load Coding / OA & Quiz reports.'),
    };
  }

  return {
    ok: true,
    message: 'Assessment reports loaded.',
    data: Array.isArray(data) ? (data as CompanyAssessmentReportItem[]) : [],
  };
}

export async function fetchApplicantOAUnlockStates(
  applicationIds: string[]
): Promise<AuthServiceResponse<Record<string, ApplicationOAUnlockState>>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }
  if (applicationIds.length === 0) {
    return { ok: true, message: 'No applications.', data: {} };
  }

  const { data, error } = await supabase.rpc('get_applicant_oa_unlock_states', {
    p_application_ids: applicationIds,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to check OA unlock status.'),
    };
  }

  const map: Record<string, ApplicationOAUnlockState> = {};
  const list = Array.isArray(data) ? (data as ApplicationOAUnlockState[]) : [];
  for (const row of list) {
    map[row.application_id] = row;
  }
  return { ok: true, message: 'OA unlock states loaded.', data: map };
}

export async function fetchCompanyOAUnlockQueue(): Promise<
  AuthServiceResponse<CompanyOAUnlockQueueItem[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_company_oa_unlock_queue');
  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Failed to load OA unlock queue.'),
    };
  }

  return {
    ok: true,
    message: 'OA unlock queue loaded.',
    data: Array.isArray(data) ? (data as CompanyOAUnlockQueueItem[]) : [],
  };
}

export async function unlockCandidateOA(
  applicationId: string,
  note = ''
): Promise<
  AuthServiceResponse<{
    application_id: string;
    anonymous_applicant_id: string;
    oa_unlocked: boolean;
    oa_unlocked_at: string;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('unlock_candidate_oa', {
    p_application_id: applicationId,
    p_note: note,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAssessmentError(error, 'Could not unlock Coding / OA Test.'),
    };
  }

  return {
    ok: true,
    message: 'Coding / OA Test unlocked and applicant notified.',
    data: data as {
      application_id: string;
      anonymous_applicant_id: string;
      oa_unlocked: boolean;
      oa_unlocked_at: string;
    },
  };
}
