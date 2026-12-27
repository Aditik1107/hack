import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlindSnapshotDataServer,
  buildShortlistProposalServer,
  mapApplicantPostLockStatus,
  validateShortlistLockPrecheck,
} from './shortlistEngine.mjs';

const sampleConfig = {
  config_version: 2,
  maximum_shortlist_size: 2,
  minimum_qualifying_score: 75,
  require_evaluation_completion: true,
  tie_breaker_order: ['assignment_score', 'question_performance_score'],
};

const sampleCandidates = [
  {
    application_id: 'app-1',
    anonymous_applicant_id: 'MI-TOP00001',
    overall_score: 88,
    ranking_position: 1,
    evaluation_status: 'complete',
    score_breakdown: {
      assignment_score: 92,
      evaluation_completeness: 100,
      is_provisional: false,
    },
  },
  {
    application_id: 'app-2',
    anonymous_applicant_id: 'MI-TOP00002',
    overall_score: 88,
    ranking_position: 2,
    evaluation_status: 'complete',
    score_breakdown: {
      assignment_score: 84,
      evaluation_completeness: 100,
      is_provisional: false,
    },
  },
  {
    application_id: 'app-3',
    anonymous_applicant_id: 'MI-RES00003',
    overall_score: 80,
    ranking_position: 3,
    evaluation_status: 'complete',
    score_breakdown: {
      assignment_score: 80,
      evaluation_completeness: 100,
      is_provisional: false,
    },
  },
  {
    application_id: 'app-4',
    anonymous_applicant_id: 'MI-INC00004',
    overall_score: 86,
    ranking_position: 4,
    evaluation_status: 'provisional',
    score_breakdown: {
      assignment_score: 86,
      evaluation_completeness: 85,
      is_provisional: true,
      missing_components: ['Personalized questions'],
    },
  },
  {
    application_id: 'app-5',
    anonymous_applicant_id: 'MI-LOW00005',
    overall_score: 62,
    ranking_position: 5,
    evaluation_status: 'complete',
    score_breakdown: {
      assignment_score: 60,
      evaluation_completeness: 100,
      is_provisional: false,
    },
  },
];

test('1-5. Shortlist preview enforces max size, min threshold, incomplete handling, and tie notes', () => {
  const summary = buildShortlistProposalServer(sampleCandidates, sampleConfig);

  assert.equal(summary.proposed.length, 2);
  assert.deepEqual(
    summary.proposed.map((p) => p.candidate.anonymous_applicant_id),
    ['MI-TOP00001', 'MI-TOP00002']
  );
  // Equal score explanation attached
  assert.match(summary.proposed[0].tieNote, /Tied at 88\/100/);

  // Non-proposed candidates are explicitly categorized & never silently omitted
  const byAnon = new Map(
    summary.nonProposed.map((item) => [item.candidate.anonymous_applicant_id, item])
  );
  assert.equal(byAnon.get('MI-RES00003')?.category, 'eligible_reserve');
  assert.equal(byAnon.get('MI-INC00004')?.category, 'incomplete_evaluation');
  assert.match(byAnon.get('MI-INC00004')?.eligibilityReason, /Personalized questions/);
  assert.equal(byAnon.get('MI-LOW00005')?.category, 'below_threshold');
});

test('6-8 & 10. Shortlist locking enforces limits, prevents double-locking, and excludes PII from snapshots', () => {
  const summary = buildShortlistProposalServer(sampleCandidates, sampleConfig);
  const selectedIds = ['app-1', 'app-2'];

  const tooMany = validateShortlistLockPrecheck({
    selectedIds: ['app-1', 'app-2', 'app-3'],
    maxShortlistSize: 2,
    existingLocked: false,
  });
  assert.equal(tooMany.ok, false);

  const alreadyLocked = validateShortlistLockPrecheck({
    selectedIds,
    maxShortlistSize: 2,
    existingLocked: true,
  });
  assert.equal(alreadyLocked.ok, false);

  const validCheck = validateShortlistLockPrecheck({
    selectedIds,
    maxShortlistSize: 2,
    existingLocked: false,
  });
  assert.equal(validCheck.ok, true);

  const snapshot = buildBlindSnapshotDataServer(selectedIds, summary, sampleConfig);
  const serialized = JSON.stringify(snapshot);
  assert.equal(snapshot.selected_candidates.length, 2);
  assert.equal(snapshot.excluded_candidates.length, 3);
  for (const forbidden of ['college_name', 'email', 'phone', 'full_name']) {
    assert.equal(serialized.includes(forbidden), false);
  }
});

test('9. Applicant post-lock status visibility maps honestly without revealing peer scores', () => {
  assert.equal(
    mapApplicantPostLockStatus({ isSelected: true, evaluationStatus: 'complete' }),
    'Shortlisted'
  );
  assert.equal(
    mapApplicantPostLockStatus({ isSelected: false, evaluationStatus: 'provisional' }),
    'Awaiting Final Review'
  );
  assert.equal(
    mapApplicantPostLockStatus({ isSelected: false, evaluationStatus: 'complete' }),
    'Not Shortlisted'
  );
});
