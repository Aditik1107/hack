import type { ApplicationStatus } from './application';

export type InterviewType = 'Online' | 'In-person';

export type InterviewDeliveryMode =
  | 'ai_interview'
  | 'meritiq_preferred'
  | 'manual_company';

export const INTERVIEW_MODE_META: Record<
  InterviewDeliveryMode,
  { label: string; shortLabel: string; description: string }
> = {
  ai_interview: {
    label: 'AI Interview',
    shortLabel: 'AI Interview',
    description:
      'Structured blind-rubric AI technical Q&A grounded in candidate code & quiz probe areas.',
  },
  meritiq_preferred: {
    label: 'MeritIQ-Preferred Assessment',
    shortLabel: 'MeritIQ-Preferred',
    description:
      'Guided hybrid panel using MeritIQ line-level evidence packet, probe questions, and 1–5 rubric.',
  },
  manual_company: {
    label: 'Manual Company-Led',
    shortLabel: 'Manual Company-Led',
    description:
      'Standard recruiter/engineer-led video or on-site interview using your company workflow.',
  },
};

export type InterviewStageStatus =
  | 'pending_outreach'
  | 'pending_scheduling'
  | 'scheduled'
  | 'confirmed'
  | 'reschedule_requested'
  | 'completed'
  | 'cancelled'
  | 'declined'
  | 'contacted'
  | 'interview_requested'
  | 'offer_extended';

export type InterviewRecommendation =
  | 'strong_select'
  | 'select'
  | 'hold'
  | 'not_selected';

export interface InterviewRecordDetail {
  id: string;
  interview_status: InterviewStageStatus;
  interview_date: string | null;
  start_time: string | null;
  end_time: string | null;
  scheduled_at: string | null;
  scheduled_end_at: string | null;
  timezone: string;
  interview_type: InterviewType;
  meeting_url_or_location: string;
  interviewer_name: string;
  interviewer_email?: string;
  instructions: string;
  cancellation_reason: string;
  applicant_availability_note?: string;
  external_calendar_provider?: string | null;
  interview_mode?: InterviewDeliveryMode;
}

export interface InterviewFeedbackRecord {
  id: string;
  interview_id: string;
  technical_knowledge: number;
  problem_solving: number;
  role_specific_skills: number;
  job_relevant_communication: number;
  overall_assessment: number;
  written_feedback: string;
  recommendation: InterviewRecommendation;
  updated_at: string;
}

export interface InterviewAvailabilityResponse {
  id: string;
  interview_id: string;
  response_type: 'confirm' | 'reschedule_request' | 'decline';
  proposed_date: string | null;
  proposed_start_time: string | null;
  proposed_end_time: string | null;
  timezone: string;
  reason: string;
  created_at: string;
}

export interface CompanyInterviewItem {
  application_id: string;
  campaign_id: string;
  job_title: string;
  department: string;
  anonymous_applicant_id: string;
  application_status: ApplicationStatus;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string;
  interview: InterviewRecordDetail | null;
  feedback: InterviewFeedbackRecord | null;
  availability_responses: InterviewAvailabilityResponse[];
}

export interface ApplicantInterviewItem {
  application_id: string;
  campaign_id: string;
  anonymous_applicant_id: string;
  job_title: string;
  department: string;
  company_name: string;
  application_status: ApplicationStatus;
  applied_at: string;
  interview: InterviewRecordDetail | null;
  availability_responses: InterviewAvailabilityResponse[];
  status_history: Array<{
    id: string;
    previous_status: string | null;
    new_status: string;
    reason: string;
    changed_at: string;
  }>;
}

export const CALENDAR_INTEGRATION_STATUS = {
  googleCalendarConfigured: Boolean(import.meta.env.VITE_GOOGLE_CALENDAR_CONNECTED === 'true'),
  providerLabel: 'Google Calendar Integration Ready (Not Configured)',
};
