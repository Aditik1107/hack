import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';
import type {
  ApplicantShortlistedUpdate,
  IdentityAccessLogItem,
  InterviewStatus,
  ShortlistedCampaignRevealBundle,
} from '@/types/identityReveal';

function mapRevealError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Week 5 identity reveal tables are not installed yet. Run supabase/migrations/008_meritiq_week5_identity_reveal.sql in Supabase SQL Editor.';
  }
  if (
    msg.includes('blocked') ||
    msg.includes('unauthorized') ||
    msg.includes('permission denied')
  ) {
    return error.message;
  }
  return error.message;
}

export async function fetchShortlistedCampaignReveal(
  campaignId: string
): Promise<AuthServiceResponse<ShortlistedCampaignRevealBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_shortlisted_campaign_candidates', {
    p_campaign_id: campaignId,
  });

  if (error || !data) {
    return {
      ok: false,
      code: 'auth_error',
      message: mapRevealError(
        error,
        'Identity reveal blocked: ensure shortlist is finalized and locked.'
      ),
    };
  }

  return {
    ok: true,
    message: 'Shortlisted candidate identities revealed.',
    data: data as ShortlistedCampaignRevealBundle,
  };
}

export async function recordIdentityRevealAction(params: {
  campaignId: string;
  applicationId: string;
  action: 'view_profile' | 'download_resume' | 'copy_contact';
  purpose?: string;
}): Promise<AuthServiceResponse<string>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('record_identity_access_action', {
    p_campaign_id: params.campaignId,
    p_application_id: params.applicationId,
    p_action: params.action,
    p_purpose: params.purpose ?? 'post_shortlist_interview_coordination',
  });

  if (error) {
    return {
      ok: false,
      code: 'auth_error',
      message: mapRevealError(error, 'Identity access action denied.'),
    };
  }

  return { ok: true, message: 'Access logged.', data: String(data ?? '') };
}

export async function getAuthorizedShortlistedResumeUrl(
  campaignId: string,
  applicationId: string,
  storagePath: string
): Promise<AuthServiceResponse<string>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const auditRes = await recordIdentityRevealAction({
    campaignId,
    applicationId,
    action: 'download_resume',
    purpose: 'Shortlisted candidate resume download',
  });
  if (!auditRes.ok) {
    return { ok: false, code: 'auth_error', message: auditRes.message };
  }

  // Short-lived authorized access (120 seconds) via private storage bucket
  const { data, error } = await supabase.storage
    .from('applicant-resumes')
    .createSignedUrl(storagePath, 120);

  if (error || !data?.signedUrl) {
    return {
      ok: false,
      code: 'auth_error',
      message: mapRevealError(error, 'Unauthorized or unavailable resume file.'),
    };
  }

  return { ok: true, message: 'Short-lived signed URL ready.', data: data.signedUrl };
}

export async function updateCompanyInterviewRecord(params: {
  campaignId: string;
  applicationId: string;
  interviewStatus: InterviewStatus;
  interviewerNotes: string;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('company_update_interview_record', {
    p_campaign_id: params.campaignId,
    p_application_id: params.applicationId,
    p_interview_status: params.interviewStatus,
    p_interviewer_notes: params.interviewerNotes,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRevealError(error, 'Failed to update interview status.'),
    };
  }

  return { ok: true, message: 'Interview status updated and applicant notified.' };
}

export async function fetchIdentityAccessLogs(
  campaignId: string
): Promise<AuthServiceResponse<IdentityAccessLogItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('identity_access_logs')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('accessed_at', { ascending: false })
    .limit(60);

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRevealError(error, 'Failed to fetch identity audit logs.'),
    };
  }

  return {
    ok: true,
    message: 'Identity audit logs loaded.',
    data: (data ?? []) as IdentityAccessLogItem[],
  };
}

export async function fetchApplicantShortlistedUpdates(): Promise<
  AuthServiceResponse<ApplicantShortlistedUpdate[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_applicant_shortlisted_updates');
  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRevealError(error, 'Failed to fetch shortlisted updates.'),
    };
  }

  return {
    ok: true,
    message: 'Shortlisted updates loaded.',
    data: (data ?? []) as ApplicantShortlistedUpdate[],
  };
}

export async function updateApplicantInterviewAvailability(
  applicationId: string,
  ready: boolean,
  availabilityNote: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('applicant_update_interview_availability', {
    p_application_id: applicationId,
    p_ready: ready,
    p_availability_note: availabilityNote,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapRevealError(error, 'Failed to save interview availability.'),
    };
  }

  return { ok: true, message: 'Interview availability updated for employer outreach.' };
}
