/**
 * Server-side authorization invariants mirroring PostgreSQL RLS &
 * `public.can_company_reveal_candidate` for MeritIQ Week 5 Identity Reveal.
 */

export function assertIdentityRevealAllowed({
  callerUserId,
  callerRole,
  campaignOwnerUserId,
  campaignStatus,
  shortlistLocked,
  applicationCampaignId,
  requestedCampaignId,
  applicationShortlisted,
}) {
  if (!callerUserId) {
    return { allowed: false, status: 401, error: 'Authentication required.' };
  }
  if (callerRole !== 'company') {
    return {
      allowed: false,
      status: 403,
      error: 'Only authorized company users may reveal shortlisted candidates.',
    };
  }
  if (!campaignOwnerUserId || callerUserId !== campaignOwnerUserId) {
    return {
      allowed: false,
      status: 403,
      error: 'Unauthorized: campaign belongs to another organization.',
    };
  }
  if (!['published', 'closed'].includes(campaignStatus)) {
    return {
      allowed: false,
      status: 403,
      error: 'Campaign is not in a valid post-shortlisting state.',
    };
  }
  if (!shortlistLocked) {
    return {
      allowed: false,
      status: 403,
      error: 'Identity reveal blocked: shortlist has not been finalized and locked yet.',
    };
  }
  if (applicationCampaignId !== requestedCampaignId || !applicationShortlisted) {
    return {
      allowed: false,
      status: 403,
      error: 'Identity reveal denied: applicant is not on this campaign’s locked shortlist.',
    };
  }
  return { allowed: true, status: 200, error: null };
}

export function assertApplicantSelfAccessOnly({ callerUserId, targetApplicantUserId }) {
  if (!callerUserId || callerUserId !== targetApplicantUserId) {
    return {
      allowed: false,
      status: 403,
      error: 'Applicants cannot access other applicants’ identity records.',
    };
  }
  return { allowed: true, status: 200, error: null };
}

export function assertResumeDownloadAuthorized({
  callerUserId,
  callerRole,
  resumeOwnerUserId,
  shortlistedRevealCheck,
}) {
  if (!callerUserId) {
    return { allowed: false, status: 401, error: 'Authentication required for private storage.' };
  }
  if (callerRole === 'applicant' && callerUserId === resumeOwnerUserId) {
    return { allowed: true, status: 200, error: null };
  }
  if (callerRole === 'company' && shortlistedRevealCheck?.allowed) {
    return { allowed: true, status: 200, error: null };
  }
  return {
    allowed: false,
    status: 403,
    error: 'Unauthorized resume access denied by private storage policy.',
  };
}

export function assertAuditLogImmutable(operation) {
  const op = String(operation || '').toUpperCase();
  if (op === 'UPDATE' || op === 'DELETE') {
    return {
      allowed: false,
      status: 403,
      error: 'Identity access audit logs are immutable and cannot be modified or deleted.',
    };
  }
  return { allowed: true, status: 200, error: null };
}

export function buildSanitizedIdentityAuditEntry({
  companyUserId,
  campaignId,
  applicationId,
  action,
  purpose,
}) {
  const cleanPurpose = String(purpose || 'post_shortlist_interview_coordination')
    .replace(/bearer\s+[a-z0-9._-]+/gi, '[redacted]')
    .replace(/password\s*[:=]\s*\S+/gi, '[redacted]')
    .slice(0, 240);

  return {
    company_user_id: companyUserId,
    campaign_id: campaignId,
    application_id: applicationId,
    action,
    purpose: cleanPurpose,
    accessed_at: new Date().toISOString(),
  };
}
