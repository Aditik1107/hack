import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileCheck2,
  FileCode2,
  FileUp,
  Loader2,
  Lock,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { BhashiniBar } from '@/components/ui/BhashiniBar';
import { OfflineSyncBadge } from '@/components/ui/OfflineSyncBadge';
import { RP4ReceiptPill } from '@/components/ui/RP4ReceiptPill';
import { useToast } from '@/components/ui/ToastProvider';
import { useAssignmentIntegrityMonitor } from '@/hooks/useAssignmentIntegrityMonitor';
import {
  deleteSubmissionFile,
  fetchApplicantApplicationDetail,
  getSubmissionFileUrl,
  saveSubmissionDraft,
  submitAssignmentFinal,
  uploadSubmissionFile,
  validateSubmissionFile,
} from '@/services/applicationService';
import {
  getSavedBhashiniMode,
  getSavedLanguage,
  getWorkspaceCopy,
  localizeDynamicText,
  translateWithBhashini,
  type BhashiniTransportMode,
  type SupportedLanguage,
} from '@/services/bhashiniService';
import { getCampaignReferenceUrl } from '@/services/campaignService';
import {
  getLatestRP4ForApplication,
  recordRP4ProofEvent,
  type RP4LedgerRecord,
} from '@/services/rp4LedgerService';
import type { ApplicantApplicationBundle } from '@/types/application';
import {
  clearOfflineDraft,
  loadOfflineDraft,
  markOfflineDraftSynced,
  saveOfflineDraft,
} from '@/utils/offlineDraftStore';

function formatCountdown(deadlineIso: string | null | undefined, nowMs: number): {
  label: string;
  expired: boolean;
} {
  if (!deadlineIso) return { label: 'No fixed deadline', expired: false };
  const targetMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(targetMs)) return { label: deadlineIso, expired: false };

  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { label: 'Deadline passed', expired: true };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);

  if (days > 0) return { label: `${days}d ${hours}h ${mins}m remaining`, expired: false };
  return { label: `${hours}h ${mins}m remaining`, expired: false };
}

export default function AssignmentWorkspacePage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [bundle, setBundle] = useState<ApplicantApplicationBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [submissionText, setSubmissionText] = useState('');
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSizeBytes, setFileSizeBytes] = useState<number | null>(null);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingFinal, setSubmittingFinal] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ text?: string; url?: string; file?: string }>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  // FH-4 Additive States: Bhashini multilingual + IndexedDB offline autosave + Rings RP-4 receipt
  const [language, setLanguage] = useState<SupportedLanguage>(() => getSavedLanguage());
  const [bhashiniMode, setBhashiniMode] = useState<BhashiniTransportMode>(() =>
    getSavedBhashiniMode()
  );
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [savedOffline, setSavedOffline] = useState(false);
  const [pendingSync, setPendingSync] = useState(false);
  const [lastOfflineSavedAt, setLastOfflineSavedAt] = useState<string | null>(null);
  const [retryingSync, setRetryingSync] = useState(false);
  const [rp4Receipt, setRp4Receipt] = useState<RP4LedgerRecord | null>(null);
  const [translatedInstructions, setTranslatedInstructions] = useState<string | null>(null);
  const copy = useMemo(() => getWorkspaceCopy(language), [language]);
  const draftStorageKey = applicationId ? `assignment:${applicationId}` : '';

  // Translate dynamic assignment brief whenever EN / HI / MR or Live/Cached mode changes
  useEffect(() => {
    const raw = bundle?.assignment?.instructions;
    if (!raw || language === 'en') {
      setTranslatedInstructions(null);
      return;
    }
    let cancelled = false;
    setTranslatedInstructions(localizeDynamicText(raw, language));
    if (bhashiniMode === 'live') {
      void translateWithBhashini({
        text: raw,
        targetLang: language,
        mode: bhashiniMode,
      }).then((res) => {
        if (!cancelled && res.translatedText) {
          setTranslatedInstructions(res.translatedText);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [bundle?.assignment?.instructions, language, bhashiniMode]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!applicationId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchApplicantApplicationDetail(applicationId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.ok || !res.data) {
        setError(res.message);
        return;
      }
      setBundle(res.data);
      const sub = res.data.submission;
      const existingRp4 = getLatestRP4ForApplication(
        res.data.application.id,
        res.data.application.anonymous_applicant_id
      );
      if (existingRp4) {
        setRp4Receipt(existingRp4);
      }

      if (sub) {
        setSubmissionText(sub.submission_text ?? '');
        setSubmissionUrl(sub.submission_url ?? '');
        setFilePath(sub.file_path ?? null);
        setFileName(sub.file_name ?? null);
        setFileSizeBytes(sub.file_size_bytes ?? null);
      }

      // Restore unsynced IndexedDB / localStorage draft if newer (2G/3G offline resilience)
      if (sub?.submission_status !== 'submitted') {
        void loadOfflineDraft<{ submissionText: string; submissionUrl: string }>(
          `assignment:${res.data.application.id}`
        ).then((offline) => {
          if (cancelled || !offline || offline.synced) return;
          if (offline.payload.submissionText && !sub?.submission_text) {
            setSubmissionText(offline.payload.submissionText);
          } else if (offline.payload.submissionText.length > (sub?.submission_text?.length ?? 0)) {
            setSubmissionText(offline.payload.submissionText);
          }
          if (offline.payload.submissionUrl) {
            setSubmissionUrl(offline.payload.submissionUrl);
          }
          setSavedOffline(true);
          setPendingSync(true);
          setLastOfflineSavedAt(offline.updatedAt);
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  const isLocked = useMemo(() => {
    if (!bundle?.submission) return false;
    if (bundle.submission.submission_status !== 'submitted') return false;
    return !bundle.campaign.allow_resubmission;
  }, [bundle]);

  const { signals, recordSubmissionAttempt } = useAssignmentIntegrityMonitor({
    initialSignals: bundle?.submission?.integrity_signals,
    enabled: Boolean(bundle && !isLocked),
  });

  // Debounced IndexedDB + localStorage offline autosave for 2G/3G resilience
  useEffect(() => {
    if (!draftStorageKey || !bundle || isLocked) return;
    if (!submissionText.trim() && !submissionUrl.trim()) return;
    const id = window.setTimeout(() => {
      void saveOfflineDraft(
        draftStorageKey,
        { submissionText, submissionUrl },
        false
      ).then((env) => {
        setSavedOffline(true);
        setPendingSync(true);
        setLastOfflineSavedAt(env.updatedAt);
      });
    }, 900);
    return () => window.clearTimeout(id);
  }, [draftStorageKey, bundle, isLocked, submissionText, submissionUrl]);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl glass-panel rounded-3xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-text-main">
            Assignment Workspace Unavailable
          </h1>
          <p className="mt-2 text-sm text-text-muted">{error ?? 'Record not found.'}</p>
          <button
            type="button"
            onClick={() => navigate('/applicant/applications')}
            className="mt-5 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
          >
            Back to Applications
          </button>
        </div>
      </div>
    );
  }

  const { application, campaign, assignment, submission } = bundle;
  const effectiveDeadline =
    assignment?.submission_deadline || campaign.application_deadline;
  const countdown = formatCountdown(effectiveDeadline, nowMs);

  const handleOpenReference = async () => {
    if (!assignment?.reference_file_path) return;
    const res = await getCampaignReferenceUrl(assignment.reference_file_path);
    if (!res.ok || !res.data) {
      pushToast({ title: 'Preview unavailable', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isLocked) return;

    const validationError = validateSubmissionFile(file);
    if (validationError) {
      pushToast({ title: 'Invalid file', description: validationError, variant: 'warning' });
      return;
    }

    setUploadingFile(true);
    const oldPath = filePath;
    const uploadRes = await uploadSubmissionFile(application.id, file);
    setUploadingFile(false);

    if (!uploadRes.ok || !uploadRes.data) {
      pushToast({ title: 'Upload failed', description: uploadRes.message, variant: 'warning' });
      return;
    }

    if (oldPath) {
      await deleteSubmissionFile(oldPath);
    }

    setFilePath(uploadRes.data.storagePath);
    setFileName(uploadRes.data.fileName);
    setFileSizeBytes(uploadRes.data.fileSizeBytes);
    setFieldErrors((prev) => ({ ...prev, file: undefined }));
    pushToast({
      title: 'File uploaded privately',
      description: `${uploadRes.data.fileName} is ready in your draft.`,
      variant: 'success',
    });
  };

  const handleRemoveFile = async () => {
    if (isLocked || !filePath) return;
    await deleteSubmissionFile(filePath);
    setFilePath(null);
    setFileName(null);
    setFileSizeBytes(null);
  };

  const handlePreviewOwnFile = async () => {
    if (!filePath) return;
    const res = await getSubmissionFileUrl(filePath);
    if (!res.ok || !res.data) {
      pushToast({ title: 'File link unavailable', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  const handleSaveDraft = async () => {
    if (isLocked) return;
    setSavingDraft(true);
    setRetryingSync(true);
    const res = await saveSubmissionDraft(application.id, {
      submission_text: submissionText,
      file_path: filePath,
      file_name: fileName,
      file_size_bytes: fileSizeBytes,
      submission_url: submissionUrl || null,
      integrity_signals: signals,
    });
    setSavingDraft(false);
    setRetryingSync(false);

    if (!res.ok || !res.data) {
      if (draftStorageKey) {
        const env = await saveOfflineDraft(
          draftStorageKey,
          { submissionText, submissionUrl },
          false
        );
        setSavedOffline(true);
        setPendingSync(true);
        setLastOfflineSavedAt(env.updatedAt);
      }
      pushToast({
        title: 'Saved offline locally',
        description: `${res.message} Your draft stays safe in IndexedDB — click Retry Sync anytime.`,
        variant: 'warning',
      });
      return;
    }

    if (draftStorageKey) {
      await markOfflineDraftSynced(draftStorageKey);
    }
    setSavedOffline(true);
    setPendingSync(false);
    setLastOfflineSavedAt(new Date().toISOString());
    setBundle((prev) => (prev ? { ...prev, submission: res.data! } : prev));
    pushToast({
      title: 'Draft saved',
      description: 'Your progress is saved safely in Supabase.',
      variant: 'success',
    });
  };

  const handleOpenSubmitConfirm = () => {
    if (isLocked) return;
    const trimmedText = submissionText.trim();
    const trimmedUrl = submissionUrl.trim();
    const nextErrors: { text?: string; url?: string; file?: string } = {};

    if (!trimmedText) {
      nextErrors.text = 'Implementation notes, summary & walkthrough are required.';
    }
    if (!trimmedUrl) {
      nextErrors.url = 'External project or repository URL is required.';
    } else if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
      nextErrors.url = 'Project URL must start with http:// or https://';
    }
    if (!filePath) {
      nextErrors.file = 'Please upload your assignment deliverable file.';
    }

    if (nextErrors.text || nextErrors.url || nextErrors.file) {
      setFieldErrors(nextErrors);
      pushToast({
        title: 'All submission fields required',
        description:
          nextErrors.url ??
          nextErrors.text ??
          nextErrors.file ??
          'Please complete notes, project URL, and file upload before submitting.',
        variant: 'warning',
      });
      return;
    }

    setFieldErrors({});
    setConfirmModalOpen(true);
  };

  const handleConfirmFinalSubmit = async () => {
    setConfirmModalOpen(false);
    const nextSignals = recordSubmissionAttempt() ?? {
      ...signals,
      submission_attempts: signals.submission_attempts + 1,
    };

    setSubmittingFinal(true);
    const res = await submitAssignmentFinal(application.id, {
      submission_text: submissionText,
      file_path: filePath,
      file_name: fileName,
      file_size_bytes: fileSizeBytes,
      submission_url: submissionUrl || null,
      integrity_signals: nextSignals,
    });
    setSubmittingFinal(false);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Final submission failed', description: res.message, variant: 'warning' });
      return;
    }

    const refreshed = await fetchApplicantApplicationDetail(application.id);
    if (refreshed.ok && refreshed.data) {
      setBundle(refreshed.data);
    }
    if (draftStorageKey) {
      await clearOfflineDraft(draftStorageKey);
      setPendingSync(false);
    }
    // Emit Rings RP-4 hash-only tamper-evident receipt (ZERO PII)
    const rp4 = await recordRP4ProofEvent({
      applicationId: application.id,
      campaignId: campaign.id,
      anonymousApplicantId: application.anonymous_applicant_id,
      eventType: 'assignment_submitted',
      artifactDigestInput: `${submissionText}|${submissionUrl}|${fileName ?? ''}`,
    });
    setRp4Receipt(rp4);
    pushToast({
      title: 'Assignment submitted',
      description: 'Submission locked and Rings RP-4 hash receipt generated.',
      variant: 'success',
    });
  };

  return (
    <div className="min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top Workspace Header */}
        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 shadow-glass">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/applicant/applications')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
              aria-label="Back to applications"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                  {campaign.company_name_snapshot}
                </p>
                <span className="rounded-lg border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-text-main">
                  ID: {application.anonymous_applicant_id}
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-xl font-bold text-text-main">
                {assignment?.assignment_title || campaign.job_title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <OfflineSyncBadge
              online={online}
              savedOffline={savedOffline}
              pendingSync={pendingSync}
              lastSavedAt={lastOfflineSavedAt}
              retrying={retryingSync}
              onRetrySync={() => void handleSaveDraft()}
            />
            <BhashiniBar
              language={language}
              onLanguageChange={setLanguage}
              mode={bhashiniMode}
              onModeChange={setBhashiniMode}
            />
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                isLocked
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                  : countdown.expired
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
              }`}
            >
              {isLocked ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
              <span>{isLocked ? copy.submittedAndLocked : countdown.label}</span>
            </div>
          </div>
        </div>

        {copy.translatedBannerNote && (
          <div className="rounded-2xl border border-lime-600/30 bg-lime-500/10 px-4 py-2 font-mono text-[11px] font-medium text-lime-800 dark:border-[#C8FF2E]/30 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
            {copy.translatedBannerNote}
          </div>
        )}

        {/* Submission Receipt if finalized */}
        {submission?.submission_status === 'submitted' && (
          <div className="glass-panel rounded-3xl border border-emerald-500/35 bg-emerald-500/5 p-6 shadow-glass">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500 dark:text-[#A8FFCB]">
                  <FileCheck2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-text-main">
                    {copy.receiptTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {copy.receiptSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {rp4Receipt && (
                  <RP4ReceiptPill
                    hash={rp4Receipt.payload_sha256}
                    anonymousId={rp4Receipt.anonymous_applicant_id}
                    eventType={rp4Receipt.event_type}
                    timestamp={rp4Receipt.created_at}
                  />
                )}
                {isLocked && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                    <Lock className="h-3 w-3" />
                    Locked
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 border-t border-line-subtle/10 pt-4 text-xs sm:grid-cols-3">
              <div>
                <p className="text-text-muted">{copy.receiptRefLabel}</p>
                <p className="mt-0.5 font-mono font-semibold text-text-main">
                  {submission.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <div>
                <p className="text-text-muted">{copy.anonIdLabel}</p>
                <p className="mt-0.5 font-mono font-semibold text-text-main">
                  {application.anonymous_applicant_id}
                </p>
              </div>
              <div>
                <p className="text-text-muted">{copy.submittedAtLabel}</p>
                <p className="mt-0.5 font-semibold text-text-main">
                  {submission.submitted_at
                    ? new Date(submission.submitted_at).toLocaleString()
                    : 'Recorded'}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/10 pt-4">
              <p className="text-xs text-text-muted">
                {copy.nextStepHint}
              </p>
              <button
                type="button"
                onClick={() => navigate(`/applicant/assessments/${application.id}/post-assignment-quiz`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 dark:bg-[#C8FF2E] dark:text-black"
              >
                <span>{copy.startStage2Btn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Assignment Instructions */}
        <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
              <h2 className="font-display text-base font-bold text-text-main">
                {copy.briefHeading}
              </h2>
            </div>
            {effectiveDeadline && (
              <span className="text-xs text-text-muted">
                {copy.dueLabel}: {new Date(effectiveDeadline).toLocaleString()}
              </span>
            )}
          </div>

          <p className="whitespace-pre-line text-sm leading-relaxed text-text-main">
            {translatedInstructions ||
              assignment?.instructions ||
              'Complete the practical task described for this role.'}
          </p>

          {assignment?.accepted_formats && assignment.accepted_formats.length > 0 && (
            <div className="text-xs text-text-muted">
              <span className="font-semibold text-text-main">{copy.acceptedFormatsLabel}: </span>
              {assignment.accepted_formats.join(', ')}
            </div>
          )}

          {assignment?.evaluation_rubric && (
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 text-xs">
              <p className="font-semibold text-text-main">{copy.rubricHeading}</p>
              <p className="mt-1 whitespace-pre-line text-text-muted">
                {localizeDynamicText(assignment.evaluation_rubric, language)}
              </p>
            </div>
          )}

          {assignment?.reference_file_path && (
            <button
              type="button"
              onClick={() => void handleOpenReference()}
              className="inline-flex items-center gap-2 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-4 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
            >
              <FileUp className="h-3.5 w-3.5" />
              {copy.downloadRefBtn} ({assignment.reference_file_name ?? 'Reference'})
            </button>
          )}
        </div>

        {/* Transparent Privacy-Friendly Integrity Notice */}
        <div className="glass-panel rounded-2xl border border-lime-600/25 dark:border-[#C8FF2E]/25 bg-lime-500/5 dark:bg-[#C8FF2E]/5 p-4 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Eye className="mt-0.5 h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
              <div>
                <p className="font-semibold text-text-main">
                  {copy.sessionNoticeTitle}
                </p>
                <p className="mt-1 leading-relaxed text-text-muted">
                  {copy.sessionNoticeBody}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-1 font-mono text-[11px] text-text-muted">
              {copy.tabSwitchesLabel}: {signals.tab_switches}
            </span>
          </div>
        </div>

        {/* Submission Form */}
        <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-5 sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-main">
              {copy.submissionHeading}
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
              <ShieldCheck className="h-4 w-4 text-emerald-500 dark:text-[#A8FFCB]" />
              {copy.storedPrivately}
            </span>
          </div>

          <FormTextarea
            label={copy.notesLabel}
            rows={7}
            required
            disabled={isLocked}
            value={submissionText}
            error={fieldErrors.text}
            onChange={(e) => {
              setSubmissionText(e.target.value);
              if (e.target.value.trim()) {
                setFieldErrors((prev) => ({ ...prev, text: undefined }));
              }
            }}
            placeholder={copy.notesPlaceholder}
          />

          <FormInput
            label={copy.urlLabel}
            type="url"
            required
            placeholder="https://github.com/username/project or https://your-demo.vercel.app"
            disabled={isLocked}
            value={submissionUrl}
            error={fieldErrors.url}
            onChange={(e) => {
              setSubmissionUrl(e.target.value);
              if (e.target.value.trim()) {
                setFieldErrors((prev) => ({ ...prev, url: undefined }));
              }
            }}
          />

          {/* Private File Upload */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              fieldErrors.file
                ? 'border-rose-500/70 bg-rose-500/5'
                : 'border-line-subtle/15 bg-bg-inset/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-text-main">
                  {copy.uploadTitle}
                </p>
                <p className="text-xs text-text-muted">
                  {copy.uploadHint}
                </p>
              </div>
              {!isLocked && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-4 py-2 text-xs font-semibold text-text-main hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20">
                  {uploadingFile ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  )}
                  <span>
                    {uploadingFile
                      ? copy.uploadingText
                      : fileName
                        ? copy.replaceFileBtn
                        : copy.uploadBtn}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.zip,.docx,.txt,.md,.ipynb,.sql,.csv,.json"
                    onChange={(e) => void handleUploadFile(e)}
                    disabled={uploadingFile}
                  />
                </label>
              )}
            </div>

            {fieldErrors.file && (
              <p className="text-xs text-rose-500 dark:text-rose-400">{fieldErrors.file}</p>
            )}

            {filePath && fileName && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-text-main">
                  <FileUp className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                  <span>{fileName}</span>
                  {fileSizeBytes && (
                    <span className="text-text-muted">
                      ({(fileSizeBytes / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handlePreviewOwnFile()}
                    className="inline-flex items-center gap-1 font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Authorized Link
                  </button>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveFile()}
                      className="inline-flex items-center gap-1 text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {!isLocked && (
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line-subtle/10 pt-5">
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={savingDraft || submittingFinal}
                className="inline-flex items-center gap-2 rounded-xl border border-line-subtle/20 bg-bg-inset px-5 py-2.5 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50 disabled:opacity-50"
              >
                {savingDraft ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                )}
                <span>{copy.saveDraft}</span>
              </button>

              <MagneticButton
                variant="primary"
                onClick={handleOpenSubmitConfirm}
                disabled={submittingFinal || savingDraft}
              >
                {submittingFinal ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{copy.submitFinal}</span>
              </MagneticButton>
            </div>
          )}
        </div>
      </div>

      {/* Final Submission Confirmation Modal */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-w-md rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-text-main">
              {copy.confirmModalTitle}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              {copy.confirmModalBody}
              {bundle.campaign.allow_resubmission ? '.' : ' / prevents further edits.'}
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-muted hover:text-text-main"
              >
                {copy.keepEditingBtn}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmFinalSubmit()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
              >
                <Send className="h-3.5 w-3.5" />
                {copy.submitAndLockBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
