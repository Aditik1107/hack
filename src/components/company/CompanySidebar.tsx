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
  LogOut,
  Megaphone,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { cn } from '@/utils/cn';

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
}

const ITEMS: Array<{
  id: CompanySectionTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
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
}) => {
  return (
    <aside className="glass-panel rounded-3xl p-4 shadow-glass">
      <div className="mb-4 border-b border-line-subtle/10 px-2 pb-4">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#7C5CFF]">
          Company Workspace
        </p>
        <p className="mt-1 truncate font-display text-base font-bold text-text-main">
          {companyName || 'Organization'}
        </p>
      </div>

      <nav
        aria-label="Company dashboard sections"
        className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
      >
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
