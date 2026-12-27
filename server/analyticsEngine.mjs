/**
 * MeritIQ — Step 20 Pure Recruitment Analytics Engine & Safe Export Formatters
 * Shared specification tested by Node test runner and mirrored by PostgreSQL RPC.
 * Never outputs applicant PII, applicant_id, or anonymous_applicant_id.
 */

function round1(value) {
  return Math.round(value * 10) / 10;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function avgOrNull(values) {
  const nums = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (nums.length === 0) return null;
  const sum = nums.reduce((acc, cur) => acc + cur, 0);
  return round1(sum / nums.length);
}

function avg2OrNull(values) {
  const nums = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (nums.length === 0) return null;
  const sum = nums.reduce((acc, cur) => acc + cur, 0);
  return round2(sum / nums.length);
}

function parseIsoDay(isoString) {
  if (!isoString) return null;
  const d = String(isoString).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
}

export function assertCompanyAnalyticsAccess({ companyId, campaigns, selectedCampaignId }) {
  if (!companyId) {
    throw new Error('Company account required to view recruitment analytics.');
  }
  if (selectedCampaignId) {
    const found = (campaigns ?? []).find((c) => c.id === selectedCampaignId);
    if (!found || found.company_id !== companyId) {
      const err = new Error('Not authorized to view analytics for this campaign.');
      err.statusCode = 403;
      throw err;
    }
  }
}

export function computeCompanyAnalytics({
  company,
  campaigns = [],
  applications = [],
  submissions = [],
  evaluations = [],
  shortlists = [],
  interviews = [],
  interviewFeedback = [],
  decisions = [],
  offers = [],
  filters = {},
  nowIso = new Date().toISOString(),
}) {
  const companyId = company?.id ?? null;
  const campaignId = filters.campaignId || null;
  const startDate = filters.startDate || null;
  const endDate = filters.endDate || null;

  assertCompanyAnalyticsAccess({
    companyId,
    campaigns,
    selectedCampaignId: campaignId,
  });

  const ownedCampaigns = campaigns.filter((c) => c.company_id === companyId);
  const scopedCampaigns = campaignId
    ? ownedCampaigns.filter((c) => c.id === campaignId)
    : ownedCampaigns;
  const scopedCampaignIds = new Set(scopedCampaigns.map((c) => c.id));

  const selectedCampaign = campaignId
    ? ownedCampaigns.find((c) => c.id === campaignId)
    : null;

  // Deduplicate applications by application_id within company + campaign + date filters
  const seenAppIds = new Set();
  const scopedApps = [];
  for (const app of applications) {
    if (!app?.id || seenAppIds.has(app.id)) continue;
    if (!scopedCampaignIds.has(app.campaign_id)) continue;
    const appliedDay = parseIsoDay(app.applied_at);
    if (startDate && (!appliedDay || appliedDay < startDate)) continue;
    if (endDate && (!appliedDay || appliedDay > endDate)) continue;
    seenAppIds.add(app.id);
    scopedApps.push(app);
  }
  const scopedAppIds = new Set(scopedApps.map((a) => a.id));

  // Index auxiliary tables strictly by application_id / submission_id
  const submissionByApp = new Map();
  for (const sub of submissions) {
    if (sub?.application_id && scopedAppIds.has(sub.application_id)) {
      submissionByApp.set(sub.application_id, sub);
    }
  }

  const evalBySubmission = new Map();
  for (const ev of evaluations) {
    if (ev?.submission_id) {
      evalBySubmission.set(ev.submission_id, ev);
    }
  }

  const shortlistByApp = new Map();
  for (const sl of shortlists) {
    if (sl?.application_id && scopedAppIds.has(sl.application_id)) {
      shortlistByApp.set(sl.application_id, sl);
    }
  }

  const interviewsByApp = new Map();
  for (const iv of interviews) {
    if (iv?.application_id && scopedAppIds.has(iv.application_id)) {
      const list = interviewsByApp.get(iv.application_id) ?? [];
      list.push(iv);
      interviewsByApp.set(iv.application_id, list);
    }
  }

  const feedbackByApp = new Map();
  for (const fb of interviewFeedback) {
    if (fb?.application_id && scopedAppIds.has(fb.application_id)) {
      const list = feedbackByApp.get(fb.application_id) ?? [];
      list.push(fb);
      feedbackByApp.set(fb.application_id, list);
    }
  }

  const decisionByApp = new Map();
  for (const dec of decisions) {
    if (dec?.application_id && scopedAppIds.has(dec.application_id)) {
      decisionByApp.set(dec.application_id, dec);
    }
  }

  const offerByApp = new Map();
  for (const off of offers) {
    if (off?.application_id && scopedAppIds.has(off.application_id)) {
      offerByApp.set(off.application_id, off);
    }
  }

  // Classify each distinct application without double-counting
  const appFlags = scopedApps.map((app) => {
    const sub = submissionByApp.get(app.id);
    const ev = sub ? evalBySubmission.get(sub.id) : null;
    const sl = shortlistByApp.get(app.id);
    const ivList = interviewsByApp.get(app.id) ?? [];
    const fbList = feedbackByApp.get(app.id) ?? [];
    const dec = decisionByApp.get(app.id);

    const isSelected =
      dec?.decision_status === 'Selected' || app.application_status === 'Selected';
    const isWaitlisted =
      dec?.decision_status === 'Waitlisted' || app.application_status === 'Waitlisted';
    const isNotSelected =
      dec?.decision_status === 'Not Selected' || app.application_status === 'Not Selected';

    const hasActiveInterview = ivList.some((iv) => iv.interview_status !== 'cancelled');
    const isInterviewCompleted =
      ivList.some((iv) => iv.interview_status === 'completed') ||
      app.application_status === 'Interview Completed' ||
      fbList.length > 0 ||
      isSelected;

    const isShortlisted =
      sl?.shortlist_status === 'locked' ||
      ['Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Waitlisted'].includes(
        app.application_status
      ) ||
      isInterviewCompleted;

    const isUnderEvaluation =
      Boolean(ev) ||
      [
        'Under Review',
        'Shortlisted',
        'Not Shortlisted',
        'Awaiting Final Review',
        'Interview Scheduled',
        'Interview Completed',
        'Selected',
        'Waitlisted',
        'Not Selected',
      ].includes(app.application_status) ||
      isShortlisted;

    const isSubmitted =
      sub?.submission_status === 'submitted' ||
      isUnderEvaluation;

    const rawSubmitted = sub?.submission_status === 'submitted';

    return {
      app,
      sub,
      ev,
      rawSubmitted,
      isSubmitted,
      isUnderEvaluation,
      isShortlisted,
      hasActiveInterview,
      isInterviewCompleted,
      isSelected,
      isWaitlisted,
      isNotSelected,
    };
  });

  const appsReceived = appFlags.length;
  const assignmentsSubmitted = appFlags.filter((f) => f.isSubmitted).length;
  const underEvaluation = appFlags.filter((f) => f.isUnderEvaluation).length;
  const shortlistedCount = appFlags.filter((f) => f.isShortlisted).length;
  const interviewsCompleted = appFlags.filter((f) => f.isInterviewCompleted).length;
  const selectedCount = appFlags.filter((f) => f.isSelected).length;
  const waitlistedCount = appFlags.filter((f) => f.isWaitlisted).length;
  const notSelectedCount = appFlags.filter((f) => f.isNotSelected).length;
  const pendingDecisionCount = Math.max(shortlistedCount - (selectedCount + waitlistedCount), 0);

  let offersDrafted = 0;
  let offersSent = 0;
  let offersAccepted = 0;
  let offersDeclined = 0;
  let offersExpired = 0;
  for (const off of offerByApp.values()) {
    if (off.offer_status === 'Offer Drafted') offersDrafted += 1;
    else if (off.offer_status === 'Offer Sent') offersSent += 1;
    else if (off.offer_status === 'Accepted') offersAccepted += 1;
    else if (off.offer_status === 'Declined') offersDeclined += 1;
    else if (off.offer_status === 'Expired') offersExpired += 1;
  }

  const pct = (num, den) => (den > 0 ? round1((num / den) * 100) : 0);

  const funnel = [
    {
      stage: 'Applications Received',
      count: appsReceived,
      conversion_from_start_pct: appsReceived > 0 ? 100 : 0,
      conversion_from_prev_pct: appsReceived > 0 ? 100 : 0,
    },
    {
      stage: 'Assignments Submitted',
      count: assignmentsSubmitted,
      conversion_from_start_pct: pct(assignmentsSubmitted, appsReceived),
      conversion_from_prev_pct: pct(assignmentsSubmitted, appsReceived),
    },
    {
      stage: 'Under Evaluation',
      count: underEvaluation,
      conversion_from_start_pct: pct(underEvaluation, appsReceived),
      conversion_from_prev_pct: pct(underEvaluation, assignmentsSubmitted),
    },
    {
      stage: 'Candidates Shortlisted',
      count: shortlistedCount,
      conversion_from_start_pct: pct(shortlistedCount, appsReceived),
      conversion_from_prev_pct: pct(shortlistedCount, underEvaluation),
    },
    {
      stage: 'Interviews Completed',
      count: interviewsCompleted,
      conversion_from_start_pct: pct(interviewsCompleted, appsReceived),
      conversion_from_prev_pct: pct(interviewsCompleted, shortlistedCount),
    },
    {
      stage: 'Selected Candidates',
      count: selectedCount,
      conversion_from_start_pct: pct(selectedCount, appsReceived),
      conversion_from_prev_pct: pct(selectedCount, interviewsCompleted),
    },
  ];

  // Per-campaign performance
  const nowMs = new Date(nowIso).getTime();
  const campaignPerformance = scopedCampaigns.map((camp) => {
    const campFlags = appFlags.filter((f) => f.app.campaign_id === camp.id);
    const campApps = campFlags.length;
    const campSubmitted = campFlags.filter((f) => f.rawSubmitted).length;
    const campEvals = campFlags
      .map((f) => f.ev)
      .filter((ev) => ev && (ev.evaluation_status === 'completed' || ev.evaluation_status === 'mock_completed'));
    const campShortlisted = campFlags.filter((f) => f.isShortlisted).length;
    const campInterviewTotal = campFlags.filter((f) => f.hasActiveInterview).length;
    const campInterviewDone = campFlags.filter((f) => f.isInterviewCompleted).length;
    const campSelected = campFlags.filter((f) => f.isSelected).length;

    const startMs = new Date(camp.published_at || camp.created_at || nowIso).getTime();
    const endMs = camp.closed_at ? new Date(camp.closed_at).getTime() : nowMs;
    const days = Math.max(0, round1((endMs - startMs) / 86400000));

    let timeLabel = 'Draft (not published)';
    if (camp.status === 'closed') timeLabel = `Closed in ${days} days`;
    else if (camp.status === 'published') timeLabel = `Active ${days} days`;

    return {
      campaign_id: camp.id,
      job_title: camp.job_title,
      department: camp.department || '',
      status: camp.status,
      created_at: camp.created_at,
      published_at: camp.published_at || null,
      closed_at: camp.closed_at || null,
      applicants_count: campApps,
      submitted_count: campSubmitted,
      application_completion_rate: pct(campSubmitted, campApps),
      assignment_submission_rate: pct(campSubmitted, campApps),
      average_assignment_score: avgOrNull(campEvals.map((e) => Number(e.overall_score))),
      evaluated_count: campEvals.length,
      shortlisted_count: campShortlisted,
      shortlisting_rate: pct(campShortlisted, campApps),
      interview_total_count: campInterviewTotal,
      interview_completed_count: campInterviewDone,
      interview_completion_rate: campInterviewTotal > 0 ? pct(campInterviewDone, campInterviewTotal) : null,
      selected_count: campSelected,
      final_selection_rate: pct(campSelected, campApps),
      recruitment_days: days,
      recruitment_time_label: timeLabel,
    };
  });

  // Applications over time
  const dailyMap = new Map();
  for (const f of appFlags) {
    const day = parseIsoDay(f.app.applied_at);
    if (!day) continue;
    const entry = dailyMap.get(day) ?? { date: day, count: 0, submitted_count: 0 };
    entry.count += 1;
    if (f.rawSubmitted) entry.submitted_count += 1;
    dailyMap.set(day, entry);
  }
  const applicationsOverTime = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  // Evaluation insights & score distribution
  const completedEvals = appFlags
    .map((f) => f.ev)
    .filter((ev) => ev && (ev.evaluation_status === 'completed' || ev.evaluation_status === 'mock_completed'));

  const mockEvaluatedCount = completedEvals.filter(
    (e) => e.evaluation_status === 'mock_completed' || e.evaluation_report?.evaluation_mode === 'mock_demo'
  ).length;
  const liveEvaluatedCount = completedEvals.length - mockEvaluatedCount;

  const bands = [
    { band: '0-39', min: 0, max: 40, count: 0 },
    { band: '40-59', min: 40, max: 60, count: 0 },
    { band: '60-74', min: 60, max: 75, count: 0 },
    { band: '75-89', min: 75, max: 90, count: 0 },
    { band: '90-100', min: 90, max: 100.001, count: 0 },
  ];
  const matchedSkillCounts = new Map();
  const gapSkillCounts = new Map();

  for (const ev of completedEvals) {
    const score = Number(ev.overall_score);
    if (Number.isFinite(score)) {
      const targetBand = bands.find((b) => score >= b.min && score < b.max);
      if (targetBand) targetBand.count += 1;
    }
    const matched = Array.isArray(ev.evaluation_report?.matched_skills)
      ? ev.evaluation_report.matched_skills
      : [];
    for (const sk of matched) {
      const trimmed = String(sk).trim();
      if (trimmed) matchedSkillCounts.set(trimmed, (matchedSkillCounts.get(trimmed) ?? 0) + 1);
    }
    const missing = Array.isArray(ev.evaluation_report?.missing_skills)
      ? ev.evaluation_report.missing_skills
      : [];
    for (const sk of missing) {
      const trimmed = String(sk).trim();
      if (trimmed) gapSkillCounts.set(trimmed, (gapSkillCounts.get(trimmed) ?? 0) + 1);
    }
  }

  const topDemonstratedSkills = [...matchedSkillCounts.entries()]
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
    .slice(0, 10);

  const observedSkillGaps = [...gapSkillCounts.entries()]
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
    .slice(0, 10);

  const scopedFeedbacks = [...feedbackByApp.values()].flat();
  const recCounts = {
    strong_select: scopedFeedbacks.filter((f) => f.recommendation === 'strong_select').length,
    select: scopedFeedbacks.filter((f) => f.recommendation === 'select').length,
    hold: scopedFeedbacks.filter((f) => f.recommendation === 'hold').length,
    not_selected: scopedFeedbacks.filter((f) => f.recommendation === 'not_selected').length,
  };

  return {
    source: 'client_fallback_rls',
    company: {
      id: companyId,
      company_name: company?.company_name || 'Organization',
    },
    filters: {
      campaign_id: campaignId,
      campaign_name: selectedCampaign?.job_title || 'All Campaigns',
      start_date: startDate,
      end_date: endDate,
    },
    campaigns: ownedCampaigns.map((c) => ({
      id: c.id,
      job_title: c.job_title,
      department: c.department || '',
      status: c.status,
      created_at: c.created_at,
      published_at: c.published_at || null,
      closed_at: c.closed_at || null,
    })),
    kpis: {
      total_campaigns: scopedCampaigns.length,
      active_campaigns: scopedCampaigns.filter((c) => c.status === 'published').length,
      closed_campaigns: scopedCampaigns.filter((c) => c.status === 'closed').length,
      draft_campaigns: scopedCampaigns.filter((c) => c.status === 'draft').length,
      applications_received: appsReceived,
      assignments_submitted: assignmentsSubmitted,
      under_evaluation: underEvaluation,
      candidates_shortlisted: shortlistedCount,
      interviews_completed: interviewsCompleted,
      candidates_selected: selectedCount,
      waitlisted_count: waitlistedCount,
      not_selected_count: notSelectedCount,
      offers_drafted: offersDrafted,
      offers_sent: offersSent,
      offers_accepted: offersAccepted,
      offers_declined: offersDeclined,
      offers_expired: offersExpired,
    },
    funnel,
    campaign_performance: campaignPerformance,
    applications_over_time: applicationsOverTime,
    score_distribution: bands.map(({ band, count }) => ({ band, count })),
    candidate_insights: {
      evaluated_count: completedEvals.length,
      mock_evaluated_count: mockEvaluatedCount,
      live_evaluated_count: liveEvaluatedCount,
      avg_overall_score: avgOrNull(completedEvals.map((e) => Number(e.overall_score))),
      avg_technical_score: avgOrNull(completedEvals.map((e) => Number(e.technical_score))),
      avg_problem_solving_score: avgOrNull(completedEvals.map((e) => Number(e.problem_solving_score))),
      avg_completeness_score: avgOrNull(completedEvals.map((e) => Number(e.completeness_score))),
      top_demonstrated_skills: topDemonstratedSkills,
      observed_skill_gaps: observedSkillGaps,
      interview_trends: {
        feedback_count: scopedFeedbacks.length,
        avg_technical_knowledge: avg2OrNull(scopedFeedbacks.map((f) => Number(f.technical_knowledge))),
        avg_problem_solving: avg2OrNull(scopedFeedbacks.map((f) => Number(f.problem_solving))),
        avg_role_specific_skills: avg2OrNull(scopedFeedbacks.map((f) => Number(f.role_specific_skills))),
        avg_job_relevant_communication: avg2OrNull(
          scopedFeedbacks.map((f) => Number(f.job_relevant_communication))
        ),
        avg_overall_assessment: avg2OrNull(scopedFeedbacks.map((f) => Number(f.overall_assessment))),
        recommendations: recCounts,
      },
    },
    decision_offer_breakdown: {
      decisions: {
        selected: selectedCount,
        waitlisted: waitlistedCount,
        not_selected: notSelectedCount,
        pending: pendingDecisionCount,
      },
      offers: {
        drafted: offersDrafted,
        sent: offersSent,
        accepted: offersAccepted,
        declined: offersDeclined,
        expired: offersExpired,
      },
    },
  };
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes RFC-4180 cells safely.
 */
export function sanitizeCsvCell(raw) {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildAnalyticsCsv(snapshot) {
  const lines = [];
  const pushRow = (cols) => lines.push(cols.map(sanitizeCsvCell).join(','));

  const dateRangeLabel =
    snapshot.filters.start_date || snapshot.filters.end_date
      ? `${snapshot.filters.start_date || 'Beginning'} to ${snapshot.filters.end_date || 'Present'}`
      : 'All Dates';

  pushRow(['MeritIQ Blind Recruitment Analytics Export']);
  pushRow(['Company', snapshot.company.company_name]);
  pushRow(['Campaign Scope', snapshot.filters.campaign_name]);
  pushRow(['Date Range', dateRangeLabel]);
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

export function buildRecruitmentSummaryMarkdown(snapshot, generatedAt = new Date().toISOString()) {
  const dateRangeLabel =
    snapshot.filters.start_date || snapshot.filters.end_date
      ? `${snapshot.filters.start_date || 'Beginning'} to ${snapshot.filters.end_date || 'Present'}`
      : 'All Dates';

  const lines = [
    `# MeritIQ Recruitment Summary Report`,
    ``,
    `- **Company**: ${snapshot.company.company_name}`,
    `- **Campaign Filter**: ${snapshot.filters.campaign_name}`,
    `- **Date Range**: ${dateRangeLabel}`,
    `- **Generated At**: ${generatedAt}`,
    `- **Privacy Guarantee**: Aggregate evidence only; zero applicant PII or anonymous IDs included.`,
    ``,
    `## Key Metrics`,
    `- Total Campaigns: ${snapshot.kpis.total_campaigns} (Active: ${snapshot.kpis.active_campaigns}, Closed: ${snapshot.kpis.closed_campaigns}, Draft: ${snapshot.kpis.draft_campaigns})`,
    `- Applications Received: ${snapshot.kpis.applications_received}`,
    `- Assignments Submitted: ${snapshot.kpis.assignments_submitted}`,
    `- Under Evaluation: ${snapshot.kpis.under_evaluation}`,
    `- Candidates Shortlisted: ${snapshot.kpis.candidates_shortlisted}`,
    `- Interviews Completed: ${snapshot.kpis.interviews_completed}`,
    `- Candidates Selected: ${snapshot.kpis.candidates_selected} (Waitlisted: ${snapshot.kpis.waitlisted_count}, Not Selected: ${snapshot.kpis.not_selected_count})`,
    `- Offers: Accepted=${snapshot.kpis.offers_accepted}, Declined=${snapshot.kpis.offers_declined}, Sent=${snapshot.kpis.offers_sent}, Drafted=${snapshot.kpis.offers_drafted}`,
    ``,
    `## Recruitment Funnel`,
    ...snapshot.funnel.map(
      (f) => `- **${f.stage}**: ${f.count} (${f.conversion_from_start_pct}% of applicants | ${f.conversion_from_prev_pct}% step conversion)`
    ),
    ``,
    `## Candidate Performance Averages`,
    `- Evaluated Assignments: ${snapshot.candidate_insights.evaluated_count} (Live AI: ${snapshot.candidate_insights.live_evaluated_count}, Mock/Demo: ${snapshot.candidate_insights.mock_evaluated_count})`,
    `- Average Overall Score: ${snapshot.candidate_insights.avg_overall_score ?? 'N/A'}`,
    `- Average Technical Score: ${snapshot.candidate_insights.avg_technical_score ?? 'N/A'}`,
    `- Average Problem-Solving Score: ${snapshot.candidate_insights.avg_problem_solving_score ?? 'N/A'}`,
    `- Average Completeness Score: ${snapshot.candidate_insights.avg_completeness_score ?? 'N/A'}`,
  ];

  if (snapshot.candidate_insights.mock_evaluated_count > 0) {
    lines.push(
      ``,
      `> Note: ${snapshot.candidate_insights.mock_evaluated_count} evaluation(s) were generated in Mock/Demo AI mode without an external LLM provider.`
    );
  }

  return lines.join('\n');
}
