import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Code2,
  FileCheck2,
  HelpCircle,
  Loader2,
  Lock,
  Maximize2,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Unlock,
  X,
} from 'lucide-react';
import { ExamProctorBar } from '@/components/assessments/ExamProctorBar';
import { RichQuizSection, isRichQuestionAnswered } from '@/components/assessments/RichQuizSection';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { BhashiniBar } from '@/components/ui/BhashiniBar';
import { OfflineSyncBadge } from '@/components/ui/OfflineSyncBadge';
import { RP4ReceiptPill } from '@/components/ui/RP4ReceiptPill';
import { useToast } from '@/components/ui/ToastProvider';
import { useSecureExamProctor } from '@/hooks/useSecureExamProctor';
import { fetchApplicantApplicationDetail } from '@/services/applicationService';
import {
  fetchApplicantAssessmentOverview,
  fetchApplicantOAUnlockStates,
  fetchCampaignAssessmentSummaries,
  saveAssessmentProgress,
  startOrResumeAssessmentSession,
  submitAssessmentSession,
} from '@/services/assessmentService';
import {
  getSavedBhashiniMode,
  getSavedLanguage,
  getWorkspaceCopy,
  localizeDynamicText,
  type BhashiniTransportMode,
  type SupportedLanguage,
} from '@/services/bhashiniService';
import {
  getLatestRP4ForApplication,
  recordRP4ProofEvent,
  type RP4LedgerRecord,
} from '@/services/rp4LedgerService';
import {
  clearOfflineDraft,
  loadOfflineDraft,
  markOfflineDraftSynced,
  saveOfflineDraft,
} from '@/utils/offlineDraftStore';
import type {
  ActiveAssessmentSession,
  ApplicationOAUnlockState,
  AssessmentSnapshotPayload,
  AssessmentStage,
  CandidateAssessmentAnswers,
  CodeRunSummary,
  CodingProblem,
  ExtractedQuizIntelligence,
  RichQuizAnswerValue,
  SupportedCodingLanguage,
} from '@/types/assessment';
import {
  generateMeritCodingOA,
  generatePostAssignmentQuizSnapshot,
  generatePostOAQuizSnapshot,
} from '@/utils/meritAssessmentGenerator';
import { runVisibleCodingTests } from '@/utils/safeCodeRunner';

const STAGE_ROUTE_MAP: Record<string, AssessmentStage> = {
  'post-assignment-quiz': 'post_assignment_quiz',
  oa: 'coding_oa',
  'post-oa-quiz': 'post_oa_quiz',
};

const STAGE_META: Record<
  AssessmentStage,
  { badge: string; title: string; subtitle: string; nextRoute?: string; nextLabel?: string }
> = {
  post_assignment_quiz: {
    badge: 'Stage 2 of 4 • Verification Quiz',
    title: 'Post-Assignment Verification Quiz',
    subtitle:
      'Proctored short quiz grounded in the practical assignment you submitted.',
    nextRoute: 'oa',
    nextLabel: 'Continue to Stage 3: Coding / OA Test',
  },
  coding_oa: {
    badge: 'Stage 3 of 4 • ExamSecure Proctored OA',
    title: 'Secure Coding Test / Online Assessment',
    subtitle:
      'Timed coding problems & technical questions under strict ExamSecure anti-cheat protection.',
    nextRoute: 'post-oa-quiz',
    nextLabel: 'Continue to Stage 4: Post-OA Verification Quiz',
  },
  post_oa_quiz: {
    badge: 'Stage 4 of 4 • Final Code Verification',
    title: 'Post-OA Verification Quiz',
    subtitle:
      'Grounded directly in your Coding / OA solution to verify authentic authorship & Big-O understanding.',
  },
};

export default function SecureAssessmentPage() {
  const { applicationId, stageSlug } = useParams<{ applicationId: string; stageSlug: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const stage: AssessmentStage = STAGE_ROUTE_MAP[stageSlug ?? ''] ?? 'coding_oa';
  const meta = STAGE_META[stage];

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<ActiveAssessmentSession | null>(null);

  // Pre-flight ExamSecure gate
  const [preflightPassed, setPreflightPassed] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [mediaGateError, setMediaGateError] = useState<string | null>(null);
  const [popupWarning, setPopupWarning] = useState<{
    message: string;
    count: number;
    max: number;
  } | null>(null);

  // Candidate answers & active tab
  const [answers, setAnswers] = useState<CandidateAssessmentAnswers>({
    mcq: {},
    open: {},
    rich: {},
    code: {},
  });
  const [activeSection, setActiveSection] = useState<'coding' | 'rich' | 'mcq' | 'open'>('coding');
  const [oaUnlockState, setOaUnlockState] = useState<ApplicationOAUnlockState | null>(null);
  const [awaitingOAUnlock, setAwaitingOAUnlock] = useState(false);
  const [checkingUnlock, setCheckingUnlock] = useState(false);
  const [selectedProblemIdx, setSelectedProblemIdx] = useState(0);
  const [runResults, setRunResults] = useState<Record<string, CodeRunSummary>>({});
  const [runningCode, setRunningCode] = useState(false);
  const [savingText, setSavingText] = useState('Auto-save active');
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  // FH-4 Additive States: Bhashini multilingual + Offline IndexedDB resume + Rings RP-4 receipt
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
  const copy = useMemo(() => getWorkspaceCopy(language), [language]);
  const localizedStageBadge =
    stage === 'post_assignment_quiz'
      ? copy.stage2Badge
      : stage === 'coding_oa'
        ? copy.stage3Badge
        : copy.stage4Badge;
  const localizedStageTitle =
    stage === 'post_assignment_quiz'
      ? copy.stage2Title
      : stage === 'coding_oa'
        ? copy.stage3Title
        : copy.stage4Title;
  const offlineKey = applicationId ? `assessment:${applicationId}:${stage}` : '';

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

  // Authoritative server-offset countdown
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(900);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const runResultsRef = useRef(runResults);
  runResultsRef.current = runResults;
  const submittedOnceRef = useRef(false);

  // Prepare initial application context & stage gate
  const [preparedSnapshot, setPreparedSnapshot] = useState<AssessmentSnapshotPayload | null>(null);
  const [previewInfo, setPreviewInfo] = useState<{
    jobTitle: string;
    companyName: string;
    anonymousId: string;
  } | null>(null);

  useEffect(() => {
    if (!applicationId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setSession(null);
    setPreflightPassed(false);
    setRulesAccepted(false);
    setAwaitingOAUnlock(false);
    setOaUnlockState(null);
    submittedOnceRef.current = false;

    const loadContext = async () => {
      const detailRes = await fetchApplicantApplicationDetail(applicationId);
      if (cancelled) return;

      if (!detailRes.ok || !detailRes.data) {
        setLoadError(detailRes.message);
        setLoading(false);
        return;
      }

      const { application, campaign, assignment, submission } = detailRes.data;
      setPreviewInfo({
        jobTitle: campaign.job_title,
        companyName: campaign.company_name_snapshot,
        anonymousId: application.anonymous_applicant_id,
      });

      if (!submission || submission.submission_status !== 'submitted') {
        setLoadError(
          'Complete and submit your Practical Assignment (Stage 1) first to unlock this assessment.'
        );
        setLoading(false);
        return;
      }

      // Check existing sessions, campaign OA policy, and company OA unlock state
      const [overviewRes, unlockRes, summaryRes] = await Promise.all([
        fetchApplicantAssessmentOverview([applicationId]),
        fetchApplicantOAUnlockStates([applicationId]),
        fetchCampaignAssessmentSummaries([campaign.id]),
      ]);
      if (cancelled) return;

      const existingList = overviewRes.ok && overviewRes.data ? overviewRes.data : [];
      const existingThisStage = existingList.find((s) => s.stage === stage);
      const unlockInfo =
        unlockRes.ok && unlockRes.data ? (unlockRes.data[applicationId] ?? null) : null;
      setOaUnlockState(unlockInfo);

      const oaSummary = summaryRes.ok && summaryRes.data ? summaryRes.data[campaign.id] : undefined;
      const isDone = (st?: string) =>
        st === 'submitted' || st === 'auto_submitted_timeout' || st === 'flagged_auto_submitted';
      const s2Session = existingList.find((s) => s.stage === 'post_assignment_quiz');
      const s2Required = oaSummary?.require_post_assignment_quiz ?? true;

      if (
        existingThisStage &&
        ['submitted', 'auto_submitted_timeout', 'flagged_auto_submitted'].includes(
          existingThisStage.status
        )
      ) {
        const lockedRes = await startOrResumeAssessmentSession(applicationId, stage);
        if (!cancelled && lockedRes.ok && lockedRes.data) {
          setSession(lockedRes.data);
        }
        setLoading(false);
        return;
      }

      // Enforce Stage 2 prerequisite before Stage 3 OA
      if (stage === 'coding_oa' && s2Required && !isDone(s2Session?.status)) {
        setLoadError(
          'Complete the Post-Assignment Verification Quiz (Stage 2) before proceeding to Stage 3.'
        );
        setLoading(false);
        return;
      }

      // Build fallback/dynamic snapshot for quiz stages (and fallback OA if empty)
      const quizMixPreset = oaSummary?.quiz_mix_preset ?? 'fh4_30_40_30';
      const twoStageGateEnabled = oaSummary?.two_stage_gate_enabled ?? true;
      let snap: AssessmentSnapshotPayload;
      if (stage === 'post_assignment_quiz') {
        snap = generatePostAssignmentQuizSnapshot({
          jobTitle: campaign.job_title,
          assignmentTitle: assignment?.assignment_title || campaign.job_title,
          instructions: assignment?.instructions || '',
          submissionText: submission.submission_text || '',
          submissionUrl: submission.submission_url,
          fileName: submission.file_name,
          quizMixPreset,
        });
      } else if (stage === 'post_oa_quiz') {
        // Pull OA snapshot from local cache if available or generate general role-tailored OA code questions
        let cachedCode: Record<string, { language: SupportedCodingLanguage; source: string }> = {};
        let cachedProblems: CodingProblem[] = [];
        try {
          const raw = window.sessionStorage.getItem(`meritiq-oa-cache-${applicationId}`);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              problems?: CodingProblem[];
              code?: Record<string, { language: SupportedCodingLanguage; source: string }>;
            };
            cachedProblems = parsed.problems ?? [];
            cachedCode = parsed.code ?? {};
          }
        } catch {
          // Ignore cache read error
        }
        snap = generatePostOAQuizSnapshot({
          jobTitle: campaign.job_title,
          codingProblems: cachedProblems,
          submittedCode: cachedCode,
          quizMixPreset,
        });
      } else {
        const genOa = generateMeritCodingOA({
          jobTitle: campaign.job_title,
          requiredSkills: [],
          oaMode: 'hybrid',
        });
        snap = {
          title: genOa.oa_title,
          instructions: genOa.oa_instructions,
          oa_mode: 'hybrid',
          oa_source: 'meritiq_generated',
          coding_problems: genOa.coding_problems,
          mcq_questions: genOa.mcq_questions,
          open_questions: [],
        };
      }

      setPreparedSnapshot(snap);

      // Controlled OA release gate: wait for explicit company unlock when Two-Stage Gate is enabled
      if (
        stage === 'coding_oa' &&
        twoStageGateEnabled &&
        !unlockInfo?.oa_unlocked &&
        existingThisStage?.status !== 'in_progress'
      ) {
        setAwaitingOAUnlock(true);
      }

      const latestRp4 = getLatestRP4ForApplication(application.id, application.anonymous_applicant_id);
      if (latestRp4) setRp4Receipt(latestRp4);

      setLoading(false);
    };

    void loadContext();
    return () => {
      cancelled = true;
    };
  }, [applicationId, stage]);

  const executeFinalSubmit = useCallback(
    async (reason: 'candidate_submit' | 'timeout' | 'max_violations') => {
      if (!session || !session.session_nonce || submittedOnceRef.current) return;
      submittedOnceRef.current = true;
      setConfirmSubmitOpen(false);
      setSubmitting(true);

      // Run visible tests for any coding problems not yet run so score is accurate
      const codingProblems = session.questions?.coding_problems ?? [];
      const evalSummary: Record<string, { passed: number; total: number }> = {};

      for (const prob of codingProblems) {
        const existingRun = runResultsRef.current[prob.id];
        if (existingRun && existingRun.executable) {
          evalSummary[prob.id] = { passed: existingRun.passed, total: existingRun.total };
        } else {
          const codeEntry = answersRef.current.code?.[prob.id];
          if (codeEntry && codeEntry.source.trim()) {
            const freshRun = await runVisibleCodingTests(
              prob,
              codeEntry.language,
              codeEntry.source
            );
            if (freshRun.executable) {
              evalSummary[prob.id] = { passed: freshRun.passed, total: freshRun.total };
            }
          }
        }
      }

      // Cache OA coding submissions in sessionStorage for Stage 4 Post-OA Quiz grounding
      if (stage === 'coding_oa' && applicationId) {
        try {
          window.sessionStorage.setItem(
            `meritiq-oa-cache-${applicationId}`,
            JSON.stringify({
              problems: codingProblems,
              code: answersRef.current.code ?? {},
            })
          );
        } catch {
          // Ignore storage error
        }
      }

      const res = await submitAssessmentSession(
        session.session_id,
        session.session_nonce,
        answersRef.current,
        reason,
        evalSummary
      );
      setSubmitting(false);

      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => undefined);
      }

      if (!res.ok || !res.data) {
        submittedOnceRef.current = false;
        pushToast({ title: 'Submission error', description: res.message, variant: 'warning' });
        return;
      }

      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: res.data!.status as ActiveAssessmentSession['status'],
              locked: true,
              auto_score: res.data!.auto_score,
              coding_score: res.data!.coding_score,
              mcq_score: res.data!.mcq_score,
              proctor_trust_score: res.data!.proctor_trust_score,
              violation_count: res.data!.violation_count,
              submitted_at: res.data!.submitted_at,
              grading_breakdown: res.data!.grading_breakdown,
            }
          : prev
      );

      if (offlineKey) {
        await clearOfflineDraft(offlineKey);
        setPendingSync(false);
      }
      // Record Rings RP-4 hash-only proof-of-work verification receipt (ZERO PII)
      const rp4 = await recordRP4ProofEvent({
        applicationId: applicationId ?? null,
        anonymousApplicantId: session.anonymous_applicant_id,
        eventType: stage === 'coding_oa' ? 'oa_submitted' : 'quiz_verified',
        artifactDigestInput: JSON.stringify({
          stage,
          score: res.data.auto_score,
          trust: res.data.proctor_trust_score,
          answersKeys: Object.keys(answersRef.current.rich ?? {}).concat(
            Object.keys(answersRef.current.code ?? {})
          ),
        }),
      });
      setRp4Receipt(rp4);

      pushToast({
        title:
          reason === 'max_violations'
            ? 'Session Auto-Locked (Max Proctoring Strikes)'
            : reason === 'timeout'
              ? 'Time Expired — Auto-Submitted'
              : `${meta.title} Submitted`,
        description: `Score: ${res.data.auto_score}% • Integrity Trust Score: ${res.data.proctor_trust_score}%`,
        variant: reason === 'candidate_submit' ? 'success' : 'warning',
      });
    },
    [session, stage, applicationId, meta.title, pushToast]
  );

  const isActivelyProctored = Boolean(session && !session.locked && preflightPassed);
  const requireWebcam = Boolean(
    stage === 'post_assignment_quiz' || stage === 'post_oa_quiz'
      ? true
      : (session?.policy.require_webcam ?? true)
  );
  const requireMic = requireWebcam;
  const requireFullscreen = Boolean(
    stage === 'post_assignment_quiz' ? true : (session?.policy.require_fullscreen ?? true)
  );
  const strictMode = (session?.policy.proctoring_level ?? 'strict') === 'strict';

  const { proctorState, requestFullscreen, startCamera, stopCamera } = useSecureExamProctor({
    sessionId: session?.session_id ?? null,
    sessionNonce: session?.session_nonce ?? null,
    enabled: isActivelyProctored,
    requireFullscreen,
    requireWebcam,
    requireMic,
    strictMode,
    maxViolations: session?.policy.max_violations ?? 5,
    initialViolationCount: session?.violation_count ?? 0,
    initialTrustScore: session?.proctor_trust_score ?? 100,
    initialSummary: session?.proctor_summary,
    videoRef,
    onMaxViolationsReached: () => {
      void executeFinalSubmit('max_violations');
    },
    onWarningToast: (title, description) => {
      pushToast({ title, description, variant: 'warning' });
    },
  });

  // Auto-show prominent centered screen popup whenever a new malpractice/integrity warning arrives
  useEffect(() => {
    if (!proctorState.lastWarningAt || !proctorState.lastWarning) return;
    setPopupWarning({
      message: proctorState.lastWarning,
      count: proctorState.violationCount,
      max: proctorState.maxViolations,
    });
    const timerId = window.setTimeout(() => {
      setPopupWarning(null);
    }, 6500);
    return () => window.clearTimeout(timerId);
  }, [proctorState.lastWarningAt, proctorState.lastWarning, proctorState.violationCount, proctorState.maxViolations]);

  // Stop webcam once session locks
  useEffect(() => {
    if (session?.locked) {
      stopCamera();
    }
  }, [session?.locked, stopCamera]);

  // Authoritative server-synced countdown timer
  useEffect(() => {
    if (!isActivelyProctored || !session?.expires_at) return;
    const expiresMs = new Date(session.expires_at).getTime();

    const tick = () => {
      const serverNowApprox = Date.now() + serverOffsetMs;
      const secs = Math.max(0, Math.floor((expiresMs - serverNowApprox) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !submittedOnceRef.current) {
        void executeFinalSubmit('timeout');
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [isActivelyProctored, session?.expires_at, serverOffsetMs, executeFinalSubmit]);

  // Debounced IndexedDB / localStorage autosave on every answer/code edit (2G/3G resume)
  useEffect(() => {
    if (!isActivelyProctored || !offlineKey) return;
    const id = window.setTimeout(() => {
      void saveOfflineDraft(
        offlineKey,
        { answers: answersRef.current, remainingSeconds },
        false
      ).then((env) => {
        setSavedOffline(true);
        setPendingSync(true);
        setLastOfflineSavedAt(env.updatedAt);
      });
    }, 900);
    return () => window.clearTimeout(id);
  }, [isActivelyProctored, offlineKey, answers, remainingSeconds]);

  const handleRetrySyncNow = useCallback(async () => {
    if (!session?.session_id || !session?.session_nonce) return;
    setRetryingSync(true);
    setSavingText('Syncing...');
    const res = await saveAssessmentProgress(
      session.session_id,
      session.session_nonce,
      answersRef.current
    );
    setRetryingSync(false);
    if (res.ok) {
      if (offlineKey) await markOfflineDraftSynced(offlineKey);
      setPendingSync(false);
      setSavedOffline(true);
      setLastOfflineSavedAt(new Date().toISOString());
      setSavingText(`Synced ${new Date().toLocaleTimeString()}`);
    } else {
      setPendingSync(true);
      setSavingText('Saved offline — retry when ready');
    }
  }, [session?.session_id, session?.session_nonce, offlineKey]);

  // Auto-save progress to Supabase every 15 seconds (disconnect recovery)
  useEffect(() => {
    if (!isActivelyProctored || !session?.session_nonce) return;

    const id = window.setInterval(() => {
      void handleRetrySyncNow();
    }, 15000);

    return () => window.clearInterval(id);
  }, [isActivelyProctored, session?.session_nonce, handleRetrySyncNow]);

  const handleCheckOAUnlock = async () => {
    if (!applicationId) return;
    setCheckingUnlock(true);
    const res = await fetchApplicantOAUnlockStates([applicationId]);
    setCheckingUnlock(false);
    if (!res.ok || !res.data) {
      pushToast({ title: 'Could not check status', description: res.message, variant: 'warning' });
      return;
    }
    const info = res.data[applicationId] ?? null;
    setOaUnlockState(info);
    if (info?.oa_unlocked) {
      setAwaitingOAUnlock(false);
      setSession((prev) =>
        prev ? { ...prev, oa_unlocked: true, oa_unlocked_at: info.oa_unlocked_at } : prev
      );
      pushToast({
        title: 'Coding / OA Test Unlocked',
        description: 'Your Stage 3 Coding / OA Test is now unlocked and ready to launch.',
        variant: 'success',
      });
    } else {
      pushToast({
        title: 'OA Pending Unlock',
        description:
          'Your Coding / OA Test will be provided shortly once unlocked by the hiring team.',
        variant: 'info',
      });
    }
  };

  const handleStartSecureSession = async () => {
    if (!applicationId || !rulesAccepted) return;
    setStartingSession(true);
    setMediaGateError(null);

    if (requireWebcam) {
      const mediaRes = await startCamera();
      if (!mediaRes.video || !mediaRes.audio) {
        setStartingSession(false);
        const missingParts = [
          !mediaRes.video ? 'Camera' : null,
          !mediaRes.audio ? 'Microphone' : null,
        ]
          .filter(Boolean)
          .join(' and ');
        const msg = `${missingParts} permission is required to start ${meta.title}. Please allow both camera and microphone access in your browser and try again.`;
        setMediaGateError(msg);
        pushToast({
          title: 'Camera & Microphone Required',
          description: msg,
          variant: 'warning',
        });
        return;
      }
    }
    await requestFullscreen();

    const res = await startOrResumeAssessmentSession(
      applicationId,
      stage,
      preparedSnapshot ?? undefined
    );
    setStartingSession(false);

    if (!res.ok || !res.data) {
      if (res.message.toLowerCase().includes('provided shortly')) {
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => undefined);
        }
        stopCamera();
        setAwaitingOAUnlock(true);
        return;
      }
      pushToast({ title: 'Could not start assessment', description: res.message, variant: 'warning' });
      return;
    }

    const active = res.data;
    setSession(active);
    const serverMs = new Date(active.server_now).getTime();
    if (!Number.isNaN(serverMs)) {
      setServerOffsetMs(serverMs - Date.now());
    }

    // Hydrate saved answers + starter code + initial ordering steps for rich questions
    const codingProbs = active.questions?.coding_problems ?? [];
    const richQs = active.questions?.rich_questions ?? [];
    const hydratedCode: CandidateAssessmentAnswers['code'] = {
      ...(active.candidate_answers?.code ?? {}),
    };
    for (const p of codingProbs) {
      if (!hydratedCode[p.id]) {
        hydratedCode[p.id] = {
          language: 'javascript',
          source: p.starter_code?.javascript ?? '',
        };
      }
    }

    const hydratedRich: Record<string, RichQuizAnswerValue> = {
      ...(active.candidate_answers?.rich ?? {}),
    };
    for (const rq of richQs) {
      if (rq.type === 'ordering' && !hydratedRich[rq.id]?.ordered_steps?.length && rq.steps?.length) {
        hydratedRich[rq.id] = {
          ...(hydratedRich[rq.id] ?? {}),
          ordered_steps: [...rq.steps],
        };
      }
    }

    let mergedAnswers: CandidateAssessmentAnswers = {
      mcq: active.candidate_answers?.mcq ?? {},
      open: active.candidate_answers?.open ?? {},
      rich: hydratedRich,
      code: hydratedCode,
    };

    // Merge unsynced IndexedDB offline draft if candidate dropped off 2G/3G mid-session
    if (offlineKey) {
      const offlineDraft = await loadOfflineDraft<{
        answers?: CandidateAssessmentAnswers;
      }>(offlineKey);
      if (offlineDraft && !offlineDraft.synced && offlineDraft.payload?.answers) {
        const off = offlineDraft.payload.answers;
        mergedAnswers = {
          mcq: { ...mergedAnswers.mcq, ...(off.mcq ?? {}) },
          open: { ...mergedAnswers.open, ...(off.open ?? {}) },
          rich: { ...mergedAnswers.rich, ...(off.rich ?? {}) },
          code: { ...mergedAnswers.code, ...(off.code ?? {}) },
        };
        setSavedOffline(true);
        setPendingSync(true);
        setLastOfflineSavedAt(offlineDraft.updatedAt);
      }
    }

    setAnswers(mergedAnswers);

    if (codingProbs.length > 0) setActiveSection('coding');
    else if (richQs.length > 0) setActiveSection('rich');
    else if ((active.questions?.mcq_questions?.length ?? 0) > 0) setActiveSection('mcq');
    else setActiveSection('open');

    setPreflightPassed(true);
  };

  const codingProblems = useMemo(
    () => session?.questions?.coding_problems ?? [],
    [session?.questions?.coding_problems]
  );
  const richQuestions = useMemo(
    () => session?.questions?.rich_questions ?? [],
    [session?.questions?.rich_questions]
  );
  const mcqQuestions = useMemo(
    () => session?.questions?.mcq_questions ?? [],
    [session?.questions?.mcq_questions]
  );
  const openQuestions = useMemo(
    () => session?.questions?.open_questions ?? [],
    [session?.questions?.open_questions]
  );
  const richAnsweredCount = useMemo(
    () => richQuestions.filter((q) => isRichQuestionAnswered(q, answers.rich?.[q.id])).length,
    [richQuestions, answers.rich]
  );

  const activeProblem = codingProblems[selectedProblemIdx] ?? null;

  const handleRunCode = async () => {
    if (!activeProblem) return;
    const entry = answers.code?.[activeProblem.id] ?? {
      language: 'javascript' as SupportedCodingLanguage,
      source: activeProblem.starter_code?.javascript ?? '',
    };
    setRunningCode(true);
    const result = await runVisibleCodingTests(activeProblem, entry.language, entry.source);
    setRunningCode(false);
    setRunResults((prev) => ({ ...prev, [activeProblem.id]: result }));
    setAnswers((prev) => ({
      ...prev,
      code: {
        ...(prev.code ?? {}),
        [activeProblem.id]: {
          ...entry,
          visible_passed: result.passed,
          visible_total: result.total,
        },
      },
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (loadError) {
    const needsStage2 = loadError.toLowerCase().includes('stage 2');
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl glass-panel rounded-3xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-text-main">
            Assessment Stage Locked
          </h1>
          <p className="mt-2 text-sm text-text-muted">{loadError}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(
                  needsStage2
                    ? `/applicant/assessments/${applicationId}/post-assignment-quiz`
                    : `/applicant/assignments/${applicationId}`
                )
              }
              className="rounded-xl border border-line-subtle/20 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-main"
            >
              {needsStage2 ? 'Go to Stage 2: Verification Quiz' : 'Go to Stage 1: Assignment'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/applicant/applications')}
              className="rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white dark:bg-[#C8FF2E] dark:text-black"
            >
              Back to Applications
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Controlled OA Release Waiting Screen (Stage 3 awaiting hiring team unlock)
  if (awaitingOAUnlock && stage === 'coding_oa' && !session?.locked) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl glass-panel rounded-3xl border border-amber-500/35 p-8 text-center shadow-glass">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Clock className="h-7 w-7" />
          </span>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-amber-600 dark:text-amber-300">
            {copy.awaitingUnlockBadge}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
            {copy.awaitingUnlockTitle}
          </h1>
          <p className="mt-3 text-xs leading-relaxed text-text-muted">
            Your Practical Assignment and Post-Assignment Verification Quiz for{' '}
            <strong className="text-text-main">{previewInfo?.jobTitle}</strong> ({previewInfo?.companyName}) are locked under your blind ID{' '}
            <strong className="font-mono text-text-main">{previewInfo?.anonymousId}</strong>. The hiring team reviews Stage 1 &amp; Stage 2 before unlocking your timed Coding / OA Test. You will be notified as soon as it is unlocked.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleCheckOAUnlock()}
              disabled={checkingUnlock}
              className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/50 bg-lime-500/15 px-4 py-2.5 text-xs font-bold text-text-main transition hover:bg-lime-500/25 disabled:opacity-50 dark:border-[#C8FF2E]/50 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
            >
              {checkingUnlock ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {copy.checkUnlockBtn}
            </button>
            <button
              type="button"
              onClick={() => navigate('/applicant/applications')}
              className="rounded-xl border border-line-subtle/20 bg-bg-inset px-4 py-2.5 text-xs font-semibold text-text-main"
            >
              {copy.backToAppsBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Completed / Locked Receipt Screen
  if (session?.locked) {
    const isOAUnlockedNow = Boolean(session.oa_unlocked || oaUnlockState?.oa_unlocked);
    const extractedIntel = (session.grading_breakdown?.extracted_intelligence ??
      undefined) as ExtractedQuizIntelligence | undefined;
    const intelDimensions = extractedIntel?.dimensions
      ? Object.entries(extractedIntel.dimensions)
      : [];

    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-28 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl glass-panel rounded-3xl border border-lime-600/35 p-8 shadow-glass dark:border-[#C8FF2E]/35">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                <FileCheck2 className="h-6 w-6" />
              </span>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                  {localizedStageBadge}
                </p>
                <h1 className="mt-0.5 font-display text-2xl font-bold text-text-main">
                  {localizedStageTitle} {copy.stageCompleteSuffix}
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  {session.company_name} • {session.job_title} • Blind ID:{' '}
                  <strong className="font-mono text-text-main">{session.anonymous_applicant_id}</strong>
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
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                <Lock className="h-3 w-3" />
                {session.status === 'flagged_auto_submitted'
                  ? 'Flagged Auto-Submit'
                  : session.status === 'auto_submitted_timeout'
                    ? 'Time Expired'
                    : 'Submitted'}
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
              <p className="text-xs text-text-muted">{copy.verifiedScoreLabel}</p>
              <p className="mt-1 font-display text-2xl font-bold text-text-main">
                {session.auto_score ?? 0}%
              </p>
            </div>
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
              <p className="text-xs text-text-muted">{copy.trustScoreLabel}</p>
              <p className="mt-1 font-display text-2xl font-bold text-lime-700 dark:text-[#C8FF2E]">
                {Math.round(session.proctor_trust_score)}%
              </p>
            </div>
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
              <p className="text-xs text-text-muted">{copy.strikesLabel}</p>
              <p className="mt-1 font-display text-2xl font-bold text-text-main">
                {session.violation_count}
              </p>
            </div>
          </div>

          {/* Multi-Dimension Signal Summary for Intelligent Quizzes */}
          {intelDimensions.length > 0 && (
            <div className="mt-5 rounded-2xl border border-line-subtle/15 bg-bg-inset/75 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-text-main">
                  <ShieldCheck className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
                  Verified Skill Signal Profile
                </span>
                <span className="font-mono text-[11px] font-semibold text-text-muted">
                  Overall Signal: {extractedIntel?.overall_signal_score ?? session.auto_score ?? 0}%
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {intelDimensions.map(([dim, stats]) => (
                  <div
                    key={dim}
                    className="rounded-xl border border-line-subtle/10 bg-bg-card px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="capitalize text-text-muted">{dim}</span>
                      <span className="font-mono font-bold text-text-main">{stats.pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-bg-inset">
                      <div
                        className="h-full rounded-full bg-lime-600 dark:bg-[#C8FF2E]"
                        style={{ width: `${Math.min(100, Math.max(0, stats.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stage === 'coding_oa' && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-line-subtle/10 bg-bg-inset/70 p-3">
                <span className="text-text-muted">Coding Section Score:</span>{' '}
                <strong className="text-text-main">
                  {session.coding_score !== null && session.coding_score !== undefined
                    ? `${session.coding_score}%`
                    : 'N/A'}
                </strong>
              </div>
              <div className="rounded-xl border border-line-subtle/10 bg-bg-inset/70 p-3">
                <span className="text-text-muted">Technical MCQ Score:</span>{' '}
                <strong className="text-text-main">
                  {session.mcq_score !== null && session.mcq_score !== undefined
                    ? `${session.mcq_score}%`
                    : 'N/A'}
                </strong>
              </div>
            </div>
          )}

          {/* Stage 2 Controlled Release Notice (OA Will Be Provided Shortly until company unlocks) */}
          {stage === 'post_assignment_quiz' && !isOAUnlockedNow && (
            <div className="mt-5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs space-y-2.5">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                <div>
                  <p className="font-bold text-text-main">
                    Your Coding / OA Test Will Be Provided Shortly
                  </p>
                  <p className="mt-1 leading-relaxed text-text-muted">
                    Stage 3 does not begin immediately. Your assignment and multi-format verification profile are now queued for blind review. Once the hiring team unlocks your Coding / OA Test, you will be notified and can start directly from Applications.
                  </p>
                </div>
              </div>
            </div>
          )}

          {stage === 'post_assignment_quiz' && isOAUnlockedNow && (
            <div className="mt-5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs flex items-start gap-2.5">
              <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
              <div>
                <p className="font-bold text-text-main">Stage 3 Coding / OA Test Unlocked</p>
                <p className="mt-0.5 text-text-muted">
                  {oaUnlockState?.oa_unlock_note ||
                    'The hiring team has unlocked your secure Coding / OA Test. Launch whenever you are ready in a quiet fullscreen environment.'}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/10 pt-5">
            <button
              type="button"
              onClick={() => navigate('/applicant/applications')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-4 py-2.5 text-xs font-semibold text-text-main"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Applications
            </button>

            {stage === 'post_assignment_quiz' && !isOAUnlockedNow ? (
              <button
                type="button"
                onClick={() => void handleCheckOAUnlock()}
                disabled={checkingUnlock}
                className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/50 bg-lime-500/15 px-4 py-2.5 text-xs font-bold text-text-main transition hover:bg-lime-500/25 disabled:opacity-50 dark:border-[#C8FF2E]/50 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
              >
                {checkingUnlock ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Check OA Unlock Status
              </button>
            ) : meta.nextRoute ? (
              <MagneticButton
                variant="primary"
                onClick={() => navigate(`/applicant/assessments/${applicationId}/${meta.nextRoute}`)}
              >
                <span>{meta.nextLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // Pre-Flight ExamSecure Security Gate
  if (!preflightPassed || !session) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pt-12 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl glass-panel rounded-3xl p-6 shadow-glass sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                {localizedStageBadge}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
                {localizedStageTitle}
              </h1>
              <p className="mt-1 text-xs text-text-muted">
                {previewInfo?.companyName} • {previewInfo?.jobTitle} • Blind ID:{' '}
                <strong className="font-mono text-text-main">{previewInfo?.anonymousId}</strong>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <BhashiniBar
                  language={language}
                  onLanguageChange={setLanguage}
                  mode={bhashiniMode}
                  onModeChange={setBhashiniMode}
                />
                <OfflineSyncBadge
                  online={online}
                  savedOffline={savedOffline}
                  pendingSync={pendingSync}
                  lastSavedAt={lastOfflineSavedAt}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/applicant/applications')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-text-main">
              <ShieldCheck className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
              {copy.preflightHeading}
            </div>
            <ul className="space-y-2 text-text-muted">
              <li className="flex items-start gap-2">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-main" />
                <span>
                  <strong className="text-text-main">{copy.preflightRule1Title}</strong>{' '}
                  {copy.preflightRule1Body}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Maximize2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-main" />
                <span>
                  <strong className="text-text-main">{copy.preflightRule2Title}</strong>{' '}
                  {copy.preflightRule2Body}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-main" />
                <span>
                  <strong className="text-text-main">{copy.preflightRule3Title}</strong>{' '}
                  {copy.preflightRule3Body}
                </span>
              </li>
            </ul>
          </div>

          {mediaGateError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{mediaGateError}</span>
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset/50 p-4 text-xs">
            <input
              type="checkbox"
              checked={rulesAccepted}
              onChange={(e) => setRulesAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
            />
            <span className="text-text-main">{copy.preflightConsent}</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/applicant/applications')}
              className="rounded-xl border border-line-subtle/20 bg-bg-inset px-4 py-2.5 text-xs font-semibold text-text-muted hover:text-text-main"
            >
              {copy.cancelBtn}
            </button>
            <MagneticButton
              variant="primary"
              disabled={!rulesAccepted || startingSession}
              onClick={() => void handleStartSecureSession()}
            >
              {startingSession ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{copy.initializingBtn}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>{copy.enterFullscreenBtn}</span>
                </>
              )}
            </MagneticButton>
          </div>
        </div>
      </div>
    );
  }

  // Active Locked-Down Assessment Workspace
  const fullscreenLockout = requireFullscreen && !proctorState.isFullscreen;

  return (
    <div className="min-h-screen select-none bg-bg-primary pb-16">
      <ExamProctorBar
        title={language === 'en' ? session.questions?.title || localizedStageTitle : localizedStageTitle}
        stageLabel={localizedStageBadge}
        anonymousId={session.anonymous_applicant_id}
        remainingSeconds={remainingSeconds}
        proctorState={proctorState}
        requireWebcam={requireWebcam}
        requireMic={requireMic}
        requireFullscreen={requireFullscreen}
        savingText={savingText}
        videoRef={videoRef}
        onRequestFullscreen={() => void requestFullscreen()}
        onRequestCameraAndMic={() => void startCamera()}
        extraControls={
          <>
            <OfflineSyncBadge
              online={online}
              savedOffline={savedOffline}
              pendingSync={pendingSync}
              lastSavedAt={lastOfflineSavedAt}
              retrying={retryingSync}
              onRetrySync={() => void handleRetrySyncNow()}
            />
            <BhashiniBar
              language={language}
              onLanguageChange={setLanguage}
              mode={bhashiniMode}
              onModeChange={setBhashiniMode}
            />
          </>
        }
      />

      {/* Prominent On-Screen Malpractice Warning Pop-Up */}
      {popupWarning && (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="fixed top-20 left-1/2 z-[120] w-[92%] max-w-lg -translate-x-1/2 rounded-2xl border-2 border-amber-500/80 bg-bg-card/95 p-4 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                  Malpractice Warning ({popupWarning.count}/{popupWarning.max})
                </p>
                <button
                  type="button"
                  onClick={() => setPopupWarning(null)}
                  aria-label="Dismiss warning"
                  className="rounded-lg p-1 text-text-muted hover:bg-bg-inset hover:text-text-main"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-sm font-semibold text-text-main">{popupWarning.message}</p>
              <p className="mt-1 text-[11px] text-text-muted">
                Total {popupWarning.max} warnings (camera, mic, gadget, multi-person, or tab switch) will auto-submit your assessment.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Exit / Concurrent Tab Lockout Shield */}
      {(fullscreenLockout || proctorState.concurrentTabLocked) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-lg">
          <div className="glass-panel max-w-md rounded-3xl border border-rose-500/50 p-7 text-center shadow-2xl">
            <ShieldAlert className="mx-auto h-11 w-11 text-rose-400" />
            <h2 className="mt-3 font-display text-xl font-bold text-text-main">
              {proctorState.concurrentTabLocked
                ? 'Duplicate Session Tab Detected'
                : 'Fullscreen Lockdown Required'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              {proctorState.concurrentTabLocked
                ? 'This assessment is open in another browser tab. Close all duplicate tabs and reload to resume.'
                : `Exiting fullscreen is logged as a proctoring strike (${proctorState.violationCount}/${proctorState.maxViolations}). Re-enter fullscreen immediately to resume your exam.`}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              {!proctorState.concurrentTabLocked ? (
                <button
                  type="button"
                  onClick={() => void requestFullscreen()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C8FF2E] px-5 py-2.5 text-xs font-bold text-black"
                >
                  <Maximize2 className="h-4 w-4" />
                  Re-Enter Fullscreen
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-xl bg-[#C8FF2E] px-5 py-2.5 text-xs font-bold text-black"
                >
                  Reload Single Session
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 space-y-5">
        {/* Section Tabs & Final Submit Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {codingProblems.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveSection('coding')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  activeSection === 'coding'
                    ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                    : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                {copy.codingTab} ({codingProblems.length})
              </button>
            )}
            {richQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveSection('rich')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  activeSection === 'rich'
                    ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                    : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                }`}
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                {copy.interactiveTab} ({richAnsweredCount}/{richQuestions.length})
              </button>
            )}
            {mcqQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveSection('mcq')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  activeSection === 'mcq'
                    ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                    : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {copy.mcqTab} ({Object.keys(answers.mcq ?? {}).length}/{mcqQuestions.length})
              </button>
            )}
            {openQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveSection('open')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  activeSection === 'open'
                    ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                    : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                }`}
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                {copy.openTab} ({openQuestions.length})
              </button>
            )}
          </div>

          <MagneticButton
            variant="primary"
            disabled={submitting}
            onClick={() => setConfirmSubmitOpen(true)}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>{copy.finishSubmitBtn}</span>
          </MagneticButton>
        </div>

        {proctorState.lastWarning && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{proctorState.lastWarning}</span>
            </div>
            <span className="shrink-0 font-mono text-[11px] font-bold">
              Warnings: {proctorState.violationCount}/{proctorState.maxViolations}
            </span>
          </div>
        )}

        {/* CODING IDE SECTION */}
        {activeSection === 'coding' && activeProblem && (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Problem List + Prompt */}
            <div className="glass-panel rounded-3xl p-5 shadow-glass space-y-4 lg:col-span-5">
              <div className="flex flex-wrap gap-2">
                {codingProblems.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProblemIdx(idx)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                      selectedProblemIdx === idx
                        ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15'
                        : 'border-line-subtle/15 bg-bg-inset text-text-muted'
                    }`}
                  >
                    Problem {idx + 1}
                    {runResults[p.id]?.passed === runResults[p.id]?.total &&
                    (runResults[p.id]?.total ?? 0) > 0
                      ? ' ✓'
                      : ''}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-text-main">
                    {activeProblem.title}
                  </h2>
                  <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[10px] uppercase text-text-muted">
                    {activeProblem.difficulty} • {activeProblem.max_points} pts
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-text-main">
                  {activeProblem.prompt}
                </p>
              </div>

              {activeProblem.constraints && (
                <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3 text-[11px] text-text-muted">
                  <strong className="text-text-main">Constraints: </strong>
                  {activeProblem.constraints}
                </div>
              )}

              {/* Visible Samples */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-text-main">
                  Visible Sample Cases ({activeProblem.visible_test_cases.length}) • Hidden Server
                  Tests: {activeProblem.hidden_test_case_count ?? 0}
                </p>
                {activeProblem.visible_test_cases.map((tc, idx) => (
                  <div
                    key={`sample-${idx}`}
                    className="rounded-xl border border-line-subtle/10 bg-bg-inset p-3 font-mono text-[11px] space-y-1"
                  >
                    <p className="text-text-muted">
                      Input args: <span className="text-text-main">{tc.input}</span>
                    </p>
                    <p className="text-text-muted">
                      Expected: <span className="text-lime-700 dark:text-[#C8FF2E]">{tc.expected_output}</span>
                    </p>
                    {tc.explanation && (
                      <p className="font-sans text-[11px] text-text-muted">{tc.explanation}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Code Editor + Sandboxed Test Runner */}
            <div className="glass-panel flex flex-col rounded-3xl p-5 shadow-glass space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                  <span className="font-mono text-xs font-semibold text-text-main">
                    {activeProblem.function_name}(...)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={answers.code?.[activeProblem.id]?.language ?? 'javascript'}
                    onChange={(e) => {
                      const nextLang = e.target.value as SupportedCodingLanguage;
                      setAnswers((prev) => ({
                        ...prev,
                        code: {
                          ...(prev.code ?? {}),
                          [activeProblem.id]: {
                            language: nextLang,
                            source:
                              prev.code?.[activeProblem.id]?.language === nextLang
                                ? prev.code[activeProblem.id].source
                                : activeProblem.starter_code?.[nextLang] ?? '',
                          },
                        },
                      }));
                    }}
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 text-xs font-semibold text-text-main"
                  >
                    <option value="javascript">JavaScript (Runnable Sandbox)</option>
                    <option value="typescript">TypeScript (Runnable Sandbox)</option>
                    <option value="python">Python 3 (Reviewed)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => void handleRunCode()}
                    disabled={runningCode}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/50 bg-lime-500/15 px-3.5 py-1.5 text-xs font-bold text-text-main hover:bg-lime-500/25 dark:border-[#C8FF2E]/50 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
                  >
                    {runningCode ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {copy.runTestsBtn}
                  </button>
                </div>
              </div>

              <textarea
                spellCheck={false}
                rows={15}
                value={
                  answers.code?.[activeProblem.id]?.source ??
                  activeProblem.starter_code?.javascript ??
                  ''
                }
                onChange={(e) => {
                  const val = e.target.value;
                  const lang = answers.code?.[activeProblem.id]?.language ?? 'javascript';
                  setAnswers((prev) => ({
                    ...prev,
                    code: {
                      ...(prev.code ?? {}),
                      [activeProblem.id]: {
                        ...(prev.code?.[activeProblem.id] ?? { language: lang }),
                        language: lang,
                        source: val,
                      },
                    },
                  }));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const cur = el.value;
                    const nextVal = `${cur.slice(0, start)}  ${cur.slice(end)}`;
                    const lang = answers.code?.[activeProblem.id]?.language ?? 'javascript';
                    setAnswers((prev) => ({
                      ...prev,
                      code: {
                        ...(prev.code ?? {}),
                        [activeProblem.id]: {
                          ...(prev.code?.[activeProblem.id] ?? { language: lang }),
                          language: lang,
                          source: nextVal,
                        },
                      },
                    }));
                    window.requestAnimationFrame(() => {
                      el.selectionStart = el.selectionEnd = start + 2;
                    });
                  }
                }}
                className="w-full select-text rounded-2xl border border-line-subtle/20 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100 focus:border-[#C8FF2E] focus:outline-none"
              />

              {/* Test Execution Output */}
              {runResults[activeProblem.id] && (
                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-text-main">
                      Isolated Sandbox Test Results
                    </span>
                    {runResults[activeProblem.id].executable && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                          runResults[activeProblem.id].passed === runResults[activeProblem.id].total
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {runResults[activeProblem.id].passed}/{runResults[activeProblem.id].total} Passed
                      </span>
                    )}
                  </div>

                  {runResults[activeProblem.id].notice && (
                    <p className="text-text-muted">{runResults[activeProblem.id].notice}</p>
                  )}

                  {runResults[activeProblem.id].results.map((r) => (
                    <div
                      key={`res-${r.index}`}
                      className={`rounded-xl border p-2.5 font-mono text-[11px] ${
                        r.passed
                          ? 'border-emerald-500/30 bg-emerald-500/5'
                          : 'border-rose-500/30 bg-rose-500/5'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-text-main">
                          Case #{r.index + 1}: {r.passed ? 'PASS' : 'FAIL'}
                        </span>
                        <span className="text-text-muted">{r.runtime_ms}ms</span>
                      </div>
                      {r.error ? (
                        <p className="mt-1 text-rose-400">Error: {r.error}</p>
                      ) : !r.passed ? (
                        <p className="mt-1 text-text-muted">
                          Expected <span className="text-text-main">{r.expected_output}</span> •
                          Got <span className="text-rose-400">{r.actual_output}</span>
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MULTI-TYPE INTELLIGENT VERIFICATION QUIZ SECTION */}
        {activeSection === 'rich' && richQuestions.length > 0 && (
          <RichQuizSection
            questions={richQuestions}
            answers={answers.rich ?? {}}
            language={language}
            bhashiniMode={bhashiniMode}
            onChange={(qId, value) =>
              setAnswers((prev) => ({
                ...prev,
                rich: { ...(prev.rich ?? {}), [qId]: value },
              }))
            }
          />
        )}

        {/* MCQ SECTION */}
        {activeSection === 'mcq' && (
          <div className="space-y-4">
            {mcqQuestions.map((q, idx) => {
              const selected = answers.mcq?.[q.id];
              return (
                <div key={q.id} className="glass-panel rounded-3xl p-5 shadow-glass space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase text-text-muted">
                      Question {idx + 1} • {q.topic}
                    </span>
                    <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[10px] text-text-muted">
                      {q.difficulty} • {q.points} pts
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-text-main">
                    {localizeDynamicText(q.question_text, language)}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const active = selected === optIdx;
                      return (
                        <button
                          key={`${q.id}-${optIdx}`}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              mcq: { ...(prev.mcq ?? {}), [q.id]: optIdx },
                            }))
                          }
                          className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left text-xs transition ${
                            active
                              ? 'border-lime-600/60 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/15'
                              : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                          }`}
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-subtle/20 font-mono text-[10px] font-bold">
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span>{localizeDynamicText(opt, language)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* OPEN VERIFICATION QUESTIONS SECTION (Post-Assignment & Post-OA Quizzes) */}
        {activeSection === 'open' && (
          <div className="space-y-4">
            {openQuestions.map((q, idx) => (
              <div key={q.id} className="glass-panel rounded-3xl p-5 shadow-glass space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase text-lime-700 dark:text-[#C8FF2E]">
                    Verification Prompt {idx + 1} • {q.topic}
                  </span>
                  <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[10px] text-text-muted">
                    {q.difficulty} • {q.points} pts
                  </span>
                </div>
                <p className="text-sm font-semibold leading-relaxed text-text-main">
                  {localizeDynamicText(q.question_text, language)}
                </p>
                {q.context_hint && (
                  <p className="text-xs text-text-muted">
                    {localizeDynamicText(q.context_hint, language)}
                  </p>
                )}
                <textarea
                  rows={5}
                  value={answers.open?.[q.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      open: { ...(prev.open ?? {}), [q.id]: e.target.value },
                    }))
                  }
                  placeholder={copy.shortAnswerPlaceholder}
                  className="w-full select-text rounded-2xl border border-line-subtle/20 bg-bg-inset p-3.5 text-xs leading-relaxed text-text-main placeholder:text-text-muted focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirm Final Submit Modal */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-w-md rounded-3xl border border-lime-600/40 p-6 shadow-2xl dark:border-[#C8FF2E]/40">
            <h3 className="font-display text-lg font-bold text-text-main">
              {copy.confirmQuizSubmitTitle} {localizedStageTitle}?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              {copy.confirmQuizSubmitBody}
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-muted hover:text-text-main"
              >
                {copy.keepWorkingBtn}
              </button>
              <button
                type="button"
                onClick={() => void executeFinalSubmit('candidate_submit')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-white dark:bg-[#C8FF2E] dark:text-black"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {copy.confirmSubmitBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
