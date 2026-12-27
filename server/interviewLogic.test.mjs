import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkInterviewOwnershipGuard,
  validateInterviewFeedbackInput,
  validateScheduleInterviewInput,
  zonedDateTimeToUtcIso,
} from './interviewLogic.mjs';

test('1 & 8. Interview scheduling validates shortlist lock, end time > start time, timezones, and slot conflicts', () => {
  const nonShortlisted = validateScheduleInterviewInput({
    isShortlistedLocked: false,
    interviewDate: '2026-12-22',
    startTime: '10:00',
    endTime: '11:00',
    timeZone: 'Asia/Kolkata',
    interviewType: 'Online',
    meetingUrlOrLocation: 'https://meet.google.com/abc-defg-hij',
    interviewerName: 'Alex Verma',
  });
  assert.equal(nonShortlisted.ok, false);

  const badEnd = validateScheduleInterviewInput({
    isShortlistedLocked: true,
    interviewDate: '2026-12-22',
    startTime: '14:00',
    endTime: '13:30',
    timeZone: 'Asia/Kolkata',
    interviewType: 'Online',
    meetingUrlOrLocation: 'https://meet.google.com/abc-defg-hij',
    interviewerName: 'Alex Verma',
  });
  assert.equal(badEnd.ok, false);
  assert.match(badEnd.error, /after start time/i);

  // Valid IST conversion (UTC+05:30): 10:00 IST === 04:30:00Z
  const utcIso = zonedDateTimeToUtcIso('2026-12-22', '10:00', 'Asia/Kolkata');
  assert.equal(utcIso, '2026-12-22T04:30:00.000Z');

  // Overlap detection across another campaign's interview for same candidate
  const conflict = validateScheduleInterviewInput({
    isShortlistedLocked: true,
    interviewDate: '2026-12-22',
    startTime: '10:30',
    endTime: '11:30',
    timeZone: 'Asia/Kolkata',
    interviewType: 'Online',
    meetingUrlOrLocation: 'https://meet.google.com/xyz-123',
    interviewerName: 'Priya Nair',
    currentApplicationId: 'app-new',
    existingApplicantSlots: [
      {
        application_id: 'app-existing',
        interview_status: 'scheduled',
        scheduled_at: '2026-12-22T04:30:00.000Z', // 10:00 IST
        scheduled_end_at: '2026-12-22T05:30:00.000Z', // 11:00 IST
      },
    ],
  });
  assert.equal(conflict.ok, false);
  assert.match(conflict.error, /conflict/i);

  // Non-overlapping slot succeeds cleanly
  const valid = validateScheduleInterviewInput({
    isShortlistedLocked: true,
    interviewDate: '2026-12-22',
    startTime: '11:30',
    endTime: '12:15',
    timeZone: 'Asia/Kolkata',
    interviewType: 'In-person',
    meetingUrlOrLocation: 'Bengaluru HQ Room 4B',
    interviewerName: 'Priya Nair',
    currentApplicationId: 'app-new',
    existingApplicantSlots: [
      {
        application_id: 'app-existing',
        interview_status: 'scheduled',
        scheduled_at: '2026-12-22T04:30:00.000Z',
        scheduled_end_at: '2026-12-22T05:30:00.000Z',
      },
    ],
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.scheduledAtIso, '2026-12-22T06:00:00.000Z');
});

test('6 & 7. Interview feedback rubric enforces 1-5 scores and valid recruitment stage transitions', () => {
  const invalidRating = validateInterviewFeedbackInput({
    technical_knowledge: 6,
    problem_solving: 4,
    role_specific_skills: 5,
    job_relevant_communication: 4,
    overall_assessment: 5,
    recommendation: 'strong_select',
    next_application_status: 'Selected',
  });
  assert.equal(invalidRating.ok, false);

  const validFeedback = validateInterviewFeedbackInput({
    technical_knowledge: 5,
    problem_solving: 4,
    role_specific_skills: 5,
    job_relevant_communication: 4,
    overall_assessment: 5,
    recommendation: 'strong_select',
    next_application_status: 'Selected',
  });
  assert.equal(validFeedback.ok, true);
});

test('2-5 & 9. Ownership guards restrict company scheduling/feedback and isolate applicant responses', () => {
  // Applicant cannot manage/modify company interview or feedback
  assert.equal(
    checkInterviewOwnershipGuard({
      callerUserId: 'app-user-1',
      callerRole: 'applicant',
      companyOwnerUserId: 'comp-user-1',
      applicantOwnerUserId: 'app-user-1',
      action: 'company_manage',
    }).allowed,
    false
  );

  // Cross-company cannot modify another company's interview
  assert.equal(
    checkInterviewOwnershipGuard({
      callerUserId: 'comp-user-2',
      callerRole: 'company',
      companyOwnerUserId: 'comp-user-1',
      applicantOwnerUserId: 'app-user-1',
      action: 'company_manage',
    }).allowed,
    false
  );

  // Wrong applicant cannot confirm/decline another applicant's invitation
  assert.equal(
    checkInterviewOwnershipGuard({
      callerUserId: 'app-user-2',
      callerRole: 'applicant',
      companyOwnerUserId: 'comp-user-1',
      applicantOwnerUserId: 'app-user-1',
      action: 'applicant_respond',
    }).allowed,
    false
  );

  // Owning applicant CAN respond cleanly
  assert.equal(
    checkInterviewOwnershipGuard({
      callerUserId: 'app-user-1',
      callerRole: 'applicant',
      companyOwnerUserId: 'comp-user-1',
      applicantOwnerUserId: 'app-user-1',
      action: 'applicant_respond',
    }).allowed,
    true
  );
});
