import type { CampaignOAConfig, ContentAuthoringSource } from './assessment';

export type CampaignStatus = 'draft' | 'published' | 'closed';

export type JobType = 'Full-time' | 'Internship' | 'Part-time';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export type CampaignSkillCategory =
  | 'required_technical'
  | 'preferred_technical'
  | 'soft_skill';

export interface EvaluationParameter {
  name: string;
  weight: number;
  description?: string;
}

export interface HiringCampaign {
  id: string;
  company_id: string;
  company_name_snapshot: string;
  job_title: string;
  job_description: string;
  department: string;
  job_type: JobType;
  work_mode: WorkMode;
  job_location: string;
  vacancies: number;
  application_deadline: string | null;
  min_experience_years: number;
  education_requirement: string | null;
  max_shortlist_size: number;
  min_qualifying_score: number;
  require_technical_questions: boolean;
  allow_resubmission?: boolean;
  status: CampaignStatus;
  published_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CampaignSkill {
  id: string;
  campaign_id: string;
  skill_name: string;
  skill_category: CampaignSkillCategory;
  created_at: string;
}

export interface CampaignAssignment {
  id: string;
  campaign_id: string;
  assignment_source?: ContentAuthoringSource;
  assignment_title: string;
  instructions: string;
  submission_deadline: string | null;
  accepted_formats: string[];
  evaluation_rubric: string;
  reference_file_path: string | null;
  reference_file_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CampaignEvaluationCriteria {
  id: string;
  campaign_id: string;
  required_capabilities: string;
  problem_solving_expectations: string;
  project_requirements: string;
  evaluation_parameters: EvaluationParameter[];
  submission_format: string;
  internal_reviewer_notes: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyCampaignBundle {
  campaign: HiringCampaign;
  skills: CampaignSkill[];
  assignment: CampaignAssignment | null;
  evaluationCriteria: CampaignEvaluationCriteria | null;
  oaConfig?: CampaignOAConfig | null;
}

export interface PublishedOpportunity {
  campaign: HiringCampaign;
  skills: CampaignSkill[];
  assignment: CampaignAssignment | null;
}

export interface CampaignStats {
  total: number;
  published: number;
  draft: number;
  closed: number;
  totalVacanciesOpen: number;
}

export interface CampaignDraftInput {
  id?: string;
  // Step 1: Job Information
  job_title: string;
  job_description: string;
  department: string;
  job_type: JobType;
  work_mode: WorkMode;
  job_location: string;
  vacancies: number;
  application_deadline: string | null;
  // Step 2: Required Skills
  min_experience_years: number;
  education_requirement: string | null;
  required_technical_skills: string[];
  preferred_technical_skills: string[];
  soft_skills: string[];
  // Step 3: Candidate Evaluation Criteria
  required_capabilities: string;
  problem_solving_expectations: string;
  project_requirements: string;
  evaluation_parameters: EvaluationParameter[];
  submission_format: string;
  internal_reviewer_notes: string;
  // Step 4: Practical Assignment
  assignment_source: ContentAuthoringSource;
  assignment_title: string;
  instructions: string;
  submission_deadline: string | null;
  accepted_formats: string[];
  evaluation_rubric: string;
  reference_file_path: string | null;
  reference_file_name: string | null;
  // Step 5: Shortlisting
  max_shortlist_size: number;
  min_qualifying_score: number;
  require_technical_questions: boolean;
}

export interface AIJDAnalysisResult {
  isConfigured: boolean;
  sourceLabel: string;
  extractedRequiredSkills: string[];
  extractedPreferredSkills: string[];
  extractedSoftSkills: string[];
  missingInformation: string[];
  suggestedResponsibilities: string[];
  suggestedEvaluationCriteria: string[];
  biasOrVagueWarnings: string[];
  disclaimer: string;
}
