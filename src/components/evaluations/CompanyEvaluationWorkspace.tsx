import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Cpu,
  ExternalLink,
  FileCode2,
  FileUp,
  HelpCircle,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '@/components/dashboard/EmptyState';
import {
  CodeEvidenceDrawer,
  type CodeEvidencePayload,
} from '@/components/evaluations/CodeEvidenceDrawer';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/components/ui/ToastProvider';
import { resolveCodeEvidencePayload } from '@/utils/codeEvidenceBuilder';
import { getSubmissionFileUrl } from '@/services/applicationService';
import {
  checkEvaluatorHealth,
  saveCandidateQuestionResponse,
  saveReviewerEvaluation,
  summarizeCandidateQuestionAnswer,
  triggerSubmissionEvaluation,
} from '@/services/evaluationService';
import { triggerServerRecalculateRankings } from '@/services/rankingService';
import type { CompanyBlindApplicationItem } from '@/types/application';
import type {
  EvaluationBundle,
  EvaluatorHealthStatus,
  FinalReviewStatus,
  ResponseReviewStatus,
} from '@/types/evaluation';

interface CompanyEvaluationWorkspaceProps {
  reviewerId: string;
  applications: CompanyBlindApplicationItem[];
  evaluationsBySubmission: Record<string, EvaluationBundle>;
  initialSubmissionId?: string | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void> | void;
}

const DIFFICULTY_BADGE: Record<string, string> = {
  foundational: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]',
  medium: 'border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/10 dark:bg-[#C8FF2E]/10 text-lime-800 dark:text-[#C8FF2E]',
  advanced: 'border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-lime-700 dark:text-[#C8FF2E]',
};

const RESPONSE_STATUS_OPTIONS: { value: ResponseReviewStatus; label: string }[] = [
  { value: 'pending', label: 'Pending Response' },
  { value: 'satisfactory', label: 'Satisfactory' },
  { value: 'partially_satisfactory', label: 'Partially Satisfactory' },
  { value: 'needs_clarification', label: 'Needs Clarification' },
];

const FINAL_REVIEW_STATUS_OPTIONS: { value: FinalReviewStatus; label: string }[] = [
  { value: 'pending', label: 'Pending Human Review' },
  { value: 'in_review', label: 'In Review' },
  { value: 'verified', label: 'Technically Verified' },
  { value: 'needs_clarification', label: 'Needs Clarification' },
  { value: 'ready_for_shortlist', label: 'Ready for Shortlist' },
];

export function CompanyEvaluationWorkspace({
  reviewerId,
  applications,
  evaluationsBySubmission,
  initialSubmissionId,
  loading,
  error,
  onRefresh,
}: CompanyEvaluationWorkspaceProps) {
  const { pushToast } = useToast();

  const evaluableItems = useMemo(
    () => applications.filter((a) => Boolean(a.submission_id)),
    [applications]
  );

  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(
    initialSubmissionId ?? null
  );
  const [health, setHealth] = useState<EvaluatorHealthStatus | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // Selected question & verification response form state
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [questionNotes, setQuestionNotes] = useState('');
  const [questionAiSummary, setQuestionAiSummary] = useState<string | null>(null);
  const [questionReviewStatus, setQuestionReviewStatus] =
    useState<ResponseReviewStatus>('pending');
  const [summarizing, setSummarizing] = useState(false);
  const [savingQuestionResp, setSavingQuestionResp] = useState(false);

  // Human reviewer evaluation override state
  const [reviewerScore, setReviewerScore] = useState<string>('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [finalReviewStatus, setFinalReviewStatus] = useState<FinalReviewStatus>('pending');
  const [savingReviewerEval, setSavingReviewerEval] = useState(false);
  const [evidencePayload, setEvidencePayload] = useState<CodeEvidencePayload | null>(null);
  const [loadingEvidence, setLoadingEvidence] = useState(false);

  useEffect(() => {
    void checkEvaluatorHealth().then(setHealth);
  }, []);

  useEffect(() => {
    if (initialSubmissionId) {
      setSelectedSubmissionId(initialSubmissionId);
      return;
    }
    if (!selectedSubmissionId && evaluableItems.length > 0) {
      setSelectedSubmissionId(evaluableItems[0].submission_id);
    }
  }, [initialSubmissionId, evaluableItems, selectedSubmissionId]);

  const campaignsList = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of evaluableItems) {
      map.set(item.campaign_id, item.job_title);
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [evaluableItems]);

  const filteredItems = useMemo(() => {
    if (campaignFilter === 'all') return evaluableItems;
    return evaluableItems.filter((i) => i.campaign_id === campaignFilter);
  }, [evaluableItems, campaignFilter]);

  const selectedItem = useMemo(
    () => evaluableItems.find((i) => i.submission_id === selectedSubmissionId) ?? null,
    [evaluableItems, selectedSubmissionId]
  );

  const selectedBundle = selectedSubmissionId
    ? evaluationsBySubmission[selectedSubmissionId] ?? null
    : null;

  // Sync reviewer form whenever selected bundle changes
  useEffect(() => {
    if (!selectedBundle) {
      setSelectedQuestionId(null);
      setReviewerScore('');
      setReviewerNotes('');
      setFinalReviewStatus('pending');
      return;
    }

    if (selectedBundle.questions.length > 0) {
      setSelectedQuestionId((prev) =>
        selectedBundle.questions.some((q) => q.id === prev)
          ? prev
          : selectedBundle.questions[0].id
      );
    } else {
      setSelectedQuestionId(null);
    }

    const rev = selectedBundle.reviewerEval;
    setReviewerScore(
      rev?.reviewer_score !== null && rev?.reviewer_score !== undefined
        ? String(rev.reviewer_score)
        : String(selectedBundle.evaluation.overall_score ?? '')
    );
    setReviewerNotes(rev?.reviewer_notes ?? '');
    setFinalReviewStatus(rev?.final_review_status ?? 'pending');
  }, [selectedBundle]);

  const selectedQuestion = useMemo(
    () => selectedBundle?.questions.find((q) => q.id === selectedQuestionId) ?? null,
    [selectedBundle, selectedQuestionId]
  );

  // Sync question response fields whenever selected question changes
  useEffect(() => {
    if (!selectedQuestion || !selectedBundle) {
      setResponseText('');
      setQuestionNotes('');
      setQuestionAiSummary(null);
      setQuestionReviewStatus('pending');
      return;
    }
    const existingResp = selectedBundle.responses.find(
      (r) => r.question_id === selectedQuestion.id
    );
    setResponseText(existingResp?.response_text ?? '');
    setQuestionNotes(existingResp?.reviewer_notes ?? '');
    setQuestionAiSummary(existingResp?.ai_summary ?? null);
    setQuestionReviewStatus(existingResp?.review_status ?? 'pending');
  }, [selectedQuestion, selectedBundle]);

  const handleRunEvaluation = async (forceReevaluate = false) => {
    if (!selectedSubmissionId) return;
    setEvaluating(true);
    const res = await triggerSubmissionEvaluation(selectedSubmissionId, forceReevaluate);
    setEvaluating(false);

    if (!res.ok) {
      pushToast({ title: 'Evaluation failed', description: res.message, variant: 'warning' });
      return;
    }

    if (selectedItem) {
      await triggerServerRecalculateRankings(selectedItem.campaign_id, 'evaluation_completed');
    }

    pushToast({
      title: 'Evaluation complete',
      description: `${res.message} Rankings refreshed automatically.`,
      variant: 'success',
    });
    await onRefresh();
  };

  const handleSummarizeResponse = async () => {
    if (!selectedQuestion || !responseText.trim()) return;
    setSummarizing(true);
    const res = await summarizeCandidateQuestionAnswer(
      selectedQuestion.question_text,
      selectedQuestion.expected_answer_outline,
      responseText
    );
    setSummarizing(false);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Summary unavailable', description: res.message, variant: 'warning' });
      return;
    }
    setQuestionAiSummary(res.data.summary);
    pushToast({ title: 'Technical summary ready', description: 'Review & save response.', variant: 'info' });
  };

  const handleSaveQuestionResponse = async () => {
    if (!selectedQuestion) return;
    setSavingQuestionResp(true);
    const res = await saveCandidateQuestionResponse(selectedQuestion.id, {
      response_text: responseText,
      reviewer_notes: questionNotes,
      ai_summary: questionAiSummary,
      review_status: questionReviewStatus,
    });
    setSavingQuestionResp(false);

    if (!res.ok) {
      pushToast({ title: 'Save failed', description: res.message, variant: 'warning' });
      return;
    }

    if (selectedItem) {
      await triggerServerRecalculateRankings(selectedItem.campaign_id, 'question_review_saved');
    }

    pushToast({
      title: 'Verification response saved',
      description: `Question #${selectedQuestion.question_order} updated and rankings recalculated.`,
      variant: 'success',
    });
    await onRefresh();
  };

  const handleSaveReviewerEvaluation = async () => {
    if (!selectedBundle) return;
    const parsedScore =
      reviewerScore.trim() === '' ? null : Math.max(0, Math.min(100, Number(reviewerScore)));

    if (parsedScore !== null && Number.isNaN(parsedScore)) {
      pushToast({ title: 'Invalid score', description: 'Enter a number 0 - 100.', variant: 'warning' });
      return;
    }

    setSavingReviewerEval(true);
    const res = await saveReviewerEvaluation(selectedBundle.evaluation.id, reviewerId, {
      reviewer_score: parsedScore,
      reviewer_notes: reviewerNotes,
      final_review_status: finalReviewStatus,
    });
    setSavingReviewerEval(false);

    if (!res.ok) {
      pushToast({ title: 'Save failed', description: res.message, variant: 'warning' });
      return;
    }

    if (selectedItem) {
      await triggerServerRecalculateRankings(
        selectedItem.campaign_id,
        finalReviewStatus === 'ready_for_shortlist'
          ? 'reviewer_ready_for_shortlist'
          : 'reviewer_decision_saved'
      );
    }

    pushToast({
      title:
        finalReviewStatus === 'ready_for_shortlist'
          ? 'Ready for Shortlist & Rankings Updated'
          : 'Reviewer evaluation saved',
      description:
        finalReviewStatus === 'ready_for_shortlist'
          ? 'Candidate is now updated in Rankings and proposed in the Shortlist tab (confirm & lock shortlist there to reveal identity).'
          : 'Human review overrides and rankings updated.',
      variant: 'success',
    });
    await onRefresh();
  };

  const handleOpenSubmissionFile = async (path: string) => {
    const res = await getSubmissionFileUrl(path);
    if (!res.ok || !res.data) {
      pushToast({ title: 'File link unavailable', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  const handleOpenCodeEvidence = async () => {
    if (!selectedItem) return;
    setLoadingEvidence(true);
    const ev = selectedBundle?.evaluation;
    const payload = await resolveCodeEvidencePayload({
      applicationId: selectedItem.application_id,
      blindId: selectedItem.anonymous_applicant_id,
      roleTitle: selectedItem.job_title,
      fileName: selectedItem.file_name,
      submissionText: selectedItem.submission_text,
      overallScore:
        selectedBundle?.reviewerEval?.reviewer_score ?? ev?.overall_score ?? null,
      technicalScore: ev?.technical_score ?? null,
      problemSolvingScore: ev?.problem_solving_score ?? null,
      completenessScore: ev?.completeness_score ?? null,
      evidenceHighlights: ev?.evaluation_report?.evidence_items ?? [],
      clarificationAreas: ev?.evaluation_report?.areas_needing_clarification ?? [],
      needsReview:
        selectedBundle?.reviewerEval?.final_review_status === 'needs_clarification',
    });
    setLoadingEvidence(false);
    setEvidencePayload(payload);
  };

  return (
    <div className="space-y-6">
      {/* Backend AI Health & Blind Principle Banner */}
      <div className="glass-panel rounded-3xl p-5 shadow-glass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              AI Evaluation &amp; Verification
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-text-main">
              Submission Evaluation
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Evaluate submitted work, generate follow-up questions, and record human scores while keeping identities masked.
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {health ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  health.reachable && health.providerConfigured
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                    : !health.reachable
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                      : 'border-lime-600/35 bg-lime-500/10 text-lime-800 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]'
                }`}
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                {!health.reachable
                  ? 'Evaluation Backend Offline (Start `npm run ai-server`)'
                  : health.providerConfigured
                    ? `Live AI Ready (${health.provider}: ${health.model})`
                    : 'Local Rubric Engine Active (No External AI Key)'}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 dark:text-[#A8FFCB]" />
              Human-in-the-loop • Blind Identity Preserved
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          <span>Loading submissions and AI evaluations...</span>
        </div>
      ) : evaluableItems.length === 0 ? (
        <EmptyState
          icon={<BrainCircuit className="h-7 w-7" />}
          badge="0 Submissions"
          title="No Submissions Yet"
          description="Submitted assignments will appear here for evaluation and follow-up questions."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Candidate Selector */}
          <div className="space-y-3 lg:col-span-4">
            <div className="glass-panel rounded-2xl p-3 space-y-2.5">
              <select
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
              >
                <option value="all">All Campaigns ({evaluableItems.length})</option>
                {campaignsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                {filteredItems.map((item) => {
                  const subId = item.submission_id!;
                  const evBundle = evaluationsBySubmission[subId];
                  const active = selectedSubmissionId === subId;

                  return (
                    <button
                      key={subId}
                      type="button"
                      onClick={() => setSelectedSubmissionId(subId)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-lime-600 dark:border-[#C8FF2E] bg-lime-500/12 dark:bg-[#C8FF2E]/12'
                          : 'border-line-subtle/10 bg-bg-inset/60 hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-text-main">
                          {item.anonymous_applicant_id}
                        </span>
                        {evBundle ? (
                          <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-[#A8FFCB]">
                            {evBundle.reviewerEval?.reviewer_score ??
                              evBundle.evaluation.overall_score}
                            /100
                          </span>
                        ) : (
                          <span className="rounded-lg bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                            Not Evaluated
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-text-main">
                        {item.job_title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        Submission: {item.submission_status} • Review:{' '}
                        {evBundle?.reviewerEval?.final_review_status ??
                          evBundle?.evaluation.evaluation_status ??
                          'pending'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Evaluation & Verification Panel */}
          <div className="space-y-6 lg:col-span-8">
            {selectedItem && (
              <>
                {/* Candidate Submission Summary */}
                <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 font-mono text-xs font-bold text-text-main">
                          {selectedItem.anonymous_applicant_id}
                        </span>
                        <span className="text-xs text-text-muted">
                          {selectedItem.job_title} • Status: {selectedItem.application_status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-text-muted">
                        {selectedItem.submitted_at
                          ? `Submitted ${new Date(selectedItem.submitted_at).toLocaleString()}`
                          : 'Draft submission'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={evaluating}
                      onClick={() => void handleRunEvaluation(Boolean(selectedBundle))}
                      className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90 disabled:opacity-50"
                    >
                      {evaluating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : selectedBundle ? (
                        <RefreshCw className="h-3.5 w-3.5" />
                      ) : (
                        <BrainCircuit className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {evaluating
                          ? 'Analyzing Submission...'
                          : selectedBundle
                            ? 'Re-Evaluate Submission'
                            : 'Run AI Evaluation & Generate 10 Questions'}
                      </span>
                    </button>
                  </div>

                  {/* Submitted artifacts preview */}
                  <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-2.5 text-xs">
                    {selectedItem.submission_text && (
                      <p className="line-clamp-4 whitespace-pre-line text-text-main">
                        {selectedItem.submission_text}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={loadingEvidence}
                        onClick={() => void handleOpenCodeEvidence()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/45 bg-lime-500/10 px-3 py-1.5 font-semibold text-lime-800 transition hover:border-lime-600/80 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E] disabled:opacity-50"
                      >
                        {loadingEvidence ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Code2 className="h-3.5 w-3.5" />
                        )}
                        <span>View Code Evidence</span>
                      </button>
                      {selectedItem.file_path && (
                        <button
                          type="button"
                          onClick={() => void handleOpenSubmissionFile(selectedItem.file_path!)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 font-semibold text-text-main"
                        >
                          <FileUp className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          {selectedItem.file_name ?? 'Submission File'}
                        </button>
                      )}
                      {selectedItem.submission_url && (
                        <a
                          href={selectedItem.submission_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-1.5 font-semibold text-lime-800 dark:text-[#C8FF2E]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          External Project Link
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {selectedBundle && (
                  <>
                    {/* Honest Mode Notice + Score Breakdown */}
                    <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-5">
                      {selectedBundle.evaluation.evaluation_report.notice && (
                        <div
                          className={`rounded-2xl border px-4 py-3 text-xs ${
                            selectedBundle.evaluation.evaluation_status === 'completed'
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-[#A8FFCB]'
                              : 'border-line-subtle/25 bg-bg-inset text-text-soft'
                          }`}
                        >
                          <p className="font-semibold">
                            {selectedBundle.evaluation.evaluation_status === 'completed'
                              ? `Live AI Report (${selectedBundle.evaluation.evaluation_report.model_used})`
                              : 'Deterministic Local Rubric Report (Placeholder — No External AI Key Set)'}
                          </p>
                          <p className="mt-0.5 opacity-90">
                            {selectedBundle.evaluation.evaluation_status === 'completed'
                              ? selectedBundle.evaluation.evaluation_report.notice
                              : 'Evaluation succeeded using MeritIQ’s local submission parser (no external OPENAI_API_KEY or GEMINI_API_KEY is configured). Scores and follow-up questions are saved normally.'}
                          </p>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-2xl border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/10 dark:bg-[#C8FF2E]/10 p-3.5">
                          <p className="text-[11px] text-text-muted">Overall Score</p>
                          <p className="mt-1 font-display text-2xl font-bold text-text-main">
                            {selectedBundle.evaluation.overall_score}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
                          <p className="text-[11px] text-text-muted">Technical Quality</p>
                          <p className="mt-1 font-display text-2xl font-bold text-lime-700 dark:text-[#C8FF2E]">
                            {selectedBundle.evaluation.technical_score}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
                          <p className="text-[11px] text-text-muted">Problem Solving</p>
                          <p className="mt-1 font-display text-2xl font-bold text-text-main">
                            {selectedBundle.evaluation.problem_solving_score}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3.5">
                          <p className="text-[11px] text-text-muted">Completeness</p>
                          <p className="mt-1 font-display text-2xl font-bold text-emerald-500 dark:text-[#A8FFCB]">
                            {selectedBundle.evaluation.completeness_score}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-4 text-xs text-text-muted">
                        <span>
                          Requirement Coverage:{' '}
                          <strong className="text-text-main">
                            {selectedBundle.evaluation.evaluation_report.requirement_coverage ?? 0}%
                          </strong>
                        </span>
                        <span>
                          Confidence:{' '}
                          <strong className="uppercase text-text-main">
                            {selectedBundle.evaluation.confidence}
                          </strong>
                        </span>
                        <span>
                          Parsers:{' '}
                          <strong className="text-text-main">
                            {selectedBundle.evaluation.evaluation_report.parsed_sources?.join(', ') ||
                              'text'}
                          </strong>
                        </span>
                      </div>

                      {/* Score Explanations & Evidence */}
                      <div className="grid gap-4 md:grid-cols-2 text-xs">
                        <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-2">
                          <p className="font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                            Observed Strengths
                          </p>
                          <ul className="list-disc space-y-1 pl-4 text-text-main">
                            {(selectedBundle.evaluation.evaluation_report.strengths ?? []).map(
                              (s) => (
                                <li key={s}>{s}</li>
                              )
                            )}
                          </ul>
                        </div>

                        <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-2">
                          <p className="font-semibold text-amber-600 dark:text-amber-300">
                            Areas Needing Clarification
                          </p>
                          <ul className="list-disc space-y-1 pl-4 text-text-main">
                            {(
                              selectedBundle.evaluation.evaluation_report
                                .areas_needing_clarification ?? []
                            ).map((a) => (
                              <li key={a}>{a}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 text-xs space-y-2">
                        <p className="font-semibold text-text-main">
                          Evidence Extracted From Submission
                        </p>
                        <ul className="list-disc space-y-1 pl-4 text-text-muted">
                          {(selectedBundle.evaluation.evaluation_report.evidence_items ?? []).map(
                            (ev) => (
                              <li key={ev}>{ev}</li>
                            )
                          )}
                        </ul>
                        {selectedBundle.evaluation.evaluation_report.score_explanations && (
                          <div className="mt-2 border-t border-line-subtle/10 pt-2 text-[11px] text-text-muted space-y-1">
                            <p>
                              <strong>Technical Rationale:</strong>{' '}
                              {
                                selectedBundle.evaluation.evaluation_report.score_explanations
                                  .technical
                              }
                            </p>
                            <p>
                              <strong>Problem-Solving Rationale:</strong>{' '}
                              {
                                selectedBundle.evaluation.evaluation_report.score_explanations
                                  .problem_solving
                              }
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 10 Personalized Questions & Candidate Verification Workspace */}
                    <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <HelpCircle className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                          <h3 className="font-display text-lg font-bold text-text-main">
                            Personalized Technical Questions ({selectedBundle.questions.length})
                          </h3>
                        </div>
                        <span className="text-[11px] text-text-muted">
                          Grounded in actual submitted code, text &amp; project decisions
                        </span>
                      </div>

                      <div className="grid gap-4 md:grid-cols-12">
                        {/* Question Selector List */}
                        <div className="space-y-1.5 md:col-span-5">
                          {selectedBundle.questions.map((q) => {
                            const active = q.id === selectedQuestionId;
                            const resp = selectedBundle.responses.find(
                              (r) => r.question_id === q.id
                            );

                            return (
                              <button
                                key={q.id}
                                type="button"
                                onClick={() => setSelectedQuestionId(q.id)}
                                className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                                  active
                                    ? 'border-lime-600 dark:border-[#C8FF2E] bg-lime-500/15 dark:bg-[#C8FF2E]/15'
                                    : 'border-line-subtle/10 bg-bg-inset/60 hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-[10px] font-bold text-lime-700 dark:text-[#C8FF2E]">
                                    Q{q.question_order} • {q.category}
                                  </span>
                                  {resp && resp.review_status !== 'pending' && (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 dark:text-[#A8FFCB]" />
                                  )}
                                </div>
                                <p className="mt-1 line-clamp-2 font-medium text-text-main">
                                  {q.question_text}
                                </p>
                              </button>
                            );
                          })}
                        </div>

                        {/* Active Question Verification Editor */}
                        <div className="space-y-4 rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 md:col-span-7">
                          {selectedQuestion ? (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                                    DIFFICULTY_BADGE[selectedQuestion.difficulty] ||
                                    DIFFICULTY_BADGE.medium
                                  }`}
                                >
                                  {selectedQuestion.difficulty}
                                </span>
                                <span className="text-[11px] font-semibold text-text-muted">
                                  Competency: {selectedQuestion.competency}
                                </span>
                              </div>

                              <p className="text-sm font-semibold leading-relaxed text-text-main">
                                {selectedQuestion.question_text}
                              </p>

                              <div className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3 text-xs space-y-1">
                                <p className="inline-flex items-center gap-1 font-semibold text-lime-700 dark:text-[#C8FF2E]">
                                  <FileCode2 className="h-3.5 w-3.5" />
                                  Submission Reference:
                                </p>
                                <p className="text-text-muted">
                                  {selectedQuestion.evidence_reference}
                                </p>
                                <p className="pt-1 font-semibold text-text-main">
                                  Expected Answer Outline (Reviewer Guide):
                                </p>
                                <p className="text-text-muted">
                                  {selectedQuestion.expected_answer_outline}
                                </p>
                              </div>

                              <FormTextarea
                                label="Candidate's Written Explanation"
                                rows={4}
                                value={responseText}
                                onChange={(e) => setResponseText(e.target.value)}
                                placeholder="Paste or record the candidate's technical explanation here..."
                              />

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  disabled={summarizing || !responseText.trim()}
                                  onClick={() => void handleSummarizeResponse()}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 text-xs font-semibold text-text-main disabled:opacity-40"
                                >
                                  {summarizing ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Cpu className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                                  )}
                                  <span>AI Technical Evidence Summary</span>
                                </button>
                                <span className="text-[10px] text-text-muted">
                                  Evaluates concepts only — never English fluency or style
                                </span>
                              </div>

                              {questionAiSummary && (
                                <div className="rounded-xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 p-3 text-xs text-text-main">
                                  {questionAiSummary}
                                </div>
                              )}

                              <FormTextarea
                                label="Reviewer Verification Notes"
                                rows={2}
                                value={questionNotes}
                                onChange={(e) => setQuestionNotes(e.target.value)}
                                placeholder="Internal notes on technical depth and accuracy..."
                              />

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <select
                                  value={questionReviewStatus}
                                  onChange={(e) =>
                                    setQuestionReviewStatus(
                                      e.target.value as ResponseReviewStatus
                                    )
                                  }
                                  className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
                                >
                                  {RESPONSE_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  disabled={savingQuestionResp}
                                  onClick={() => void handleSaveQuestionResponse()}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-50"
                                >
                                  {savingQuestionResp ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Save className="h-3.5 w-3.5" />
                                  )}
                                  <span>Save Verification</span>
                                </button>
                              </div>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Human Reviewer Final Evaluation & Score Override */}
                    <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ClipboardCheck className="h-4 w-4 text-emerald-500 dark:text-[#A8FFCB]" />
                          <h3 className="font-display text-lg font-bold text-text-main">
                            Human Reviewer Sign-Off &amp; Score Override
                          </h3>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                          No automatic candidate rejection
                        </span>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormInput
                          label="Reviewer Score (0 - 100)"
                          type="number"
                          min={0}
                          max={100}
                          value={reviewerScore}
                          onChange={(e) => setReviewerScore(e.target.value)}
                        />
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-text-main">
                            Final Review Status
                          </label>
                          <select
                            value={finalReviewStatus}
                            onChange={(e) =>
                              setFinalReviewStatus(e.target.value as FinalReviewStatus)
                            }
                            className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-sm text-text-main"
                          >
                            {FINAL_REVIEW_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <FormTextarea
                        label="Reviewer Evaluation Notes"
                        rows={3}
                        value={reviewerNotes}
                        onChange={(e) => setReviewerNotes(e.target.value)}
                        placeholder="Summarize technical verification findings, human score adjustments, and readiness for shortlisting..."
                      />

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingReviewerEval}
                          onClick={() => void handleSaveReviewerEvaluation()}
                          className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-50"
                        >
                          {savingReviewerEval ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          <span>Save Reviewer Decision</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {/* Additive Line-Level Code Evidence Drawer */}
      <CodeEvidenceDrawer
        open={Boolean(evidencePayload)}
        evidence={evidencePayload}
        onClose={() => setEvidencePayload(null)}
      />
    </div>
  );
}
