import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';
import type {
  ApplicantResultBundle,
  CompanyDecisionWorkspaceBundle,
  FinalDecisionStatus,
  OfferStatus,
} from '@/types/decisions';

function mapDecisionError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Step 19 decision & closure tables are not installed yet. Run supabase/migrations/010_meritiq_step19_decisions_closure.sql in Supabase SQL Editor.';
  }
  return error.message;
}

export async function fetchCompanyDecisionWorkspace(
  campaignId: string
): Promise<AuthServiceResponse<CompanyDecisionWorkspaceBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_company_decision_workspace', {
    p_campaign_id: campaignId,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapDecisionError(error, 'Could not load final decision workspace.'),
    };
  }

  return {
    ok: true,
    message: 'Decision workspace loaded.',
    data: data as CompanyDecisionWorkspaceBundle,
  };
}

export async function recordCompanyFinalDecision(input: {
  campaignId: string;
  applicationId: string;
  decisionStatus: FinalDecisionStatus;
  decisionReason: string;
  applicantFeedback: string;
  reviewerNotes: string;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('record_company_final_decision', {
    p_campaign_id: input.campaignId,
    p_application_id: input.applicationId,
    p_decision_status: input.decisionStatus,
    p_decision_reason: input.decisionReason.trim(),
    p_applicant_feedback: input.applicantFeedback.trim(),
    p_reviewer_notes: input.reviewerNotes.trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapDecisionError(error, 'Failed to record final decision.'),
    };
  }

  return {
    ok: true,
    message: `Final decision (${input.decisionStatus}) recorded and applicant notified.`,
  };
}

export async function correctClosedCampaignDecision(input: {
  campaignId: string;
  applicationId: string;
  decisionStatus: FinalDecisionStatus;
  decisionReason: string;
  applicantFeedback: string;
  reviewerNotes: string;
  correctionReason: string;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('correct_closed_campaign_decision', {
    p_campaign_id: input.campaignId,
    p_application_id: input.applicationId,
    p_decision_status: input.decisionStatus,
    p_decision_reason: input.decisionReason.trim(),
    p_applicant_feedback: input.applicantFeedback.trim(),
    p_reviewer_notes: input.reviewerNotes.trim(),
    p_correction_reason: input.correctionReason.trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapDecisionError(error, 'Controlled decision correction failed.'),
    };
  }

  return {
    ok: true,
    message: 'Post-closure decision correction recorded and audited.',
  };
}

export async function upsertCompanyOffer(input: {
  campaignId: string;
  applicationId: string;
  offerStatus: Extract<OfferStatus, 'Offer Drafted' | 'Offer Sent' | 'Expired'>;
  offerSummary: string;
  nextStepsInstructions: string;
  expiresAt?: string | null;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('upsert_company_offer', {
    p_campaign_id: input.campaignId,
    p_application_id: input.applicationId,
    p_offer_status: input.offerStatus,
    p_offer_summary: input.offerSummary.trim(),
    p_next_steps_instructions: input.nextStepsInstructions.trim(),
    p_expires_at: input.expiresAt?.trim() ? input.expiresAt.trim() : null,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapDecisionError(error, 'Failed to save offer record.'),
    };
  }

  return {
    ok: true,
    message: `Offer status updated to ${input.offerStatus}.`,
  };
}

export async function closeRecruitmentCampaign(
  campaignId: string,
  closureNote: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('close_recruitment_campaign', {
    p_campaign_id: campaignId,
    p_closure_note: closureNote.trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapDecisionError(error, 'Failed to close campaign.'),
    };
  }

  return {
    ok: true,
    message: 'Hiring campaign closed and recruitment summary snapshot archived.',
  };
}

export async function fetchApplicantApplicationResult(
  applicationId: string
): Promise<AuthServiceResponse<ApplicantResultBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_applicant_application_result', {
    p_application_id: applicationId,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'auth_error',
      message: mapDecisionError(error, 'Unable to load recruitment result.'),
    };
  }

  return {
    ok: true,
    message: 'Application result loaded.',
    data: data as ApplicantResultBundle,
  };
}

export async function applicantRespondToOffer(input: {
  applicationId: string;
  response: 'Accepted' | 'Declined';
  responseNote?: string;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('applicant_respond_to_offer', {
    p_application_id: input.applicationId,
    p_offer_response: input.response,
    p_response_note: (input.responseNote ?? '').trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapDecisionError(error, 'Could not submit offer response.'),
    };
  }

  return {
    ok: true,
    message:
      input.response === 'Accepted'
        ? 'Offer accepted! The hiring team has been notified.'
        : 'Offer declined and recorded.',
  };
}
