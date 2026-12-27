export interface AnalyticsCampaignOption {
  id: string;
  job_title: string;
  department: string;
  status: 'draft' | 'published' | 'closed';
  created_at: string;
  published_at: string | null;
  closed_at: string | null;
}

export interface AnalyticsKpis {
  total_campaigns: number;
  active_campaigns: number;
  closed_campaigns: number;
  draft_campaigns: number;
  applications_received: number;
  assignments_submitted: number;
  under_evaluation: number;
  candidates_shortlisted: number;
  interviews_completed: number;
  candidates_selected: number;
  waitlisted_count: number;
  not_selected_count: number;
  offers_drafted: number;
  offers_sent: number;
  offers_accepted: number;
  offers_declined: number;
  offers_expired: number;
}

export interface RecruitmentFunnelStage {
  stage: string;
  count: number;
  conversion_from_start_pct: number;
  conversion_from_prev_pct: number;
}

export interface CampaignPerformanceRow {
  campaign_id: string;
  job_title: string;
  department: string;
  status: 'draft' | 'published' | 'closed';
  created_at: string;
  published_at: string | null;
  closed_at: string | null;
  applicants_count: number;
  submitted_count: number;
  application_completion_rate: number;
  assignment_submission_rate: number;
  average_assignment_score: number | null;
  evaluated_count: number;
  shortlisted_count: number;
  shortlisting_rate: number;
  interview_total_count: number;
  interview_completed_count: number;
  interview_completion_rate: number | null;
  selected_count: number;
  final_selection_rate: number;
  recruitment_days: number;
  recruitment_time_label: string;
}

export interface DailyApplicationPoint {
  date: string;
  count: number;
  submitted_count: number;
}

export interface ScoreDistributionBucket {
  band: string;
  count: number;
}

export interface SkillFrequencyItem {
  skill: string;
  count: number;
}

export interface InterviewTrendsSummary {
  feedback_count: number;
  avg_technical_knowledge: number | null;
  avg_problem_solving: number | null;
  avg_role_specific_skills: number | null;
  avg_job_relevant_communication: number | null;
  avg_overall_assessment: number | null;
  recommendations: {
    strong_select: number;
    select: number;
    hold: number;
    not_selected: number;
  };
}

export interface CandidatePerformanceInsights {
  evaluated_count: number;
  mock_evaluated_count: number;
  live_evaluated_count: number;
  avg_overall_score: number | null;
  avg_technical_score: number | null;
  avg_problem_solving_score: number | null;
  avg_completeness_score: number | null;
  top_demonstrated_skills: SkillFrequencyItem[];
  observed_skill_gaps: SkillFrequencyItem[];
  interview_trends: InterviewTrendsSummary;
}

export interface DecisionOfferBreakdown {
  decisions: {
    selected: number;
    waitlisted: number;
    not_selected: number;
    pending: number;
  };
  offers: {
    drafted: number;
    sent: number;
    accepted: number;
    declined: number;
    expired: number;
  };
}

export interface CompanyAnalyticsSnapshot {
  source: 'rpc_server_aggregated' | 'client_fallback_rls';
  partialTablesNotice?: string | null;
  company: {
    id: string;
    company_name: string;
  };
  filters: {
    campaign_id: string | null;
    campaign_name: string;
    start_date: string | null;
    end_date: string | null;
  };
  campaigns: AnalyticsCampaignOption[];
  kpis: AnalyticsKpis;
  funnel: RecruitmentFunnelStage[];
  campaign_performance: CampaignPerformanceRow[];
  applications_over_time: DailyApplicationPoint[];
  score_distribution: ScoreDistributionBucket[];
  candidate_insights: CandidatePerformanceInsights;
  decision_offer_breakdown: DecisionOfferBreakdown;
}
