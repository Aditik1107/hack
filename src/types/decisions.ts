import type { ApplicationStatus } from './application';
import type { InterviewRecommendation } from './interview';
import type { ScoreBreakdown } from './ranking';

export type FinalDecisionStatus = 'Selected' | 'Waitlisted' | 'Not Selected';

export type OfferStatus =
  | 'Offer Drafted'
  | 'Offer Sent'
  | 'Accepted'
  | 'Declined'
  | 'Expired';

export interface HiringDecisionRecord {
  id: string;
  decision_status: FinalDecisionStatus;
  decision_reason: string;
  applicant_feedback: string;
  reviewer_notes: string;
  decided_by: string;
  decided_at: string;
}

export interface OfferRecord {
  id: string;
  offer_status: OfferStatus;
  offer_summary: string;
  next_steps_instructions: string;
  response_note: string;
  expires_at: string | null;
  sent_at: string | null;
  responded_at: string | null;
}

export interface CompanyDecisionCandidate {
  application_id: string;
  anonymous_applicant_id: string;
  application_status: ApplicationStatus;
  ranking_position: number | null;
  overall_score: number | null;
  score_breakdown: ScoreBreakdown;
  ranking_explanation: string;
  assignment_evaluation: {
    overall_score: number;
    technical_score: number;
    problem_solving_score: number;
    completeness_score: number;
    evaluation_status: string;
    strengths: string[];
    areas_needing_clarification: string[];
  } | null;
  interview: {
    id: string;
    interview_status: string;
    interview_date: string | null;
    interview_type: string;
    interviewer_name: string;
  } | null;
  interview_feedback: {
    technical_knowledge: number;
    problem_solving: number;
    role_specific_skills: number;
    job_relevant_communication: number;
    overall_assessment: number;
    written_feedback: string;
    recommendation: InterviewRecommendation;
  } | null;
  decision: HiringDecisionRecord | null;
  offer: OfferRecord | null;
}

export interface CampaignClosureLog {
  id: string;
  campaign_id: string;
  closed_by: string;
  closure_note: string;
  summary_snapshot: {
    total_applications?: number;
    shortlisted_count?: number;
    selected_count?: number;
    waitlisted_count?: number;
    not_selected_count?: number;
    offers_sent_count?: number;
    offers_accepted_count?: number;
  };
  status: 'closed' | 'reopened_admin';
  closed_at: string;
}

export interface DecisionAuditLog {
  id: string;
  campaign_id: string;
  application_id: string | null;
  action: 'decision_recorded' | 'offer_updated' | 'campaign_closed' | 'controlled_correction';
  performed_by: string;
  reason: string;
  previous_state: Record<string, unknown>;
  new_state: Record<string, unknown>;
  created_at: string;
}

export interface CompanyDecisionWorkspaceBundle {
  campaign: {
    id: string;
    job_title: string;
    department: string;
    status: 'draft' | 'published' | 'closed';
    vacancies: number;
    closed_at: string | null;
    shortlist_locked: boolean;
    total_applications: number;
  };
  shortlisted_candidates: CompanyDecisionCandidate[];
  closure_logs: CampaignClosureLog[];
  audit_logs: DecisionAuditLog[];
}

export interface ApplicantResultBundle {
  application_id: string;
  campaign_id: string;
  anonymous_applicant_id: string;
  job_title: string;
  department: string;
  company_name: string;
  campaign_status: string;
  application_status: ApplicationStatus;
  applied_at: string;
  decision: {
    decision_status: FinalDecisionStatus;
    decision_reason: string;
    applicant_feedback: string;
    decided_at: string;
  } | null;
  offer: OfferRecord | null;
  interview: {
    interview_status: string;
    interview_date: string | null;
    start_time: string | null;
    timezone: string;
    interview_type: string;
  } | null;
  status_history: Array<{
    id: string;
    previous_status: string | null;
    new_status: string;
    reason: string;
    changed_at: string;
  }>;
}
