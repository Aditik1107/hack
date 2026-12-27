import type { ScoreBreakdown } from './ranking';

export type InterviewStatus =
  | 'pending_outreach'
  | 'contacted'
  | 'interview_requested'
  | 'scheduled'
  | 'completed'
  | 'offer_extended'
  | 'declined';

export interface RevealedSkill {
  skill_name: string;
  proficiency_level: string;
  years_of_experience: number | null;
}

export interface RevealedProject {
  project_title: string;
  description: string;
  technologies: string[];
  project_url: string | null;
  github_url: string | null;
}

export interface RevealedResume {
  storage_path: string;
  original_filename: string;
  file_size_bytes: number | null;
  uploaded_at: string;
}

export interface RevealedShortlistedCandidate {
  application_id: string;
  campaign_id: string;
  anonymous_applicant_id: string;
  applied_at: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  education_level: string;
  degree: string;
  specialization: string;
  college_name: string;
  graduation_year: number | null;
  experience_level: string;
  bio: string;
  ranking_position: number | null;
  overall_score: number | null;
  score_breakdown: ScoreBreakdown;
  interview_status: InterviewStatus;
  scheduled_at: string | null;
  interviewer_notes: string;
  applicant_availability_note: string;
  applicant_ready_for_interview: boolean;
  skills: RevealedSkill[];
  projects: RevealedProject[];
  resume: RevealedResume | null;
}

export interface ShortlistedCampaignRevealBundle {
  campaign: {
    id: string;
    job_title: string;
    department: string;
    status: string;
  };
  snapshot: {
    id: string;
    finalized_at: string;
    ranking_config_version: number;
  };
  candidates: RevealedShortlistedCandidate[];
}

export interface IdentityAccessLogItem {
  id: string;
  company_user_id: string;
  campaign_id: string;
  application_id: string;
  action:
    | 'list_revealed'
    | 'view_profile'
    | 'download_resume'
    | 'copy_contact'
    | 'update_interview_status';
  purpose: string;
  accessed_at: string;
}

export interface ApplicantShortlistedUpdate {
  application_id: string;
  campaign_id: string;
  anonymous_applicant_id: string;
  job_title: string;
  department: string;
  company_name: string;
  shortlisted_at: string | null;
  interview_status: InterviewStatus;
  scheduled_at: string | null;
  applicant_ready_for_interview: boolean;
  applicant_availability_note: string;
}

export const INTERVIEW_STATUS_LABELS: Record<InterviewStatus, string> = {
  pending_outreach: 'Pending Outreach',
  contacted: 'Contacted',
  interview_requested: 'Interview Requested',
  scheduled: 'Scheduled',
  completed: 'Interview Completed',
  offer_extended: 'Offer Extended',
  declined: 'Declined / Closed',
};
