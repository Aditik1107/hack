import React from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  FileText,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Send,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { cn } from '@/utils/cn';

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
}

const ITEMS: Array<{
  id: ApplicantSectionTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'skills', label: 'Skills', icon: Sparkles },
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
}) => {
  return (
    <aside className="glass-panel rounded-3xl p-4 shadow-glass">
      <div className="mb-4 border-b border-line-subtle/10 px-2 pb-4">
        <p className="font-mono text-[11px] uppercase tracking-wider text-sky-600 dark:text-[#00D4FF]">
          Applicant Workspace
        </p>
        <p className="mt-1 truncate font-display text-base font-bold text-text-main">
          {applicantName || 'Candidate Profile'}
        </p>
      </div>

      <nav aria-label="Applicant dashboard sections" className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={cn(
                'flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition sm:text-sm',
                active
                  ? 'bg-gradient-to-r from-[#7C5CFF] to-[#00D4FF] text-white shadow-glow-purple'
                  : 'text-text-muted hover:bg-line-subtle/5 hover:text-text-main'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onLogout}
          className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-rose-500 transition hover:bg-rose-500/10 sm:text-sm lg:mt-3 lg:border-t lg:border-line-subtle/10 lg:pt-3"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </nav>
    </aside>
  );
};
