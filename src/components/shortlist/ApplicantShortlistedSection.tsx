import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Loader2,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import { updateApplicantInterviewAvailability } from '@/services/identityRevealService';
import {
  INTERVIEW_STATUS_LABELS,
  type ApplicantShortlistedUpdate,
} from '@/types/identityReveal';

interface ApplicantShortlistedSectionProps {
  updates: ApplicantShortlistedUpdate[];
  loading: boolean;
  error: string | null;
  onEditContactDetails: () => void;
  onRefresh: () => Promise<void> | void;
}

export function ApplicantShortlistedSection({
  updates,
  loading,
  error,
  onEditContactDetails,
  onRefresh,
}: ApplicantShortlistedSectionProps) {
  const { pushToast } = useToast();
  const [readyMap, setReadyMap] = useState<Record<string, boolean>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const handleSaveAvailability = async (item: ApplicantShortlistedUpdate) => {
    const ready = readyMap[item.application_id] ?? item.applicant_ready_for_interview;
    const note = noteMap[item.application_id] ?? item.applicant_availability_note;

    setSavingId(item.application_id);
    const res = await updateApplicantInterviewAvailability(item.application_id, ready, note);
    setSavingId(null);

    if (!res.ok) {
      pushToast({ title: 'Save failed', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({
      title: 'Availability updated',
      description: `Shared interview readiness with ${item.company_name}.`,
      variant: 'success',
    });
    await onRefresh();
  };

  if (loading) {
    return (
      <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
        <span>Loading shortlisted selections...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
        {error}
      </div>
    );
  }

  if (updates.length === 0) {
    return (
      <EmptyState
        badge="0 Shortlisted Selections Yet"
        title="No Shortlist Updates Yet"
        description="Shortlisted roles and interview availability options will appear here."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-500/35 bg-emerald-500/5 p-6 shadow-glass">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-600 dark:text-[#A8FFCB]">
            Shortlisted Selections ({updates.length})
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-text-main">
            Shortlisted Roles
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Keep your contact info updated and confirm interview availability below.
          </p>
        </div>
        <button
          type="button"
          onClick={onEditContactDetails}
          className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-4 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Manage Contact Details</span>
        </button>
      </div>

      {updates.map((item) => {
        const ready = readyMap[item.application_id] ?? item.applicant_ready_for_interview;
        const note = noteMap[item.application_id] ?? item.applicant_availability_note;

        return (
          <div
            key={item.application_id}
            className="glass-panel rounded-3xl p-6 shadow-glass space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle/10 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                    <CheckCircle2 className="h-3 w-3" />
                    Shortlisted
                  </span>
                  <span className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                    Anon ID: {item.anonymous_applicant_id}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-text-main">
                  {item.job_title}
                </h3>
                <p className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                  <Building2 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  <strong className="text-text-main">{item.company_name}</strong> •{' '}
                  {item.department || 'Engineering'}
                </p>
              </div>

              <span className="rounded-xl border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 text-xs font-semibold text-text-main">
                Interview Status: {INTERVIEW_STATUS_LABELS[item.interview_status]}
              </span>
            </div>

            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-text-main">
                  <input
                    type="checkbox"
                    checked={ready}
                    onChange={(e) =>
                      setReadyMap((prev) => ({ ...prev, [item.application_id]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-emerald-500"
                  />
                  <span>I am available and ready for interview outreach</span>
                </label>
                <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-[#A8FFCB]" />
                  Identity revealed strictly to {item.company_name}
                </span>
              </div>

              <textarea
                rows={2}
                value={note}
                onChange={(e) =>
                  setNoteMap((prev) => ({ ...prev, [item.application_id]: e.target.value }))
                }
                placeholder="Share preferred days, time windows, or timezone for interview outreach..."
                className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main placeholder:text-text-muted"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingId === item.application_id}
                  onClick={() => void handleSaveAvailability(item)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>
                    {savingId === item.application_id ? 'Saving...' : 'Save Availability'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
