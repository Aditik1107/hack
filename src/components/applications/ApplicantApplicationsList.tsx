import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  FileCode2,
  FileCheck2,
  HelpCircle,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import {
  fetchApplicantAssessmentOverview,
  fetchApplicantOAUnlockStates,
  fetchCampaignAssessmentSummaries,
} from '@/services/assessmentService';
import type { ApplicantApplicationBundle, ApplicationStatus } from '@/types/application';
import type {
  ApplicationOAUnlockState,
  AssessmentSessionSummary,
  CampaignAssessmentSummary,
} from '@/types/assessment';

interface ApplicantApplicationsListProps {
  applications: ApplicantApplicationBundle[];
  loading: boolean;
  error: string | null;
  onBrowseOpportunities: () => void;
}

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  Applied: 'border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-lime-700 dark:text-[#C8FF2E]',
  'Assignment Pending': 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  'Assignment Submitted': 'border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-800 dark:text-[#C8FF2E]',
  Submitted: 'border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-800 dark:text-[#C8FF2E]',
  'Under Review': 'border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main',
  Shortlisted: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]',
  'Not Selected': 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
  'Not Shortlisted': 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
  'Awaiting Final Review': 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  'Interview Scheduled': 'border-lime-600/50 dark:border-[#C8FF2E]/50 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-800 dark:text-[#C8FF2E]',
  'Interview Completed': 'border-lime-600/50 dark:border-[#C8FF2E]/50 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main',
  Selected: 'border-emerald-500/50 bg-emerald-500/20 text-emerald-600 dark:text-[#A8FFCB]',
};

export function ApplicantApplicationsList({
  applications,
  loading,
  error,
  onBrowseOpportunities,
}: ApplicantApplicationsListProps) {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<AssessmentSessionSummary[]>([]);
  const [oaSummaries, setOaSummaries] = useState<Record<string, CampaignAssessmentSummary>>({});
  const [oaUnlockMap, setOaUnlockMap] = useState<Record<string, ApplicationOAUnlockState>>({});

  useEffect(() => {
    if (applications.length === 0) return;
    const appIds = applications.map((a) => a.application.id);
    const campIds = Array.from(new Set(applications.map((a) => a.campaign.id)));

    void Promise.all([
      fetchApplicantAssessmentOverview(appIds),
      fetchCampaignAssessmentSummaries(campIds),
      fetchApplicantOAUnlockStates(appIds),
    ]).then(([sessRes, sumRes, unlockRes]) => {
      if (sessRes.ok && sessRes.data) setSessions(sessRes.data);
      if (sumRes.ok && sumRes.data) setOaSummaries(sumRes.data);
      if (unlockRes.ok && unlockRes.data) setOaUnlockMap(unlockRes.data);
    });
  }, [applications]);

  if (loading) {
    return (
      <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
        <span>Loading your applications and assignment statuses...</span>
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

  if (applications.length === 0) {
    return (
      <EmptyState
        icon={<Send className="h-7 w-7" />}
        badge="0 Active Applications"
        title="No Applications Yet"
        description="Browse open roles to apply with an anonymous candidate ID."
        action={
          <MagneticButton variant="primary" onClick={onBrowseOpportunities}>
            <span>Browse Opportunities</span>
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5 shadow-glass">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
            My Blind Applications ({applications.length})
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-text-main">
            Applications &amp; Practical Assignments
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Unique ID Per Campaign
        </span>
      </div>

      {applications.map(({ application, campaign, assignment, submission, history }) => {
        const isSubmitted = submission?.submission_status === 'submitted';
        const hasDraftContent = Boolean(
          submission?.submission_text?.trim() ||
            submission?.file_path ||
            submission?.submission_url?.trim()
        );
        const assignmentLabel = isSubmitted
          ? 'Submitted & Locked'
          : hasDraftContent
            ? 'Draft Saved'
            : assignment
              ? 'Pending Submission'
              : 'No Practical Task';

        const deadline =
          assignment?.submission_deadline || campaign.application_deadline;

        const oaMeta = oaSummaries[campaign.id];
        const appSessions = sessions.filter((s) => s.application_id === application.id);
        const s2 = appSessions.find((s) => s.stage === 'post_assignment_quiz');
        const s3 = appSessions.find((s) => s.stage === 'coding_oa');
        const s4 = appSessions.find((s) => s.stage === 'post_oa_quiz');

        const isDone = (st?: string) =>
          st === 'submitted' || st === 'auto_submitted_timeout' || st === 'flagged_auto_submitted';
        const s2Required = oaMeta?.require_post_assignment_quiz ?? true;
        const s3Enabled = oaMeta?.enabled ?? true;
        const s4Required = s3Enabled && (oaMeta?.require_post_oa_quiz ?? true);

        const s2Unlocked = isSubmitted;
        const s2DoneOrSkipped = !s2Required || isDone(s2?.status);
        const companyUnlockedOA = Boolean(oaUnlockMap[application.id]?.oa_unlocked);
        const s3InProgressOrDone = isDone(s3?.status) || s3?.status === 'in_progress';
        const s3AwaitingUnlock =
          isSubmitted && s2DoneOrSkipped && !companyUnlockedOA && !s3InProgressOrDone;
        const s3Unlocked =
          isSubmitted && s2DoneOrSkipped && (companyUnlockedOA || s3InProgressOrDone);
        const s4Unlocked = isDone(s3?.status);

        return (
          <div
            key={application.id}
            className="glass-panel rounded-3xl p-5 shadow-glass transition hover:border-lime-600/35 dark:hover:border-[#C8FF2E]/35"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGE[application.application_status]
                    }`}
                  >
                    {application.application_status}
                  </span>
                  <span className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[11px] text-text-main">
                    Anon ID: {application.anonymous_applicant_id}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-text-main">
                  {campaign.job_title}
                </h3>
                <p className="text-xs text-text-muted">
                  {campaign.company_name_snapshot} • {campaign.department || 'Engineering'} •{' '}
                  {campaign.work_mode}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/applicant/applications/${application.id}/result`)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3.5 py-2 text-xs font-semibold text-lime-800 hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20 dark:text-[#C8FF2E]"
                >
                  <span>Result</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/applicant/assignments/${application.id}`)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90"
                >
                  {isSubmitted ? (
                    <>
                      <FileCheck2 className="h-3.5 w-3.5" />
                      <span>View Submission Receipt</span>
                    </>
                  ) : (
                    <>
                      <FileCode2 className="h-3.5 w-3.5" />
                      <span>Open Assignment Workspace</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 border-t border-line-subtle/10 pt-3 text-xs sm:grid-cols-3">
              <div className="flex items-center gap-2 text-text-muted">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                <span>
                  Applied: <strong className="text-text-main">{new Date(application.applied_at).toLocaleDateString()}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-text-muted">
                {isSubmitted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 dark:text-[#A8FFCB]" />
                ) : (
                  <Clock className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-300" />
                )}
                <span>
                  Assignment: <strong className="text-text-main">{assignmentLabel}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-text-muted">
                <Clock className="h-3.5 w-3.5 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                <span>
                  Deadline:{' '}
                  <strong className="text-text-main">
                    {deadline ? new Date(deadline).toLocaleDateString() : 'Open'}
                  </strong>
                </span>
              </div>
            </div>

            {/* 4-Stage Blind Assessment Pipeline */}
            <div className="mt-4 grid gap-2 border-t border-line-subtle/10 pt-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {/* Stage 1: Assignment */}
              <button
                type="button"
                onClick={() => navigate(`/applicant/assignments/${application.id}`)}
                className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                  isSubmitted
                    ? 'border-emerald-500/35 bg-emerald-500/5'
                    : 'border-lime-600/45 bg-lime-500/10 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/10'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono uppercase text-text-muted">
                  <span>Stage 1</span>
                  {isSubmitted ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <FileCode2 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                  )}
                </div>
                <p className="mt-1 text-xs font-bold text-text-main">Practical Assignment</p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  {isSubmitted ? 'Submitted & Locked' : 'Start / Continue →'}
                </p>
              </button>

              {/* Stage 2: Post-Assignment Quiz */}
              {s2Required && (
                <button
                  type="button"
                  disabled={!s2Unlocked}
                  onClick={() =>
                    navigate(`/applicant/assessments/${application.id}/post-assignment-quiz`)
                  }
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                    isDone(s2?.status)
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : s2Unlocked
                        ? 'border-lime-600/45 bg-lime-500/10 hover:bg-lime-500/15 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/10'
                        : 'cursor-not-allowed border-line-subtle/10 bg-bg-inset/50 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase text-text-muted">
                    <span>Stage 2</span>
                    {isDone(s2?.status) ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    ) : s2Unlocked ? (
                      <HelpCircle className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold text-text-main">Post-Assignment Quiz</p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {isDone(s2?.status)
                      ? `Score: ${s2?.auto_score ?? 0}%`
                      : s2Unlocked
                        ? 'Start Quiz →'
                        : 'Submit Stage 1 first'}
                  </p>
                </button>
              )}

              {/* Stage 3: Secure Coding / OA Test (controlled company unlock) */}
              {s3Enabled && (
                <button
                  type="button"
                  disabled={!s3Unlocked && !s3AwaitingUnlock}
                  onClick={() => navigate(`/applicant/assessments/${application.id}/oa`)}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                    isDone(s3?.status)
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : s3Unlocked
                        ? 'border-lime-600/45 bg-lime-500/10 hover:bg-lime-500/15 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/10'
                        : s3AwaitingUnlock
                          ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15'
                          : 'cursor-not-allowed border-line-subtle/10 bg-bg-inset/50 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase text-text-muted">
                    <span>Stage 3 • OA</span>
                    {isDone(s3?.status) ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    ) : s3Unlocked ? (
                      <Code2 className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    ) : s3AwaitingUnlock ? (
                      <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold text-text-main">Secure Coding / OA</p>
                  <p
                    className={`mt-0.5 text-[11px] ${
                      s3AwaitingUnlock
                        ? 'font-medium text-amber-700 dark:text-amber-300'
                        : 'text-text-muted'
                    }`}
                  >
                    {isDone(s3?.status)
                      ? `Score: ${s3?.auto_score ?? 0}% • Trust ${Math.round(s3?.proctor_trust_score ?? 100)}%`
                      : s3Unlocked
                        ? `OA Unlocked • Launch (${oaMeta?.duration_minutes ?? 60}m) →`
                        : s3AwaitingUnlock
                          ? 'OA will be provided shortly'
                          : 'Complete Stage 2 first'}
                  </p>
                </button>
              )}

              {/* Stage 4: Post-OA Verification Quiz */}
              {s4Required && (
                <button
                  type="button"
                  disabled={!s4Unlocked}
                  onClick={() => navigate(`/applicant/assessments/${application.id}/post-oa-quiz`)}
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                    isDone(s4?.status)
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : s4Unlocked
                        ? 'border-lime-600/45 bg-lime-500/10 hover:bg-lime-500/15 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/10'
                        : 'cursor-not-allowed border-line-subtle/10 bg-bg-inset/50 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase text-text-muted">
                    <span>Stage 4</span>
                    {isDone(s4?.status) ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    ) : s4Unlocked ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold text-text-main">Post-OA Quiz</p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {isDone(s4?.status)
                      ? `Score: ${s4?.auto_score ?? 0}%`
                      : s4Unlocked
                        ? 'Start Final Quiz →'
                        : 'Complete Stage 3 first'}
                  </p>
                </button>
              )}
            </div>

            {s3Enabled && s3AwaitingUnlock && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Stage 2 complete — your Coding / OA Test will be provided shortly once reviewed and unlocked by the hiring team.
                </span>
              </div>
            )}

            {history.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-subtle/10 pt-3 text-[11px] text-text-muted">
                <span className="font-semibold text-text-main">Timeline:</span>
                {history.map((h, idx) => (
                  <span key={h.id} className="inline-flex items-center gap-1">
                    {idx > 0 && <span>→</span>}
                    <span className="rounded bg-bg-inset px-1.5 py-0.5">{h.new_status}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
