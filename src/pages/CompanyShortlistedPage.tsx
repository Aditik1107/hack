import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  FolderGit2,
  GraduationCap,
  History,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { useToast } from '@/components/ui/ToastProvider';
import {
  fetchIdentityAccessLogs,
  fetchShortlistedCampaignReveal,
  getAuthorizedShortlistedResumeUrl,
  recordIdentityRevealAction,
  updateCompanyInterviewRecord,
} from '@/services/identityRevealService';
import {
  INTERVIEW_STATUS_LABELS,
  type IdentityAccessLogItem,
  type InterviewStatus,
  type RevealedShortlistedCandidate,
  type ShortlistedCampaignRevealBundle,
} from '@/types/identityReveal';

export default function CompanyShortlistedPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [bundle, setBundle] = useState<ShortlistedCampaignRevealBundle | null>(null);
  const [auditLogs, setAuditLogs] = useState<IdentityAccessLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profileCandidate, setProfileCandidate] =
    useState<RevealedShortlistedCandidate | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [statusDraft, setStatusDraft] = useState<Record<string, InterviewStatus>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadRevealed = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    setError(null);

    const [revRes, logRes] = await Promise.all([
      fetchShortlistedCampaignReveal(campaignId),
      fetchIdentityAccessLogs(campaignId),
    ]);

    setLoading(false);

    if (!revRes.ok || !revRes.data) {
      setBundle(null);
      setError(revRes.message);
      return;
    }

    setBundle(revRes.data);
    const nextNotes: Record<string, string> = {};
    const nextStatus: Record<string, InterviewStatus> = {};
    for (const c of revRes.data.candidates) {
      nextNotes[c.application_id] = c.interviewer_notes ?? '';
      nextStatus[c.application_id] = c.interview_status ?? 'pending_outreach';
    }
    setNotesDraft(nextNotes);
    setStatusDraft(nextStatus);

    if (logRes.ok && logRes.data) {
      setAuditLogs(logRes.data);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadRevealed();
  }, [loadRevealed]);

  const handleViewProfile = async (candidate: RevealedShortlistedCandidate) => {
    setProfileCandidate(candidate);
    await recordIdentityRevealAction({
      campaignId: candidate.campaign_id,
      applicationId: candidate.application_id,
      action: 'view_profile',
      purpose: 'Reviewing shortlisted candidate identity & project background',
    });
    if (campaignId) {
      const logRes = await fetchIdentityAccessLogs(campaignId);
      if (logRes.ok && logRes.data) setAuditLogs(logRes.data);
    }
  };

  const handleCopyContact = async (candidate: RevealedShortlistedCandidate) => {
    const contactString = `${candidate.full_name} | ${candidate.email}${candidate.phone ? ` | ${candidate.phone}` : ''}`;
    try {
      await navigator.clipboard.writeText(contactString);
    } catch {
      // Clipboard fallback ignored cleanly
    }

    await recordIdentityRevealAction({
      campaignId: candidate.campaign_id,
      applicationId: candidate.application_id,
      action: 'copy_contact',
      purpose: 'Copied shortlisted candidate contact info for interview outreach',
    });
    pushToast({
      title: 'Contact details copied & logged',
      description: `${candidate.full_name} (${candidate.email})`,
      variant: 'success',
    });
    if (campaignId) {
      const logRes = await fetchIdentityAccessLogs(campaignId);
      if (logRes.ok && logRes.data) setAuditLogs(logRes.data);
    }
  };

  const handleDownloadResume = async (candidate: RevealedShortlistedCandidate) => {
    if (!candidate.resume?.storage_path) return;
    const res = await getAuthorizedShortlistedResumeUrl(
      candidate.campaign_id,
      candidate.application_id,
      candidate.resume.storage_path
    );
    if (!res.ok || !res.data) {
      pushToast({ title: 'Resume access denied', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
    if (campaignId) {
      const logRes = await fetchIdentityAccessLogs(campaignId);
      if (logRes.ok && logRes.data) setAuditLogs(logRes.data);
    }
  };

  const handleSaveInterview = async (candidate: RevealedShortlistedCandidate) => {
    const nextStatus = statusDraft[candidate.application_id] ?? candidate.interview_status;
    const nextNotes = notesDraft[candidate.application_id] ?? candidate.interviewer_notes;

    setSavingId(candidate.application_id);
    const res = await updateCompanyInterviewRecord({
      campaignId: candidate.campaign_id,
      applicationId: candidate.application_id,
      interviewStatus: nextStatus,
      interviewerNotes: nextNotes,
    });
    setSavingId(null);

    if (!res.ok) {
      pushToast({ title: 'Update failed', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({
      title: 'Interview record updated',
      description: `${candidate.full_name} marked as ${INTERVIEW_STATUS_LABELS[nextStatus]}.`,
      variant: 'success',
    });
    await loadRevealed();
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
        <div className="mx-auto max-w-xl glass-panel rounded-3xl border border-amber-500/35 p-8 text-center shadow-glass">
          <ShieldAlert className="mx-auto h-11 w-11 text-amber-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-text-main">
            Candidate Identity Reveal Blocked
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            {error ?? 'Shortlisted identities are only accessible after official shortlist locking.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/company/shortlist')}
              className="rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
            >
              Go to Blind Shortlist &amp; Lock
            </button>
            <button
              type="button"
              onClick={() => navigate('/company/campaigns')}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-5 py-2.5 text-xs font-semibold text-text-main"
            >
              Back to Campaigns
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="glass-panel rounded-3xl p-6 shadow-glass">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => navigate('/company/shortlist')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
                aria-label="Back to shortlist"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                    Post-Shortlist Identity Reveal • {bundle.campaign.department || 'Campaign'}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                    <Lock className="h-3 w-3" />
                    Snapshot {bundle.snapshot.id.slice(0, 8).toUpperCase()} Locked
                  </span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
                  {bundle.campaign.job_title} — Shortlisted Candidates ({bundle.candidates.length})
                </h1>
                <p className="mt-1 text-xs text-text-muted">
                  Only shortlisted candidates are revealed. All views and resume downloads are audit-logged.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAuditModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-main"
            >
              <History className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              <span>Identity Audit Log ({auditLogs.length})</span>
            </button>
          </div>
        </div>

        {/* Shortlisted Revealed Candidate Cards */}
        <div className="space-y-4">
          {bundle.candidates.map((c) => (
            <div
              key={c.application_id}
              className="glass-panel rounded-3xl p-6 shadow-glass space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-subtle/10 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 font-mono text-xs font-bold text-text-main">
                      {c.anonymous_applicant_id}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                      <Award className="h-3 w-3" />
                      Rank #{c.ranking_position ?? '—'} • {c.overall_score ?? '—'}/100
                    </span>
                  </div>

                  <h2 className="font-display text-xl font-bold text-text-main">{c.full_name}</h2>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1 text-text-main">
                      <Mail className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                      {c.email}
                    </span>
                    {c.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        {c.phone}
                      </span>
                    )}
                    {c.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {c.location}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleViewProfile(c)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3.5 py-2 text-xs font-semibold text-text-main"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyContact(c)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main"
                  >
                    <Copy className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    <span>Copy Contact</span>
                  </button>
                  {c.resume?.storage_path && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadResume(c)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-[#A8FFCB]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Resume</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Education, Skills, Projects & Assignment Performance */}
              <div className="grid gap-4 md:grid-cols-3 text-xs">
                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-text-main">
                    <GraduationCap className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                    Education &amp; Experience
                  </p>
                  <p className="text-text-main">
                    {c.degree || c.education_level || 'Education not specified'}
                    {c.specialization ? ` (${c.specialization})` : ''}
                  </p>
                  <p className="text-text-muted">
                    {c.college_name || 'Institution not listed'}
                    {c.graduation_year ? ` • Class of ${c.graduation_year}` : ''}
                  </p>
                  {c.experience_level && (
                    <p className="text-text-muted">Experience: {c.experience_level}</p>
                  )}
                </div>

                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-2">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-text-main">
                    <ShieldCheck className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                    Skills ({c.skills.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {c.skills.slice(0, 8).map((sk) => (
                      <span
                        key={sk.skill_name}
                        className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2 py-0.5 text-[11px] text-text-main"
                      >
                        {sk.skill_name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-text-main">
                    <FolderGit2 className="h-4 w-4 text-emerald-500 dark:text-[#A8FFCB]" />
                    Projects ({c.projects.length}) &amp; Performance
                  </p>
                  <p className="text-text-muted">
                    Assignment Score:{' '}
                    <strong className="text-text-main">
                      {c.score_breakdown?.assignment_score ?? '—'}/100
                    </strong>
                  </p>
                  <p className="text-text-muted">
                    Resume:{' '}
                    <strong className="text-text-main">
                      {c.resume?.original_filename ?? 'No resume uploaded'}
                    </strong>
                  </p>
                  <p className="text-text-muted">
                    Interview Readiness:{' '}
                    <strong className="text-text-main">
                      {c.applicant_ready_for_interview ? 'Ready' : 'Availability pending'}
                    </strong>
                    {c.applicant_availability_note ? ` — "${c.applicant_availability_note}"` : ''}
                  </p>
                </div>
              </div>

              {/* Interview Outreach Status Controls */}
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-main">
                    <UserCheck className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                    Interview Status &amp; Coordinator Notes
                  </p>
                  <span className="text-[11px] text-text-muted">
                    Updating interview status notifies {c.full_name}
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-12">
                  <select
                    value={statusDraft[c.application_id] ?? c.interview_status}
                    onChange={(e) =>
                      setStatusDraft((prev) => ({
                        ...prev,
                        [c.application_id]: e.target.value as InterviewStatus,
                      }))
                    }
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main md:col-span-4"
                  >
                    {(Object.keys(INTERVIEW_STATUS_LABELS) as InterviewStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {INTERVIEW_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={notesDraft[c.application_id] ?? c.interviewer_notes}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({
                        ...prev,
                        [c.application_id]: e.target.value,
                      }))
                    }
                    placeholder="Private coordinator notes (never shown to applicant)..."
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main md:col-span-6"
                  />

                  <button
                    type="button"
                    disabled={savingId === c.application_id}
                    onClick={() => void handleSaveInterview(c)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] md:col-span-2 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{savingId === c.application_id ? 'Saving...' : 'Update'}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full Revealed Candidate Profile Modal */}
      {profileCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-5 text-xs sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-line-subtle/10 pb-4">
              <div>
                <span className="font-mono text-xs text-lime-700 dark:text-[#C8FF2E]">
                  {profileCandidate.anonymous_applicant_id} • Rank #{profileCandidate.ranking_position ?? '—'}
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-text-main">
                  {profileCandidate.full_name}
                </h2>
                <p className="mt-1 text-text-muted">
                  {profileCandidate.email}
                  {profileCandidate.phone ? ` • ${profileCandidate.phone}` : ''}
                  {profileCandidate.location ? ` • ${profileCandidate.location}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileCandidate(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {profileCandidate.bio && (
              <div>
                <h3 className="font-semibold uppercase tracking-wide text-text-muted">Summary / Bio</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-main">{profileCandidate.bio}</p>
              </div>
            )}

            <div>
              <h3 className="font-semibold uppercase tracking-wide text-text-muted">
                Projects ({profileCandidate.projects.length})
              </h3>
              <div className="mt-2 space-y-2.5">
                {profileCandidate.projects.length === 0 ? (
                  <p className="text-text-muted">No projects listed.</p>
                ) : (
                  profileCandidate.projects.map((p, idx) => (
                    <div key={`${p.project_title}-${idx}`} className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                      <p className="text-sm font-bold text-text-main">{p.project_title}</p>
                      <p className="mt-1 text-text-muted">{p.description}</p>
                      {p.technologies.length > 0 && (
                        <p className="mt-1.5 font-mono text-[11px] text-lime-700 dark:text-[#C8FF2E]">
                          Tech: {p.technologies.join(', ')}
                        </p>
                      )}
                      <div className="mt-2 flex gap-3">
                        {p.github_url && (
                          <a href={p.github_url} target="_blank" rel="noreferrer" className="text-lime-700 dark:text-[#C8FF2E] hover:underline">
                            GitHub Repository
                          </a>
                        )}
                        {p.project_url && (
                          <a href={p.project_url} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
                            Live Project URL
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {profileCandidate.resume?.storage_path && (
              <div className="flex items-center justify-between rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                <span className="inline-flex items-center gap-2 font-semibold text-text-main">
                  <FileText className="h-4 w-4 text-emerald-400" />
                  {profileCandidate.resume.original_filename}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDownloadResume(profileCandidate)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 font-semibold text-slate-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Authorized Resume
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Immutable Identity Access Audit Log Modal */}
      {auditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[82vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line-subtle/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line-subtle/10 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-text-main">
                  Identity Access Audit Log ({auditLogs.length})
                </h3>
                <p className="text-[11px] text-text-muted">
                  Read-only log of all identity views and resume downloads.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {auditLogs.length === 0 ? (
                <p className="text-text-muted">No identity access events recorded yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-lime-700 dark:text-[#C8FF2E]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        {log.action}
                      </span>
                      <span className="text-[10px] text-text-muted">
                        {new Date(log.accessed_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-text-main">{log.purpose}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-text-muted">
                      User {log.company_user_id.slice(0, 8)} • App {log.application_id.slice(0, 8)}
                    </p>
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
