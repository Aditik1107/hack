export const DEFAULT_RANKING_CONFIG = {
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

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function validateRankingWeights(config) {
  const weights = [
    Number(config.assignment_weight ?? 0),
    Number(config.technical_skill_weight ?? 0),
    Number(config.problem_solving_weight ?? 0),
    Number(config.question_performance_weight ?? 0),
    Number(config.skill_match_weight ?? 0),
  ];

  for (const w of weights) {
    if (Number.isNaN(w) || w < 0 || w > 100) {
      return {
        valid: false,
        total: weights.reduce((a, b) => a + (Number.isNaN(b) ? 0 : b), 0),
        error: 'Each evaluation factor weight must be between 0 and 100.',
      };
    }
  }

  const total = round2(weights.reduce((a, b) => a + b, 0));
  if (Math.round(total) !== 100) {
    return {
      valid: false,
      total,
      error: `Evaluation factor weights must total 100% (currently ${total}%).`,
    };
  }

  return { valid: true, total: 100, error: null };
}

export function computeCampaignSkillMatch(campaignSkills, candidate) {
  const list = Array.isArray(campaignSkills) ? campaignSkills : [];
  if (list.length === 0) {
    return { score: null, matched: [], missing: [], total: 0 };
  }

  const reportMatched = Array.isArray(candidate?.evaluation?.evaluation_report?.matched_skills)
    ? candidate.evaluation.evaluation_report.matched_skills
    : [];
  const profileSkills = Array.isArray(candidate?.demonstrated_skill_names)
    ? candidate.demonstrated_skill_names
    : [];

  const candidateSkillSet = new Set(
    [...reportMatched, ...profileSkills]
      .map((s) => String(s || '').trim().toLowerCase())
      .filter(Boolean)
  );

  let possiblePoints = 0;
  let earnedPoints = 0;
  const matched = [];
  const missing = [];
  const seen = new Set();

  for (const item of list) {
    const name = String(item?.skill_name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const pts = item.skill_category === 'required_technical' ? 2 : 1;
    possiblePoints += pts;

    const isMatched =
      candidateSkillSet.has(key) ||
      Array.from(candidateSkillSet).some((cs) => cs.includes(key) || key.includes(cs));

    if (isMatched) {
      earnedPoints += pts;
      matched.push(name);
    } else {
      missing.push(name);
    }
  }

  if (possiblePoints === 0) {
    return { score: null, matched: [], missing: [], total: 0 };
  }

  return {
    score: round2((earnedPoints / possiblePoints) * 100),
    matched,
    missing,
    total: matched.length + missing.length,
  };
}

export function computeQuestionPerformance(questionResponses) {
  const responses = Array.isArray(questionResponses) ? questionResponses : [];
  const reviewed = responses.filter((r) => r.review_status && r.review_status !== 'pending');

  if (reviewed.length === 0) {
    return {
      score: null,
      reviewedCount: 0,
      totalCount: responses.length,
      satisfactoryCount: 0,
      partialCount: 0,
      needsClarificationCount: 0,
    };
  }

  let sum = 0;
  let satisfactoryCount = 0;
  let partialCount = 0;
  let needsClarificationCount = 0;

  for (const item of reviewed) {
    if (item.review_status === 'satisfactory') {
      sum += 100;
      satisfactoryCount += 1;
    } else if (item.review_status === 'partially_satisfactory') {
      sum += 60;
      partialCount += 1;
    } else if (item.review_status === 'needs_clarification') {
      sum += 25;
      needsClarificationCount += 1;
    }
  }

  return {
    score: round2(sum / reviewed.length),
    reviewedCount: reviewed.length,
    totalCount: responses.length,
    satisfactoryCount,
    partialCount,
    needsClarificationCount,
  };
}

function buildGroundedExplanation({
  assignmentScore,
  technicalScore,
  problemSolvingScore,
  questionStats,
  skillMatch,
  reviewerEval,
  evaluation,
  evaluationStatus,
  completeness,
  missingComponents,
}) {
  if (!evaluation) {
    return 'Evaluation pending: assignment submission has not been evaluated yet. Missing scores are not counted as zero.';
  }

  const parts = [];

  if (assignmentScore !== null) {
    const tier =
      assignmentScore >= 85
        ? 'Strong performance'
        : assignmentScore >= 70
          ? 'Solid performance'
          : 'Foundational performance';
    parts.push(
      `${tier} in the submitted assignment (${assignmentScore}/100${reviewerEval?.reviewer_score !== null && reviewerEval?.reviewer_score !== undefined ? ', human reviewer score' : ''}).`
    );
  }

  if (technicalScore !== null && problemSolvingScore !== null) {
    parts.push(
      `Technical implementation scored ${technicalScore}/100 and problem-solving scored ${problemSolvingScore}/100.`
    );
  }

  if (skillMatch.total > 0) {
    if (skillMatch.matched.length > 0) {
      parts.push(
        `Matched ${skillMatch.matched.length}/${skillMatch.total} campaign skills (${skillMatch.matched.slice(0, 5).join(', ')}).`
      );
    } else {
      parts.push(`Matched 0/${skillMatch.total} listed campaign skills in parsed evidence.`);
    }
  }

  if (questionStats.reviewedCount > 0) {
    parts.push(
      `Technical verification: ${questionStats.satisfactoryCount}/${questionStats.reviewedCount} reviewed questions marked satisfactory${questionStats.needsClarificationCount > 0 ? `, ${questionStats.needsClarificationCount} flagged for clarification` : ''}.`
    );
  } else {
    parts.push('Personalized technical verification responses have not been reviewed yet.');
  }

  if (evaluationStatus === 'needs_review') {
    parts.push('Human review flagged: unresolved clarification items require authorized reviewer attention.');
  } else if (reviewerEval?.final_review_status === 'ready_for_shortlist') {
    parts.push('Authorized human reviewer marked candidate Ready for Shortlist.');
  } else if (missingComponents.length > 0) {
    parts.push(
      `Provisional ranking (${completeness}% of weighted criteria evaluated; awaiting ${missingComponents.join(', ')}).`
    );
  }

  const firstEvidence = evaluation?.evaluation_report?.evidence_items?.[0];
  if (firstEvidence) {
    parts.push(`Key evidence: ${firstEvidence}`);
  }

  return parts.join(' ');
}

export function scoreCandidateForRanking(candidate, rawConfig, campaignSkills) {
  const config = { ...DEFAULT_RANKING_CONFIG, ...(rawConfig || {}) };
  const evaluation = candidate.evaluation ?? null;
  const reviewerEval = candidate.reviewer_evaluation ?? null;

  const hasReviewerOverride =
    reviewerEval &&
    reviewerEval.reviewer_score !== null &&
    reviewerEval.reviewer_score !== undefined;

  const assignmentScore = evaluation
    ? round2(
        hasReviewerOverride ? reviewerEval.reviewer_score : evaluation.overall_score
      )
    : null;
  const technicalScore = evaluation ? round2(evaluation.technical_score) : null;
  const problemSolvingScore = evaluation ? round2(evaluation.problem_solving_score) : null;

  const questionStats = computeQuestionPerformance(candidate.question_responses);
  const skillMatch = computeCampaignSkillMatch(campaignSkills, candidate);

  const factors = [
    {
      key: 'assignment_score',
      label: 'Assignment performance',
      weight: Number(config.assignment_weight),
      score: assignmentScore,
    },
    {
      key: 'technical_skill_score',
      label: 'Technical skills',
      weight: Number(config.technical_skill_weight),
      score: technicalScore,
    },
    {
      key: 'problem_solving_score',
      label: 'Problem solving',
      weight: Number(config.problem_solving_weight),
      score: problemSolvingScore,
    },
    {
      key: 'question_performance_score',
      label: 'Personalized questions',
      weight: Number(config.question_performance_weight),
      score: questionStats.score,
    },
    {
      key: 'skill_match_score',
      label: 'Campaign skill match',
      weight: Number(config.skill_match_weight),
      score: skillMatch.score,
    },
  ];

  let availableWeight = 0;
  let weightedSum = 0;
  const missingComponents = [];

  for (const factor of factors) {
    if (factor.weight <= 0) continue;
    if (factor.score === null) {
      missingComponents.push(factor.label);
    } else {
      availableWeight += factor.weight;
      weightedSum += factor.score * factor.weight;
    }
  }

  // Normalized score over evaluated components ONLY (missing evaluations are NEVER treated as 0)
  const overallScore =
    evaluation && availableWeight > 0 ? round2(weightedSum / availableWeight) : null;
  const evaluationCompleteness = round2(availableWeight);
  const isHumanReadyForShortlist = reviewerEval?.final_review_status === 'ready_for_shortlist';
  const isProvisional = (!isHumanReadyForShortlist && evaluationCompleteness < 100) || !evaluation;

  let evaluationStatus = 'pending';
  if (evaluation) {
    if (
      reviewerEval?.final_review_status === 'needs_clarification' ||
      questionStats.needsClarificationCount > 0
    ) {
      evaluationStatus = 'needs_review';
    } else if (isProvisional) {
      evaluationStatus = 'provisional';
    } else {
      evaluationStatus = 'complete';
    }
  }

  const explanation = buildGroundedExplanation({
    assignmentScore,
    technicalScore,
    problemSolvingScore,
    questionStats,
    skillMatch,
    reviewerEval,
    evaluation,
    evaluationStatus,
    completeness: evaluationCompleteness,
    missingComponents,
  });

  const shortlistEligible =
    overallScore !== null &&
    overallScore >= Number(config.minimum_qualifying_score ?? 70) &&
    (!config.require_evaluation_completion || !isProvisional || isHumanReadyForShortlist);

  return {
    application_id: candidate.application_id,
    anonymous_applicant_id: candidate.anonymous_applicant_id,
    application_status: candidate.application_status,
    applied_at: candidate.applied_at,
    overall_score: overallScore,
    evaluation_status: evaluationStatus,
    explanation,
    score_breakdown: {
      assignment_score: assignmentScore,
      technical_skill_score: technicalScore,
      problem_solving_score: problemSolvingScore,
      question_performance_score: questionStats.score,
      skill_match_score: skillMatch.score,
      weights: {
        assignment_weight: Number(config.assignment_weight),
        technical_skill_weight: Number(config.technical_skill_weight),
        problem_solving_weight: Number(config.problem_solving_weight),
        question_performance_weight: Number(config.question_performance_weight),
        skill_match_weight: Number(config.skill_match_weight),
      },
      evaluation_completeness: evaluationCompleteness,
      is_provisional: isProvisional,
      missing_components: missingComponents,
      shortlist_eligible: shortlistEligible,
      question_stats: questionStats,
      skill_match_details: {
        matched: skillMatch.matched,
        missing: skillMatch.missing,
        total: skillMatch.total,
      },
      reviewer_feedback: reviewerEval
        ? {
            reviewer_score: reviewerEval.reviewer_score,
            reviewer_notes: reviewerEval.reviewer_notes,
            final_review_status: reviewerEval.final_review_status,
          }
        : null,
      evidence_highlights: evaluation?.evaluation_report?.evidence_items?.slice(0, 4) ?? [],
      config_version: Number(config.config_version ?? 1),
      stale: false,
    },
  };
}

export function rankCampaignCandidates(rankingInputs) {
  const config = { ...DEFAULT_RANKING_CONFIG, ...(rankingInputs?.config || {}) };
  const weightValidation = validateRankingWeights(config);
  if (!weightValidation.valid) {
    throw new Error(weightValidation.error);
  }

  const campaignSkills = rankingInputs?.campaign_skills || [];
  const candidates = rankingInputs?.candidates || [];
  const tieOrder = Array.isArray(config.tie_breaker_order) && config.tie_breaker_order.length > 0
    ? config.tie_breaker_order
    : DEFAULT_RANKING_CONFIG.tie_breaker_order;

  const scored = candidates.map((c) => scoreCandidateForRanking(c, config, campaignSkills));

  scored.sort((a, b) => {
    const aHasScore = a.overall_score !== null;
    const bHasScore = b.overall_score !== null;

    if (aHasScore !== bHasScore) return aHasScore ? -1 : 1;
    if (!aHasScore && !bHasScore) {
      return a.anonymous_applicant_id.localeCompare(b.anonymous_applicant_id);
    }

    if (b.overall_score !== a.overall_score) {
      return b.overall_score - a.overall_score;
    }

    // Deterministic job-relevant tie-breakers
    for (const key of tieOrder) {
      const aVal = a.score_breakdown[key];
      const bVal = b.score_breakdown[key];
      const aNum = aVal === null || aVal === undefined ? -1 : Number(aVal);
      const bNum = bVal === null || bVal === undefined ? -1 : Number(bVal);
      if (bNum !== aNum) return bNum - aNum;
    }

    if (b.score_breakdown.evaluation_completeness !== a.score_breakdown.evaluation_completeness) {
      return b.score_breakdown.evaluation_completeness - a.score_breakdown.evaluation_completeness;
    }

    const timeDiff = new Date(a.applied_at).getTime() - new Date(b.applied_at).getTime();
    if (timeDiff !== 0) return timeDiff;

    return a.anonymous_applicant_id.localeCompare(b.anonymous_applicant_id);
  });

  let nextPos = 1;
  return scored.map((item) => {
    const ranking_position = item.overall_score !== null ? nextPos++ : null;
    return {
      ...item,
      ranking_position,
    };
  });
}
