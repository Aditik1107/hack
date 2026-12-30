import {
  TIE_BREAKER_LABELS,
  type CampaignRankingConfig,
  type RankedCandidateItem,
} from '@/types/ranking';

export type ShortlistCategory =
  | 'proposed_shortlist'
  | 'eligible_reserve'
  | 'incomplete_evaluation'
  | 'below_threshold'
  | 'needs_review';

export interface CandidateShortlistAssessment {
  candidate: RankedCandidateItem;
  eligible: boolean;
  proposed: boolean;
  category: ShortlistCategory;
  eligibilityReason: string;
  tieNote: string | null;
}

export interface ShortlistProposalSummary {
  proposed: CandidateShortlistAssessment[];
  nonProposed: CandidateShortlistAssessment[];
  allAssessments: CandidateShortlistAssessment[];
  tiedScoreGroups: number;
  incompleteCount: number;
  needsReviewCount: number;
  belowThresholdCount: number;
}

export function buildShortlistProposal(
  candidates: RankedCandidateItem[],
  config: CampaignRankingConfig
): ShortlistProposalSummary {
  const maxSize = Math.max(1, Number(config.maximum_shortlist_size || 10));
  const minScore = Number(config.minimum_qualifying_score ?? 70);
  const requireComplete = Boolean(config.require_evaluation_completion);
  const tieOrder = config.tie_breaker_order ?? ['assignment_score'];

  // Sort deterministically by ranking position / overall score
  const ordered = [...candidates].sort((a, b) => {
    if (a.ranking_position !== null && b.ranking_position !== null) {
      return a.ranking_position - b.ranking_position;
    }
    if (a.ranking_position !== null) return -1;
    if (b.ranking_position !== null) return 1;
    return (b.overall_score ?? -1) - (a.overall_score ?? -1);
  });

  // Detect equal overall scores
  const scoreCounts = new Map<number, number>();
  for (const c of ordered) {
    if (c.overall_score !== null) {
      scoreCounts.set(c.overall_score, (scoreCounts.get(c.overall_score) ?? 0) + 1);
    }
  }
  const tiedScoreGroups = Array.from(scoreCounts.values()).filter((n) => n > 1).length;

  let proposedCount = 0;
  let incompleteCount = 0;
  let needsReviewCount = 0;
  let belowThresholdCount = 0;

  const assessments: CandidateShortlistAssessment[] = ordered.map((candidate) => {
    const sb = candidate.score_breakdown;
    const score = candidate.overall_score;
    const completeness = Number(sb?.evaluation_completeness ?? 0);
    const missing = sb?.missing_components ?? [];
    const isHumanReadyForShortlist =
      sb?.reviewer_feedback?.final_review_status === 'ready_for_shortlist';
    const isIncomplete =
      candidate.evaluation_status === 'pending' ||
      (Boolean(sb?.is_provisional) && !isHumanReadyForShortlist);
    const hasClarificationConcern =
      candidate.evaluation_status === 'needs_review' ||
      sb?.reviewer_feedback?.final_review_status === 'needs_clarification';

    let tieNote: string | null = null;
    if (score !== null && (scoreCounts.get(score) ?? 0) > 1) {
      const primaryTieKey = tieOrder[0] ?? 'assignment_score';
      const primaryTieLabel = TIE_BREAKER_LABELS[primaryTieKey] ?? primaryTieKey;
      const primaryTieVal = sb?.[primaryTieKey];
      tieNote = `Tied at ${score}/100; ordered via tie-breaker #1 (${primaryTieLabel}: ${primaryTieVal ?? 'N/A'}).`;
    }

    if (score === null || candidate.evaluation_status === 'pending') {
      incompleteCount += 1;
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'incomplete_evaluation',
        eligibilityReason:
          'Excluded from auto-proposal: assignment evaluation is pending. Complete AI evaluation & verification before shortlisting.',
        tieNote,
      };
    }

    if (hasClarificationConcern) {
      needsReviewCount += 1;
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'needs_review',
        eligibilityReason: `Flagged for human clarification (${completeness}% evaluated). Unresolved reviewer concerns must be addressed before locking.`,
        tieNote,
      };
    }

    if (requireComplete && isIncomplete) {
      incompleteCount += 1;
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'incomplete_evaluation',
        eligibilityReason: `Incomplete evaluation (${completeness}% complete; missing ${missing.join(', ') || 'verification'}). Campaign policy requires full evaluation completion.`,
        tieNote,
      };
    }

    if (score < minScore) {
      belowThresholdCount += 1;
      return {
        candidate,
        eligible: false,
        proposed: false,
        category: 'below_threshold',
        eligibilityReason: `Overall score ${score}/100 is below minimum qualifying score (${minScore}/100).`,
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
        eligibilityReason: `Eligible & Proposed: Ranked #${candidate.ranking_position ?? proposedCount} (${score}/100 >= ${minScore} threshold; ${completeness}% evaluated)${tieNote ? ` — ${tieNote}` : ''}.`,
        tieNote,
      };
    }

    return {
      candidate,
      eligible: true,
      proposed: false,
      category: 'eligible_reserve',
      eligibilityReason: `Eligible Reserve: Met threshold (${score}/100 >= ${minScore}), ranked #${candidate.ranking_position ?? '—'} outside top ${maxSize} shortlist cap.`,
      tieNote,
    };
  });

  return {
    proposed: assessments.filter((a) => a.proposed),
    nonProposed: assessments.filter((a) => !a.proposed),
    allAssessments: assessments,
    tiedScoreGroups,
    incompleteCount,
    needsReviewCount,
    belowThresholdCount,
  };
}

/**
 * Builds a strictly PII-free snapshot payload for immutable DB storage.
 */
export function buildBlindSnapshotData(
  selectedIds: string[],
  summary: ShortlistProposalSummary,
  config: CampaignRankingConfig
): Record<string, unknown> {
  const selectedSet = new Set(selectedIds);
  const selectedEntries = summary.allAssessments
    .filter((a) => selectedSet.has(a.candidate.application_id))
    .map((a) => ({
      application_id: a.candidate.application_id,
      anonymous_applicant_id: a.candidate.anonymous_applicant_id,
      ranking_position: a.candidate.ranking_position,
      overall_score: a.candidate.overall_score,
      score_breakdown: {
        assignment_score: a.candidate.score_breakdown?.assignment_score ?? null,
        technical_skill_score: a.candidate.score_breakdown?.technical_skill_score ?? null,
        problem_solving_score: a.candidate.score_breakdown?.problem_solving_score ?? null,
        question_performance_score: a.candidate.score_breakdown?.question_performance_score ?? null,
        skill_match_score: a.candidate.score_breakdown?.skill_match_score ?? null,
        evaluation_completeness: a.candidate.score_breakdown?.evaluation_completeness ?? 0,
      },
      eligibility_reason: a.eligibilityReason,
    }));

  const excludedEntries = summary.allAssessments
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
    require_evaluation_completion: config.require_evaluation_completion,
    tie_breaker_order: config.tie_breaker_order,
    selected_candidates: selectedEntries,
    excluded_candidates: excludedEntries,
  };
}
