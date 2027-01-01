import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  KeyRound,
  LogOut,
  Megaphone,
  Rocket,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ProfileCompletion } from '@/components/applicant/ProfileCompletion';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { CompanyProfileForm } from '@/components/company/CompanyProfileForm';
import { CompanyCampaignList } from '@/components/campaigns/CompanyCampaignList';
import { CompanyApplicationsReview } from '@/components/applications/CompanyApplicationsReview';
import { CompanyAssessmentsReview } from '@/components/assessments/CompanyAssessmentsReview';
import { CompanyEvaluationWorkspace } from '@/components/evaluations/CompanyEvaluationWorkspace';
import { CompanyRankingDashboard } from '@/components/rankings/CompanyRankingDashboard';
import { BlindShortlistWorkspace } from '@/components/shortlist/BlindShortlistWorkspace';
import CompanyAnalyticsPage from '@/pages/CompanyAnalyticsPage';
import CompanyInterviewsPage from '@/pages/CompanyInterviewsPage';
import { CompanySidebar, type CompanySectionTab } from '@/components/company/CompanySidebar';
import { CompanyVerification } from '@/components/company/CompanyVerification';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { NotificationBell } from '@/components/dashboard/NotificationBell';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import { useCompanyProfile } from '@/hooks/useCompanyProfile';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { fetchCompanyBlindApplications } from '@/services/applicationService';
import { sendPasswordResetEmail } from '@/services/authService';
import { computeCampaignStats, fetchCompanyCampaigns } from '@/services/campaignService';
import { fetchCompanyEvaluations } from '@/services/evaluationService';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notificationService';
import type { AppNotification, CompanyBlindApplicationItem } from '@/types/application';
import type { CompanyCampaignBundle } from '@/types/campaign';
import type { EvaluationBundle } from '@/types/evaluation';
import { calculateCompanyCompletion } from '@/utils/profileCompletion';

interface CompanyDashboardProps {
  initialTab?: CompanySectionTab;
}

const ROUTE_BY_TAB: Partial<Record<CompanySectionTab, string>> = {
  overview: '/company/dashboard',
  profile: '/company/profile',
  campaigns: '/company/campaigns',
  assessments: '/company/assessments',
  evaluations: '/company/evaluations',
  rankings: '/company/rankings',
  shortlist: '/company/shortlist',
  interviews: '/company/interviews',
  analytics: '/company/analytics',
};

export const CompanyDashboard: React.FC<CompanyDashboardProps> = ({
  initialTab = 'overview',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const { authUser, signOut } = useAuth();
  const { bundle, setBundle, loading, error, reload } = useCompanyProfile();
  const reducedMotion = useReducedMotionPreference();

  const stateTab = (location.state as { tab?: CompanySectionTab } | null)?.tab;
  const [activeTab, setActiveTab] = useState<CompanySectionTab>(stateTab ?? initialTab);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [digestEnabled, setDigestEnabled] = useState(true);
  const [campaigns, setCampaigns] = useState<CompanyCampaignBundle[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);
  const [blindApplications, setBlindApplications] = useState<CompanyBlindApplicationItem[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [evaluationsBySubmission, setEvaluationsBySubmission] = useState<
    Record<string, EvaluationBundle>
  >({});
  const [evalError, setEvalError] = useState<string | null>(null);
  const [selectedEvaluationSubmissionId, setSelectedEvaluationSubmissionId] = useState<
    string | null
  >(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const loadCampaigns = React.useCallback(async () => {
    if (!bundle?.company?.id) return;
    setCampaignsLoading(true);
    setAppsLoading(true);
    setCampaignsError(null);
    setAppsError(null);
    setEvalError(null);

    const [campRes, appsRes, evalRes] = await Promise.all([
      fetchCompanyCampaigns(bundle.company.id),
      fetchCompanyBlindApplications(),
      fetchCompanyEvaluations(),
    ]);

    setCampaignsLoading(false);
    setAppsLoading(false);

    if (!campRes.ok || !campRes.data) {
      setCampaignsError(campRes.message);
    } else {
      setCampaigns(campRes.data);
    }

    if (!appsRes.ok || !appsRes.data) {
      setAppsError(appsRes.message);
    } else {
      setBlindApplications(appsRes.data);
    }

    if (!evalRes.ok || !evalRes.data) {
      setEvalError(evalRes.message);
    } else {
      setEvaluationsBySubmission(evalRes.data);
    }

    if (authUser?.id) {
      const notifRes = await fetchNotifications(authUser.id);
      if (notifRes.ok && notifRes.data) {
        setNotifications(notifRes.data);
      }
    }
  }, [bundle?.company?.id, authUser?.id]);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const campaignStats = useMemo(() => computeCampaignStats(campaigns), [campaigns]);

  useEffect(() => {
    const requestedStateTab = (location.state as { tab?: CompanySectionTab } | null)?.tab;
    setActiveTab(requestedStateTab ?? initialTab);
  }, [initialTab, location.pathname, location.state]);

  const handleSelectTab = (tab: CompanySectionTab) => {
    const dedicatedRoute = ROUTE_BY_TAB[tab];
    if (dedicatedRoute) {
      if (location.pathname !== dedicatedRoute) {
        navigate(dedicatedRoute);
      } else {
        setActiveTab(tab);
      }
      return;
    }

    if (location.pathname !== '/company/dashboard') {
      navigate('/company/dashboard', { state: { tab } });
    } else {
      setActiveTab(tab);
    }
  };

  const completion = useMemo(() => {
    if (!bundle) return calculateCompanyCompletion(null, []);
    return calculateCompanyCompletion(bundle.company, bundle.documents);
  }, [bundle]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !bundle) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-32 pb-20 text-center">
        <div className="glass-panel gradient-border-box rounded-3xl p-8 shadow-glass">
          <h1 className="font-display text-xl font-bold text-text-main">
            Could Not Load Company Workspace
          </h1>
          <p className="mt-2 text-sm text-text-muted">{error ?? 'Unexpected company record error.'}</p>
          <MagneticButton className="mt-6" onClick={() => void reload()}>
            Retry
          </MagneticButton>
        </div>
      </div>
    );
  }

  const { company, documents } = bundle;
  const displayCompany = company.company_name?.trim() || 'Your Company';
  const verificationLabel =
    company.verification_status === 'verified'
      ? 'Verified'
      : company.verification_status === 'under_review'
        ? 'Under Review'
        : company.verification_status === 'rejected'
          ? 'Attention Needed'
          : 'Pending';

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
    pushToast({ title: 'Signed Out', description: 'Company session closed.', variant: 'info' });
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-ambient-grid opacity-45" />

      <CompanySidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onLogout={() => setLogoutModalOpen(true)}
        companyName={displayCompany}
        companyLogoUrl={company.logo_url}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 lg:px-8">
        {/* Main Workspace */}
        <div className="space-y-6">
          <DashboardHeader
              title={`Welcome, ${displayCompany}`}
              subtitle="Publish campaigns, review anonymous submissions, and shortlist talent."
              rightSlot={
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <NotificationBell
                    notifications={notifications}
                    onMarkRead={(id) => {
                      void markNotificationRead(id);
                      setNotifications((prev) =>
                        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
                      );
                    }}
                    onMarkAllRead={() => {
                      if (!authUser?.id) return;
                      void markAllNotificationsRead(authUser.id);
                      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                    }}
                    onSelectNotification={() => handleSelectTab('applicants')}
                  />
                  <MagneticButton variant="primary" onClick={() => navigate('/company/campaigns/new')}>
                    <Rocket className="h-4 w-4" />
                    <span>Create Hiring Campaign</span>
                  </MagneticButton>
                </div>
              }
            />

            <AnimatePresence mode="wait">
              {activeTab === 'overview' && (
                <motion.div
                  key="c-overview"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <DashboardCard
                      title="Company Profile Completion"
                      value={`${completion.percentage}%`}
                      subtitle={`${completion.completedCount} of ${completion.totalCount} core sections`}
                      icon={<Building2 className="h-5 w-5" />}
                      accent="cyan"
                    />
                    <DashboardCard
                      title="Verification Status"
                      value={verificationLabel}
                      subtitle={
                        documents.length > 0
                          ? `${documents.length} private doc(s) uploaded`
                          : 'Additional review may apply'
                      }
                      icon={
                        company.verification_status === 'verified' ? (
                          <ShieldCheck className="h-5 w-5" />
                        ) : (
                          <Clock className="h-5 w-5" />
                        )
                      }
                      accent={company.verification_status === 'verified' ? 'mint' : 'amber'}
                    />
                    <DashboardCard
                      title="Active Hiring Campaigns"
                      value={campaignStats.published}
                      subtitle={`${campaignStats.draft} draft(s) • ${campaignStats.closed} closed`}
                      icon={<Megaphone className="h-5 w-5" />}
                      accent="purple"
                    />
                    <DashboardCard
                      title="Anonymous Applications"
                      value={blindApplications.length}
                      subtitle={
                        blindApplications.length > 0
                          ? `${blindApplications.filter((a) => a.submission_status === 'submitted').length} submission(s) locked`
                          : 'Across active campaigns'
                      }
                      icon={<Users className="h-5 w-5" />}
                      accent="cyan"
                    />
                  </div>

                  {/* Company Information Summary */}
                  <div className="glass-panel rounded-3xl p-6 shadow-glass">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle/10 pb-4">
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          src={company.logo_url}
                          alt={displayCompany}
                          className="h-10 w-10 rounded-xl"
                          iconClassName="h-4 w-4"
                        />
                        <div>
                          <h2 className="font-display text-lg font-bold text-text-main">
                            Company Information
                          </h2>
                          <p className="text-xs text-text-muted">
                            Current organization profile and recruiter contact
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectTab('verification')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-xs font-semibold text-text-main hover:border-lime-600/45 dark:hover:border-[#C8FF2E]/45"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-amber-500 dark:text-amber-300" />
                          <span>Upload Documents</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('profile')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3.5 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Manage Company Profile</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <p className="text-text-muted">Industry &amp; Size</p>
                        <p className="mt-1 font-semibold text-text-main">
                          {company.industry || 'Not set'} • {company.company_size || 'Size not set'}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-muted">Website</p>
                        {company.company_website ? (
                          <a
                            href={company.company_website}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                          >
                            <Globe className="h-3.5 w-3.5" />
                            <span className="truncate">{company.company_website}</span>
                          </a>
                        ) : (
                          <p className="mt-1 font-semibold text-text-main">Not set</p>
                        )}
                      </div>
                      <div>
                        <p className="text-text-muted">Primary Recruiter</p>
                        <p className="mt-1 font-semibold text-text-main">
                          {company.recruiter_name || 'Not set'}
                          {company.recruiter_designation ? ` (${company.recruiter_designation})` : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <ProfileCompletion
                    result={completion}
                    title="Prepare Your Company Profile"
                    onActionClick={() => handleSelectTab('profile')}
                  />

                  <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 shadow-glass">
                    <div>
                      <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                        Hiring Campaigns ({campaignStats.published} Active • {campaignStats.draft} Drafts)
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold text-text-main">
                        {campaignStats.total === 0
                          ? 'No Hiring Campaigns Created Yet'
                          : `${campaignStats.total} Total Campaign(s) Configured`}
                      </h3>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-text-muted">
                        Set role skills, practical tasks, and shortlist rules. Candidate identities stay masked until shortlist lock.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {campaignStats.total > 0 && (
                        <MagneticButton
                          variant="secondary"
                          onClick={() => handleSelectTab('campaigns')}
                        >
                          <span>View Campaigns</span>
                        </MagneticButton>
                      )}
                      <MagneticButton
                        variant="primary"
                        onClick={() => navigate('/company/campaigns/new')}
                      >
                        <Rocket className="h-4 w-4" />
                        <span>Create Hiring Campaign</span>
                      </MagneticButton>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'profile' && (
                <motion.div
                  key="c-profile"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyProfileForm
                    company={company}
                    onUpdated={(updated) => setBundle({ ...bundle, company: updated })}
                  />
                </motion.div>
              )}

              {activeTab === 'campaigns' && (
                <motion.div
                  key="c-campaigns"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyCampaignList
                    campaigns={campaigns}
                    stats={campaignStats}
                    loading={campaignsLoading}
                    error={campaignsError}
                    onRefresh={loadCampaigns}
                  />
                </motion.div>
              )}

              {activeTab === 'applicants' && (
                <motion.div
                  key="c-applicants"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyApplicationsReview
                    items={blindApplications}
                    loading={appsLoading}
                    error={appsError}
                    onRefresh={loadCampaigns}
                    onOpenEvaluation={(submissionId) => {
                      setSelectedEvaluationSubmissionId(submissionId);
                      handleSelectTab('evaluations');
                    }}
                  />
                </motion.div>
              )}

              {activeTab === 'assignments' && (
                <motion.div
                  key="c-assignments"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyApplicationsReview
                    items={blindApplications}
                    loading={appsLoading}
                    error={appsError}
                    onRefresh={loadCampaigns}
                    focusAssignmentsOnly
                    onOpenEvaluation={(submissionId) => {
                      setSelectedEvaluationSubmissionId(submissionId);
                      handleSelectTab('evaluations');
                    }}
                  />
                </motion.div>
              )}

              {activeTab === 'assessments' && (
                <motion.div
                  key="c-assessments"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyAssessmentsReview />
                </motion.div>
              )}

              {activeTab === 'evaluations' && authUser && (
                <motion.div
                  key="c-evaluations"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyEvaluationWorkspace
                    reviewerId={authUser.id}
                    applications={blindApplications}
                    evaluationsBySubmission={evaluationsBySubmission}
                    initialSubmissionId={selectedEvaluationSubmissionId}
                    loading={appsLoading}
                    error={evalError}
                    onRefresh={loadCampaigns}
                  />
                </motion.div>
              )}

              {activeTab === 'rankings' && (
                <motion.div
                  key="c-rankings"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyRankingDashboard
                    campaigns={campaigns}
                    onRefreshDashboard={loadCampaigns}
                  />
                </motion.div>
              )}

              {activeTab === 'shortlist' && (
                <motion.div
                  key="c-shortlist"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <BlindShortlistWorkspace
                    campaigns={campaigns}
                    onRefreshDashboard={loadCampaigns}
                  />
                </motion.div>
              )}

              {activeTab === 'interviews' && (
                <motion.div
                  key="c-interviews"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyInterviewsPage embedded />
                </motion.div>
              )}

              {activeTab === 'analytics' && (
                <motion.div
                  key="c-analytics"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyAnalyticsPage embedded />
                </motion.div>
              )}

              {activeTab === 'verification' && (
                <motion.div
                  key="c-verification"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <CompanyVerification
                    mode="persisted"
                    userId={authUser?.id}
                    company={company}
                    documents={documents}
                    onDocumentsChange={(docs) => setBundle({ ...bundle, documents: docs })}
                  />
                </motion.div>
              )}

              {activeTab === 'settings' && (
                <motion.div
                  key="c-settings"
                  initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel gradient-border-box space-y-6 rounded-3xl p-6 shadow-glass"
                >
                  <div>
                    <h2 className="font-display text-xl font-bold text-text-main">
                      Company Account Settings
                    </h2>
                    <p className="mt-1 text-xs text-text-muted">
                      Manage account access, password recovery, and workspace session.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                      <p className="text-xs text-text-muted">Account Email</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-text-main">
                        {authUser?.email}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                      <p className="text-xs text-text-muted">Assigned Account Role (Locked)</p>
                      <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-lime-700 dark:text-[#C8FF2E]">
                        <CheckCircle2 className="h-4 w-4" />
                        company
                      </p>
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-4 rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                    <div>
                      <p className="text-sm font-semibold text-text-main">
                        Verification &amp; Campaign Updates
                      </p>
                      <p className="text-xs text-text-muted">
                        Receive verification and campaign email updates.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={digestEnabled}
                      onChange={(e) => {
                        setDigestEnabled(e.target.checked);
                        pushToast({
                          title: 'Preference Saved',
                          description: e.target.checked
                            ? 'Employer email updates enabled.'
                            : 'Employer email updates muted.',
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
          aria-labelledby="company-logout-title"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="glass-panel gradient-border-box w-full max-w-sm rounded-3xl p-6 text-center shadow-glass">
            <h2 id="company-logout-title" className="font-display text-lg font-bold text-text-main">
              Log Out of MeritIQ?
            </h2>
            <p className="mt-2 text-xs text-text-muted">
              Sign back in anytime to continue.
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
