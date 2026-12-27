import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getEvaluatorEndpointUrl } from '@/services/evaluationService';
import type { AuthServiceResponse } from '@/types/auth';
import {
  DEFAULT_RANKING_WEIGHTS,
  type CampaignRankingConfig,
  type RankedCandidateItem,
  type RankingAuditLogItem,
  type ShortlistAuditLogItem,
  type ShortlistSnapshot,
} from '@/types/ranking';

function mapRankingError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Week 4 Step 2 ranking tables are not installed yet. Run supabase/migrations/006_meritiq_week4_rankings.sql in Supabase SQL Editor.';
  }
  if (msg.includes('chk_ranking_weights_sum_100')) {
    return 'Evaluation weights must add up to exactly 100%.';
  }
  if (msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'You are not authorized to access or modify rankings for this campaign.';
  }
  return error.message;
}

export function validateConfigWeightsClient(config: Pick<
  CampaignRankingConfig,
  | 'assignment_weight'
  | 'technical_skill_weight'
  | 'problem_solving_weight'
  | 'question_performance_weight'
  | 'skill_match_weight'
>): { valid: boolean; total: number; message?: string } {
  const total =
    Number(config.assignment_weight || 0) +
    Number(config.technical_skill_weight || 0) +
    Number(config.problem_solving_weight || 0) +
    Number(config.question_performance_weight || 0) +
    Number(config.skill_match_weight || 0);

  if (Math.round(total) !== 100) {
    return {
      valid: false,
      total: Math.round(total * 100) / 100,
      message: `Weights must sum to 100% (currently ${Math.round(total * 100) / 100}%).`,
    };
  }
  return { valid: true, total: 100 };
}

export async function fetchCampaignRankingConfig(
  campaignId: string,
  defaults?: { minScore?: number; maxShortlist?: number }
): Promise<AuthServiceResponse<CampaignRankingConfig>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('campaign_ranking_configs')
    .select('*')
    .eq('campaign_id', campaignId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to load campaign ranking configuration.'),
    };
  }

  if (!data) {
    return {
      ok: true,
      message: 'Using default ranking weights.',
      data: {
        ...DEFAULT_RANKING_WEIGHTS,
        campaign_id: campaignId,
        minimum_qualifying_score: defaults?.minScore ?? DEFAULT_RANKING_WEIGHTS.minimum_qualifying_score,
        maximum_shortlist_size: defaults?.maxShortlist ?? DEFAULT_RANKING_WEIGHTS.maximum_shortlist_size,
      },
    };
  }

  return {
    ok: true,
    message: 'Ranking config loaded.',
    data: data as CampaignRankingConfig,
  };
}

export async function saveCampaignRankingConfig(
  config: CampaignRankingConfig
): Promise<AuthServiceResponse<CampaignRankingConfig>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const check = validateConfigWeightsClient(config);
  if (!check.valid) {
    return { ok: false, code: 'validation_error', message: check.message! };
  }

  const { data, error } = await supabase
    .from('campaign_ranking_configs')
    .upsert(
      {
        campaign_id: config.campaign_id,
        assignment_weight: Number(config.assignment_weight),
        technical_skill_weight: Number(config.technical_skill_weight),
        problem_solving_weight: Number(config.problem_solving_weight),
        question_performance_weight: Number(config.question_performance_weight),
        skill_match_weight: Number(config.skill_match_weight),
        minimum_qualifying_score: Number(config.minimum_qualifying_score),
        maximum_shortlist_size: Math.round(Number(config.maximum_shortlist_size)),
        require_evaluation_completion: Boolean(config.require_evaluation_completion),
        tie_breaker_order: config.tie_breaker_order,
      },
      { onConflict: 'campaign_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to save ranking configuration.'),
    };
  }

  return {
    ok: true,
    message: `Ranking configuration saved (v${(data as CampaignRankingConfig).config_version}).`,
    data: data as CampaignRankingConfig,
  };
}

export async function triggerServerRecalculateRankings(
  campaignId: string,
  triggerReason = 'manual_recalculate'
): Promise<AuthServiceResponse<{ count: number }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const baseUrl = getEvaluatorEndpointUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message:
        'Trusted backend endpoint (VITE_AI_EVALUATOR_ENDPOINT) is not configured. Rankings must be calculated on the server.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return { ok: false, code: 'auth_error', message: 'Session expired. Please log in again.' };
  }

  try {
    const res = await fetch(`${baseUrl}/api/recalculate-rankings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ campaignId, triggerReason }),
    });

    const json = (await res.json()) as {
      ok?: boolean;
      error?: string;
      rankings?: unknown[];
    };

    if (!res.ok || !json.ok) {
      return {
        ok: false,
        code: 'network_error',
        message: json.error || `Server ranking engine returned HTTP ${res.status}.`,
      };
    }

    return {
      ok: true,
      message: `Recalculated rankings for ${json.rankings?.length ?? 0} candidate(s).`,
      data: { count: json.rankings?.length ?? 0 },
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: `Could not reach backend ranking service at ${baseUrl}. Run "npm run ai-server" in your workspace terminal.`,
    };
  }
}

export async function fetchRankedCandidates(
  campaignId: string
): Promise<AuthServiceResponse<RankedCandidateItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_company_ranked_candidates', {
    p_campaign_id: campaignId,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to load candidate rankings.'),
    };
  }

  return {
    ok: true,
    message: 'Ranked candidates loaded.',
    data: (data ?? []) as RankedCandidateItem[],
  };
}

export async function fetchRankingAuditLogs(
  campaignId: string
): Promise<AuthServiceResponse<RankingAuditLogItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('ranking_audit_logs')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to load ranking audit trail.'),
    };
  }

  return { ok: true, message: 'Audit logs loaded.', data: (data ?? []) as RankingAuditLogItem[] };
}

export async function markCandidateForAdditionalReview(
  applicationId: string,
  campaignId: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase
    .from('candidate_rankings')
    .update({ evaluation_status: 'needs_review' })
    .eq('application_id', applicationId)
    .eq('campaign_id', campaignId);

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to flag candidate for additional review.'),
    };
  }

  return { ok: true, message: 'Candidate marked for additional human review.' };
}

export async function finalizeBlindShortlist(
  campaignId: string,
  applicationIds: string[],
  confirmationNote: string,
  lockShortlist = false
): Promise<
  AuthServiceResponse<{ shortlisted_count: number; shortlist_status: string; approved_at: string }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('finalize_company_shortlist', {
    p_campaign_id: campaignId,
    p_application_ids: applicationIds,
    p_confirmation_note: confirmationNote,
    p_lock_shortlist: lockShortlist,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to finalize blind shortlist.'),
    };
  }

  const row = data[0] as {
    shortlisted_count: number;
    shortlist_status: string;
    approved_at: string;
  };

  return {
    ok: true,
    message: lockShortlist
      ? `Shortlist locked (${row.shortlisted_count} candidates). Shortlisted identities are ready for reveal.`
      : `Approved blind shortlist (${row.shortlisted_count} candidates).`,
    data: row,
  };
}

export async function fetchShortlistSnapshots(
  campaignId: string
): Promise<AuthServiceResponse<ShortlistSnapshot[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('shortlist_snapshots')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('finalized_at', { ascending: false });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(
        error,
        'Failed to load shortlist snapshots. Run 007_meritiq_week4_shortlist.sql in Supabase SQL Editor.'
      ),
    };
  }

  return { ok: true, message: 'Snapshots loaded.', data: (data ?? []) as ShortlistSnapshot[] };
}

export async function fetchShortlistAuditLogs(
  campaignId: string
): Promise<AuthServiceResponse<ShortlistAuditLogItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('shortlist_audit_logs')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to load shortlist audit log.'),
    };
  }

  return { ok: true, message: 'Audit logs loaded.', data: (data ?? []) as ShortlistAuditLogItem[] };
}

export async function lockCampaignShortlist(
  campaignId: string,
  selectedIds: string[],
  confirmationNote: string,
  snapshotData: Record<string, unknown>
): Promise<
  AuthServiceResponse<{
    snapshot_id: string;
    shortlist_size: number;
    ranking_config_version: number;
    finalized_at: string;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('lock_campaign_shortlist', {
    p_campaign_id: campaignId,
    p_selected_application_ids: selectedIds,
    p_confirmation_note: confirmationNote,
    p_snapshot_data: snapshotData,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Could not lock blind shortlist.'),
    };
  }

  const row = data[0] as {
    snapshot_id: string;
    shortlist_size: number;
    ranking_config_version: number;
    finalized_at: string;
  };

  return {
    ok: true,
    message: `Blind shortlist locked (${row.shortlist_size} candidates, Config v${row.ranking_config_version}). Applicants notified without identity reveal.`,
    data: row,
  };
}

export async function adminReopenLockedShortlist(
  campaignId: string,
  correctionReason: string
): Promise<AuthServiceResponse<string>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('admin_correct_locked_shortlist', {
    p_campaign_id: campaignId,
    p_correction_reason: correctionReason,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRankingError(error, 'Failed to process administrative shortlist correction.'),
    };
  }

  return {
    ok: true,
    message: 'Locked shortlist reopened for administrative correction and logged.',
    data: String(data ?? ''),
  };
}

export async function logShortlistAuditEvent(
  campaignId: string,
  action: ShortlistAuditLogItem['action'],
  reason: string,
  previousState: Record<string, unknown> = {},
  newState: Record<string, unknown> = {}
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.rpc('log_shortlist_audit_event', {
    p_campaign_id: campaignId,
    p_action: action,
    p_reason: reason,
    p_previous_state: previousState,
    p_new_state: newState,
  });
}
