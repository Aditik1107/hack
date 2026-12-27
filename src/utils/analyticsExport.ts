import type { CompanyAnalyticsSnapshot } from '@/types/analytics';

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes RFC-4180 cells safely.
 */
export function sanitizeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

function formatDateRangeLabel(snapshot: CompanyAnalyticsSnapshot): string {
  const { start_date, end_date } = snapshot.filters;
  if (!start_date && !end_date) return 'All Dates';
  return `${start_date || 'Beginning'} to ${end_date || 'Present'}`;
}

export function buildAnalyticsCsv(snapshot: CompanyAnalyticsSnapshot): string {
  const lines: string[] = [];
  const pushRow = (cols: Array<string | number | null | undefined>) =>
    lines.push(cols.map(sanitizeCsvCell).join(','));

  const dateRangeLabel = formatDateRangeLabel(snapshot);

  pushRow(['MeritIQ Blind Recruitment Analytics Export']);
  pushRow(['Company', snapshot.company.company_name]);
  pushRow(['Campaign Scope', snapshot.filters.campaign_name]);
  pushRow(['Date Range', dateRangeLabel]);
  pushRow(['Data Source', snapshot.source]);
  pushRow([]);

  pushRow(['Recruitment Funnel Stage', 'Candidate Count', 'Conversion From Start (%)', 'Step Conversion (%)']);
  for (const stage of snapshot.funnel) {
    pushRow([
      stage.stage,
      stage.count,
      `${stage.conversion_from_start_pct}%`,
      `${stage.conversion_from_prev_pct}%`,
    ]);
  }
  pushRow([]);

  pushRow([
    'Campaign Title',
    'Department',
    'Status',
    'Applicants',
    'Application Completion Rate (%)',
    'Assignment Submission Rate (%)',
    'Avg Assignment Score',
    'Shortlisted',
    'Shortlisting Rate (%)',
    'Interviews Completed',
    'Interview Completion Rate (%)',
    'Selected',
    'Final Selection Rate (%)',
    'Recruitment Time',
  ]);
  for (const cp of snapshot.campaign_performance) {
    pushRow([
      cp.job_title,
      cp.department || 'General',
      cp.status,
      cp.applicants_count,
      `${cp.application_completion_rate}%`,
      `${cp.assignment_submission_rate}%`,
      cp.average_assignment_score ?? 'N/A',
      cp.shortlisted_count,
      `${cp.shortlisting_rate}%`,
      cp.interview_completed_count,
      cp.interview_completion_rate !== null ? `${cp.interview_completion_rate}%` : 'N/A',
      cp.selected_count,
      `${cp.final_selection_rate}%`,
      cp.recruitment_time_label,
    ]);
  }
  pushRow([]);

  pushRow(['Evaluation Score Band', 'Evaluated Submissions']);
  for (const b of snapshot.score_distribution) {
    pushRow([b.band, b.count]);
  }
  pushRow([]);

  pushRow(['Top Demonstrated Skills (Aggregate)', 'Occurrences']);
  for (const sk of snapshot.candidate_insights.top_demonstrated_skills) {
    pushRow([sk.skill, sk.count]);
  }
  pushRow([]);

  pushRow(['Observed Skill Gaps (Aggregate)', 'Occurrences']);
  for (const gap of snapshot.candidate_insights.observed_skill_gaps) {
    pushRow([gap.skill, gap.count]);
  }

  return lines.join('\r\n');
}

export function buildRecruitmentSummaryMarkdown(
  snapshot: CompanyAnalyticsSnapshot,
  generatedAt = new Date().toISOString()
): string {
  const dateRangeLabel = formatDateRangeLabel(snapshot);
  const { kpis, candidate_insights: ci } = snapshot;

  const lines: string[] = [
    '# MeritIQ Recruitment Summary Report',
    '',
    `- **Company**: ${snapshot.company.company_name}`,
    `- **Campaign Filter**: ${snapshot.filters.campaign_name}`,
    `- **Date Range**: ${dateRangeLabel}`,
    `- **Generated At**: ${generatedAt}`,
    '- **Privacy Guarantee**: Aggregate evidence only; zero applicant PII or anonymous IDs included.',
    '',
    '## Key Metrics',
    `- Total Campaigns: ${kpis.total_campaigns} (Active: ${kpis.active_campaigns}, Closed: ${kpis.closed_campaigns}, Draft: ${kpis.draft_campaigns})`,
    `- Applications Received: ${kpis.applications_received}`,
    `- Assignments Submitted: ${kpis.assignments_submitted}`,
    `- Under Evaluation: ${kpis.under_evaluation}`,
    `- Candidates Shortlisted: ${kpis.candidates_shortlisted}`,
    `- Interviews Completed: ${kpis.interviews_completed}`,
    `- Candidates Selected: ${kpis.candidates_selected} (Waitlisted: ${kpis.waitlisted_count}, Not Selected: ${kpis.not_selected_count})`,
    `- Offers: Accepted=${kpis.offers_accepted}, Declined=${kpis.offers_declined}, Sent=${kpis.offers_sent}, Drafted=${kpis.offers_drafted}, Expired=${kpis.offers_expired}`,
    '',
    '## Recruitment Funnel',
    ...snapshot.funnel.map(
      (f) =>
        `- **${f.stage}**: ${f.count} (${f.conversion_from_start_pct}% of applicants | ${f.conversion_from_prev_pct}% step conversion)`
    ),
    '',
    '## Candidate Performance Averages',
    `- Evaluated Assignments: ${ci.evaluated_count} (Live AI: ${ci.live_evaluated_count}, Mock/Demo: ${ci.mock_evaluated_count})`,
    `- Average Overall Score: ${ci.avg_overall_score ?? 'N/A'}`,
    `- Average Technical Score: ${ci.avg_technical_score ?? 'N/A'}`,
    `- Average Problem-Solving Score: ${ci.avg_problem_solving_score ?? 'N/A'}`,
    `- Average Completeness Score: ${ci.avg_completeness_score ?? 'N/A'}`,
  ];

  if (ci.top_demonstrated_skills.length > 0) {
    lines.push(
      '',
      '## Top Demonstrated Skills',
      ...ci.top_demonstrated_skills.map((s) => `- ${s.skill}: ${s.count}`)
    );
  }

  if (ci.observed_skill_gaps.length > 0) {
    lines.push(
      '',
      '## Observed Skill Gaps',
      ...ci.observed_skill_gaps.map((g) => `- ${g.skill}: ${g.count}`)
    );
  }

  if (ci.mock_evaluated_count > 0) {
    lines.push(
      '',
      `> Note: ${ci.mock_evaluated_count} evaluation(s) were generated in Mock/Demo AI mode without an external LLM provider.`
    );
  }

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
