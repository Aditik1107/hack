import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RANKING_CONFIG,
  rankCampaignCandidates,
  scoreCandidateForRanking,
  validateRankingWeights,
} from './rankingEngine.mjs';

test('1 & 2. Weight validation rejects invalid sums and validates exact 100% configs', () => {
  const valid = validateRankingWeights(DEFAULT_RANKING_CONFIG);
  assert.equal(valid.valid, true);
  assert.equal(valid.total, 100);

  const tooLow = validateRankingWeights({
    assignment_weight: 30,
    technical_skill_weight: 25,
    problem_solving_weight: 15,
    question_performance_weight: 15,
    skill_match_weight: 10,
  });
  assert.equal(tooLow.valid, false);
  assert.equal(tooLow.total, 95);

  const negative = validateRankingWeights({
    assignment_weight: -5,
    technical_skill_weight: 40,
    problem_solving_weight: 30,
    question_performance_weight: 20,
    skill_match_weight: 15,
  });
  assert.equal(negative.valid, false);
});

test('3. Candidate score calculation normalizes 5 factors accurately without treating missing data as zero', () => {
  const campaignSkills = [
    { skill_name: 'Python', skill_category: 'required_technical' },
    { skill_name: 'SQL', skill_category: 'required_technical' },
  ];

  // Candidate with complete evaluations across all 5 factors
  const completeCandidate = {
    application_id: 'app-1',
    anonymous_applicant_id: 'MI-11111111',
    application_status: 'Submitted',
    applied_at: '2026-12-10T10:00:00Z',
    evaluation: {
      overall_score: 80,
      technical_score: 84,
      problem_solving_score: 90,
      evaluation_report: {
        matched_skills: ['Python', 'SQL'],
        evidence_items: ['Submitted clean rate-limiter module with unit tests.'],
      },
    },
    reviewer_evaluation: {
      reviewer_score: 88, // Human override replaces 80 -> 88
      reviewer_notes: 'Strong architectural clarity.',
      final_review_status: 'verified',
    },
    question_responses: [
      { review_status: 'satisfactory' },
      { review_status: 'satisfactory' },
    ],
    demonstrated_skill_names: ['Python', 'SQL'],
  };

  const fullResult = scoreCandidateForRanking(
    completeCandidate,
    DEFAULT_RANKING_CONFIG,
    campaignSkills
  );

  // Expected: (88*0.35 + 84*0.25 + 90*0.15 + 100*0.15 + 100*0.10) = 30.8 + 21 + 13.5 + 15 + 10 = 90.3
  assert.equal(fullResult.overall_score, 90.3);
  assert.equal(fullResult.evaluation_status, 'complete');
  assert.equal(fullResult.score_breakdown.is_provisional, false);
  assert.equal(fullResult.score_breakdown.evaluation_completeness, 100);

  // Candidate with missing question reviews (unreviewed) — must NOT treat question score as 0!
  const provisionalCandidate = {
    ...completeCandidate,
    application_id: 'app-2',
    anonymous_applicant_id: 'MI-22222222',
    question_responses: [{ review_status: 'pending' }],
  };

  const provResult = scoreCandidateForRanking(
    provisionalCandidate,
    DEFAULT_RANKING_CONFIG,
    campaignSkills
  );

  // Available weight = 35 + 25 + 15 + 10 = 85%.
  // Weighted sum = 30.8 + 21 + 13.5 + 10 = 75.3 -> normalized = 75.3 / 85 * 100 = 88.59
  assert.equal(provResult.overall_score, 88.59);
  assert.equal(provResult.evaluation_status, 'provisional');
  assert.equal(provResult.score_breakdown.is_provisional, true);
  assert.equal(provResult.score_breakdown.question_performance_score, null);
  assert.equal(provResult.score_breakdown.evaluation_completeness, 85);

  // Completely unevaluated candidate -> overall_score must remain null & status 'pending'
  const unevaluated = {
    application_id: 'app-3',
    anonymous_applicant_id: 'MI-33333333',
    application_status: 'Applied',
    applied_at: '2026-12-10T11:00:00Z',
    evaluation: null,
    question_responses: [],
    demonstrated_skill_names: [],
  };

  const pendingResult = scoreCandidateForRanking(
    unevaluated,
    DEFAULT_RANKING_CONFIG,
    campaignSkills
  );
  assert.equal(pendingResult.overall_score, null);
  assert.equal(pendingResult.evaluation_status, 'pending');
});

test('4 & 5. Ranking order and consistent tie-breaking resolve ties deterministically', () => {
  const inputs = {
    config: DEFAULT_RANKING_CONFIG,
    campaign_skills: [{ skill_name: 'React', skill_category: 'required_technical' }],
    candidates: [
      {
        application_id: 'app-pending',
        anonymous_applicant_id: 'MI-PEND0001',
        application_status: 'Applied',
        applied_at: '2026-12-09T09:00:00Z',
        evaluation: null,
        question_responses: [],
        demonstrated_skill_names: [],
      },
      // Tie candidate B: identical overall score if weights produce tie, lower assignment score
      {
        application_id: 'app-tie-lower-assign',
        anonymous_applicant_id: 'MI-TIE00002',
        application_status: 'Submitted',
        applied_at: '2026-12-10T09:00:00Z',
        evaluation: {
          overall_score: 70,
          technical_score: 80,
          problem_solving_score: 80,
          evaluation_report: { matched_skills: ['React'], evidence_items: [] },
        },
        question_responses: [{ review_status: 'satisfactory' }],
        demonstrated_skill_names: ['React'],
      },
      // Tie candidate A: higher assignment score -> wins tie-breaker #1 ('assignment_score')
      {
        application_id: 'app-tie-higher-assign',
        anonymous_applicant_id: 'MI-TIE00001',
        application_status: 'Submitted',
        applied_at: '2026-12-11T09:00:00Z',
        evaluation: {
          overall_score: 90,
          technical_score: 60,
          problem_solving_score: 80,
          evaluation_report: { matched_skills: ['React'], evidence_items: [] },
        },
        question_responses: [{ review_status: 'satisfactory' }],
        demonstrated_skill_names: ['React'],
      },
    ],
  };

  // Equalize weights on assignment(25) vs technical(25) so overall_score ties at 83.5
  inputs.config = {
    ...DEFAULT_RANKING_CONFIG,
    assignment_weight: 25,
    technical_skill_weight: 25,
    problem_solving_weight: 20,
    question_performance_weight: 20,
    skill_match_weight: 10,
  };

  const ranked = rankCampaignCandidates(inputs);
  assert.equal(ranked.length, 3);
  // Both tied at 83.5: MI-TIE00001 has assignment_score 90 > MI-TIE00002's 70, so #1 wins!
  assert.equal(ranked[0].overall_score, ranked[1].overall_score);
  assert.equal(ranked[0].anonymous_applicant_id, 'MI-TIE00001');
  assert.equal(ranked[0].ranking_position, 1);
  assert.equal(ranked[1].anonymous_applicant_id, 'MI-TIE00002');
  assert.equal(ranked[1].ranking_position, 2);
  // Unevaluated pending applicant sits last with null position
  assert.equal(ranked[2].anonymous_applicant_id, 'MI-PEND0001');
  assert.equal(ranked[2].ranking_position, null);
});

test('6. Explanation accurately reflects observed evidence without unsupported claims', () => {
  const result = scoreCandidateForRanking(
    {
      application_id: 'app-ev',
      anonymous_applicant_id: 'MI-EV000001',
      application_status: 'Submitted',
      applied_at: '2026-12-10T09:00:00Z',
      evaluation: {
        overall_score: 91,
        technical_score: 89,
        problem_solving_score: 86,
        evaluation_report: {
          matched_skills: ['TypeScript'],
          evidence_items: ['Built modular notification worker with backoff retries.'],
        },
      },
      question_responses: [
        { review_status: 'satisfactory' },
        { review_status: 'needs_clarification' },
      ],
      demonstrated_skill_names: ['TypeScript'],
    },
    DEFAULT_RANKING_CONFIG,
    [
      { skill_name: 'TypeScript', skill_category: 'required_technical' },
      { skill_name: 'Docker', skill_category: 'preferred_technical' },
    ]
  );

  assert.equal(result.evaluation_status, 'needs_review');
  assert.match(result.explanation, /91\/100/);
  assert.match(result.explanation, /TypeScript/);
  assert.match(result.explanation, /1\/2 reviewed questions marked satisfactory/);
  assert.match(result.explanation, /Built modular notification worker/);
});
