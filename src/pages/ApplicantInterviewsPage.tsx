import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  User,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  applicantRespondToInterview,
  fetchApplicantInterviews,
} from '@/services/interviewService';
import type { ApplicantInterviewItem } from '@/types/interview';

const RECRUITMENT_PIPELINE = [
  'Applied',
  'Assignment Pending',
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Interview Completed',
  'Selected',
];

export default function ApplicantInterviewsPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [items, setItems] = useState<ApplicantInterviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reschedule modal
  const [reschedTarget, setReschedTarget] = useState<ApplicantInterviewItem | null>(null);
  const [propDate, setPropDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [propStart, setPropStart] = useState('11:00');
  const [propEnd, setPropEnd] = useState('11:45');
  const [propReason, setPropReason] = useState('');

  // Decline modal
  const [declineTarget, setDeclineTarget] = useState<ApplicantInterviewItem | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchApplicantInterviews();
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.message);
      return;
    }
    setItems(res.data);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleConfirm = async (item: ApplicantInterviewItem) => {
    if (!item.interview?.id) return;
    setSubmitting(true);
    const res = await applicantRespondToInterview({
      interviewId: item.interview.id,
      responseType: 'confirm',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      reason: 'Candidate confirmed scheduled interview slot.',
    });
    setSubmitting(false);

    if (!res.ok) {
      pushToast({ title: 'Confirmation failed', description: res.message, variant: 'warning' });
      return;
    }
    pushToast({ title: 'Confirmed', description: res.message, variant: 'success' });
    await loadData();
  };

  const handleSubmitReschedule = async () => {
    if (!reschedTarget?.interview?.id) return;
    setSubmitting(true);
    const res = await applicantRespondToInterview({
      interviewId: reschedTarget.interview.id,
      responseType: 'reschedule_request',
      proposedDate: propDate,
      proposedStartTime: propStart,
      proposedEndTime: propEnd,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      reason: propReason,
    });
    setSubmitting(false);

    if (!res.ok) {
      pushToast({ title: 'Request failed', description: res.message, variant: 'warning' });
      return;
    }
    setReschedTarget(null);
    setPropReason('');
    pushToast({ title: 'Reschedule requested', description: res.message, variant: 'info' });
    await loadData();
  };

  const handleSubmitDecline = async () => {
    if (!declineTarget?.interview?.id) return;
    if (declineReason.trim().length < 3) {
      pushToast({ title: 'Reason required', description: 'Please enter a brief decline reason.', variant: 'warning' });
      return;
    }
    setSubmitting(true);
    const res = await applicantRespondToInterview({
      interviewId: declineTarget.interview.id,
      responseType: 'decline',
      reason: declineReason,
    });
    setSubmitting(false);

    if (!res.ok) {
      pushToast({ title: 'Decline failed', description: res.message, variant: 'warning' });
      return;
    }
    setDeclineTarget(null);
    setDeclineReason('');
    pushToast({ title: 'Invitation declined', description: res.message, variant: 'info' });
    await loadData();
  };

  const content = (
    <div className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl space-y-6'}>
      {/* Header */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {!embedded && (
              <button
                type="button"
                onClick={() => navigate('/applicant/dashboard')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                My Recruitment Journey
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
                Interviews
              </h1>
              <p className="mt-1 text-xs text-text-muted">
                Respond to invitations and track your application status.
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-7 w-7" />}
          badge="0 Applications"
          title="No Interviews Yet"
          description="Apply to open roles to track progress and interview invitations here."
        />
      ) : (
        <div className="space-y-5">
          {items.map((item) => {
            const iv = item.interview;

            return (
              <div
                key={item.application_id}
                className="glass-panel rounded-3xl p-6 shadow-glass space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle/10 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                        Anon ID: {item.anonymous_applicant_id}
                      </span>
                      <span className="rounded-full border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/15 dark:bg-[#C8FF2E]/15 px-3 py-0.5 text-[11px] font-semibold text-lime-800 dark:text-[#C8FF2E]">
                        {item.application_status}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-bold text-text-main">
                      {item.job_title}
                    </h2>
                    <p className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                      <Building2 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                      <strong className="text-text-main">{item.company_name}</strong> •{' '}
                      {item.department || 'General'}
                    </p>
                  </div>
                </div>

                {/* Interview Invitation Card */}
                {iv && iv.scheduled_at && (
                  <div className="rounded-2xl border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/5 dark:bg-[#C8FF2E]/5 p-5 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-text-main">
                        Interview Invitation ({iv.interview_status.replace('_', ' ')})
                      </span>
                      <span className="font-mono text-[11px] text-text-muted">
                        {iv.timezone}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <p className="text-text-muted">Date &amp; Time</p>
                        <p className="mt-0.5 font-semibold text-text-main">
                          {iv.interview_date} • {iv.start_time?.slice(0, 5)} –{' '}
                          {iv.end_time?.slice(0, 5)}
                        </p>
                        <p className="text-[11px] text-text-muted">
                          Your local time: {new Date(iv.scheduled_at).toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-muted">Type &amp; Venue</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-text-main">
                          {iv.interview_type === 'Online' ? (
                            <Video className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          )}
                          {iv.interview_type}
                        </p>
                        {iv.meeting_url_or_location && (
                          <p className="truncate text-lime-700 dark:text-[#C8FF2E]">
                            {iv.meeting_url_or_location.startsWith('http') ? (
                              <a
                                href={iv.meeting_url_or_location}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 hover:underline"
                              >
                                Open Meeting Link <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              iv.meeting_url_or_location
                            )}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-text-muted">Interviewer</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-text-main">
                          <User className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          {iv.interviewer_name || 'Hiring Panel'}
                        </p>
                      </div>
                    </div>

                    {iv.instructions && (
                      <div className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3">
                        <p className="font-semibold text-text-main">Instructions</p>
                        <p className="mt-1 text-text-muted">{iv.instructions}</p>
                      </div>
                    )}

                    {iv.cancellation_reason && (
                      <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-rose-500 dark:text-rose-200">
                        <strong>Cancellation Notice:</strong> {iv.cancellation_reason}
                      </div>
                    )}

                    {iv.interview_status !== 'cancelled' &&
                      iv.interview_status !== 'completed' &&
                      iv.interview_status !== 'declined' && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={submitting || iv.interview_status === 'confirmed'}
                            onClick={() => void handleConfirm(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-50"
                          >
                            {submitting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {iv.interview_status === 'confirmed'
                                ? 'Availability Confirmed'
                                : 'Confirm Availability'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setReschedTarget(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 font-semibold text-amber-600 dark:text-amber-300"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Request Rescheduling</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeclineTarget(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 font-semibold text-rose-500 dark:text-rose-300"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Decline Invitation</span>
                          </button>
                        </div>
                      )}
                  </div>
                )}

                {/* Full Personal Recruitment Tracking Timeline */}
                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-text-main">Recruitment Tracking History</p>
                  <div className="flex flex-wrap gap-1.5">
                    {RECRUITMENT_PIPELINE.map((stage) => {
                      const reached =
                        item.application_status === stage ||
                        item.status_history.some((h) => h.new_status === stage) ||
                        (stage === 'Submitted' && item.status_history.some((h) => h.new_status === 'Assignment Submitted'));
                      return (
                        <span
                          key={stage}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                            reached
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                              : 'border-line-subtle/10 bg-bg-inset/50 text-text-muted'
                          }`}
                        >
                          {reached ? '✓ ' : ''}
                          {stage}
                        </span>
                      );
                    })}
                  </div>

                  {item.status_history.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-line-subtle/10 pt-2">
                      {item.status_history.map((h) => (
                        <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
                          <span>
                            <Clock className="mr-1 inline h-3 w-3" />
                            <strong className="text-text-main">{h.new_status}</strong>
                            {h.reason ? ` — ${h.reason}` : ''}
                          </span>
                          <span className="font-mono">{new Date(h.changed_at).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Request Modal */}
      {reschedTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl border border-amber-500/40 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-text-main">
                Request Interview Reschedule
              </h3>
              <button type="button" onClick={() => setReschedTarget(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-text-muted">
              Propose an alternative time for {reschedTarget.company_name}.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="date"
                value={propDate}
                onChange={(e) => setPropDate(e.target.value)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-text-main sm:col-span-3"
              />
              <input
                type="time"
                value={propStart}
                onChange={(e) => setPropStart(e.target.value)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-text-main"
              />
              <input
                type="time"
                value={propEnd}
                onChange={(e) => setPropEnd(e.target.value)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-text-main"
              />
            </div>
            <textarea
              rows={3}
              value={propReason}
              onChange={(e) => setPropReason(e.target.value)}
              placeholder="Reason or preferred windows..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReschedTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitReschedule()}
                className="rounded-xl bg-amber-500 px-4 py-2 font-semibold text-slate-950"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decline Modal */}
      {declineTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl border border-rose-500/40 p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="font-display text-lg font-bold text-text-main">Decline Invitation</h3>
            <p className="text-text-muted">
              Provide a brief reason for declining {declineTarget.company_name}&apos;s interview invitation.
            </p>
            <textarea
              rows={3}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="Reason for declining..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeclineTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitDecline()}
                className="rounded-xl bg-rose-500 px-4 py-2 font-semibold text-white"
              >
                Confirm Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return content;
  return (
    <div className="min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      {content}
    </div>
  );
}
