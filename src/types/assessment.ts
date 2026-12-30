export type ContentAuthoringSource = 'company_provided' | 'meritiq_generated';

export type OATestMode = 'coding' | 'mcq' | 'hybrid';

export type ProctoringLevel = 'standard' | 'strict';

export type AssessmentStage = 'post_assignment_quiz' | 'coding_oa' | 'post_oa_quiz';

export type AssessmentSessionStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'auto_submitted_timeout'
  | 'flagged_auto_submitted';

export type ProctorEventSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type ProctorEventType =
  | 'fullscreen_exit'
  | 'tab_switch'
  | 'window_blur'
  | 'copy_paste_blocked'
  | 'paste_spike'
  | 'devtools_attempt'
  | 'context_menu_blocked'
  | 'webcam_no_face'
  | 'webcam_multi_face'
  | 'webcam_gaze_away'
  | 'webcam_camera_off'
  | 'webcam_gadget_detected'
  | 'audio_speech_detected'
  | 'mic_muted_or_off'
  | 'frame_freeze_spoof'
  | 'concurrent_tab'
  | 'session_started'
  | 'session_resumed'
  | 'session_submitted'
  | 'max_violations_auto_submit';

export type SupportedCodingLanguage = 'javascript' | 'typescript' | 'python';

export interface CodingTestCase {
  input: string;
  expected_output: string;
  explanation?: string;
}

export interface CodingProblem {
  id: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  function_name: string;
  prompt: string;
  constraints: string;
  language_options: SupportedCodingLanguage[];
  starter_code: Record<SupportedCodingLanguage, string>;
  visible_test_cases: CodingTestCase[];
  hidden_test_cases?: CodingTestCase[];
  hidden_test_case_count?: number;
  max_points: number;
  time_limit_ms?: number;
}

export interface OAMcqQuestion {
  id: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question_text: string;
  options: string[];
  correct_option_index?: number;
  explanation?: string;
  points: number;
}

export interface OpenVerificationQuestion {
  id: string;
  topic: string;
  difficulty: 'foundational' | 'medium' | 'advanced';
  question_text: string;
  context_hint?: string;
  expected_keywords?: string[];
  expected_answer_outline?: string;
  points: number;
}

export type RichQuizQuestionType =
  | 'mcq'
  | 'multi_select'
  | 'code_trace'
  | 'bug_spotter'
  | 'ordering'
  | 'tradeoff_matrix'
  | 'short_answer';

export type QuizMixPreset = 'fh4_30_40_30' | 'adaptive_6type';

export interface RichQuizQuestion {
  id: string;
  type: RichQuizQuestionType;
  topic: string;
  signal_dimension:
    | 'architecture'
    | 'debugging'
    | 'complexity'
    | 'security'
    | 'sequencing'
    | 'tradeoffs';
  difficulty: 'foundational' | 'medium' | 'advanced';
  prompt: string;
  context_hint?: string;
  points: number;
  // For mcq & multi_select
  options?: string[];
  correct_option_index?: number;
  correct_option_indices?: number[];
  // For code_trace & bug_spotter
  code_snippet?: string;
  code_language?: string;
  expected_output?: string;
  buggy_line?: number;
  // For ordering
  steps?: string[];
  correct_order?: string[];
  // For tradeoff_matrix (structured 3-field engineering extractor)
  matrix_fields?: Array<{ key: string; label: string; placeholder: string }>;
  expected_keywords?: string[];
  explanation?: string;
}

export interface RichQuizAnswerValue {
  selected_index?: number;
  selected_indices?: number[];
  trace_output?: string;
  selected_line?: number;
  fix_explanation?: string;
  ordered_steps?: string[];
  matrix_values?: Record<string, string>;
  short_answer_text?: string;
}

export interface ExtractedQuizIntelligence {
  overall_signal_score: number;
  dimensions: Record<string, { earned: number; possible: number; pct: number }>;
  strengths: string[];
  probe_areas: string[];
  extracted_claims: Array<{ topic: string; type: RichQuizQuestionType; summary: string }>;
}

export interface CampaignOAConfig {
  id?: string;
  campaign_id: string;
  enabled: boolean;
  oa_source: ContentAuthoringSource;
  oa_title: string;
  oa_instructions: string;
  oa_mode: OATestMode;
  duration_minutes: number;
  passing_score: number;
  proctoring_level: ProctoringLevel;
  require_webcam: boolean;
  require_fullscreen: boolean;
  max_violations: number;
  auto_submit_on_max_violations: boolean;
  require_post_assignment_quiz: boolean;
  post_assignment_quiz_duration_minutes: number;
  require_post_oa_quiz: boolean;
  post_oa_quiz_duration_minutes: number;
  two_stage_gate_enabled?: boolean;
  quiz_mix_preset?: QuizMixPreset;
  coding_problems: CodingProblem[];
  mcq_questions: OAMcqQuestion[];
  created_at?: string;
  updated_at?: string;
}

export interface CampaignAssessmentSummary {
  campaign_id: string;
  assignment_source: ContentAuthoringSource;
  enabled: boolean;
  oa_source: ContentAuthoringSource;
  oa_title: string;
  oa_mode: OATestMode;
  duration_minutes: number;
  passing_score: number;
  proctoring_level: ProctoringLevel;
  require_webcam: boolean;
  require_fullscreen: boolean;
  max_violations: number;
  auto_submit_on_max_violations: boolean;
  require_post_assignment_quiz: boolean;
  post_assignment_quiz_duration_minutes: number;
  require_post_oa_quiz: boolean;
  post_oa_quiz_duration_minutes: number;
  two_stage_gate_enabled?: boolean;
  quiz_mix_preset?: QuizMixPreset;
  coding_problem_count: number;
  mcq_count: number;
}

export interface ProctorSummary {
  tab_switches: number;
  fullscreen_exits: number;
  blur_events: number;
  copy_paste_blocks: number;
  devtools_attempts: number;
  webcam_anomalies: number;
  concurrent_tab_flags: number;
}

export interface CandidateCodeSubmission {
  language: SupportedCodingLanguage;
  source: string;
  visible_passed?: number;
  visible_total?: number;
}

export interface CandidateAssessmentAnswers {
  mcq?: Record<string, number>;
  open?: Record<string, string>;
  rich?: Record<string, RichQuizAnswerValue>;
  code?: Record<string, CandidateCodeSubmission>;
}

export interface AssessmentSnapshotPayload {
  title: string;
  instructions: string;
  oa_mode?: OATestMode;
  oa_source?: ContentAuthoringSource;
  coding_problems: CodingProblem[];
  mcq_questions: OAMcqQuestion[];
  open_questions: OpenVerificationQuestion[];
  rich_questions?: RichQuizQuestion[];
}

export interface AssessmentSessionSummary {
  id: string;
  application_id: string;
  campaign_id: string;
  stage: AssessmentStage;
  status: AssessmentSessionStatus;
  duration_minutes: number;
  started_at: string | null;
  expires_at: string | null;
  submitted_at: string | null;
  auto_score: number | null;
  coding_score: number | null;
  mcq_score: number | null;
  proctor_trust_score: number;
  violation_count: number;
  proctor_summary: Partial<ProctorSummary>;
  grading_breakdown?: Record<string, unknown>;
  oa_unlocked?: boolean;
  oa_unlocked_at?: string | null;
}

export interface ApplicationOAUnlockState {
  application_id: string;
  oa_unlocked: boolean;
  oa_unlocked_at: string | null;
  oa_unlock_note: string;
}

export interface CompanyOAUnlockQueueItem {
  application_id: string;
  campaign_id: string;
  job_title: string;
  anonymous_applicant_id: string;
  application_status: string;
  assignment_submitted: boolean;
  post_assignment_quiz_status: AssessmentSessionStatus | null;
  post_assignment_quiz_score: number | null;
  oa_unlocked: boolean;
  oa_unlocked_at: string | null;
  oa_unlock_note: string;
  coding_oa_status: AssessmentSessionStatus | null;
  coding_oa_score: number | null;
  post_oa_quiz_status: AssessmentSessionStatus | null;
  post_oa_quiz_score: number | null;
}

export interface ActiveAssessmentSession {
  session_id: string;
  stage: AssessmentStage;
  status: AssessmentSessionStatus;
  locked: boolean;
  session_nonce?: string;
  duration_minutes?: number;
  server_now: string;
  started_at: string | null;
  expires_at: string | null;
  submitted_at?: string | null;
  auto_score?: number | null;
  coding_score?: number | null;
  mcq_score?: number | null;
  proctor_trust_score: number;
  violation_count: number;
  proctor_summary: Partial<ProctorSummary>;
  grading_breakdown?: Record<string, unknown>;
  candidate_answers?: CandidateAssessmentAnswers;
  questions?: AssessmentSnapshotPayload;
  anonymous_applicant_id: string;
  job_title: string;
  company_name: string;
  oa_unlocked?: boolean;
  oa_unlocked_at?: string | null;
  policy: {
    enabled: boolean;
    oa_source: ContentAuthoringSource;
    oa_title: string;
    oa_mode: OATestMode;
    proctoring_level: ProctoringLevel;
    require_webcam: boolean;
    require_fullscreen: boolean;
    max_violations: number;
    auto_submit_on_max_violations: boolean;
    require_post_assignment_quiz: boolean;
    require_post_oa_quiz: boolean;
    two_stage_gate_enabled?: boolean;
    quiz_mix_preset?: QuizMixPreset;
  };
}

export interface ProctorAuditEventItem {
  id: string;
  event_type: string;
  severity: ProctorEventSeverity;
  details: Record<string, unknown>;
  event_hash: string;
  created_at: string;
}

export interface CompanyAssessmentReportItem {
  session_id: string;
  application_id: string;
  campaign_id: string;
  job_title: string;
  anonymous_applicant_id: string;
  stage: AssessmentStage;
  status: AssessmentSessionStatus;
  started_at: string | null;
  submitted_at: string | null;
  updated_at: string;
  auto_score: number | null;
  coding_score: number | null;
  mcq_score: number | null;
  proctor_trust_score: number;
  violation_count: number;
  proctor_summary: Partial<ProctorSummary>;
  grading_breakdown: Record<string, unknown>;
  candidate_answers: CandidateAssessmentAnswers;
  questions_snapshot: AssessmentSnapshotPayload;
  oa_source: ContentAuthoringSource;
  assignment_source: ContentAuthoringSource;
  proctor_events: ProctorAuditEventItem[];
}

export interface CodeTestCaseRunResult {
  index: number;
  input: string;
  expected_output: string;
  actual_output: string;
  passed: boolean;
  runtime_ms: number;
  error?: string;
}

export interface CodeRunSummary {
  language: SupportedCodingLanguage;
  executable: boolean;
  passed: number;
  total: number;
  results: CodeTestCaseRunResult[];
  notice?: string;
}
