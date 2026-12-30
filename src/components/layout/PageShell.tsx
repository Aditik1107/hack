import React from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar } from '@/components/navbar/Navbar';
import { Footer } from '@/components/footer/Footer';
import { ThemeVideoBackground } from '@/components/ui/ThemeVideoBackground';

interface PageShellProps {
  children: React.ReactNode;
  onOpenRoleModal: () => void;
}

const DASHBOARD_TOP_NAV_ROUTES = new Set([
  '/applicant/dashboard',
  '/applicant/profile',
  '/applicant/skills',
  '/applicant/projects',
  '/applicant/opportunities',
  '/applicant/applications',
  '/applicant/shortlisted',
  '/applicant/interviews',
  '/company/dashboard',
  '/company/profile',
  '/company/campaigns',
  '/company/evaluations',
  '/company/assessments',
  '/company/rankings',
  '/company/shortlist',
  '/company/interviews',
  '/company/analytics',
]);

export const PageShell: React.FC<PageShellProps> = ({ children, onOpenRoleModal }) => {
  const location = useLocation();
  const isAssessmentRoute = location.pathname.startsWith('/applicant/assessments/');
  const isDashboardWorkspace = DASHBOARD_TOP_NAV_ROUTES.has(location.pathname);

  return (
    <div className="relative flex min-h-screen flex-col text-text-main transition-colors duration-200">
      <ThemeVideoBackground />
      {!isAssessmentRoute && !isDashboardWorkspace && <Navbar onOpenRoleModal={onOpenRoleModal} />}
      <main className="relative flex-1">{children}</main>
      {!isAssessmentRoute && <Footer />}
    </div>
  );
};
