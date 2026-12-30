import React from 'react';
import {
  BarChart3,
  BrainCircuit,
  Building2,
  Calendar,
  ClipboardList,
  Code2,
  FileCheck2,
  LayoutDashboard,
  Megaphone,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { DashboardTopNav, type DashboardNavItem } from '@/components/dashboard/DashboardTopNav';

export type CompanySectionTab =
  | 'overview'
  | 'profile'
  | 'campaigns'
  | 'applicants'
  | 'assignments'
  | 'assessments'
  | 'evaluations'
  | 'rankings'
  | 'shortlist'
  | 'interviews'
  | 'analytics'
  | 'verification'
  | 'settings';

interface CompanySidebarProps {
  activeTab: CompanySectionTab;
  onSelectTab: (tab: CompanySectionTab) => void;
  onLogout: () => void;
  companyName: string;
  companyLogoUrl?: string;
}

const ITEMS: Array<DashboardNavItem<CompanySectionTab>> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Company Profile', icon: Building2 },
  { id: 'campaigns', label: 'Hiring Campaigns', icon: Megaphone },
  { id: 'applicants', label: 'Applicants', icon: Users },
  { id: 'assignments', label: 'Assignments', icon: ClipboardList },
  { id: 'assessments', label: 'Coding / OA & Quizzes', icon: Code2 },
  { id: 'evaluations', label: 'AI Evaluations', icon: BrainCircuit },
  { id: 'rankings', label: 'Rankings', icon: BarChart3 },
  { id: 'shortlist', label: 'Shortlist', icon: FileCheck2 },
  { id: 'interviews', label: 'Interviews', icon: Calendar },
  { id: 'analytics', label: 'Analytics', icon: TrendingUp },
  { id: 'verification', label: 'Verification', icon: ShieldCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const CompanySidebar: React.FC<CompanySidebarProps> = ({
  activeTab,
  onSelectTab,
  onLogout,
  companyName,
  companyLogoUrl,
}) => {
  return (
    <DashboardTopNav
      items={ITEMS}
      activeTab={activeTab}
      onSelectTab={onSelectTab}
      onLogout={onLogout}
      displayName={companyName || 'Organization'}
      workspaceLabel="Company Workspace"
      accountType="company"
      profileTabId="profile"
      settingsTabId="settings"
      ariaLabel="Company dashboard sections"
      avatarUrl={companyLogoUrl}
    />
  );
};
