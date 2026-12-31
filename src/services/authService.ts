import type { EmailOtpType, Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, setRememberMePreference, supabase } from '@/lib/supabase';
import type { AuthServiceResponse, UserAccountRecord, UserRole } from '@/types/auth';
import { clearPendingOAuthRole, savePendingOAuthRole } from '@/utils/registrationDraft';

function getAuthCallbackUrl(
  nextOrOptions?: string | { next?: string; oauthRole?: UserRole }
): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const base = `${window.location.origin}/auth/callback`;
  if (!nextOrOptions) return base;

  const params = new URLSearchParams();
  if (typeof nextOrOptions === 'string') {
    params.set('next', nextOrOptions);
  } else {
    if (nextOrOptions.next) params.set('next', nextOrOptions.next);
    if (nextOrOptions.oauthRole) params.set('oauth_role', nextOrOptions.oauthRole);
  }

  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

function mapAuthError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (lower.includes('already registered') || lower.includes('user already exists')) {
    return 'An account with this email address already exists. Try signing in or resetting your password.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    return 'Your email address is not verified yet. Open the latest confirmation link in your inbox or resend a fresh link below.';
  }
  if (
    lower.includes('otp_expired') ||
    lower.includes('token has expired') ||
    lower.includes('link is invalid or has expired') ||
    lower.includes('one-time token not found') ||
    lower.includes('email link has expired')
  ) {
    return 'This verification link or code has expired or was replaced by a newer email. Request a fresh verification link below and open the newest email.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('security purposes')) {
    return 'Too many email requests in a short time. Please wait 60 seconds before requesting another verification link.';
  }
  if (lower.includes('password') && lower.includes('weak')) {
    return 'Password is too weak. Use at least 8 characters with uppercase, lowercase, and numbers.';
  }
  if (lower.includes('same_password') || lower.includes('different from the old password')) {
    return 'Your new password must be different from your previous password.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network connection failed. Check your internet connection and retry.';
  }
  return rawMessage;
}

export function isSupabaseAvailable(): boolean {
  return isSupabaseConfigured && supabase !== null;
}

export function isUserEmailVerified(user: User | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

export interface ApplicantSignUpParams {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  current_location?: string;
  education_level?: string;
  degree?: string;
  specialization?: string;
  college_name?: string;
  bio?: string;
  preferred_job_roles?: string[];
}

export interface CompanySignUpParams {
  official_email: string;
  password: string;
  company_name: string;
  recruiter_name: string;
  industry?: string;
  company_website?: string;
  company_description?: string;
  company_size?: string;
  recruiter_designation?: string;
  contact_number?: string;
}

/**
 * Ensures the common `public.profiles` row exists for the authenticated user without creating duplicates.
 */
export async function ensureBaseProfileRecord(user: User): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const meta = user.user_metadata ?? {};
  const fallbackName = String(
    meta.full_name || meta.name || meta.recruiter_name || meta.company_name || ''
  ).trim();

  await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: fallbackName,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );
}

export async function signUpApplicant(
  params: ApplicantSignUpParams
): Promise<AuthServiceResponse<{ user: User | null; session: Session | null }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message:
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to register accounts.',
    };
  }

  try {
    // Ensure any previous local session (e.g. a different account) cannot hijack this signup flow
    await supabase.auth.signOut({ scope: 'local' });

    setRememberMePreference(true);
    const redirectUrl = getAuthCallbackUrl();

    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          intended_role: 'applicant' satisfies UserRole,
          full_name: params.full_name.trim(),
          phone_number: params.phone ?? '',
          current_location: params.current_location ?? '',
          education_level: params.education_level ?? '',
          degree: params.degree ?? '',
          specialization: params.specialization ?? '',
          college_name: params.college_name ?? '',
          bio: params.bio ?? '',
          preferred_job_roles: params.preferred_job_roles ?? [],
        },
      },
    });

    if (error) {
      return {
        ok: false,
        code: 'auth_error',
        message: mapAuthError(error.message),
      };
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        code: 'auth_error',
        message:
          'An account with this email address already exists. Please sign in or reset your password.',
      };
    }

    const existingRole = data.user?.user_metadata?.intended_role;
    if (existingRole && existingRole !== 'applicant') {
      return {
        ok: false,
        code: 'auth_error',
        message:
          'This email is already registered as a Company account. Please use a different email for an Applicant account.',
      };
    }

    if (data.session && data.user) {
      await ensureBaseProfileRecord(data.user);
    }

    const needsVerification = !data.session;

    return {
      ok: true,
      data: { user: data.user, session: data.session },
      requiresEmailConfirmation: needsVerification,
      message: needsVerification
        ? 'Applicant account created! Check your email for the verification link to activate your account.'
        : 'Applicant account created and signed in.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Unable to reach authentication service. Please check your connection and retry.',
    };
  }
}

export async function signUpCompany(
  params: CompanySignUpParams
): Promise<AuthServiceResponse<{ user: User | null; session: Session | null }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message:
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to register companies.',
    };
  }

  try {
    // Ensure any previous local session (e.g. an Applicant session) cannot hijack this Company signup
    await supabase.auth.signOut({ scope: 'local' });

    setRememberMePreference(true);
    const redirectUrl = getAuthCallbackUrl();

    const { data, error } = await supabase.auth.signUp({
      email: params.official_email.trim(),
      password: params.password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          intended_role: 'company' satisfies UserRole,
          company_name: params.company_name.trim(),
          recruiter_name: params.recruiter_name.trim(),
          industry: params.industry ?? '',
          company_website: params.company_website ?? '',
          company_description: params.company_description ?? '',
          company_size: params.company_size ?? '',
          recruiter_designation: params.recruiter_designation ?? '',
          contact_number: params.contact_number ?? '',
        },
      },
    });

    if (error) {
      return {
        ok: false,
        code: 'auth_error',
        message: mapAuthError(error.message),
      };
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        code: 'auth_error',
        message:
          'An account with this official email already exists. Please sign in or reset your password.',
      };
    }

    const existingRole = data.user?.user_metadata?.intended_role;
    if (existingRole && existingRole !== 'company') {
      return {
        ok: false,
        code: 'auth_error',
        message:
          'This email is already registered as an Applicant account. Please use a different official email for your Company account.',
      };
    }

    if (data.session && data.user) {
      await ensureBaseProfileRecord(data.user);
    }

    const needsVerification = !data.session;

    return {
      ok: true,
      data: { user: data.user, session: data.session },
      requiresEmailConfirmation: needsVerification,
      message: needsVerification
        ? 'Company account created! Verify your official email address; company verification status remains Pending.'
        : 'Company account created. Verification status is Pending Review.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Unable to reach authentication service. Please check your connection and retry.',
    };
  }
}

export async function signInWithPassword(
  email: string,
  password: string,
  rememberMe = true
): Promise<AuthServiceResponse<{ user: User; session: Session }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message:
        'Supabase is not configured. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to sign in.',
    };
  }

  try {
    setRememberMePreference(rememberMe);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user || !data.session) {
      const rawMsg = error?.message ?? 'Invalid login credentials.';
      const isUnconfirmed =
        rawMsg.toLowerCase().includes('email not confirmed') ||
        (error as { code?: string } | null)?.code === 'email_not_confirmed';
      return {
        ok: false,
        code: isUnconfirmed ? 'email_not_confirmed' : 'auth_error',
        message: mapAuthError(rawMsg),
      };
    }

    await ensureBaseProfileRecord(data.user);

    return {
      ok: true,
      data: { user: data.user, session: data.session },
      message: 'Signed in successfully.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while signing in. Please try again.',
    };
  }
}

export interface GoogleSignInOptions {
  rememberMe?: boolean;
  intendedRole?: UserRole;
}

export async function signInWithGoogle(
  options: boolean | GoogleSignInOptions = true
): Promise<AuthServiceResponse<{ url: string }>> {
  if (
    !isSupabaseConfigured ||
    !supabase ||
    typeof supabase.auth.signInWithOAuth !== 'function'
  ) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message:
        'Google Sign-In requires Cloud Supabase authentication to be configured.',
    };
  }

  const rememberMe = typeof options === 'boolean' ? options : (options.rememberMe ?? true);
  const intendedRole = typeof options === 'boolean' ? undefined : options.intendedRole;

  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()?.replace(/\/+$/, '');
    const supabaseKey =
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
      '';

    if (supabaseUrl && supabaseKey) {
      const settingsResp = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseKey },
      });
      if (settingsResp.ok) {
        const settingsJson = (await settingsResp.json()) as {
          external?: Record<string, boolean>;
        };
        if (settingsJson.external && settingsJson.external.google === false) {
          return {
            ok: false,
            code: 'auth_error',
            message:
              'Google OAuth is not enabled yet in Supabase. Turn it on in Supabase Dashboard -> Authentication -> Providers -> Google with your Google Client ID & Secret.',
          };
        }
      }
    }

    setRememberMePreference(rememberMe);
    if (intendedRole) {
      savePendingOAuthRole(intendedRole);
    } else {
      clearPendingOAuthRole();
    }

    const redirectUrl = getAuthCallbackUrl(
      intendedRole ? { oauthRole: intendedRole } : undefined
    );

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        scopes: 'openid email profile',
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      const lower = error.message.toLowerCase();
      const message =
        lower.includes('not enabled') || lower.includes('unsupported provider')
          ? 'Google sign-in is not enabled yet in Supabase (Authentication -> Providers -> Google).'
          : mapAuthError(error.message);
      return {
        ok: false,
        code: 'auth_error',
        message,
      };
    }

    return {
      ok: true,
      data: { url: data.url },
      message: 'Redirecting to Google Sign-In...',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while starting Google Sign-In. Please try again.',
    };
  }
}

export async function setInitialOAuthRole(
  role: UserRole
): Promise<AuthServiceResponse<UserRole>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await supabase.rpc('set_initial_oauth_role', {
      p_role: role,
    });

    if (error) {
      return {
        ok: false,
        code: 'auth_error',
        message: error.message || 'Could not assign your workspace role.',
      };
    }

    const resolvedRole: UserRole = data === 'company' ? 'company' : 'applicant';
    return {
      ok: true,
      data: resolvedRole,
      message: 'Workspace role configured.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while setting up your workspace role.',
    };
  }
}

export async function signOutUser(): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, message: 'Signed out.' };
  }

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { ok: false, code: 'auth_error', message: mapAuthError(error.message) };
    }
    return { ok: true, message: 'You have been signed out securely.' };
  } catch {
    return { ok: false, code: 'network_error', message: 'Failed to sign out. Please retry.' };
  }
}

export async function resendVerificationEmail(email: string): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  try {
    setRememberMePreference(true);
    const redirectUrl = getAuthCallbackUrl();

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: redirectUrl },
    });

    if (error) {
      return { ok: false, code: 'auth_error', message: mapAuthError(error.message) };
    }

    return {
      ok: true,
      message: `A fresh verification link has been sent to ${email.trim()}. Open the newest email in your inbox (check Spam/Promotions too).`,
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Unable to resend verification email. Please try again.',
    };
  }
}

export async function verifyEmailOtpCode(
  email: string,
  token: string
): Promise<AuthServiceResponse<{ user: User | null; session: Session | null }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  const trimmedEmail = email.trim();
  const trimmedToken = token.trim();
  if (!trimmedEmail || !trimmedToken) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Enter both your email address and verification code.',
    };
  }

  if (typeof supabase.auth.verifyOtp !== 'function') {
    return {
      ok: false,
      code: 'auth_error',
      message: 'OTP verification is only required when cloud email confirmation is active.',
    };
  }

  try {
    setRememberMePreference(true);
    let result = await supabase.auth.verifyOtp({
      email: trimmedEmail,
      token: trimmedToken,
      type: 'signup',
    });

    if (result.error) {
      const fallback = await supabase.auth.verifyOtp({
        email: trimmedEmail,
        token: trimmedToken,
        type: 'email',
      });
      if (!fallback.error) {
        result = fallback;
      }
    }

    if (result.error) {
      const raw = result.error.message ?? 'Invalid or expired verification code.';
      const expired =
        raw.toLowerCase().includes('expired') || raw.toLowerCase().includes('not found');
      return {
        ok: false,
        code: expired ? 'otp_expired' : 'auth_error',
        message: mapAuthError(raw),
      };
    }

    if (result.data.user) {
      await ensureBaseProfileRecord(result.data.user);
    }

    return {
      ok: true,
      data: { user: result.data.user, session: result.data.session },
      message: 'Email verified successfully! Connecting your workspace...',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while verifying code. Please retry.',
    };
  }
}

export async function verifyEmailTokenHash(
  tokenHash: string,
  type: EmailOtpType
): Promise<AuthServiceResponse<{ user: User | null; session: Session | null }>> {
  if (!isSupabaseConfigured || !supabase || typeof supabase.auth.verifyOtp !== 'function') {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase auth verification is not available.',
    };
  }

  try {
    setRememberMePreference(true);
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (error) {
      const expired =
        error.message.toLowerCase().includes('expired') ||
        error.message.toLowerCase().includes('invalid');
      return {
        ok: false,
        code: expired ? 'otp_expired' : 'auth_error',
        message: mapAuthError(error.message),
      };
    }

    if (data.user) {
      await ensureBaseProfileRecord(data.user);
    }

    return {
      ok: true,
      data: { user: data.user, session: data.session },
      message: 'Email verified successfully.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while verifying email link.',
    };
  }
}

export async function exchangeAuthCodeForSession(
  code: string
): Promise<AuthServiceResponse<{ user: User | null; session: Session | null }>> {
  if (
    !isSupabaseConfigured ||
    !supabase ||
    typeof supabase.auth.exchangeCodeForSession !== 'function'
  ) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase auth code exchange is not available.',
    };
  }

  try {
    setRememberMePreference(true);
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const expired =
        error.message.toLowerCase().includes('expired') ||
        error.message.toLowerCase().includes('invalid') ||
        error.message.toLowerCase().includes('code verifier');
      return {
        ok: false,
        code: expired ? 'otp_expired' : 'auth_error',
        message: mapAuthError(error.message),
      };
    }

    if (data.user) {
      await ensureBaseProfileRecord(data.user);
    }

    return {
      ok: true,
      data: { user: data.user, session: data.session },
      message: 'Email verified and session connected.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while connecting your verified session.',
    };
  }
}

export async function sendPasswordResetEmail(email: string): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured. Connect your Supabase project to send password reset emails.',
    };
  }

  try {
    const redirectUrl = getAuthCallbackUrl('/reset-password');

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: redirectUrl,
    });

    if (error) {
      return { ok: false, code: 'auth_error', message: mapAuthError(error.message) };
    }

    return {
      ok: true,
      message: 'If an account exists for that email address, a password reset link has been sent.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while requesting password reset.',
    };
  }
}

export async function updateAccountPassword(newPassword: string): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, code: 'auth_error', message: mapAuthError(error.message) };
    }
    return {
      ok: true,
      message: 'Your password has been updated successfully.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Unable to update password. Please try again.',
    };
  }
}

export async function fetchUserAccountRecord(
  userId: string
): Promise<AuthServiceResponse<UserAccountRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, role, email, account_status, onboarding_completed, created_at, updated_at')
      .eq('id', userId)
      .single();

    if (error || !data) {
      return {
        ok: false,
        code: 'auth_error',
        message: 'Could not load your account record. Ensure the Week 2 SQL migration has been applied.',
      };
    }

    return {
      ok: true,
      data: data as UserAccountRecord,
      message: 'Account record loaded.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while loading account record.',
    };
  }
}

export async function markUserOnboardingCompleted(userId: string): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('users')
      .update({ onboarding_completed: true })
      .eq('id', userId);

    if (error) {
      return { ok: false, code: 'auth_error', message: 'Could not update onboarding status.' };
    }

    return { ok: true, message: 'Onboarding completed.' };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error updating onboarding status.' };
  }
}
