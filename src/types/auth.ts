export type UserRole = 'applicant' | 'company';

export type AccountStatus = 'active' | 'pending_verification' | 'suspended';

export interface UserAccountRecord {
  id: string;
  role: UserRole;
  email: string;
  account_status: AccountStatus;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthServiceResponse<T = undefined> {
  ok: boolean;
  data?: T;
  message: string;
  requiresEmailConfirmation?: boolean;
  code?:
    | 'supabase_unconfigured'
    | 'auth_error'
    | 'network_error'
    | 'validation_error'
    | 'email_not_confirmed'
    | 'otp_expired';
}
