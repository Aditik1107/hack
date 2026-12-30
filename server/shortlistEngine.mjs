export function buildShortlistProposalServer(candidates, config) {
  const maxSize = Math.max(1, Number(config.maximum_shortlist_size || 10));
  const minScore = Number(config.minimum_qualifying_score ?? 70);
  const requireComplete = Boolean(config.require_evaluation_completion);
  const tieOrder = config.tie_breaker_order ?? ['assignment_score'];

  const ordered = [...candidates].sort((a, b) => {
    if (a.ranking_position !== null && b.ranking_position !== null) {
      return a.ranking_position - b.ranking_position;
    }
    if (a.ranking_position !== null) return -1;
    if (b.ranking_position !== null) return 1;
    return (b.overall_score ?? -1) - (a.overall_score ?? -1);
  });

  const scoreCounts = new Map();
  for (const c of ordered) {
    if (c.overall_score !== null) {
      scoreCounts.set(c.overall_score, (scoreCounts.get(c.overall_score) ?? 0) + 1);
    }
  }

  let proposedCount = 0;

  const assessments = ordered.map((candidate) => {
    const sb = candidate.score_breakdown || {};
    const score = candidate.overall_score;
    const completeness = Number(sb.evaluation_completeness ?? 0);
    const missing = sb.missing_components ?? [];
    const isHumanReadyForShortlist = sb.reviewer_feedback?.final_review_status === 'ready_for_shortlist';
    const isIncomplete =
      candidate.evaluation_status === 'pending' ||
      (Boolean(sb.is_provisional) && !isHumanReadyForShortlist);
    const hasConcern =
      candidate.evaluation_status === 'needs_review' ||
      sb.reviewer_feedback?.final_review_status === 'needs_clarification';

    let tieNote = null;
    if (score !== null && (scoreCounts.get(score) ?? 0) > 1) {
      const key = tieOrder[0] ?? 'assignment_score';
      tieNote = `Tied at ${score}/100; ordered via tie-breaker #1 (${key}: ${sb[key] ?? 'N/A'}).`;
    }

    if (score === null || candidate.evaluation_status === 'pending') {
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'incomplete_evaluation',
        eligibilityReason: 'Excluded from auto-proposal: evaluation is pending.',
        tieNote,
      };
    }

    if (hasConcern) {
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'needs_review',
        eligibilityReason: 'Flagged for human clarification (needs_review).',
        tieNote,
      };
    }

    if (requireComplete && isIncomplete) {
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'incomplete_evaluation',
        eligibilityReason: `Incomplete evaluation (${completeness}%; missing ${missing.join(', ')}).`,
        tieNote,
      };
    }

    if (score < minScore) {
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'below_threshold',
        eligibilityReason: `Score ${score}/100 is below minimum qualifying threshold (${minScore}/100).`,
        tieNote,
      };
    }

    if (proposedCount < maxSize) {
      proposedCount += 1;
      return {
        candidate,
        eligible: true,
        proposed: true,
        category: 'proposed_shortlist',
        eligibilityReason: `Eligible & Proposed (#${candidate.ranking_position ?? proposedCount}).`,
        tieNote,
      };
    }

    return {
      candidate,
      eligible: true,
      proposed: false,
      category: 'eligible_reserve',
      eligibilityReason: `Eligible reserve outside top ${maxSize} shortlist cap.`,
      tieNote,
    };
  });

  return {
    proposed: assessments.filter((a) => a.proposed),
    nonProposed: assessments.filter((a) => !a.proposed),
    allAssessments: assessments,
  };
}

export function buildBlindSnapshotDataServer(selectedIds, summary, config) {
  const selectedSet = new Set(selectedIds);
  const selected_candidates = summary.allAssessments
    .filter((a) => selectedSet.has(a.candidate.application_id))
    .map((a) => ({
      application_id: a.candidate.application_id,
      anonymous_applicant_id: a.candidate.anonymous_applicant_id,
      ranking_position: a.candidate.ranking_position,
      overall_score: a.candidate.overall_score,
      eligibility_reason: a.eligibilityReason,
    }));

  const excluded_candidates = summary.allAssessments
    .filter((a) => !selectedSet.has(a.candidate.application_id))
    .map((a) => ({
      anonymous_applicant_id: a.candidate.anonymous_applicant_id,
      category: a.category,
      overall_score: a.candidate.overall_score,
      reason: a.eligibilityReason,
    }));

  return {
    ranking_config_version: config.config_version,
    maximum_shortlist_size: config.maximum_shortlist_size,
    minimum_qualifying_score: config.minimum_qualifying_score,
    selected_candidates,
    excluded_candidates,
  };
}

export function validateShortlistLockPrecheck({ selectedIds, maxShortlistSize, existingLocked }) {
  if (existingLocked) {
    return { ok: false, error: 'Shortlist is already locked. Request an administrative correction.' };
  }
  if (!Array.isArray(selectedIds) || selectedIds.length === 0) {
    return { ok: false, error: 'Select at least one candidate to lock the shortlist.' };
  }
  if (selectedIds.length > maxShortlistSize) {
    return {
      ok: false,
      error: `Selected shortlist size (${selectedIds.length}) exceeds maximum limit (${maxShortlistSize}).`,
    };
  }
  return { ok: true, error: null };
}

export function mapApplicantPostLockStatus({ isSelected, evaluationStatus }) {
  if (isSelected) return 'Shortlisted';
  if (['pending', 'provisional', 'needs_review'].includes(evaluationStatus)) {
    return 'Awaiting Final Review';
  }
  return 'Not Shortlisted';
}
