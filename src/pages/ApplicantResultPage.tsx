import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Gift,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { useToast } from '@/components/ui/ToastProvider';
import {
  applicantRespondToOffer,
  fetchApplicantApplicationResult,
} from '@/services/decisionService';
import type { ApplicantResultBundle } from '@/types/decisions';

export default function ApplicantResultPage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [bundle, setBundle] = useState<ApplicantResultBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [responseNote, setResponseNote] = useState('');
  const [submittingOfferResp, setSubmittingOfferResp] = useState(false);

  const loadResult = useCallback(async () => {
    if (!applicationId) return;
    setLoading(true);
    setError(null);
    const res = await fetchApplicantApplicationResult(applicationId);
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.message);
      return;
    }
    setBundle(res.data);
  }, [applicationId]);

  useEffect(() => {
    void loadResult();
  }, [loadResult]);

  const handleOfferResponse = async (response: 'Accepted' | 'Declined') => {
    if (!applicationId) return;
    setSubmittingOfferResp(true);
    const res = await applicantRespondToOffer({
      applicationId,
      response,
      responseNote,
    });
    setSubmittingOfferResp(false);

    if (!res.ok) {
      pushToast({ title: 'Offer response failed', description: res.message, variant: 'warning' });
      return;
    }
    pushToast({ title: `Offer ${response}`, description: res.message, variant: 'success' });
    await loadResult();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl glass-panel rounded-3xl border border-amber-500/35 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-text-main">
            Result Unavailable
          </h1>
          <p className="mt-2 text-sm text-text-muted">{error ?? 'Access denied.'}</p>
          <button
            type="button"
            onClick={() => navigate('/applicant/applications')}
            className="mt-5 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
          >
            Back to My Applications
          </button>
        </div>
      </div>
    );
  }

  const { decision, offer, interview, status_history } = bundle;

  return (
    <div className="min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="glass-panel rounded-3xl p-6 shadow-glass">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => navigate('/applicant/applications')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                    Anon ID: {bundle.anonymous_applicant_id}
                  </span>
                  <span className="rounded-full border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-0.5 text-[11px] font-semibold text-lime-800 dark:text-[#C8FF2E]">
                    {bundle.application_status}
                  </span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
                  {bundle.job_title} — Application Result
                </h1>
                <p className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                  <Building2 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  <strong className="text-text-main">{bundle.company_name}</strong> •{' '}
                  {bundle.department || 'General'}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-[#A8FFCB]" />
              Private Personal Result
            </span>
          </div>
        </div>

        {/* Decision Result Card */}
        <div
          className={`glass-panel rounded-3xl border p-6 shadow-glass space-y-3 ${
            decision?.decision_status === 'Selected'
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : decision?.decision_status === 'Waitlisted'
                ? 'border-amber-500/40 bg-amber-500/5'
                : 'border-line-subtle/20'
          }`}
        >
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-lime-700 dark:text-[#C8FF2E]" />
            <h2 className="font-display text-lg font-bold text-text-main">
              {decision
                ? `Official Recruitment Decision: ${decision.decision_status}`
                : `Current Stage: ${bundle.application_status}`}
            </h2>
          </div>

          {decision ? (
            <div className="space-y-2 text-xs">
              <p className="text-text-main">
                <strong>Summary:</strong> {decision.decision_reason}
              </p>
              {decision.applicant_feedback && (
                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                  <p className="font-semibold text-text-main">Feedback from Hiring Team</p>
                  <p className="mt-1 leading-relaxed text-text-muted">
                    {decision.applicant_feedback}
                  </p>
                </div>
              )}
              <p className="text-[11px] text-text-muted">
                Published {new Date(decision.decided_at).toLocaleString()}
              </p>
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              No final decision published yet.
            </p>
          )}
        </div>

        {/* Non-Binding Offer Card (if sent) */}
        {offer && (
          <div className="glass-panel rounded-3xl border border-emerald-500/40 bg-emerald-500/5 p-6 shadow-glass space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-emerald-500 dark:text-[#A8FFCB]" />
                <h2 className="font-display text-lg font-bold text-text-main">
                  Offer Coordination ({offer.offer_status})
                </h2>
              </div>
              {offer.expires_at && (
                <span className="font-mono text-text-muted">Respond by {offer.expires_at}</span>
              )}
            </div>

            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4 space-y-2">
              <p className="text-text-main">{offer.offer_summary}</p>
              {offer.next_steps_instructions && (
                <p className="text-text-muted">
                  <strong>Next Steps:</strong> {offer.next_steps_instructions}
                </p>
              )}
              <p className="text-[10px] text-text-muted">
                Informational summary only; formal documents are handled directly by {bundle.company_name}.
              </p>
            </div>

            {offer.offer_status === 'Offer Sent' && (
              <div className="space-y-3">
                <textarea
                  rows={2}
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  placeholder="Optional response note for the hiring team..."
                  className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={submittingOfferResp}
                    onClick={() => void handleOfferResponse('Declined')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 font-semibold text-rose-500 dark:text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Decline Offer</span>
                  </button>
                  <button
                    type="button"
                    disabled={submittingOfferResp}
                    onClick={() => void handleOfferResponse('Accepted')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 font-semibold text-slate-950"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Accept Offer</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Interview & Recruitment Timeline */}
        <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-3 text-xs">
          <h3 className="font-display text-base font-bold text-text-main">
            Your Recruitment Status History
          </h3>
          {interview?.interview_date && (
            <p className="text-text-muted">
              Interview Record: {interview.interview_type} on {interview.interview_date}{' '}
              {interview.start_time ? `at ${interview.start_time.slice(0, 5)} (${interview.timezone})` : ''} —{' '}
              <strong className="text-text-main">{interview.interview_status.replace('_', ' ')}</strong>
            </p>
          )}
          <div className="space-y-2 pt-2">
            {status_history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle/10 bg-bg-inset/70 px-3.5 py-2"
              >
                <span>
                  <Clock className="mr-1.5 inline h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  <strong className="text-text-main">{h.new_status}</strong>
                  {h.reason ? ` — ${h.reason}` : ''}
                </span>
                <span className="font-mono text-[11px] text-text-muted">
                  {new Date(h.changed_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
