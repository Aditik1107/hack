import type { FinalReviewStatus } from './evaluation';

export type RankingFactorKey =
  | 'assignment_score'
  | 'technical_skill_score'
  | 'problem_solving_score'
  | 'question_performance_score'
  | 'skill_match_score';

export type RankingEvaluationStatus =
  | 'pending'
  | 'provisional'
  | 'complete'
  | 'needs_review';

export type ShortlistStatus =
  | 'proposed'
  | 'approved'
  | 'rejected_from_shortlist'
  | 'locked';

export interface CampaignRankingConfig {
  id?: string;
  campaign_id: string;
  assignment_weight: number;
  technical_skill_weight: number;
  problem_solving_weight: number;
  question_performance_weight: number;
  skill_match_weight: number;
  minimum_qualifying_score: number;
  maximum_shortlist_size: number;
  require_evaluation_completion: boolean;
  tie_breaker_order: RankingFactorKey[];
  config_version: number;
  created_at?: string;
  updated_at?: string;
}

export interface ScoreBreakdown {
  assignment_score: number | null;
  technical_skill_score: number | null;
  problem_solving_score: number | null;
  question_performance_score: number | null;
  skill_match_score: number | null;
  weights: {
    assignment_weight: number;
    technical_skill_weight: number;
    problem_solving_weight: number;
    question_performance_weight: number;
    skill_match_weight: number;
  };
  evaluation_completeness: number;
  is_provisional: boolean;
  missing_components: string[];
  shortlist_eligible: boolean;
  question_stats?: {
    score: number | null;
    reviewedCount: number;
    totalCount: number;
    satisfactoryCount: number;
    partialCount: number;
    needsClarificationCount: number;
  };
  skill_match_details?: {
    matched: string[];
    missing: string[];
    total: number;
  };
  reviewer_feedback?: {
    reviewer_score: number | null;
    reviewer_notes: string;
    final_review_status: FinalReviewStatus;
  } | null;
  evidence_highlights?: string[];
  config_version: number;
  stale?: boolean;
}

export interface RankedCandidateItem {
  ranking_id: string;
  application_id: string;
  campaign_id: string;
  anonymous_applicant_id: string;
  application_status: string;
  overall_score: number | null;
  score_breakdown: ScoreBreakdown;
  ranking_position: number | null;
  evaluation_status: RankingEvaluationStatus;
  explanation: string;
  calculated_at: string;
  shortlist_status: ShortlistStatus | null;
  shortlist_approved_at: string | null;
  reviewer_confirmation_note: string;
}

export interface RankingAuditLogItem {
  id: string;
  campaign_id: string;
  triggered_by: string | null;
  trigger_reason: string;
  config_version: number;
  summary: Record<string, unknown>;
  created_at: string;
}

export type ShortlistSnapshotStatus =
  | 'draft_preview'
  | 'locked'
  | 'superseded'
  | 'reopened_admin';

export interface ShortlistSnapshot {
  id: string;
  campaign_id: string;
  ranking_config_version: number;
  shortlist_size: number;
  finalized_by: string;
  finalized_at: string;
  snapshot_data: {
    ranking_config_version?: number;
    maximum_shortlist_size?: number;
    minimum_qualifying_score?: number;
    selected_candidates?: Array<{
      application_id: string;
      anonymous_applicant_id: string;
      ranking_position: number | null;
      overall_score: number | null;
      eligibility_reason: string;
    }>;
    excluded_candidates?: Array<{
      anonymous_applicant_id: string;
      category: string;
      overall_score: number | null;
      reason: string;
    }>;
  };
  status: ShortlistSnapshotStatus;
  correction_reason: string;
  created_at: string;
}

export interface ShortlistAuditLogItem {
  id: string;
  campaign_id: string;
  action:
    | 'preview_generated'
    | 'candidate_flagged'
    | 'shortlist_approved'
    | 'shortlist_locked'
    | 'admin_correction_requested'
    | 'status_published';
  performed_by: string | null;
  reason: string;
  previous_state: Record<string, unknown>;
  new_state: Record<string, unknown>;
  created_at: string;
}

export const DEFAULT_RANKING_WEIGHTS: Omit<CampaignRankingConfig, 'campaign_id'> = {
  assignment_weight: 35,
  technical_skill_weight: 25,
  problem_solving_weight: 15,
  question_performance_weight: 15,
  skill_match_weight: 10,
  minimum_qualifying_score: 70,
  maximum_shortlist_size: 10,
  require_evaluation_completion: true,
  tie_breaker_order: [
    'assignment_score',
    'question_performance_score',
    'technical_skill_score',
    'problem_solving_score',
    'skill_match_score',
  ],
  config_version: 1,
};

export const TIE_BREAKER_LABELS: Record<RankingFactorKey, string> = {
  assignment_score: 'Assignment Performance',
  question_performance_score: 'Personalized Questions',
  technical_skill_score: 'Technical Skills Demonstrated',
  problem_solving_score: 'Problem-Solving Ability',
  skill_match_score: 'Campaign Skill Match',
};
