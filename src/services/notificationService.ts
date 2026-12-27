import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { ApplicantApplicationBundle, AppNotification } from '@/types/application';
import type { AuthServiceResponse } from '@/types/auth';

export async function fetchNotifications(
  userId: string
): Promise<AuthServiceResponse<AppNotification[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: error.message,
    };
  }

  return {
    ok: true,
    message: 'Notifications loaded.',
    data: (data ?? []) as AppNotification[],
  };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
}

/**
 * Generates real-time upcoming assignment deadline reminders (within 48h)
 * for pending drafts without dispatching any external emails.
 */
export function buildUpcomingDeadlineAlerts(
  bundles: ApplicantApplicationBundle[]
): AppNotification[] {
  const nowMs = Date.now();
  const fortyEightHoursMs = 48 * 60 * 60 * 1000;
  const alerts: AppNotification[] = [];

  for (const item of bundles) {
    if (item.submission?.submission_status === 'submitted') continue;
    const deadlineRaw =
      item.assignment?.submission_deadline || item.campaign.application_deadline;
    if (!deadlineRaw) continue;

    const deadlineMs = new Date(deadlineRaw).getTime();
    if (Number.isNaN(deadlineMs)) continue;

    const diffMs = deadlineMs - nowMs;
    if (diffMs > 0 && diffMs <= fortyEightHoursMs) {
      const hoursLeft = Math.max(1, Math.round(diffMs / (60 * 60 * 1000)));
      alerts.push({
        id: `deadline-${item.application.id}`,
        user_id: '',
        application_id: item.application.id,
        campaign_id: item.campaign.id,
        type: 'deadline_reminder',
        title: `Upcoming Assignment Deadline (${hoursLeft}h left)`,
        message: `${item.campaign.job_title} practical assignment is due soon. Save and submit before locking closes.`,
        is_read: false,
        created_at: new Date(nowMs).toISOString(),
      });
    }
  }

  return alerts;
}
