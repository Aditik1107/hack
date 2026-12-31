import React from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  Code2,
  FileText,
  FolderGit2,
  LayoutDashboard,
  Send,
  Settings,
  User,
} from 'lucide-react';
import { DashboardTopNav, type DashboardNavItem } from '@/components/dashboard/DashboardTopNav';

export type ApplicantSectionTab =
  | 'overview'
  | 'profile'
  | 'skills'
  | 'projects'
  | 'resume'
  | 'opportunities'
  | 'applications'
  | 'shortlisted'
  | 'interviews'
  | 'settings';

interface ApplicantSidebarProps {
  activeTab: ApplicantSectionTab;
  onSelectTab: (tab: ApplicantSectionTab) => void;
  onLogout: () => void;
  applicantName: string;
  avatarUrl?: string;
}

const ITEMS: Array<DashboardNavItem<ApplicantSectionTab>> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'skills', label: 'Skills', icon: Code2 },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'resume', label: 'Resume', icon: FileText },
  { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
  { id: 'applications', label: 'Applications', icon: Send },
  { id: 'shortlisted', label: 'Shortlisted', icon: Award },
  { id: 'interviews', label: 'Interviews', icon: Calendar },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const ApplicantSidebar: React.FC<ApplicantSidebarProps> = ({
  activeTab,
  onSelectTab,
  onLogout,
  applicantName,
  avatarUrl,
}) => {
  return (
    <DashboardTopNav
      items={ITEMS}
      activeTab={activeTab}
      onSelectTab={onSelectTab}
      onLogout={onLogout}
      displayName={applicantName || 'Candidate Profile'}
      workspaceLabel="Applicant Workspace"
      accountType="applicant"
      profileTabId="profile"
      settingsTabId="settings"
      ariaLabel="Applicant dashboard sections"
      avatarUrl={avatarUrl}
    />
  );
};
