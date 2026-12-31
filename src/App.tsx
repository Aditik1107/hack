import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthLoading } from '@/components/auth/AuthLoading';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { PageShell } from '@/components/layout/PageShell';
import { RoleSelectionModal } from '@/components/modals/RoleSelectionModal';
import { CursorGlow } from '@/components/ui/CursorGlow';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { About } from '@/pages/About';
import { ApplicantRegister } from '@/pages/ApplicantRegister';
import { AuthCallback } from '@/pages/AuthCallback';
import { CompanyRegister } from '@/pages/CompanyRegister';
import { ForgotPassword } from '@/pages/ForgotPassword';
import { Home } from '@/pages/Home';
import { HowItWorks } from '@/pages/HowItWorks';
import { Login } from '@/pages/Login';
import { NotFound } from '@/pages/NotFound';
import { ResetPassword } from '@/pages/ResetPassword';
import { VerifyEmail } from '@/pages/VerifyEmail';
import { PlatformPreviewSection } from '@/sections/PlatformPreviewSection';

const ApplicantDashboard = lazy(() =>
  import('@/pages/ApplicantDashboard').then((m) => ({ default: m.ApplicantDashboard }))
);
const ApplicantOnboarding = lazy(() =>
  import('@/pages/ApplicantOnboarding').then((m) => ({ default: m.ApplicantOnboarding }))
);
const AssignmentWorkspacePage = lazy(() => import('@/pages/AssignmentWorkspacePage'));
const SecureAssessmentPage = lazy(() => import('@/pages/SecureAssessmentPage'));
const ApplicantResultPage = lazy(() => import('@/pages/ApplicantResultPage'));
const CompanyDashboard = lazy(() =>
  import('@/pages/CompanyDashboard').then((m) => ({ default: m.CompanyDashboard }))
);
const CompanyOnboarding = lazy(() =>
  import('@/pages/CompanyOnboarding').then((m) => ({ default: m.CompanyOnboarding }))
);
const CompanyShortlistedPage = lazy(() => import('@/pages/CompanyShortlistedPage'));
const CompanyDecisionsPage = lazy(() => import('@/pages/CompanyDecisionsPage'));
const CampaignEditorPage = lazy(() => import('@/pages/CampaignEditorPage'));
const JudgeDemoPage = lazy(() => import('@/pages/JudgeDemoPage'));
const HumanReviewQueuePage = lazy(() => import('@/pages/HumanReviewQueuePage'));
const PublicJobSharePage = lazy(() => import('@/pages/PublicJobSharePage'));

const ScrollToTopOnRoute: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, hash]);

  return null;
};

const AuthCallbackBridge: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname === '/auth/callback' || location.pathname === '/auth/confirm') {
      return;
    }

    const searchParams = new URLSearchParams(location.search);
    const rawHash = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
    const hashParams = new URLSearchParams(rawHash);

    const hasCode = Boolean(searchParams.get('code'));
    const hasTokenHash = Boolean(searchParams.get('token_hash'));
    const hasHashAccessToken = Boolean(hashParams.get('access_token'));
    const hasAuthError = Boolean(
      hashParams.get('error_code') ||
        searchParams.get('error_code') ||
        (hashParams.get('error') && hashParams.get('error_description')) ||
        (searchParams.get('error') && searchParams.get('error_description'))
    );

    if (!hasCode && !hasTokenHash && !hasHashAccessToken && !hasAuthError) {
      return;
    }

    const isRecoveryOnResetPage =
      location.pathname === '/reset-password' &&
      !hasAuthError &&
      !hasTokenHash &&
      (hashParams.get('type') === 'recovery' || searchParams.get('type') === 'recovery');

    if (isRecoveryOnResetPage) {
      return;
    }

    const nextParam =
      location.pathname === '/reset-password' && !searchParams.get('next')
        ? `${location.search ? `${location.search}&` : '?'}next=%2Freset-password`
        : location.search;

    navigate(`/auth/callback${nextParam}${location.hash}`, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate]);

  return null;
};

const AppRoutes: React.FC = () => {
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/reset-password', { replace: true });
      }
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <>
      <AuthCallbackBridge />
      <ScrollToTopOnRoute />
      <CursorGlow />
      <PageShell onOpenRoleModal={() => setRoleModalOpen(true)}>
        <Suspense fallback={<AuthLoading />}>
          <Routes>
          {/* Week 1 Public Routes */}
          <Route path="/" element={<Home onOpenRoleModal={() => setRoleModalOpen(true)} />} />
          <Route path="/preview" element={<PlatformPreviewSection standalone />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/about" element={<About />} />

          {/* FH-4 Zero-Login Judge Demo & Human Review Queue (Additive) */}
          <Route path="/demo" element={<JudgeDemoPage />} />
          <Route path="/reviewer" element={<HumanReviewQueuePage />} />

          {/* Public Shareable Job Posting Route (for Social Auto-Posting) */}
          <Route path="/jobs/:campaignId" element={<PublicJobSharePage />} />

          {/* Week 2 Auth & Registration Routes */}
          <Route path="/register/applicant" element={<ApplicantRegister />} />
          <Route path="/register/company" element={<CompanyRegister />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/confirm" element={<AuthCallback />} />

          {/* Week 2 Protected Applicant Routes */}
          <Route
            path="/applicant/onboarding"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant">
                  <ApplicantOnboarding />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/dashboard"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="overview" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/profile"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="profile" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/skills"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="skills" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/projects"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="projects" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/opportunities"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="opportunities" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/applications"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="applications" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/shortlisted"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="shortlisted" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/interviews"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantDashboard initialTab="interviews" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/applications/:applicationId/result"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <ApplicantResultPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/assignments/:applicationId"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <AssignmentWorkspacePage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicant/assessments/:applicationId/:stageSlug"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="applicant" requireOnboarding>
                  <SecureAssessmentPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />

          {/* Week 2 Protected Company Routes */}
          <Route
            path="/company/onboarding"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company">
                  <CompanyOnboarding />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/dashboard"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="overview" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/profile"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="profile" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/campaigns"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="campaigns" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/evaluations"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="evaluations" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/assessments"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="assessments" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/rankings"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="rankings" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/shortlist"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="shortlist" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/campaigns/new"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CampaignEditorPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/campaigns/:campaignId/edit"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CampaignEditorPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/campaigns/:campaignId/shortlisted"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyShortlistedPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/campaigns/:campaignId/decisions"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDecisionsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/interviews"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="interviews" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/analytics"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRole="company" requireOnboarding>
                  <CompanyDashboard initialTab="analytics" />
                </RoleGuard>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </PageShell>
      <RoleSelectionModal open={roleModalOpen} onClose={() => setRoleModalOpen(false)} />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
