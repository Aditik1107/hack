/**
 * Pure interview scheduling, conflict detection, timezone conversion,
 * feedback rubric validation, and role guard logic for MeritIQ Week 5 Step 2.
 */

export function zonedDateTimeToUtcIso(dateStr, timeStr, timeZone = 'UTC') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) {
    throw new Error('Invalid date format (expected YYYY-MM-DD).');
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(String(timeStr || ''))) {
    throw new Error('Invalid time format (expected HH:MM).');
  }

  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss] = normalizedTime.split(':').map(Number);
  const utcGuess = Date.UTC(y, m - 1, d, hh, mm, ss);

  // Determine offset between UTC and target IANA timezone cleanly using Intl.DateTimeFormat
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(new Date(utcGuess)).map((p) => [p.type, p.value])
  );

  const tzAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === '24' ? '00' : parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );

  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs).toISOString();
}

export function validateScheduleInterviewInput({
  isShortlistedLocked,
  interviewDate,
  startTime,
  endTime,
  timeZone,
  interviewType,
  meetingUrlOrLocation,
  interviewerName,
  existingApplicantSlots = [],
  currentApplicationId,
}) {
  if (!isShortlistedLocked) {
    return {
      ok: false,
      error: 'Only locked shortlisted applicants can be scheduled for interviews.',
    };
  }
  if (!interviewDate || !startTime || !endTime) {
    return { ok: false, error: 'Interview date, start time, and end time are required.' };
  }
  if (!['Online', 'In-person'].includes(interviewType)) {
    return { ok: false, error: 'Interview type must be Online or In-person.' };
  }
  if (!String(meetingUrlOrLocation || '').trim()) {
    return {
      ok: false,
      error:
        interviewType === 'Online'
          ? 'Meeting URL is required for Online interviews.'
          : 'Interview location is required for In-person interviews.',
    };
  }
  if (!String(interviewerName || '').trim()) {
    return { ok: false, error: 'Interviewer name is required.' };
  }

  let scheduledAtIso;
  let scheduledEndAtIso;
  try {
    scheduledAtIso = zonedDateTimeToUtcIso(interviewDate, startTime, timeZone || 'UTC');
    scheduledEndAtIso = zonedDateTimeToUtcIso(interviewDate, endTime, timeZone || 'UTC');
  } catch (err) {
    return { ok: false, error: err.message };
  }

  const startMs = new Date(scheduledAtIso).getTime();
  const endMs = new Date(scheduledEndAtIso).getTime();

  if (endMs <= startMs) {
    return { ok: false, error: 'Interview end time must be strictly after start time.' };
  }

  // Overlap conflict detection across campaigns for the same applicant
  const activeStatuses = new Set([
    'scheduled',
    'confirmed',
    'reschedule_requested',
    'interview_requested',
  ]);

  for (const slot of existingApplicantSlots) {
    if (slot.application_id === currentApplicationId) continue;
    if (!activeStatuses.has(slot.interview_status)) continue;
    if (!slot.scheduled_at || !slot.scheduled_end_at) continue;

    const existingStart = new Date(slot.scheduled_at).getTime();
    const existingEnd = new Date(slot.scheduled_end_at).getTime();
    if (existingStart < endMs && existingEnd > startMs) {
      return {
        ok: false,
        error: 'Scheduling conflict: candidate already has an overlapping interview slot.',
      };
    }
  }

  return {
    ok: true,
    error: null,
    scheduledAtIso,
    scheduledEndAtIso,
  };
}

export function validateInterviewFeedbackInput(input) {
  const numericFields = [
    'technical_knowledge',
    'problem_solving',
    'role_specific_skills',
    'job_relevant_communication',
    'overall_assessment',
  ];

  for (const field of numericFields) {
    const val = Number(input[field]);
    if (!Number.isInteger(val) || val < 1 || val > 5) {
      return { ok: false, error: `${field} must be an integer rating between 1 and 5.` };
    }
  }

  if (!['strong_select', 'select', 'hold', 'not_selected'].includes(input.recommendation)) {
    return { ok: false, error: 'Invalid interview recommendation.' };
  }

  if (!['Interview Completed', 'Selected', 'Not Selected'].includes(input.next_application_status)) {
    return { ok: false, error: 'Invalid recruitment stage update.' };
  }

  return { ok: true, error: null };
}

export function checkInterviewOwnershipGuard({
  callerUserId,
  callerRole,
  companyOwnerUserId,
  applicantOwnerUserId,
  action,
}) {
  if (!callerUserId) return { allowed: false, status: 401 };
  if (action === 'company_manage') {
    return callerRole === 'company' && callerUserId === companyOwnerUserId
      ? { allowed: true, status: 200 }
      : { allowed: false, status: 403 };
  }
  if (action === 'applicant_respond') {
    return callerRole === 'applicant' && callerUserId === applicantOwnerUserId
      ? { allowed: true, status: 200 }
      : { allowed: false, status: 403 };
  }
  return { allowed: false, status: 403 };
}
