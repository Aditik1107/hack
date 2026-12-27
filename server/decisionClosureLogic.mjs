/**
 * Pure Final Recruitment Decision, Offer Management, Closure & RLS Guard Rules
 * for MeritIQ Step 19.
 */

export function validateFinalDecisionRequest({
  callerUserId,
  callerRole,
  campaignOwnerUserId,
  campaignStatus,
  isShortlistedLocked,
  decisionStatus,
  decisionReason,
  isControlledCorrection = false,
  correctionReason = '',
}) {
  if (!callerUserId) return { ok: false, status: 401, error: 'Authentication required.' };
  if (callerRole !== 'company' || callerUserId !== campaignOwnerUserId) {
    return {
      ok: false,
      status: 403,
      error: 'Only authorized members of the owning company may record final decisions.',
    };
  }
  if (!isShortlistedLocked) {
    return {
      ok: false,
      status: 403,
      error: 'Only shortlisted applicants in a locked shortlist can receive final decisions.',
    };
  }
  if (!['Selected', 'Waitlisted', 'Not Selected'].includes(decisionStatus)) {
    return { ok: false, status: 400, error: 'Invalid decision status.' };
  }
  if (String(decisionReason || '').trim().length < 5) {
    return { ok: false, status: 400, error: 'Job-related decision reason is required.' };
  }
  if (campaignStatus === 'closed') {
    if (!isControlledCorrection) {
      return {
        ok: false,
        status: 403,
        error: 'Campaign is closed. Direct decision edits are blocked.',
      };
    }
    if (String(correctionReason || '').trim().length < 10) {
      return {
        ok: false,
        status: 400,
        error: 'Controlled correction requires an audit reason (min 10 characters).',
      };
    }
  }
  return { ok: true, status: 200, error: null };
}

export function validateOfferAction({
  callerRole,
  decisionStatus,
  campaignStatus,
  currentOfferStatus,
  targetOfferStatus,
  expiresAt,
  todayStr,
}) {
  if (campaignStatus === 'closed') {
    return { ok: false, status: 403, error: 'Campaign is closed; offers cannot be modified.' };
  }

  if (callerRole === 'company') {
    if (decisionStatus !== 'Selected') {
      return {
        ok: false,
        status: 403,
        error: 'Offers can only be issued for Selected applicants.',
      };
    }
    if (!['Offer Drafted', 'Offer Sent', 'Expired'].includes(targetOfferStatus)) {
      return { ok: false, status: 400, error: 'Invalid company offer status transition.' };
    }
    return { ok: true, status: 200, error: null };
  }

  if (callerRole === 'applicant') {
    if (!['Accepted', 'Declined'].includes(targetOfferStatus)) {
      return { ok: false, status: 400, error: 'Applicant response must be Accepted or Declined.' };
    }
    if (currentOfferStatus !== 'Offer Sent') {
      return { ok: false, status: 403, error: 'Only sent active offers can be accepted or declined.' };
    }
    if (expiresAt && todayStr && expiresAt < todayStr) {
      return { ok: false, status: 403, error: 'This offer has expired.' };
    }
    return { ok: true, status: 200, error: null };
  }

  return { ok: false, status: 403, error: 'Unauthorized offer action.' };
}

export function buildSafeApplicantResultProjection({
  callerUserId,
  applicationOwnerUserId,
  applicationRecord,
  decisionRecord,
  offerRecord,
}) {
  if (!callerUserId || callerUserId !== applicationOwnerUserId) {
    return { ok: false, status: 403, error: 'Unauthorized: cannot view another applicant result.' };
  }

  const safeDecision = decisionRecord
    ? {
        decision_status: decisionRecord.decision_status,
        decision_reason: decisionRecord.decision_reason,
        applicant_feedback: decisionRecord.applicant_feedback,
        decided_at: decisionRecord.decided_at,
        // reviewer_notes & decided_by intentionally excluded
      }
    : null;

  const safeOffer =
    offerRecord && offerRecord.offer_status !== 'Offer Drafted'
      ? {
          offer_status: offerRecord.offer_status,
          offer_summary: offerRecord.offer_summary,
          next_steps_instructions: offerRecord.next_steps_instructions,
          expires_at: offerRecord.expires_at,
        }
      : null;

  return {
    ok: true,
    status: 200,
    data: {
      application_id: applicationRecord.id,
      application_status: applicationRecord.application_status,
      decision: safeDecision,
      offer: safeOffer,
    },
  };
}

export function computeClosureSummarySnapshot({ campaignStatus, applications, decisions, offers }) {
  if (campaignStatus === 'closed') {
    return { ok: false, status: 409, error: 'Campaign is already closed.' };
  }

  const summary = {
    total_applications: applications.length,
    shortlisted_count: applications.filter((a) => a.shortlisted).length,
    selected_count: decisions.filter((d) => d.decision_status === 'Selected').length,
    waitlisted_count: decisions.filter((d) => d.decision_status === 'Waitlisted').length,
    not_selected_count: decisions.filter((d) => d.decision_status === 'Not Selected').length,
    offers_sent_count: offers.filter((o) =>
      ['Offer Sent', 'Accepted', 'Declined', 'Expired'].includes(o.offer_status)
    ).length,
    offers_accepted_count: offers.filter((o) => o.offer_status === 'Accepted').length,
  };

  return { ok: true, status: 200, summary };
}
