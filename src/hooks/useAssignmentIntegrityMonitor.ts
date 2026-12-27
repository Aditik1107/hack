import { useCallback, useEffect, useState } from 'react';
import type { IntegritySignals } from '@/types/application';

interface UseAssignmentIntegrityMonitorOptions {
  initialSignals?: Partial<IntegritySignals> | null;
  enabled: boolean;
}

export function useAssignmentIntegrityMonitor({
  initialSignals,
  enabled,
}: UseAssignmentIntegrityMonitorOptions) {
  const [signals, setSignals] = useState<IntegritySignals>(() => ({
    tab_switches: initialSignals?.tab_switches ?? 0,
    submission_attempts: initialSignals?.submission_attempts ?? 0,
    active_editing_seconds: initialSignals?.active_editing_seconds ?? 0,
    session_started_at: initialSignals?.session_started_at ?? new Date().toISOString(),
    last_visibility_event_at: initialSignals?.last_visibility_event_at,
    disclosure_acknowledged: initialSignals?.disclosure_acknowledged ?? true,
  }));

  // Sync baseline once fetched submission resolves
  useEffect(() => {
    if (!initialSignals) return;
    setSignals((prev) => ({
      tab_switches: Math.max(prev.tab_switches, initialSignals.tab_switches ?? 0),
      submission_attempts: Math.max(
        prev.submission_attempts,
        initialSignals.submission_attempts ?? 0
      ),
      active_editing_seconds: Math.max(
        prev.active_editing_seconds,
        initialSignals.active_editing_seconds ?? 0
      ),
      session_started_at: initialSignals.session_started_at ?? prev.session_started_at,
      last_visibility_event_at:
        initialSignals.last_visibility_event_at ?? prev.last_visibility_event_at,
      disclosure_acknowledged: true,
    }));
  }, [initialSignals]);

  // Privacy-friendly visibility signal: only counts tab visibility transitions
  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setSignals((prev) => ({
          ...prev,
          tab_switches: prev.tab_switches + 1,
          last_visibility_event_at: new Date().toISOString(),
        }));
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled]);

  // Active time on task while visible (no keystroke logging, no camera/audio)
  useEffect(() => {
    if (!enabled) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setSignals((prev) => ({
          ...prev,
          active_editing_seconds: prev.active_editing_seconds + 5,
        }));
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [enabled]);

  const recordSubmissionAttempt = useCallback(() => {
    let updated: IntegritySignals | null = null;
    setSignals((prev) => {
      updated = {
        ...prev,
        submission_attempts: prev.submission_attempts + 1,
      };
      return updated;
    });
    return updated;
  }, []);

  return {
    signals,
    recordSubmissionAttempt,
  };
}
