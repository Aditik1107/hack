export type EvaluationConfidence = 'low' | 'medium' | 'high';

export type EvaluationStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'mock_completed'
  | 'failed';

export type QuestionDifficulty = 'foundational' | 'medium' | 'advanced';

export type ResponseReviewStatus =
  | 'pending'
  | 'satisfactory'
  | 'partially_satisfactory'
  | 'needs_clarification';

export type FinalReviewStatus =
  | 'pending'
  | 'in_review'
  | 'verified'
  | 'needs_clarification'
  | 'ready_for_shortlist';

export interface EvaluationReportBody {
  evaluation_mode?: 'live_ai' | 'mock_demo';
  provider_status?: 'connected' | 'unconfigured_mock' | 'provider_error_fallback';
  model_used?: string;
  notice?: string;
  requirement_coverage?: number;
  matched_skills?: string[];
  missing_skills?: string[];
  strengths?: string[];
  areas_needing_clarification?: string[];
  evidence_items?: string[];
  score_explanations?: {
    overall?: string;
    technical?: string;
    problem_solving?: string;
    completeness?: string;
  };
  parsed_sources?: string[];
  extracted_files?: string[];
  attempt_count?: number;
  error_log?: string;
}

export interface AssignmentEvaluation {
  id: string;
  submission_id: string;
  overall_score: number;
  technical_score: number;
  problem_solving_score: number;
  completeness_score: number;
  evaluation_report: EvaluationReportBody;
  confidence: EvaluationConfidence;
  evaluation_status: EvaluationStatus;
  created_at: string;
  updated_at: string;
}

export interface PersonalizedQuestion {
  id: string;
  evaluation_id: string;
  question_order: number;
  category: string;
  question_text: string;
  competency: string;
  difficulty: QuestionDifficulty;
  evidence_reference: string;
  expected_answer_outline: string;
  created_at: string;
}

export interface CandidateQuestionResponse {
  id: string;
  question_id: string;
  response_text: string;
  reviewer_notes: string;
  ai_summary: string | null;
  review_status: ResponseReviewStatus;
  created_at: string;
  updated_at: string;
}

export interface ReviewerEvaluation {
  id: string;
  evaluation_id: string;
  reviewer_id: string;
  reviewer_score: number | null;
  reviewer_notes: string;
  final_review_status: FinalReviewStatus;
  created_at: string;
  updated_at: string;
}

export interface EvaluationBundle {
  evaluation: AssignmentEvaluation;
  questions: PersonalizedQuestion[];
  responses: CandidateQuestionResponse[];
  reviewerEval: ReviewerEvaluation | null;
}

export interface EvaluatorHealthStatus {
  reachable: boolean;
  providerConfigured: boolean;
  provider: string;
  model: string;
}
