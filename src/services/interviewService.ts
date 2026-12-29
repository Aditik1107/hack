import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';
import type {
  ApplicantInterviewItem,
  CompanyInterviewItem,
  InterviewDeliveryMode,
  InterviewRecommendation,
  InterviewType,
} from '@/types/interview';

const INTERVIEW_MODE_DEFAULT_KEY = 'meritiq-interview-mode-default';
const INTERVIEW_MODE_MAP_KEY = 'meritiq-interview-mode-by-app';

export function getSavedDefaultInterviewMode(): InterviewDeliveryMode {
  try {
    const val = window.localStorage.getItem(INTERVIEW_MODE_DEFAULT_KEY);
    if (val === 'ai_interview' || val === 'meritiq_preferred' || val === 'manual_company') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'meritiq_preferred';
}

export function saveDefaultInterviewMode(mode: InterviewDeliveryMode): void {
  try {
    window.localStorage.setItem(INTERVIEW_MODE_DEFAULT_KEY, mode);
  } catch {
    // ignore
  }
}

export function getSavedInterviewModeMap(): Record<string, InterviewDeliveryMode> {
  try {
    const raw = window.localStorage.getItem(INTERVIEW_MODE_MAP_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, InterviewDeliveryMode>;
  } catch {
    return {};
  }
}

export async function persistInterviewDeliveryMode(
  applicationId: string,
  mode: InterviewDeliveryMode,
  interviewId?: string | null
): Promise<void> {
  try {
    const map = getSavedInterviewModeMap();
    map[applicationId] = mode;
    window.localStorage.setItem(INTERVIEW_MODE_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }

  if (isSupabaseConfigured && supabase) {
    try {
      if (interviewId) {
        await supabase
          .from('interview_records')
          .update({ interview_mode: mode })
          .eq('id', interviewId);
      } else {
        await supabase
          .from('interview_records')
          .update({ interview_mode: mode })
          .eq('application_id', applicationId);
      }
    } catch {
      // Non-blocking persistence fallback
    }
  }
}

function mapInterviewError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Week 5 Step 2 interview tables are not installed yet. Run supabase/migrations/009_meritiq_week5_interviews.sql in Supabase SQL Editor.';
  }
  return error.message;
}

export function buildUtcIsoFromDateTimeZone(
  dateStr: string,
  timeStr: string,
  timeZone: string
): string {
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss] = normalizedTime.split(':').map(Number);
  const utcGuess = Date.UTC(y, m - 1, d, hh, mm, ss);

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(new Date(utcGuess)).map((p) => [p.type, p.value])
  );

  const tzAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === '24' ? '00' : parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );

  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs).toISOString();
}

export async function fetchCompanyInterviews(): Promise<
  AuthServiceResponse<CompanyInterviewItem[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_company_interviews');
  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapInterviewError(error, 'Failed to load company interviews.'),
    };
  }

  return {
    ok: true,
    message: 'Company interviews loaded.',
    data: (data ?? []) as CompanyInterviewItem[],
  };
}

export async function scheduleCompanyInterview(input: {
  campaignId: string;
  applicationId: string;
  interviewDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  interviewType: InterviewType;
  meetingUrlOrLocation: string;
  interviewerName: string;
  interviewerEmail?: string;
  instructions?: string;
  interviewMode?: InterviewDeliveryMode;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  let scheduledAt: string;
  let scheduledEndAt: string;
  try {
    scheduledAt = buildUtcIsoFromDateTimeZone(
      input.interviewDate,
      input.startTime,
      input.timezone
    );
    scheduledEndAt = buildUtcIsoFromDateTimeZone(
      input.interviewDate,
      input.endTime,
      input.timezone
    );
  } catch {
    return { ok: false, code: 'validation_error', message: 'Invalid interview date, time, or timezone.' };
  }

  if (new Date(scheduledEndAt).getTime() <= new Date(scheduledAt).getTime()) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Interview end time must be strictly after start time.',
    };
  }

  const { error } = await supabase.rpc('schedule_company_interview', {
    p_campaign_id: input.campaignId,
    p_application_id: input.applicationId,
    p_interview_date: input.interviewDate,
    p_start_time: input.startTime,
    p_end_time: input.endTime,
    p_scheduled_at: scheduledAt,
    p_scheduled_end_at: scheduledEndAt,
    p_timezone: input.timezone,
    p_interview_type: input.interviewType,
    p_meeting_url_or_location: input.meetingUrlOrLocation.trim(),
    p_interviewer_name: input.interviewerName.trim(),
    p_interviewer_email: (input.interviewerEmail ?? '').trim(),
    p_instructions: (input.instructions ?? '').trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapInterviewError(error, 'Failed to schedule interview.'),
    };
  }

  if (input.interviewMode) {
    await persistInterviewDeliveryMode(input.applicationId, input.interviewMode);
  }

  return {
    ok: true,
    message: 'Interview scheduled and invitation sent to shortlisted candidate.',
  };
}

export async function cancelCompanyInterview(
  interviewId: string,
  reason: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('cancel_company_interview', {
    p_interview_id: interviewId,
    p_reason: reason.trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapInterviewError(error, 'Could not cancel interview.'),
    };
  }

  return { ok: true, message: 'Interview cancelled and candidate notified.' };
}

export async function submitInterviewFeedbackAndStage(input: {
  interviewId: string;
  technicalKnowledge: number;
  problemSolving: number;
  roleSpecificSkills: number;
  jobRelevantCommunication: number;
  overallAssessment: number;
  writtenFeedback: string;
  recommendation: InterviewRecommendation;
  nextApplicationStatus: 'Interview Completed' | 'Selected' | 'Not Selected';
  statusReason?: string;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('submit_interview_feedback_and_stage', {
    p_interview_id: input.interviewId,
    p_technical_knowledge: input.technicalKnowledge,
    p_problem_solving: input.problemSolving,
    p_role_specific_skills: input.roleSpecificSkills,
    p_job_relevant_communication: input.jobRelevantCommunication,
    p_overall_assessment: input.overallAssessment,
    p_written_feedback: input.writtenFeedback.trim(),
    p_recommendation: input.recommendation,
    p_next_application_status: input.nextApplicationStatus,
    p_status_reason: (input.statusReason ?? '').trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapInterviewError(error, 'Failed to submit interview feedback.'),
    };
  }

  return {
    ok: true,
    message: `Interview evaluation saved and recruitment stage updated to ${input.nextApplicationStatus}.`,
  };
}

export async function fetchApplicantInterviews(): Promise<
  AuthServiceResponse<ApplicantInterviewItem[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_applicant_interviews');
  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapInterviewError(error, 'Failed to load interview invitations.'),
    };
  }

  return {
    ok: true,
    message: 'Applicant interviews loaded.',
    data: (data ?? []) as ApplicantInterviewItem[],
  };
}

export async function applicantRespondToInterview(input: {
  interviewId: string;
  responseType: 'confirm' | 'reschedule_request' | 'decline';
  proposedDate?: string;
  proposedStartTime?: string;
  proposedEndTime?: string;
  timezone?: string;
  reason?: string;
}): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('applicant_respond_to_interview', {
    p_interview_id: input.interviewId,
    p_response_type: input.responseType,
    p_proposed_date: input.proposedDate || null,
    p_proposed_start_time: input.proposedStartTime || null,
    p_proposed_end_time: input.proposedEndTime || null,
    p_timezone: input.timezone || 'UTC',
    p_reason: (input.reason ?? '').trim(),
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapInterviewError(error, 'Could not submit interview response.'),
    };
  }

  const label =
    input.responseType === 'confirm'
      ? 'Interview attendance confirmed.'
      : input.responseType === 'reschedule_request'
        ? 'Reschedule request sent to the company.'
        : 'Interview invitation declined.';

  return { ok: true, message: label };
}
