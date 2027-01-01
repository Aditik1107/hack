import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Gift,
  History,
  Loader2,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { useToast } from '@/components/ui/ToastProvider';
import {
  closeRecruitmentCampaign,
  correctClosedCampaignDecision,
  fetchCompanyDecisionWorkspace,
  recordCompanyFinalDecision,
  upsertCompanyOffer,
} from '@/services/decisionService';
import type {
  CompanyDecisionCandidate,
  CompanyDecisionWorkspaceBundle,
  FinalDecisionStatus,
  OfferStatus,
} from '@/types/decisions';

const DECISION_BADGE: Record<FinalDecisionStatus, string> = {
  Selected: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]',
  Waitlisted: 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  'Not Selected': 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
};

export default function CompanyDecisionsPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [bundle, setBundle] = useState<CompanyDecisionWorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Evidence Inspection Modal
  const [inspectCandidate, setInspectCandidate] = useState<CompanyDecisionCandidate | null>(null);

  // Final Decision Modal
  const [decisionTarget, setDecisionTarget] = useState<CompanyDecisionCandidate | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<FinalDecisionStatus>('Selected');
  const [decisionReason, setDecisionReason] = useState('');
  const [applicantFeedback, setApplicantFeedback] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [confirmDecisionStep, setConfirmDecisionStep] = useState(false);
  const [savingDecision, setSavingDecision] = useState(false);

  // Offer Modal
  const [offerTarget, setOfferTarget] = useState<CompanyDecisionCandidate | null>(null);
  const [offerStatus, setOfferStatus] = useState<
    Extract<OfferStatus, 'Offer Drafted' | 'Offer Sent' | 'Expired'>
  >('Offer Drafted');
  const [offerSummary, setOfferSummary] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [offerExpiresAt, setOfferExpiresAt] = useState('');
  const [savingOffer, setSavingOffer] = useState(false);

  // Closure & Audit Modals
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closureNote, setClosureNote] = useState('');
  const [closingCampaign, setClosingCampaign] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setError(null);
    const res = await fetchCompanyDecisionWorkspace(campaignId);
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.message);
      return;
    }
    setBundle(res.data);
  }, [campaignId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const openDecisionModal = (candidate: CompanyDecisionCandidate) => {
    setDecisionTarget(candidate);
    setDecisionStatus(candidate.decision?.decision_status ?? 'Selected');
    setDecisionReason(candidate.decision?.decision_reason ?? '');
    setApplicantFeedback(candidate.decision?.applicant_feedback ?? '');
    setReviewerNotes(candidate.decision?.reviewer_notes ?? '');
    setCorrectionReason('');
    setConfirmDecisionStep(false);
  };

  const handleProceedDecisionConfirm = () => {
    if (decisionReason.trim().length < 5) {
      pushToast({
        title: 'Decision reason required',
        description: 'Provide at least 5 characters explaining the job-related reason.',
        variant: 'warning',
      });
      return;
    }
    if (bundle?.campaign.status === 'closed' && correctionReason.trim().length < 10) {
      pushToast({
        title: 'Controlled correction reason required',
        description: 'Closed campaigns require at least 10 characters of audit justification.',
        variant: 'warning',
      });
      return;
    }
    setConfirmDecisionStep(true);
  };

  const handleSaveDecision = async () => {
    if (!campaignId || !decisionTarget || !bundle) return;
    setSavingDecision(true);

    const res =
      bundle.campaign.status === 'closed'
        ? await correctClosedCampaignDecision({
            campaignId,
            applicationId: decisionTarget.application_id,
            decisionStatus,
            decisionReason,
            applicantFeedback,
            reviewerNotes,
            correctionReason,
          })
        : await recordCompanyFinalDecision({
            campaignId,
            applicationId: decisionTarget.application_id,
            decisionStatus,
            decisionReason,
            applicantFeedback,
            reviewerNotes,
          });

    setSavingDecision(false);
    if (!res.ok) {
      pushToast({ title: 'Decision save failed', description: res.message, variant: 'warning' });
      return;
    }

    setDecisionTarget(null);
    pushToast({ title: 'Decision saved', description: res.message, variant: 'success' });
    await loadWorkspace();
  };

  const openOfferModal = (candidate: CompanyDecisionCandidate) => {
    setOfferTarget(candidate);
    const cur = candidate.offer?.offer_status;
    setOfferStatus(cur === 'Offer Sent' || cur === 'Expired' ? cur : 'Offer Drafted');
    setOfferSummary(candidate.offer?.offer_summary ?? '');
    setNextSteps(candidate.offer?.next_steps_instructions ?? '');
    setOfferExpiresAt(candidate.offer?.expires_at ?? '');
  };

  const handleSaveOffer = async () => {
    if (!campaignId || !offerTarget) return;
    if (!offerSummary.trim()) {
      pushToast({ title: 'Offer summary required', description: 'Summarize role offer details.', variant: 'warning' });
      return;
    }
    setSavingOffer(true);
    const res = await upsertCompanyOffer({
      campaignId,
      applicationId: offerTarget.application_id,
      offerStatus,
      offerSummary,
      nextStepsInstructions: nextSteps,
      expiresAt: offerExpiresAt || null,
    });
    setSavingOffer(false);

    if (!res.ok) {
      pushToast({ title: 'Offer update failed', description: res.message, variant: 'warning' });
      return;
    }

    setOfferTarget(null);
    pushToast({ title: 'Offer updated', description: res.message, variant: 'success' });
    await loadWorkspace();
  };

  const handleCloseCampaign = async () => {
    if (!campaignId) return;
    setClosingCampaign(true);
    const res = await closeRecruitmentCampaign(campaignId, closureNote);
    setClosingCampaign(false);

    if (!res.ok) {
      pushToast({ title: 'Closure failed', description: res.message, variant: 'warning' });
      return;
    }

    setCloseModalOpen(false);
    pushToast({ title: 'Campaign closed', description: res.message, variant: 'success' });
    await loadWorkspace();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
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
            Final Decision Workspace Unavailable
          </h1>
          <p className="mt-2 text-sm text-text-muted">{error ?? 'Access denied.'}</p>
          <button
            type="button"
            onClick={() => navigate('/company/campaigns')}
            className="mt-5 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
          >
            Back to Campaigns
          </button>
        </div>
      </div>
    );
  }

  const { campaign, shortlisted_candidates: candidates, closure_logs: closureLogs, audit_logs: auditLogs } =
    bundle;
  const isClosed = campaign.status === 'closed';
  const latestClosure = closureLogs[0] ?? null;

  return (
    <div className="min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => navigate('/company/campaigns')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
                aria-label="Back to campaigns"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                    Hiring Decisions &amp; Closure
                  </p>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      isClosed
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                    }`}
                  >
                    {campaign.status}
                  </span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
                  {campaign.job_title} — Final Recruitment Decisions
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  Record final hiring decisions and offers from assignment and interview evidence.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAuditModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
              >
                <History className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                <span>Audit Log ({auditLogs.length})</span>
              </button>

              {!isClosed && (
                <MagneticButton
                  variant="primary"
                  onClick={() => setCloseModalOpen(true)}
                >
                  <Lock className="h-4 w-4" />
                  <span>Close Campaign</span>
                </MagneticButton>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-line-subtle/10 pt-4 sm:grid-cols-4 text-xs">
            <div className="rounded-2xl bg-bg-inset/70 p-3">
              <p className="text-text-muted">Shortlisted</p>
              <p className="mt-0.5 font-display text-xl font-bold text-text-main">
                {candidates.length}
              </p>
            </div>
            <div className="rounded-2xl bg-bg-inset/70 p-3">
              <p className="text-text-muted">Selected</p>
              <p className="mt-0.5 font-display text-xl font-bold text-emerald-500 dark:text-[#A8FFCB]">
                {candidates.filter((c) => c.decision?.decision_status === 'Selected').length}
              </p>
            </div>
            <div className="rounded-2xl bg-bg-inset/70 p-3">
              <p className="text-text-muted">Waitlisted</p>
              <p className="mt-0.5 font-display text-xl font-bold text-amber-500 dark:text-amber-300">
                {candidates.filter((c) => c.decision?.decision_status === 'Waitlisted').length}
              </p>
            </div>
            <div className="rounded-2xl bg-bg-inset/70 p-3">
              <p className="text-text-muted">Offers Sent / Accepted</p>
              <p className="mt-0.5 font-display text-xl font-bold text-lime-700 dark:text-[#C8FF2E]">
                {candidates.filter((c) => c.offer && c.offer.offer_status !== 'Offer Drafted').length}{' '}
                / {candidates.filter((c) => c.offer?.offer_status === 'Accepted').length}
              </p>
            </div>
          </div>
        </div>

        {/* Campaign Closed Summary Banner */}
        {isClosed && latestClosure && (
          <div className="glass-panel rounded-3xl border border-rose-500/35 bg-rose-500/5 p-6 shadow-glass space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display text-base font-bold text-text-main">
                <Lock className="h-4 w-4 text-rose-400" />
                Campaign Closed &amp; Archived
              </span>
              <span className="text-text-muted">
                Closed {new Date(latestClosure.closed_at).toLocaleString()}
              </span>
            </div>
            {latestClosure.closure_note && (
              <p className="text-text-main">Closure Note: {latestClosure.closure_note}</p>
            )}
            <p className="text-text-muted">
              New applications are closed. Changes require an audited correction.
            </p>
          </div>
        )}

        {!campaign.shortlist_locked ? (
          <div className="glass-panel rounded-3xl border border-amber-500/35 p-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="mt-3 font-display text-lg font-bold text-text-main">
              Lock Blind Shortlist First
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Only shortlisted applicants from a locked shortlist can receive final hiring decisions.
            </p>
            <button
              type="button"
              onClick={() => navigate('/company/shortlist')}
              className="mt-4 rounded-xl bg-zinc-950 px-5 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
            >
              Go to Blind Shortlist
            </button>
          </div>
        ) : candidates.length === 0 ? (
          <div className="glass-panel rounded-3xl p-8 text-center text-xs text-text-muted">
            No shortlisted candidates found in this campaign.
          </div>
        ) : (
          <div className="space-y-4">
            {candidates.map((c) => {
              const dec = c.decision;
              const ofr = c.offer;

              return (
                <div
                  key={c.application_id}
                  className="glass-panel rounded-3xl p-6 shadow-glass space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-subtle/10 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-0.5 font-mono text-sm font-bold text-text-main">
                          {c.anonymous_applicant_id}
                        </span>
                        <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 text-[11px] text-text-muted">
                          Rank #{c.ranking_position ?? '—'} • Score {c.overall_score ?? '—'}/100
                        </span>
                        {dec ? (
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              DECISION_BADGE[dec.decision_status]
                            }`}
                          >
                            Decision: {dec.decision_status}
                          </span>
                        ) : (
                          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                            Decision Pending
                          </span>
                        )}
                        {ofr && (
                          <span className="rounded-full border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-lime-800 dark:text-[#C8FF2E]">
                            Offer: {ofr.offer_status}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-text-muted">
                        Interview Status:{' '}
                        <strong className="text-text-main">
                          {c.interview?.interview_status.replace('_', ' ') ?? 'Not scheduled'}
                        </strong>
                        {c.interview_feedback
                          ? ` • Interview Rating: ${c.interview_feedback.overall_assessment}/5 (${c.interview_feedback.recommendation.replace('_', ' ')})`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectCandidate(c)}
                        className="rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
                      >
                        Review Evidence &amp; Feedback
                      </button>

                      <button
                        type="button"
                        onClick={() => openDecisionModal(c)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>
                          {isClosed
                            ? 'Controlled Correction'
                            : dec
                              ? 'Update Decision'
                              : 'Make Final Decision'}
                        </span>
                      </button>

                      {dec?.decision_status === 'Selected' && !isClosed && (
                        <button
                          type="button"
                          onClick={() => openOfferModal(c)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-[#A8FFCB]"
                        >
                          <Gift className="h-3.5 w-3.5" />
                          <span>{ofr ? 'Manage Offer' : 'Draft Offer'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {dec && (
                    <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 text-xs space-y-1">
                      <p className="font-semibold text-text-main">
                        Reason: {dec.decision_reason}
                      </p>
                      {dec.applicant_feedback && (
                        <p className="text-text-muted">
                          Shared Applicant Feedback: {dec.applicant_feedback}
                        </p>
                      )}
                      {dec.reviewer_notes && (
                        <p className="text-text-muted">
                          Internal Reviewer Notes: {dec.reviewer_notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inspect Evidence Modal */}
      {inspectCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <span className="font-mono font-bold text-lime-700 dark:text-[#C8FF2E]">
                {inspectCandidate.anonymous_applicant_id} • Evidence &amp; Feedback
              </span>
              <button type="button" onClick={() => setInspectCandidate(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-text-main">{inspectCandidate.ranking_explanation}</p>
            {inspectCandidate.assignment_evaluation && (
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4 space-y-1">
                <p className="font-semibold text-text-main">
                  Assignment Evaluation: {inspectCandidate.assignment_evaluation.overall_score}/100
                </p>
                <p className="text-text-muted">
                  Strengths: {inspectCandidate.assignment_evaluation.strengths.join('; ') || 'N/A'}
                </p>
              </div>
            )}
            {inspectCandidate.interview_feedback && (
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4 space-y-1">
                <p className="font-semibold text-text-main">
                  Interview Rubric: Overall {inspectCandidate.interview_feedback.overall_assessment}/5
                </p>
                <p className="text-text-muted">
                  {inspectCandidate.interview_feedback.written_feedback || 'No written notes.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Final Decision Modal (Requires Confirmation Step) */}
      {decisionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-line-subtle/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  {isClosed ? 'Controlled Post-Closure Correction' : 'Final Hiring Decision'}
                </h2>
                <p className="text-text-muted">
                  Candidate {decisionTarget.anonymous_applicant_id} • Rank #
                  {decisionTarget.ranking_position ?? '—'}
                </p>
              </div>
              <button type="button" onClick={() => setDecisionTarget(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            {!confirmDecisionStep ? (
              <>
                <div>
                  <label className="block font-semibold text-text-main">Final Decision *</label>
                  <select
                    value={decisionStatus}
                    onChange={(e) => setDecisionStatus(e.target.value as FinalDecisionStatus)}
                    className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                  >
                    <option value="Selected">Selected</option>
                    <option value="Waitlisted">Waitlisted</option>
                    <option value="Not Selected">Not Selected</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-main">
                    Job-Related Decision Reason *
                  </label>
                  <textarea
                    rows={2}
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="Specific skills, assignment quality, or interview evaluation rationale..."
                    className="mt-1 w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-main">
                    Feedback Shared With Applicant
                  </label>
                  <textarea
                    rows={2}
                    value={applicantFeedback}
                    onChange={(e) => setApplicantFeedback(e.target.value)}
                    placeholder="Constructive feedback visible to this applicant on their Result page..."
                    className="mt-1 w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-main">
                    Internal Reviewer Notes (Confidential — Never Shown to Applicant)
                  </label>
                  <textarea
                    rows={2}
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Internal hiring notes..."
                    className="mt-1 w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                  />
                </div>

                {isClosed && (
                  <div>
                    <label className="block font-semibold text-amber-400">
                      Mandatory Post-Closure Audit Reason *
                    </label>
                    <textarea
                      rows={2}
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                      placeholder="Explain why this closed campaign decision is being corrected (min 10 chars)..."
                      className="mt-1 w-full rounded-2xl border border-amber-500/40 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDecisionTarget(null)}
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleProceedDecisionConfirm}
                    className="rounded-xl bg-zinc-950 px-5 py-2 font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                  >
                    Review &amp; Confirm Decision
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-1.5">
                  <p className="font-semibold text-text-main">Confirm Human Final Decision</p>
                  <p className="text-text-main">
                    <strong>Candidate:</strong> {decisionTarget.anonymous_applicant_id}
                  </p>
                  <p className="text-text-main">
                    <strong>Decision:</strong> {decisionStatus}
                  </p>
                  <p className="text-text-muted">
                    <strong>Reason:</strong> {decisionReason}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDecisionStep(false)}
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={savingDecision}
                    onClick={() => void handleSaveDecision()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2 font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                  >
                    {savingDecision ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>Confirm &amp; Publish Decision</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Non-Binding Offer Management Modal */}
      {offerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-lg rounded-3xl border border-emerald-500/40 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-line-subtle/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Offer Coordination — {offerTarget.anonymous_applicant_id}
                </h2>
                <p className="text-text-muted">
                  Status tracking only—formal offer letters are handled externally.
                </p>
              </div>
              <button type="button" onClick={() => setOfferTarget(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-text-main">Offer Status</label>
                <select
                  value={offerStatus}
                  onChange={(e) =>
                    setOfferStatus(
                      e.target.value as Extract<OfferStatus, 'Offer Drafted' | 'Offer Sent' | 'Expired'>
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                >
                  <option value="Offer Drafted">Offer Drafted (Internal)</option>
                  <option value="Offer Sent">Offer Sent (Visible to Applicant)</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-text-main">Response Deadline</label>
                <input
                  type="date"
                  value={offerExpiresAt}
                  onChange={(e) => setOfferExpiresAt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                />
              </div>
            </div>

            <textarea
              rows={3}
              value={offerSummary}
              onChange={(e) => setOfferSummary(e.target.value)}
              placeholder="Role offer summary, expected start window, and compensation band..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />
            <textarea
              rows={2}
              value={nextSteps}
              onChange={(e) => setNextSteps(e.target.value)}
              placeholder="Onboarding / next steps instructions..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOfferTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingOffer}
                onClick={() => void handleSaveOffer()}
                className="rounded-xl bg-emerald-500 px-5 py-2 font-semibold text-slate-950"
              >
                {savingOffer ? 'Saving...' : 'Save Offer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Campaign Closure Modal */}
      {closeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl border border-rose-500/40 p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="font-display text-lg font-bold text-text-main">
              Close Hiring Campaign
            </h3>
            <p className="text-text-muted">
              Archives the campaign and stops new applications.
            </p>
            <textarea
              rows={3}
              value={closureNote}
              onChange={(e) => setClosureNote(e.target.value)}
              placeholder="Optional closure summary note..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={closingCampaign}
                onClick={() => void handleCloseCampaign()}
                className="rounded-xl bg-rose-500 px-4 py-2 font-semibold text-white"
              >
                {closingCampaign ? 'Closing...' : 'Confirm & Close Campaign'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Modal */}
      {auditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[82vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line-subtle/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <h3 className="font-display text-lg font-bold text-text-main">
                Decision &amp; Closure Audit Log ({auditLogs.length})
              </h3>
              <button type="button" onClick={() => setAuditModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {auditLogs.length === 0 ? (
                <p className="text-text-muted">No decisions or closure actions recorded yet.</p>
              ) : (
                auditLogs.map((al) => (
                  <div key={al.id} className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-lime-700 dark:text-[#C8FF2E]">{al.action}</span>
                      <span className="text-[10px] text-text-muted">
                        {new Date(al.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-text-main">{al.reason}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
