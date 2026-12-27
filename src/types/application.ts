import type { CampaignAssignment, HiringCampaign } from './campaign';

export type ApplicationStatus =
  | 'Applied'
  | 'Assignment Pending'
  | 'Assignment Submitted'
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Not Selected'
  | 'Not Shortlisted'
  | 'Awaiting Final Review'
  | 'Interview Scheduled'
  | 'Interview Completed'
  | 'Selected';

export type SubmissionStatus = 'draft' | 'submitted';

export interface IntegritySignals {
  tab_switches: number;
  submission_attempts: number;
  active_editing_seconds: number;
  session_started_at?: string;
  last_visibility_event_at?: string;
  disclosure_acknowledged: boolean;
}

export interface ApplicantApplication {
  id: string;
  campaign_id: string;
  applicant_id: string;
  anonymous_applicant_id: string;
  application_status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
}

export interface AssignmentSubmission {
  id: string;
  application_id: string;
  submission_text: string;
  file_path: string | null;
  file_name: string | null;
  file_size_bytes: number | null;
  submission_url: string | null;
  submission_status: SubmissionStatus;
  integrity_signals: IntegritySignals;
  submitted_at: string | null;
  updated_at: string;
}

export interface ApplicationStatusHistoryItem {
  id: string;
  application_id: string;
  previous_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  changed_at: string;
}

export interface ApplicantApplicationBundle {
  application: ApplicantApplication;
  campaign: HiringCampaign;
  assignment: CampaignAssignment | null;
  submission: AssignmentSubmission | null;
  history: ApplicationStatusHistoryItem[];
}

export interface CompanyBlindApplicationItem {
  application_id: string;
  campaign_id: string;
  job_title: string;
  department: string;
  anonymous_applicant_id: string;
  application_status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
  submission_id: string | null;
  submission_text: string;
  file_path: string | null;
  file_name: string | null;
  file_size_bytes: number | null;
  submission_url: string | null;
  submission_status: SubmissionStatus;
  integrity_signals: Partial<IntegritySignals>;
  submitted_at: string | null;
}

export type NotificationType =
  | 'application_submitted'
  | 'assignment_available'
  | 'deadline_reminder'
  | 'assignment_submitted'
  | 'status_changed';

export interface AppNotification {
  id: string;
  user_id: string;
  application_id: string | null;
  campaign_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
