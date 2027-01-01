import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Edit3,
  FileText,
  FolderGit2,
  GraduationCap,
  KeyRound,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApplicantProfileForm } from '@/components/applicant/ApplicantProfileForm';
import {
  ApplicantSidebar,
  type ApplicantSectionTab,
} from '@/components/applicant/ApplicantSidebar';
import { ProfileCompletion } from '@/components/applicant/ProfileCompletion';
import { ProjectManager } from '@/components/applicant/ProjectManager';
import { ResumeUploader } from '@/components/applicant/ResumeUploader';
import { SkillManager } from '@/components/applicant/SkillManager';
import { ApplicantApplicationsList } from '@/components/applications/ApplicantApplicationsList';
import { PublishedOpportunitiesBrowser } from '@/components/campaigns/PublishedOpportunitiesBrowser';
import { ApplicantShortlistedSection } from '@/components/shortlist/ApplicantShortlistedSection';
import ApplicantInterviewsPage from '@/pages/ApplicantInterviewsPage';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { NotificationBell } from '@/components/dashboard/NotificationBell';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { useToast } from '@/components/ui/ToastProvider';
import { useApplicantProfile } from '@/hooks/useApplicantProfile';
import { useAuth } from '@/hooks/useAuth';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { fetchApplicantApplications } from '@/services/applicationService';
import { sendPasswordResetEmail } from '@/services/authService';
import { fetchPublishedOpportunities } from '@/services/campaignService';
import { fetchApplicantShortlistedUpdates } from '@/services/identityRevealService';
import {
  buildUpcomingDeadlineAlerts,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notificationService';
import type { ApplicantApplicationBundle, AppNotification } from '@/types/application';
import type { PublishedOpportunity } from '@/types/campaign';
import type { ApplicantShortlistedUpdate } from '@/types/identityReveal';
import { calculateApplicantCompletion } from '@/utils/profileCompletion';

interface ApplicantDashboardProps {
  initialTab?: ApplicantSectionTab;
}

const ROUTE_BY_TAB: Partial<Record<ApplicantSectionTab, string>> = {
  overview: '/applicant/dashboard',
  profile: '/applicant/profile',
  skills: '/applicant/skills',
  projects: '/applicant/projects',
  opportunities: '/applicant/opportunities',
  applications: '/applicant/applications',
  shortlisted: '/applicant/shortlisted',
  interviews: '/applicant/interviews',
};

export const ApplicantDashboard: React.FC<ApplicantDashboardProps> = ({
  initialTab = 'overview',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const { authUser, isEmailVerified, signOut } = useAuth();
  const { bundle, setBundle, loading, error, reload } = useApplicantProfile();
  const reducedMotion = useReducedMotionPreference();

  const stateTab = (location.state as { tab?: ApplicantSectionTab } | null)?.tab;
  const [activeTab, setActiveTab] = useState<ApplicantSectionTab>(stateTab ?? initialTab);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [blindAlertsEnabled, setBlindAlertsEnabled] = useState(true);
  const [opportunities, setOpportunities] = useState<PublishedOpportunity[]>([]);
  const [oppLoading, setOppLoading] = useState(false);
  const [oppError, setOppError] = useState<string | null>(null);
  const [applications, setApplications] = useState<ApplicantApplicationBundle[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [shortlistedUpdates, setShortlistedUpdates] = useState<ApplicantShortlistedUpdate[]>([]);
  const [shortlistLoading, setShortlistLoading] = useState(false);
  const [shortlistError, setShortlistError] = useState<string | null>(null);
  const [dbNotifications, setDbNotifications] = useState<AppNotification[]>([]);

  const loadApplicantFeed = React.useCallback(async () => {
    setOppLoading(true);
    setAppsLoading(true);
    setShortlistLoading(true);
    setOppError(null);
    setAppsError(null);
    setShortlistError(null);

    const [oppRes, appRes, shortRes] = await Promise.all([
      fetchPublishedOpportunities(),
      fetchApplicantApplications(),
      fetchApplicantShortlistedUpdates(),
    ]);

    setOppLoading(false);
    setAppsLoading(false);
    setShortlistLoading(false);

    if (!oppRes.ok || !oppRes.data) {
      setOppError(oppRes.message);
    } else {
      setOpportunities(oppRes.data);
    }

    if (!appRes.ok || !appRes.data) {
      setAppsError(appRes.message);
    } else {
      setApplications(appRes.data);
    }

    if (!shortRes.ok || !shortRes.data) {
      setShortlistError(shortRes.message);
    } else {
      setShortlistedUpdates(shortRes.data);
    }

    if (authUser?.id) {
      const notifRes = await fetchNotifications(authUser.id);
      if (notifRes.ok && notifRes.data) {
        setDbNotifications(notifRes.data);
      }
    }
  }, [authUser?.id]);

  useEffect(() => {
    void loadApplicantFeed();
  }, [loadApplicantFeed]);

  const notifications = useMemo(() => {
    const deadlineAlerts = buildUpcomingDeadlineAlerts(applications);
    return [...deadlineAlerts, ...dbNotifications];
  }, [applications, dbNotifications]);

  useEffect(() => {
    const requestedStateTab = (location.state as { tab?: ApplicantSectionTab } | null)?.tab;
    setActiveTab(requestedStateTab ?? initialTab);
  }, [initialTab, location.pathname, location.state]);

  const handleSelectTab = (tab: ApplicantSectionTab) => {
    const dedicatedRoute = ROUTE_BY_TAB[tab];
    if (dedicatedRoute) {
      if (location.pathname !== dedicatedRoute) {
        navigate(dedicatedRoute);
      } else {
        setActiveTab(tab);
      }
      return;
    }

    if (location.pathname !== '/applicant/dashboard') {
      navigate('/applicant/dashboard', { state: { tab } });
    } else {
      setActiveTab(tab);
    }
  };

  const completion = useMemo(() => {
    if (!bundle) {
      return calculateApplicantCompletion(null, [], [], null);
    }
    return calculateApplicantCompletion(
      bundle.profile,
      bundle.skills,
      bundle.projects,
      bundle.resume
    );
  }, [bundle]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !bundle) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-32 pb-20 text-center">
        <div className="glass-panel gradient-border-box rounded-3xl p-8 shadow-glass">
          <h1 className="font-display text-xl font-bold text-text-main">
            Could Not Load Applicant Workspace
          </h1>
          <p className="mt-2 text-sm text-text-muted">{error ?? 'Unexpected profile error.'}</p>
          <MagneticButton className="mt-6" onClick={() => void reload()}>
            Retry
          </MagneticButton>
        </div>
      </div>
    );
  }

  const { profile, skills, projects, resume } = bundle;
  const displayName = profile.full_name?.trim() || authUser?.email?.split('@')[0] || 'Applicant';

  const handleCompletionSectionClick = (sectionId: string) => {
    if (sectionId === 'skills') handleSelectTab('skills');
    else if (sectionId === 'projects') handleSelectTab('projects');
    else if (sectionId === 'resume') handleSelectTab('resume');
    else handleSelectTab('profile');
  };

  const handlePasswordReset = async () => {
    if (!authUser?.email) return;
    setResetSending(true);
    const res = await sendPasswordResetEmail(authUser.email);
    setResetSending(false);
    pushToast({
      title: res.ok ? 'Password Reset Sent' : 'Reset Failed',
      description: res.message,
      variant: res.ok ? 'success' : 'warning',
    });
  };

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false);
    await signOut();
    pushToast({ title: 'Signed Out', description: 'Your session has ended securely.', variant: 'info' });
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-ambient-grid opacity-45" />

      <ApplicantSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onLogout={() => setLogoutModalOpen(true)}
        applicantName={displayName}
        avatarUrl={profile.avatar_url}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 lg:px-8">
        {/* Main Workspace */}
        <div className="space-y-6">
          <DashboardHeader
              title={`Welcome back, ${displayName}`}
              subtitle="Manage your skills, projects, resume, and blind applications."
              rightSlot={
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <NotificationBell
                    notifications={notifications}
                    onMarkRead={(id) => {
                      void markNotificationRead(id);
                      setDbNotifications((prev) =>
                        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
                      );
                    }}
                    onMarkAllRead={() => {
                      if (!authUser?.id) return;
                      void markAllNotificationsRead(authUser.id);
                      setDbNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                    }}
                    onSelectNotification={(n) => {
                      if (n.application_id) {
                        navigate(`/applicant/assignments/${n.application_id}`);
                      } else {
                        handleSelectTab('applications');
                      }
                    }}
                  />
                  <div className="rounded-2xl border border-line-subtle/15 bg-bg-card px-4 py-2 text-right">
                    <p className="text-[11px] text-text-muted">Profile Completion</p>
                    <p className="font-mono text-lg font-bold text-lime-700 dark:text-[#C8FF2E]">
                      {completion.percentage}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('profile')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3.5 py-2.5 text-xs font-semibold text-lime-800 transition hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20 dark:text-[#C8FF2E]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Profile</span>
                  </button>
                </div>
              }
            />

            <AnimatePresence mode="wait">
              {activeTab === 'overview' && (
                <motion.div
                  key="overview"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {/* Metric Cards */}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <DashboardCard
                      title="Profile Completion"
                      value={`${completion.percentage}%`}
                      subtitle={`${completion.completedCount} of ${completion.totalCount} core sections`}
                      icon={<UserCheck className="h-5 w-5" />}
                      accent="cyan"
                    />
                    <DashboardCard
                      title="Skills Added"
                      value={skills.length}
                      subtitle={
                        skills.length >= 3
                          ? 'Strong skill coverage'
                          : 'Add 3+ skills to stand out'
                      }
                      icon={<Code2 className="h-5 w-5" />}
                      accent="purple"
                    />
                    <DashboardCard
                      title="Projects Added"
                      value={projects.length}
                      subtitle={
                        projects.length > 0
                          ? 'Practical work showcased'
                          : 'Add your first project'
                      }
                      icon={<FolderGit2 className="h-5 w-5" />}
                      accent="cyan"
                    />
                    <DashboardCard
                      title="Resume Status"
                      value={resume ? 'Uploaded' : 'Not Uploaded'}
                      subtitle={resume ? resume.original_filename : 'Private PDF/DOCX storage'}
                      icon={<FileText className="h-5 w-5" />}
                      accent={resume ? 'mint' : 'amber'}
                    />
                    <DashboardCard
                      title="Account Verification Status"
                      value={isEmailVerified ? 'Verified' : 'Pending'}
                      subtitle={authUser?.email ?? 'Email authentication'}
                      icon={<ShieldCheck className="h-5 w-5" />}
                      accent={isEmailVerified ? 'mint' : 'amber'}
                    />
                  </div>

                  {/* Completion Engine */}
                  <ProfileCompletion
                    result={completion}
                    title="Complete Your MeritIQ Profile"
                    onActionClick={handleCompletionSectionClick}
                  />

                  {/* Personal Profile & Education Summary */}
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="glass-panel rounded-3xl p-6 shadow-glass">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <ProfileAvatar
                            src={profile.avatar_url}
                            alt={displayName}
                            fallbackIcon={User}
                            className="h-9 w-9 rounded-xl"
                            iconClassName="h-4 w-4"
                          />
                          <h2 className="font-display text-lg font-bold text-text-main">
                            Personal Profile
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('profile')}
                          className="text-xs font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                        >
                          Edit
                        </button>
                      </div>
                      <dl className="mt-4 space-y-2.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Name</dt>
                          <dd className="font-semibold text-text-main">
                            {profile.full_name || 'Not added'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Location</dt>
                          <dd className="inline-flex items-center gap-1 font-semibold text-text-main">
                            <MapPin className="h-3 w-3 text-text-muted" />
                            {profile.current_location || 'Not added'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Target Role</dt>
                          <dd className="font-semibold text-text-main">
                            {profile.preferred_job_roles?.[0] || 'Not selected'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Experience</dt>
                          <dd className="font-semibold text-text-main">
                            {profile.experience_level || 'Not specified'}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="glass-panel rounded-3xl p-6 shadow-glass">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-lime-700 dark:text-[#C8FF2E]">
                            <GraduationCap className="h-4 w-4" />
                          </span>
                          <h2 className="font-display text-lg font-bold text-text-main">
                            Education Details
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('profile')}
                          className="text-xs font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                        >
                          Update
                        </button>
                      </div>
                      <dl className="mt-4 space-y-2.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Education</dt>
                          <dd className="font-semibold text-text-main">
                            {profile.education_level || 'Not added'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Degree</dt>
                          <dd className="font-semibold text-text-main">
                            {profile.degree || 'Not added'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">College (Blind Protected)</dt>
                          <dd className="truncate font-semibold text-text-main max-w-[190px]">
                            {profile.college_name || 'Not added'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Graduation Year</dt>
                          <dd className="font-semibold text-text-main">
                            {profile.graduation_year ?? 'Not added'}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  {/* Skills, Projects & Resume Quick Preview */}
                  <div className="grid gap-5 md:grid-cols-3">
                    <div className="glass-panel rounded-3xl p-5 shadow-glass">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-bold text-text-main">
                          Skills ({skills.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('skills')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-lime-700 dark:text-[#C8FF2E]"
                        >
                          Manage <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {skills.length > 0 ? (
                          skills.slice(0, 6).map((s) => (
                            <span
                              key={s.id}
                              className="rounded-lg border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-1 text-[11px] font-medium text-text-main"
                            >
                              {s.skill_name}
                            </span>
                          ))
                        ) : (
                          <p className="text-xs text-text-muted">No skills added yet.</p>
                        )}
                      </div>
                    </div>

                    <div className="glass-panel rounded-3xl p-5 shadow-glass">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-bold text-text-main">
                          Projects ({projects.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('projects')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-lime-700 dark:text-[#C8FF2E]"
                        >
                          Manage <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-3 space-y-2">
                        {projects.length > 0 ? (
                          projects.slice(0, 2).map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border border-line-subtle/10 bg-bg-inset px-3 py-2"
                            >
                              <p className="truncate text-xs font-semibold text-text-main">
                                {p.project_title}
                              </p>
                              <p className="truncate text-[11px] text-text-muted">
                                {p.technologies.join(', ')}
                              </p>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-text-muted">No projects added yet.</p>
                        )}
                      </div>
                    </div>

                    <div className="glass-panel rounded-3xl p-5 shadow-glass">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-bold text-text-main">
                          Resume
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('resume')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-lime-700 dark:text-[#C8FF2E]"
                        >
                          {resume ? 'Replace' : 'Upload'} <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="mt-3 truncate text-xs font-semibold text-text-main">
                        {resume ? resume.original_filename : 'No resume uploaded yet'}
                      </p>
                      <p className="mt-1 text-[11px] text-text-muted">
                        {resume ? 'Stored privately' : 'Upload PDF or DOCX'}
                      </p>
                    </div>
                  </div>

                  {/* Opportunities & Applications Status Sections */}
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="glass-panel rounded-3xl p-6 shadow-glass">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-bold text-text-main">
                          Available Job Opportunities
                        </h3>
                        <span className="rounded-full border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-2.5 py-0.5 text-[11px] font-medium text-lime-800 dark:text-[#C8FF2E]">
                          {opportunities.length} Live
                        </span>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-text-muted">
                        {opportunities.length > 0
                          ? `${opportunities.length} open role(s) available.`
                          : 'No open roles right now.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('opportunities')}
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                      >
                        Browse Opportunities <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="glass-panel rounded-3xl p-6 shadow-glass">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-bold text-text-main">
                          Application Status
                        </h3>
                        <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                          {applications.length} Active
                        </span>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-text-muted">
                        {applications.length > 0
                          ? `${applications.length} active blind application(s).`
                          : 'No active applications yet.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('applications')}
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                      >
                        View Applications <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'profile' && (
                <motion.div
                  key="profile"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <ApplicantProfileForm
                    profile={profile}
                    onUpdated={(updated) => setBundle({ ...bundle, profile: updated })}
                  />
                </motion.div>
              )}

              {activeTab === 'skills' && (
                <motion.div
                  key="skills"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass"
                >
                  <h2 className="font-display text-xl font-bold text-text-main">
                    Skills
                  </h2>
                  <p className="mt-1 mb-5 text-xs text-text-muted">
                    Add or update your skills and proficiency.
                  </p>
                  <SkillManager
                    mode="persisted"
                    applicantId={profile.id}
                    skills={skills}
                    onSkillsChange={(nextSkills) => setBundle({ ...bundle, skills: nextSkills })}
                  />
                </motion.div>
              )}

              {activeTab === 'projects' && (
                <motion.div
                  key="projects"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass"
                >
                  <h2 className="font-display text-xl font-bold text-text-main">
                    Projects
                  </h2>
                  <p className="mt-1 mb-5 text-xs text-text-muted">
                    Showcase real work that proves your skills.
                  </p>
                  <ProjectManager
                    mode="persisted"
                    applicantId={profile.id}
                    projects={projects}
                    onProjectsChange={(nextProjects) =>
                      setBundle({ ...bundle, projects: nextProjects })
                    }
                  />
                </motion.div>
              )}

              {activeTab === 'resume' && (
                <motion.div
                  key="resume"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass"
                >
                  <h2 className="font-display text-xl font-bold text-text-main">Resume</h2>
                  <p className="mt-1 mb-5 text-xs text-text-muted">
                    Stored privately and hidden during blind screening.
                  </p>
                  <ResumeUploader
                    mode="persisted"
                    userId={authUser?.id}
                    applicantId={profile.id}
                    resume={resume}
                    onResumeChange={(nextResume) => setBundle({ ...bundle, resume: nextResume })}
                  />
                </motion.div>
              )}

              {activeTab === 'opportunities' && (
                <motion.div
                  key="opportunities"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <PublishedOpportunitiesBrowser
                    opportunities={opportunities}
                    applications={applications}
                    loading={oppLoading}
                    error={oppError}
                    onApplicationCreated={loadApplicantFeed}
                  />
                </motion.div>
              )}

              {activeTab === 'applications' && (
                <motion.div
                  key="applications"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <ApplicantApplicationsList
                    applications={applications}
                    loading={appsLoading}
                    error={appsError}
                    onBrowseOpportunities={() => handleSelectTab('opportunities')}
                  />
                </motion.div>
              )}

              {activeTab === 'shortlisted' && (
                <motion.div
                  key="shortlisted"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <ApplicantShortlistedSection
                    updates={shortlistedUpdates}
                    loading={shortlistLoading}
                    error={shortlistError}
                    onEditContactDetails={() => handleSelectTab('profile')}
                    onRefresh={loadApplicantFeed}
                  />
                </motion.div>
              )}

              {activeTab === 'interviews' && (
                <motion.div
                  key="interviews"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <ApplicantInterviewsPage embedded />
                </motion.div>
              )}

              {activeTab === 'settings' && (
                <motion.div
                  key="settings"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel gradient-border-box space-y-6 rounded-3xl p-6 shadow-glass"
                >
                  <div>
                    <h2 className="font-display text-xl font-bold text-text-main">
                      Account Settings
                    </h2>
                    <p className="mt-1 text-xs text-text-muted">
                      Manage security, notification preferences, and session controls.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                      <p className="text-xs text-text-muted">Signed-In Email</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-text-main">
                        {authUser?.email}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                      <p className="text-xs text-text-muted">Assigned Account Role (Locked)</p>
                      <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-emerald-700 dark:text-[#A8FFCB]">
                        <CheckCircle2 className="h-4 w-4" />
                        applicant
                      </p>
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-4 rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                    <div>
                      <p className="text-sm font-semibold text-text-main">
                        Opportunity Alerts
                      </p>
                      <p className="text-xs text-text-muted">
                        Get notified when roles matching your skills open.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={blindAlertsEnabled}
                      onChange={(e) => {
                        setBlindAlertsEnabled(e.target.checked);
                        pushToast({
                          title: 'Preference Updated',
                          description: e.target.checked
                            ? 'Campaign alerts enabled.'
                            : 'Campaign alerts muted.',
                          variant: 'info',
                        });
                      }}
                      className="h-5 w-5 accent-lime-600 dark:accent-[#C8FF2E]"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-subtle/10 pt-5">
                    <button
                      type="button"
                      disabled={resetSending}
                      onClick={() => void handlePasswordReset()}
                      className="inline-flex items-center gap-2 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-4 py-2.5 text-xs font-semibold text-lime-800 transition hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20 dark:text-[#C8FF2E]"
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>
                        {resetSending ? 'Sending Reset Email...' : 'Request Password Reset'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLogoutModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </motion.div>
              )}
          </AnimatePresence>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {logoutModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="applicant-logout-title"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="glass-panel gradient-border-box w-full max-w-sm rounded-3xl p-6 text-center shadow-glass">
            <h2 id="applicant-logout-title" className="font-display text-lg font-bold text-text-main">
              Log Out of MeritIQ?
            </h2>
            <p className="mt-2 text-xs text-text-muted">
              Sign back in anytime to access your profile.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-main"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmLogout()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Confirm Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
