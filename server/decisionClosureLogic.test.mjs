import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeApplicantResultProjection,
  computeClosureSummarySnapshot,
  validateFinalDecisionRequest,
  validateOfferAction,
} from './decisionClosureLogic.mjs';

test('1 & 2. Decision rules enforce shortlisted-only, company ownership, and post-closure lock with controlled audit override', () => {
  // Non-shortlisted blocked
  const nonShortlisted = validateFinalDecisionRequest({
    callerUserId: 'comp-1',
    callerRole: 'company',
    campaignOwnerUserId: 'comp-1',
    campaignStatus: 'published',
    isShortlistedLocked: false,
    decisionStatus: 'Selected',
    decisionReason: 'Strong assignment and interview performance.',
  });
  assert.equal(nonShortlisted.ok, false);
  assert.equal(nonShortlisted.status, 403);

  // Cross-company blocked
  const wrongCompany = validateFinalDecisionRequest({
    callerUserId: 'comp-OTHER',
    callerRole: 'company',
    campaignOwnerUserId: 'comp-1',
    campaignStatus: 'published',
    isShortlistedLocked: true,
    decisionStatus: 'Selected',
    decisionReason: 'Strong performance.',
  });
  assert.equal(wrongCompany.ok, false);
  assert.equal(wrongCompany.status, 403);

  // Selected / Waitlisted / Not Selected succeed for authorized company
  for (const st of ['Selected', 'Waitlisted', 'Not Selected']) {
    const res = validateFinalDecisionRequest({
      callerUserId: 'comp-1',
      callerRole: 'company',
      campaignOwnerUserId: 'comp-1',
      campaignStatus: 'published',
      isShortlistedLocked: true,
      decisionStatus: st,
      decisionReason: `Evidence-grounded evaluation outcome: ${st}.`,
    });
    assert.equal(res.ok, true);
  }

  // Closed campaign blocks direct modification
  const closedDirect = validateFinalDecisionRequest({
    callerUserId: 'comp-1',
    callerRole: 'company',
    campaignOwnerUserId: 'comp-1',
    campaignStatus: 'closed',
    isShortlistedLocked: true,
    decisionStatus: 'Waitlisted',
    decisionReason: 'Changing status directly.',
  });
  assert.equal(closedDirect.ok, false);
  assert.equal(closedDirect.status, 403);

  // Controlled audited correction succeeds with >= 10 char reason
  const controlledCorrection = validateFinalDecisionRequest({
    callerUserId: 'comp-1',
    callerRole: 'company',
    campaignOwnerUserId: 'comp-1',
    campaignStatus: 'closed',
    isShortlistedLocked: true,
    decisionStatus: 'Selected',
    decisionReason: 'Backfill vacancy opened.',
    isControlledCorrection: true,
    correctionReason: 'Approved headcount backfill promotion from Waitlisted pool.',
  });
  assert.equal(controlledCorrection.ok, true);
});

test('3. Applicant result projection hides internal reviewer_notes and Offer Drafted and blocks peer reads', () => {
  const peerBlocked = buildSafeApplicantResultProjection({
    callerUserId: 'app-user-2',
    applicationOwnerUserId: 'app-user-1',
    applicationRecord: { id: 'app-1', application_status: 'Selected' },
    decisionRecord: {
      decision_status: 'Selected',
      decision_reason: 'Strong systems skills.',
      applicant_feedback: 'Great database schema design.',
      reviewer_notes: 'INTERNAL CONFIDENTIAL NOTE',
      decided_by: 'comp-user-1',
      decided_at: '2026-12-18T10:00:00Z',
    },
    offerRecord: { offer_status: 'Offer Drafted', offer_summary: 'Internal draft' },
  });
  assert.equal(peerBlocked.ok, false);
  assert.equal(peerBlocked.status, 403);

  const selfView = buildSafeApplicantResultProjection({
    callerUserId: 'app-user-1',
    applicationOwnerUserId: 'app-user-1',
    applicationRecord: { id: 'app-1', application_status: 'Selected' },
    decisionRecord: {
      decision_status: 'Selected',
      decision_reason: 'Strong systems skills.',
      applicant_feedback: 'Great database schema design.',
      reviewer_notes: 'INTERNAL CONFIDENTIAL NOTE',
      decided_by: 'comp-user-1',
      decided_at: '2026-12-18T10:00:00Z',
    },
    offerRecord: { offer_status: 'Offer Drafted', offer_summary: 'Internal draft' },
  });
  assert.equal(selfView.ok, true);
  assert.equal(selfView.data.offer, null); // Offer Drafted stayed hidden!
  assert.equal('reviewer_notes' in selfView.data.decision, false);
  assert.equal('decided_by' in selfView.data.decision, false);
  assert.equal(selfView.data.decision.applicant_feedback, 'Great database schema design.');
});

test('4. Offer management enforces Selected-only issuance and expiry/sent rules', () => {
  const offerToWaitlisted = validateOfferAction({
    callerRole: 'company',
    decisionStatus: 'Waitlisted',
    campaignStatus: 'published',
    targetOfferStatus: 'Offer Sent',
  });
  assert.equal(offerToWaitlisted.ok, false);

  const validOfferSend = validateOfferAction({
    callerRole: 'company',
    decisionStatus: 'Selected',
    campaignStatus: 'published',
    targetOfferStatus: 'Offer Sent',
  });
  assert.equal(validOfferSend.ok, true);

  const expiredAccept = validateOfferAction({
    callerRole: 'applicant',
    decisionStatus: 'Selected',
    campaignStatus: 'published',
    currentOfferStatus: 'Offer Sent',
    targetOfferStatus: 'Accepted',
    expiresAt: '2026-12-01',
    todayStr: '2026-12-18',
  });
  assert.equal(expiredAccept.ok, false);

  const validAccept = validateOfferAction({
    callerRole: 'applicant',
    decisionStatus: 'Selected',
    campaignStatus: 'published',
    currentOfferStatus: 'Offer Sent',
    targetOfferStatus: 'Accepted',
    expiresAt: '2026-12-30',
    todayStr: '2026-12-18',
  });
  assert.equal(validAccept.ok, true);
});

test('5. Campaign closure builds non-PII recruitment summary and blocks double closure', () => {
  const closure = computeClosureSummarySnapshot({
    campaignStatus: 'published',
    applications: [{ shortlisted: true }, { shortlisted: true }, { shortlisted: false }],
    decisions: [
      { decision_status: 'Selected' },
      { decision_status: 'Waitlisted' },
    ],
    offers: [{ offer_status: 'Accepted' }],
  });
  assert.equal(closure.ok, true);
  assert.deepEqual(closure.summary, {
    total_applications: 3,
    shortlisted_count: 2,
    selected_count: 1,
    waitlisted_count: 1,
    not_selected_count: 0,
    offers_sent_count: 1,
    offers_accepted_count: 1,
  });

  const doubleClose = computeClosureSummarySnapshot({
    campaignStatus: 'closed',
    applications: [],
    decisions: [],
    offers: [],
  });
  assert.equal(doubleClose.ok, false);
  assert.equal(doubleClose.status, 409);
});
