import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileCode2,
  FileCheck2,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import type { ApplicantApplicationBundle, ApplicationStatus } from '@/types/application';

interface ApplicantApplicationsListProps {
  applications: ApplicantApplicationBundle[];
  loading: boolean;
  error: string | null;
  onBrowseOpportunities: () => void;
}

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  Applied: 'border-[#7C5CFF]/40 bg-[#7C5CFF]/15 text-[#7C5CFF]',
  'Assignment Pending': 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  'Assignment Submitted': 'border-[#00D4FF]/40 bg-[#00D4FF]/15 text-sky-700 dark:text-[#00D4FF]',
  Submitted: 'border-[#00D4FF]/40 bg-[#00D4FF]/15 text-sky-700 dark:text-[#00D4FF]',
  'Under Review': 'border-[#7C5CFF]/40 bg-[#7C5CFF]/15 text-text-main',
  Shortlisted: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]',
  'Not Selected': 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
  'Not Shortlisted': 'border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300',
  'Awaiting Final Review': 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  'Interview Scheduled': 'border-[#00D4FF]/50 bg-[#00D4FF]/15 text-sky-700 dark:text-[#00D4FF]',
  'Interview Completed': 'border-[#7C5CFF]/50 bg-[#7C5CFF]/15 text-text-main',
  Selected: 'border-emerald-500/50 bg-emerald-500/20 text-emerald-600 dark:text-[#A8FFCB]',
};

export function ApplicantApplicationsList({
  applications,
  loading,
  error,
  onBrowseOpportunities,
}: ApplicantApplicationsListProps) {
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-10 text-xs text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-[#00D4FF]" />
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
          <p className="font-mono text-xs uppercase tracking-wider text-sky-600 dark:text-[#00D4FF]">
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

        return (
          <div
            key={application.id}
            className="glass-panel rounded-3xl p-5 shadow-glass transition hover:border-[#7C5CFF]/35"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-[#00D4FF]/20 dark:text-[#00D4FF]"
                >
                  <span>Result</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/applicant/assignments/${application.id}`)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#00D4FF] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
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
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#7C5CFF]" />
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
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                <span>
                  Deadline:{' '}
                  <strong className="text-text-main">
                    {deadline ? new Date(deadline).toLocaleDateString() : 'Open'}
                  </strong>
                </span>
              </div>
            </div>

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
