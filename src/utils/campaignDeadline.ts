import type { CampaignAssignment, HiringCampaign } from '@/types/campaign';

/** Returns local calendar date in YYYY-MM-DD format. */
export function getLocalTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns true if a YYYY-MM-DD date (past local today) or ISO timestamp (past now)
 * has already elapsed.
 */
export function isDeadlineElapsed(
  dateOrIso: string | null | undefined,
  now: Date = new Date()
): boolean {
  const trimmed = dateOrIso?.trim();
  if (!trimmed) return false;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed < getLocalTodayDateString(now);
  }

  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;
  return parsed < now.getTime();
}

/**
 * Returns true when a campaign is no longer accepting new applications
 * (non-published status, elapsed application deadline, or elapsed assignment deadline).
 */
export function isCampaignApplicationClosed(
  campaign: Pick<HiringCampaign, 'status' | 'application_deadline'>,
  assignment?: Pick<CampaignAssignment, 'submission_deadline'> | null,
  now: Date = new Date()
): boolean {
  if (campaign.status !== 'published') return true;
  if (isDeadlineElapsed(campaign.application_deadline, now)) return true;
  if (assignment?.submission_deadline && isDeadlineElapsed(assignment.submission_deadline, now)) {
    return true;
  }
  return false;
}
