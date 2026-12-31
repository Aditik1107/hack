import type { ApplicantSkill } from '@/types/applicant';
import type { UserRole } from '@/types/auth';

const APPLICANT_DRAFT_PREFIX = 'meritiq-applicant-draft:';
const COMPANY_DRAFT_PREFIX = 'meritiq-company-draft:';
const PENDING_EMAIL_KEY = 'meritiq-pending-verification-email';
const PENDING_OAUTH_ROLE_KEY = 'meritiq-pending-oauth-role';
const EMAIL_VERIFIED_EVENT_KEY = 'meritiq-email-verified-event';
const DRAFT_TTL_MS = 1000 * 60 * 60 * 48; // 48 hours
const OAUTH_ROLE_TTL_MS = 1000 * 60 * 15; // 15 minutes

export interface ApplicantRegistrationDraft {
  savedAt?: number;
  completedFullForm?: boolean;
  hadResumeFile?: boolean;
  profile?: {
    full_name?: string;
    phone?: string;
    current_location?: string;
    date_of_birth?: string | null;
    bio?: string;
    avatar_url?: string;
    preferred_job_roles?: string[];
    education_level?: string;
    degree?: string;
    specialization?: string;
    college_name?: string;
    graduation_year?: number | null;
    cgpa?: number | null;
  };
  skills?: Array<{
    skill_name: string;
    proficiency_level: ApplicantSkill['proficiency_level'];
    years_of_experience: number | null;
  }>;
  projects?: Array<{
    project_title: string;
    project_description: string;
    technologies: string[];
    project_url: string;
    github_url: string;
  }>;
}

export interface CompanyRegistrationDraft {
  savedAt?: number;
  completedFullForm?: boolean;
  hadDocumentFile?: boolean;
  company_name?: string;
  industry?: string;
  company_website?: string;
  company_size?: string;
  company_description?: string;
  recruiter_name?: string;
  recruiter_designation?: string;
  contact_number?: string;
}

export interface PendingVerificationInfo {
  email: string;
  role?: UserRole;
  savedAt: number;
}

function safeWriteBoth(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / private mode issues
  }
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function safeReadEither(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const localVal = window.localStorage.getItem(key);
    if (localVal) return localVal;
  } catch {
    // Ignore
  }
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeRemoveBoth(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function saveApplicantRegistrationDraft(
  email: string,
  draft: ApplicantRegistrationDraft
): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const payload: ApplicantRegistrationDraft = {
    ...draft,
    savedAt: Date.now(),
  };
  safeWriteBoth(`${APPLICANT_DRAFT_PREFIX}${normalized}`, JSON.stringify(payload));
}

export function loadApplicantRegistrationDraft(email: string): ApplicantRegistrationDraft | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const raw = safeReadEither(`${APPLICANT_DRAFT_PREFIX}${normalized}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ApplicantRegistrationDraft;
    if (parsed.savedAt && Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      clearApplicantRegistrationDraft(normalized);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearApplicantRegistrationDraft(email: string): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  safeRemoveBoth(`${APPLICANT_DRAFT_PREFIX}${normalized}`);
}

export function saveCompanyRegistrationDraft(
  email: string,
  draft: CompanyRegistrationDraft
): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const payload: CompanyRegistrationDraft = {
    ...draft,
    savedAt: Date.now(),
  };
  safeWriteBoth(`${COMPANY_DRAFT_PREFIX}${normalized}`, JSON.stringify(payload));
}

export function loadCompanyRegistrationDraft(email: string): CompanyRegistrationDraft | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const raw = safeReadEither(`${COMPANY_DRAFT_PREFIX}${normalized}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CompanyRegistrationDraft;
    if (parsed.savedAt && Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      clearCompanyRegistrationDraft(normalized);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearCompanyRegistrationDraft(email: string): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  safeRemoveBoth(`${COMPANY_DRAFT_PREFIX}${normalized}`);
}

export function savePendingVerificationInfo(email: string, role?: UserRole): void {
  const normalized = email.trim();
  if (!normalized) return;
  const payload: PendingVerificationInfo = {
    email: normalized,
    role,
    savedAt: Date.now(),
  };
  safeWriteBoth(PENDING_EMAIL_KEY, JSON.stringify(payload));
}

export function loadPendingVerificationInfo(): PendingVerificationInfo | null {
  const raw = safeReadEither(PENDING_EMAIL_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingVerificationInfo;
    if (!parsed.email || (parsed.savedAt && Date.now() - parsed.savedAt > DRAFT_TTL_MS)) {
      clearPendingVerificationInfo();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingVerificationInfo(): void {
  safeRemoveBoth(PENDING_EMAIL_KEY);
}

export function broadcastEmailVerified(email?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      EMAIL_VERIFIED_EVENT_KEY,
      JSON.stringify({ email: email?.trim().toLowerCase() ?? '', at: Date.now() })
    );
  } catch {
    // Ignore storage issues
  }
}

export function getEmailVerifiedEventKey(): string {
  return EMAIL_VERIFIED_EVENT_KEY;
}

export function savePendingOAuthRole(role: UserRole): void {
  safeWriteBoth(
    PENDING_OAUTH_ROLE_KEY,
    JSON.stringify({ role, savedAt: Date.now() })
  );
}

export function loadPendingOAuthRole(): UserRole | null {
  const raw = safeReadEither(PENDING_OAUTH_ROLE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { role?: string; savedAt?: number };
    if (parsed.savedAt && Date.now() - parsed.savedAt > OAUTH_ROLE_TTL_MS) {
      clearPendingOAuthRole();
      return null;
    }
    if (parsed.role === 'applicant' || parsed.role === 'company') {
      return parsed.role;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPendingOAuthRole(): void {
  safeRemoveBoth(PENDING_OAUTH_ROLE_KEY);
}
