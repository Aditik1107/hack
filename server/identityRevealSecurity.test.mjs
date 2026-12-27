import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertApplicantSelfAccessOnly,
  assertAuditLogImmutable,
  assertIdentityRevealAllowed,
  assertResumeDownloadAuthorized,
  buildSanitizedIdentityAuditEntry,
} from './identityRevealSecurity.mjs';

test('1. Company attempting identity access BEFORE shortlist locking is denied (403)', () => {
  const res = assertIdentityRevealAllowed({
    callerUserId: 'company-user-1',
    callerRole: 'company',
    campaignOwnerUserId: 'company-user-1',
    campaignStatus: 'published',
    shortlistLocked: false,
    applicationCampaignId: 'camp-1',
    requestedCampaignId: 'camp-1',
    applicationShortlisted: true,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 403);
  assert.match(res.error, /not been finalized and locked/i);
});

test('2. Company accessing shortlisted applicant AFTER locking is allowed', () => {
  const res = assertIdentityRevealAllowed({
    callerUserId: 'company-user-1',
    callerRole: 'company',
    campaignOwnerUserId: 'company-user-1',
    campaignStatus: 'published',
    shortlistLocked: true,
    applicationCampaignId: 'camp-1',
    requestedCampaignId: 'camp-1',
    applicationShortlisted: true,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.status, 200);
});

test('3. Company attempting to access a NON-shortlisted applicant is denied (403)', () => {
  const res = assertIdentityRevealAllowed({
    callerUserId: 'company-user-1',
    callerRole: 'company',
    campaignOwnerUserId: 'company-user-1',
    campaignStatus: 'published',
    shortlistLocked: true,
    applicationCampaignId: 'camp-1',
    requestedCampaignId: 'camp-1',
    applicationShortlisted: false,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 403);
  assert.match(res.error, /not on this campaign/i);
});

test('4. Company attempting to access ANOTHER company campaign is denied (403)', () => {
  const res = assertIdentityRevealAllowed({
    callerUserId: 'company-user-OTHER',
    callerRole: 'company',
    campaignOwnerUserId: 'company-user-1',
    campaignStatus: 'published',
    shortlistLocked: true,
    applicationCampaignId: 'camp-1',
    requestedCampaignId: 'camp-1',
    applicationShortlisted: true,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 403);
  assert.match(res.error, /another organization/i);
});

test('5. Applicant attempting to access another applicant identity is denied (403)', () => {
  const roleDenied = assertIdentityRevealAllowed({
    callerUserId: 'applicant-1',
    callerRole: 'applicant',
    campaignOwnerUserId: 'company-user-1',
    campaignStatus: 'published',
    shortlistLocked: true,
    applicationCampaignId: 'camp-1',
    requestedCampaignId: 'camp-1',
    applicationShortlisted: true,
  });
  assert.equal(roleDenied.allowed, false);
  assert.equal(roleDenied.status, 403);

  const peerDenied = assertApplicantSelfAccessOnly({
    callerUserId: 'applicant-1',
    targetApplicantUserId: 'applicant-2',
  });
  assert.equal(peerDenied.allowed, false);
  assert.equal(peerDenied.status, 403);
});

test('6. Unauthorized users cannot access private resume files before lock or cross-tenant', () => {
  const unauth = assertResumeDownloadAuthorized({
    callerUserId: null,
    callerRole: null,
    resumeOwnerUserId: 'applicant-1',
    shortlistedRevealCheck: { allowed: false },
  });
  assert.equal(unauth.allowed, false);
  assert.equal(unauth.status, 401);

  const preLockCompany = assertResumeDownloadAuthorized({
    callerUserId: 'company-user-1',
    callerRole: 'company',
    resumeOwnerUserId: 'applicant-1',
    shortlistedRevealCheck: { allowed: false, status: 403 },
  });
  assert.equal(preLockCompany.allowed, false);
  assert.equal(preLockCompany.status, 403);

  const postLockCompany = assertResumeDownloadAuthorized({
    callerUserId: 'company-user-1',
    callerRole: 'company',
    resumeOwnerUserId: 'applicant-1',
    shortlistedRevealCheck: { allowed: true, status: 200 },
  });
  assert.equal(postLockCompany.allowed, true);
});

test('7 & 8. Identity audit logs sanitize sensitive strings, are append-only, and block modifications', () => {
  const logEntry = buildSanitizedIdentityAuditEntry({
    companyUserId: 'company-user-1',
    campaignId: 'camp-1',
    applicationId: 'app-1',
    action: 'download_resume',
    purpose: 'Interview prep Bearer secret.jwt.token password=mysecret',
  });
  assert.equal(logEntry.company_user_id, 'company-user-1');
  assert.equal(logEntry.action, 'download_resume');
  assert.equal(logEntry.purpose.includes('secret.jwt.token'), false);
  assert.equal(logEntry.purpose.includes('mysecret'), false);

  assert.equal(assertAuditLogImmutable('UPDATE').allowed, false);
  assert.equal(assertAuditLogImmutable('DELETE').allowed, false);
  assert.equal(assertAuditLogImmutable('INSERT').allowed, true);
});
