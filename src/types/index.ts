export * from './auth';
export * from './applicant';
export * from './company';

export type EcosystemNodeId = 'skills' | 'assignments' | 'verification' | 'shortlisting';

export interface EcosystemNodeData {
  id: EcosystemNodeId;
  label: string;
  shortTitle: string;
  step: string;
  color: string;
  accentBg: string;
  summary: string;
  metrics: { label: string; value: string }[];
}

export interface ApplicantDashboardDemo {
  candidateId: string;
  roleTitle: string;
  skills: string[];
  assignmentScore: number;
  verificationScore: number;
  status: string;
  collegeMasked: string;
}

export interface CompanyCandidateRow {
  rank: number;
  candidateId: string;
  assignment: number;
  verification: number;
  overall: number;
  topSkill: string;
  shortlisted: boolean;
  revealedName: string;
  revealedCollege: string;
  verificationNote: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'success' | 'warning';
}
