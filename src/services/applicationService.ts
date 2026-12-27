import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';
import type {
  ApplicantApplication,
  ApplicantApplicationBundle,
  ApplicationStatus,
  ApplicationStatusHistoryItem,
  AssignmentSubmission,
  CompanyBlindApplicationItem,
  IntegritySignals,
} from '@/types/application';
import type { CampaignAssignment, HiringCampaign } from '@/types/campaign';

export const SUBMISSIONS_BUCKET = 'assignment-submissions';
const MAX_SUBMISSION_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_SUBMISSION_EXTENSIONS = [
  '.pdf',
  '.zip',
  '.docx',
  '.txt',
  '.md',
  '.ipynb',
  '.sql',
  '.csv',
  '.json',
];

function mapAppError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Application & submission tables are not installed yet. Run supabase/migrations/004_meritiq_week3_applications.sql in Supabase SQL Editor.';
  }
  if (msg.includes('already applied') || error.code === '23505') {
    return 'You have already applied to this hiring campaign.';
  }
  if (msg.includes('locked')) {
    return 'This assignment has already been submitted and locked for blind evaluation.';
  }
  if (msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'You are not authorized to access or modify this application record.';
  }
  return error.message;
}

export function validateSubmissionFile(file: File): string | null {
  if (file.size > MAX_SUBMISSION_BYTES) {
    return 'Submission file must be 15 MB or smaller.';
  }
  const lower = file.name.toLowerCase();
  if (!ALLOWED_SUBMISSION_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'Unsupported file format. Allowed: PDF, ZIP, DOCX, TXT, MD, IPYNB, SQL, CSV, JSON.';
  }
  return null;
}

export async function applyToCampaign(campaignId: string): Promise<
  AuthServiceResponse<{
    application_id: string;
    campaign_id: string;
    anonymous_applicant_id: string;
    application_status: ApplicationStatus;
    applied_at: string;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('apply_to_campaign', {
    p_campaign_id: campaignId,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(error, 'Could not submit application.'),
    };
  }

  const row = data[0] as {
    application_id: string;
    campaign_id: string;
    anonymous_applicant_id: string;
    application_status: ApplicationStatus;
    applied_at: string;
  };

  return {
    ok: true,
    message: `Applied successfully! Anonymous Candidate ID: ${row.anonymous_applicant_id}`,
    data: row,
  };
}

export async function fetchApplicantApplications(): Promise<
  AuthServiceResponse<ApplicantApplicationBundle[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data: appsData, error: appsError } = await supabase
    .from('applications')
    .select('*')
    .order('applied_at', { ascending: false });

  if (appsError) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(appsError, 'Failed to load your applications.'),
    };
  }

  const apps = (appsData ?? []) as ApplicantApplication[];
  if (apps.length === 0) {
    return { ok: true, message: 'No applications yet.', data: [] };
  }

  const campaignIds = Array.from(new Set(apps.map((a) => a.campaign_id)));
  const applicationIds = apps.map((a) => a.id);

  const [campaignsRes, assignmentsRes, submissionsRes, historyRes] = await Promise.all([
    supabase.from('hiring_campaigns').select('*').in('id', campaignIds),
    supabase.from('campaign_assignments').select('*').in('campaign_id', campaignIds),
    supabase.from('assignment_submissions').select('*').in('application_id', applicationIds),
    supabase
      .from('application_status_history')
      .select('*')
      .in('application_id', applicationIds)
      .order('changed_at', { ascending: true }),
  ]);

  const campaigns = (campaignsRes.data ?? []) as HiringCampaign[];
  const assignments = (assignmentsRes.data ?? []) as CampaignAssignment[];
  const submissions = (submissionsRes.data ?? []) as AssignmentSubmission[];
  const historyRows = (historyRes.data ?? []) as ApplicationStatusHistoryItem[];

  const bundles: ApplicantApplicationBundle[] = [];
  for (const app of apps) {
    const campaign = campaigns.find((c) => c.id === app.campaign_id);
    if (!campaign) continue;
    bundles.push({
      application: app,
      campaign,
      assignment: assignments.find((a) => a.campaign_id === app.campaign_id) ?? null,
      submission: submissions.find((s) => s.application_id === app.id) ?? null,
      history: historyRows.filter((h) => h.application_id === app.id),
    });
  }

  return { ok: true, message: 'Applications loaded.', data: bundles };
}

export async function fetchApplicantApplicationDetail(
  applicationId: string
): Promise<AuthServiceResponse<ApplicantApplicationBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data: appData, error: appError } = await supabase
    .from('applications')
    .select('*')
    .eq('id', applicationId)
    .maybeSingle();

  if (appError || !appData) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(appError, 'Application record not found or access denied.'),
    };
  }

  const app = appData as ApplicantApplication;

  const [campRes, assignRes, subRes, histRes] = await Promise.all([
    supabase.from('hiring_campaigns').select('*').eq('id', app.campaign_id).single(),
    supabase
      .from('campaign_assignments')
      .select('*')
      .eq('campaign_id', app.campaign_id)
      .maybeSingle(),
    supabase
      .from('assignment_submissions')
      .select('*')
      .eq('application_id', app.id)
      .maybeSingle(),
    supabase
      .from('application_status_history')
      .select('*')
      .eq('application_id', app.id)
      .order('changed_at', { ascending: true }),
  ]);

  if (campRes.error || !campRes.data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(campRes.error, 'Could not load associated hiring campaign.'),
    };
  }

  return {
    ok: true,
    message: 'Assignment workspace loaded.',
    data: {
      application: app,
      campaign: campRes.data as HiringCampaign,
      assignment: (assignRes.data as CampaignAssignment | null) ?? null,
      submission: (subRes.data as AssignmentSubmission | null) ?? null,
      history: (histRes.data ?? []) as ApplicationStatusHistoryItem[],
    },
  };
}

export async function uploadSubmissionFile(
  applicationId: string,
  file: File
): Promise<AuthServiceResponse<{ storagePath: string; fileName: string; fileSizeBytes: number }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const validationError = validateSubmissionFile(file);
  if (validationError) {
    return { ok: false, code: 'validation_error', message: validationError };
  }

  // Strictly non-PII storage key: {application_id}/{timestamp}-{safeName}
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${applicationId}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from(SUBMISSIONS_BUCKET).upload(storagePath, file, {
    upsert: false,
    contentType: file.type || undefined,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(error, 'Failed to upload assignment file.'),
    };
  }

  return {
    ok: true,
    message: 'Submission file uploaded privately.',
    data: {
      storagePath,
      fileName: file.name,
      fileSizeBytes: file.size,
    },
  };
}

export async function getSubmissionFileUrl(
  storagePath: string
): Promise<AuthServiceResponse<string>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.storage
    .from(SUBMISSIONS_BUCKET)
    .createSignedUrl(storagePath, 300);

  if (error || !data?.signedUrl) {
    return {
      ok: false,
      code: 'auth_error',
      message: mapAppError(error, 'Could not generate signed file URL.'),
    };
  }

  return { ok: true, message: 'Signed file link ready.', data: data.signedUrl };
}

export async function deleteSubmissionFile(storagePath: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !storagePath) return;
  await supabase.storage.from(SUBMISSIONS_BUCKET).remove([storagePath]);
}

export async function saveSubmissionDraft(
  applicationId: string,
  payload: {
    submission_text: string;
    file_path: string | null;
    file_name: string | null;
    file_size_bytes: number | null;
    submission_url: string | null;
    integrity_signals: IntegritySignals;
  }
): Promise<AuthServiceResponse<AssignmentSubmission>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('assignment_submissions')
    .upsert(
      {
        application_id: applicationId,
        submission_text: payload.submission_text,
        file_path: payload.file_path,
        file_name: payload.file_name,
        file_size_bytes: payload.file_size_bytes,
        submission_url: payload.submission_url?.trim() || null,
        submission_status: 'draft',
        integrity_signals: payload.integrity_signals,
      },
      { onConflict: 'application_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(error, 'Failed to save assignment draft.'),
    };
  }

  return {
    ok: true,
    message: 'Assignment draft saved.',
    data: data as AssignmentSubmission,
  };
}

export async function submitAssignmentFinal(
  applicationId: string,
  payload: {
    submission_text: string;
    file_path: string | null;
    file_name: string | null;
    file_size_bytes: number | null;
    submission_url: string | null;
    integrity_signals: IntegritySignals;
  }
): Promise<
  AuthServiceResponse<{
    submission_id: string;
    application_id: string;
    submitted_at: string;
    application_status: ApplicationStatus;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('submit_assignment_final', {
    p_application_id: applicationId,
    p_submission_text: payload.submission_text,
    p_file_path: payload.file_path,
    p_file_name: payload.file_name,
    p_file_size_bytes: payload.file_size_bytes,
    p_submission_url: payload.submission_url?.trim() || null,
    p_integrity_signals: payload.integrity_signals,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(error, 'Could not finalize assignment submission.'),
    };
  }

  return {
    ok: true,
    message: 'Assignment submitted and locked for blind evaluation.',
    data: data[0] as {
      submission_id: string;
      application_id: string;
      submitted_at: string;
      application_status: ApplicationStatus;
    },
  };
}

export async function fetchCompanyBlindApplications(): Promise<
  AuthServiceResponse<CompanyBlindApplicationItem[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_company_blind_applications');
  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(error, 'Failed to load anonymous applicant submissions.'),
    };
  }

  return {
    ok: true,
    message: 'Anonymous submissions loaded.',
    data: (data ?? []) as CompanyBlindApplicationItem[],
  };
}

export async function updateCompanyApplicationStatus(
  applicationId: string,
  newStatus: Extract<ApplicationStatus, 'Under Review' | 'Shortlisted' | 'Not Selected' | 'Submitted'>
): Promise<AuthServiceResponse<ApplicationStatus>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('company_update_application_status', {
    p_application_id: applicationId,
    p_new_status: newStatus,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapAppError(error, 'Failed to update application status.'),
    };
  }

  return {
    ok: true,
    message: `Candidate status updated to ${newStatus}.`,
    data: (data as ApplicationStatus) ?? newStatus,
  };
}
