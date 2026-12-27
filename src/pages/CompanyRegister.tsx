import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  ShieldAlert,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { CompanyVerification } from '@/components/company/CompanyVerification';
import { FormInput } from '@/components/forms/FormInput';
import { FormProgress } from '@/components/forms/FormProgress';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { LegalModal, type LegalDocType } from '@/components/modals/LegalModal';
import { useToast } from '@/components/ui/ToastProvider';
import { COMPANY_SIZE_OPTIONS, INDUSTRY_OPTIONS } from '@/data/options';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { evaluatePasswordStrength } from '@/schemas/authSchema';
import {
  companyStep1Schema,
  companyStep2Schema,
  companyStep3Schema,
} from '@/schemas/companySchema';
import { markUserOnboardingCompleted, resendVerificationEmail, signUpCompany } from '@/services/authService';
import { fetchCompanyBundle, updateCompanyProfile, uploadCompanyDocument } from '@/services/companyService';
import { cn } from '@/utils/cn';

const STEPS = ['Account', 'Company', 'Recruiter', 'Verification', 'Summary'];
const COMPANY_DRAFT_PREFIX = 'meritiq-company-draft:';

type Step1Values = z.infer<typeof companyStep1Schema>;
type Step2Values = z.infer<typeof companyStep2Schema>;
type Step3Values = z.infer<typeof companyStep3Schema>;

export const CompanyRegister: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { refreshAccount } = useAuth();
  const reducedMotion = useReducedMotionPreference();

  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [draftDoc, setDraftDoc] = useState<{ file: File; documentType: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<{
    email: string;
    message: string;
  } | null>(null);
  const [resending, setResending] = useState(false);

  const step1Form = useForm<Step1Values>({
    resolver: zodResolver(companyStep1Schema),
    defaultValues: {
      recruiter_name: '',
      company_name: '',
      official_email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: undefined as unknown as true,
    },
  });

  const step2Form = useForm<Step2Values>({
    resolver: zodResolver(companyStep2Schema),
    defaultValues: {
      company_name: '',
      industry: '',
      company_website: '',
      company_size: '',
      company_description: '',
    },
  });

  const step3Form = useForm<Step3Values>({
    resolver: zodResolver(companyStep3Schema),
    defaultValues: {
      recruiter_name: '',
      recruiter_designation: '',
      contact_number: '',
    },
  });

  const passwordVal = step1Form.watch('password') ?? '';
  const strength = evaluatePasswordStrength(passwordVal);

  const handleContinueStep1 = step1Form.handleSubmit((vals) => {
    setSubmitError(null);
    step2Form.setValue('company_name', vals.company_name);
    step3Form.setValue('recruiter_name', vals.recruiter_name);
    setStep(1);
  });

  const handleQuickCompanySignup = step1Form.handleSubmit(async (vals) => {
    setSubmitError(null);
    setSubmitting(true);

    const signUpRes = await signUpCompany({
      official_email: vals.official_email,
      password: vals.password,
      company_name: vals.company_name,
      recruiter_name: vals.recruiter_name,
    });

    if (!signUpRes.ok) {
      setSubmitting(false);
      setSubmitError(signUpRes.message);
      pushToast({
        title: 'Company Registration Error',
        description: signUpRes.message,
        variant: 'warning',
      });
      return;
    }

    if (signUpRes.requiresEmailConfirmation || !signUpRes.data?.session || !signUpRes.data?.user) {
      setSubmitting(false);
      setVerificationNotice({
        email: vals.official_email,
        message: signUpRes.message,
      });
      pushToast({
        title: 'Confirm Your Official Email',
        description: `Verification link sent to ${vals.official_email}.`,
        variant: 'success',
      });
      return;
    }

    await refreshAccount();
    setSubmitting(false);
    pushToast({
      title: 'Company Account Created',
      description: 'Complete your company profile to prepare for hiring.',
      variant: 'success',
    });
    navigate('/company/onboarding', { replace: true });
  });

  const handleFinalSubmit = async () => {
    setSubmitError(null);
    setSubmitting(true);

    const s1 = step1Form.getValues();
    const s2 = step2Form.getValues();
    const s3 = step3Form.getValues();

    const signUpRes = await signUpCompany({
      official_email: s1.official_email,
      password: s1.password,
      company_name: s2.company_name || s1.company_name,
      industry: s2.industry,
      company_website: s2.company_website,
      company_size: s2.company_size,
      company_description: s2.company_description,
      recruiter_name: s3.recruiter_name || s1.recruiter_name,
      recruiter_designation: s3.recruiter_designation,
      contact_number: s3.contact_number,
    });

    if (!signUpRes.ok) {
      setSubmitting(false);
      setSubmitError(signUpRes.message);
      pushToast({ title: 'Company Registration Error', description: signUpRes.message, variant: 'warning' });
      return;
    }

    if (signUpRes.requiresEmailConfirmation || !signUpRes.data?.session || !signUpRes.data?.user) {
      try {
        sessionStorage.setItem(
          `${COMPANY_DRAFT_PREFIX}${s1.official_email.toLowerCase()}`,
          JSON.stringify({ ...s2, ...s3 })
        );
      } catch {
        // ignore storage restrictions
      }

      setSubmitting(false);
      setVerificationNotice({
        email: s1.official_email,
        message: signUpRes.message,
      });
      pushToast({
        title: 'Confirm Your Official Email',
        description: `Verification link sent to ${s1.official_email}.`,
        variant: 'success',
      });
      return;
    }

    const userId = signUpRes.data.user.id;
    const bundleRes = await fetchCompanyBundle(userId);
    if (bundleRes.ok && bundleRes.data) {
      const companyId = bundleRes.data.company.id;
      await updateCompanyProfile(companyId, {
        company_name: s2.company_name,
        industry: s2.industry,
        company_website: s2.company_website,
        company_size: s2.company_size,
        company_description: s2.company_description,
        recruiter_name: s3.recruiter_name,
        recruiter_designation: s3.recruiter_designation,
        contact_number: s3.contact_number,
        official_email: s1.official_email,
      });

      if (draftDoc) {
        await uploadCompanyDocument({
          userId,
          companyId,
          documentType: draftDoc.documentType,
          file: draftDoc.file,
        });
      }

      await markUserOnboardingCompleted(userId);
      await refreshAccount();
    }

    setSubmitting(false);
    pushToast({
      title: 'Company Registered',
      description: 'Verification status is Pending Verification.',
      variant: 'success',
    });
    navigate('/company/dashboard');
  };

  if (verificationNotice) {
    return (
      <AuthShell
        badge="Verification Pending"
        title="Verify Your Work Email"
        subtitle="Confirm your email to access your company workspace."
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7C5CFF]/15 text-[#7C5CFF]">
            <MailCheck className="h-8 w-8" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-main">{verificationNotice.message}</p>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              Sent to <span className="font-mono text-text-main">{verificationNotice.email}</span>.
              Your account stays{' '}
              <span className="font-semibold text-amber-600 dark:text-amber-300">
                Pending Verification
              </span>{' '}
              until reviewed.
            </p>
          </div>
          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
            <MagneticButton variant="primary" onClick={() => navigate('/login')}>
              <span>Proceed to Login</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
            <button
              type="button"
              disabled={resending}
              onClick={async () => {
                setResending(true);
                const r = await resendVerificationEmail(verificationNotice.email);
                setResending(false);
                pushToast({
                  title: r.ok ? 'Email Resent' : 'Resend Failed',
                  description: r.message,
                  variant: r.ok ? 'success' : 'warning',
                });
              }}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main hover:border-[#00D4FF]/50 disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      badge="Company Sign Up"
      title="Register Your Company"
      subtitle="Set up your blind hiring workspace."
      maxWidthClass="max-w-4xl"
    >
      <FormProgress
        steps={STEPS}
        currentStep={step}
        onStepClick={(idx) => {
          if (idx < step) setStep(idx);
        }}
      />

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.form
            key="c-step-0"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleQuickCompanySignup}
            className="space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-text-main">
                Step 1 — Account Information
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7C5CFF]/40 bg-[#7C5CFF]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#7C5CFF]">
                Account Type: Company
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label="Contact Person's Full Name"
                type="text"
                placeholder="e.g., Vikram Rao"
                error={step1Form.formState.errors.recruiter_name?.message}
                {...step1Form.register('recruiter_name')}
              />

              <FormInput
                label="Company Name"
                type="text"
                placeholder="e.g., Horizon Analytics Pvt Ltd"
                error={step1Form.formState.errors.company_name?.message}
                {...step1Form.register('company_name')}
              />
            </div>

            <FormInput
              label="Official Work Email"
              type="email"
              placeholder="talent@yourcompany.com"
              error={step1Form.formState.errors.official_email?.message}
              {...step1Form.register('official_email')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FormInput
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 chars, upper, lower, number"
                  error={step1Form.formState.errors.password?.message}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="text-text-muted hover:text-text-main"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...step1Form.register('password')}
                />
                <div className="mt-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className={cn(
                          'h-1.5 rounded-full transition-colors',
                          strength.score >= bar ? strength.colorClass : 'bg-line-subtle/15'
                        )}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-text-muted">
                    Strength: <span className="font-semibold text-text-main">{strength.label}</span>
                  </p>
                </div>
              </div>

              <FormInput
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter password"
                error={step1Form.formState.errors.confirmPassword?.message}
                {...step1Form.register('confirmPassword')}
              />
            </div>

            <div>
              <label className="flex items-start gap-3 text-xs text-text-muted">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-line-subtle/25 bg-bg-inset accent-[#7C5CFF]"
                  {...step1Form.register('acceptTerms')}
                />
                <span>
                  I agree to the MeritIQ{' '}
                  <button
                    type="button"
                    onClick={() => setLegalDoc('terms')}
                    className="text-sky-600 underline dark:text-[#00D4FF]"
                  >
                    Terms of Service
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => setLegalDoc('privacy')}
                    className="text-sky-600 underline dark:text-[#00D4FF]"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>
              {step1Form.formState.errors.acceptTerms && (
                <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">
                  {step1Form.formState.errors.acceptTerms.message}
                </p>
              )}
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
              >
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                <div>
                  <p className="font-semibold">Unable to Register Company</p>
                  <p className="mt-1">{submitError}</p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-text-muted">
                Already registered?{' '}
                <Link to="/login" className="font-semibold text-sky-600 dark:text-[#00D4FF]">
                  Login
                </Link>
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleContinueStep1()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main transition hover:border-[#00D4FF]/50 disabled:opacity-55"
                >
                  <span>Add Company Details First</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <MagneticButton type="submit" variant="primary" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Create Company Account</span>
                    </>
                  )}
                </MagneticButton>
              </div>
            </div>
          </motion.form>
        )}

        {step === 1 && (
          <motion.form
            key="c-step-1"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            onSubmit={step2Form.handleSubmit(() => setStep(2))}
            className="space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-text-main">
              Step 2 — Company Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label="Company Name"
                placeholder="e.g., Horizon Analytics Pvt Ltd"
                error={step2Form.formState.errors.company_name?.message}
                {...step2Form.register('company_name')}
              />
              <FormSelect
                label="Industry"
                error={step2Form.formState.errors.industry?.message}
                {...step2Form.register('industry')}
              >
                <option value="">Select industry</option>
                {INDUSTRY_OPTIONS.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </FormSelect>
              <FormInput
                label="Company Website"
                type="url"
                placeholder="https://company.com"
                error={step2Form.formState.errors.company_website?.message}
                {...step2Form.register('company_website')}
              />
              <FormSelect
                label="Company Size"
                error={step2Form.formState.errors.company_size?.message}
                {...step2Form.register('company_size')}
              >
                <option value="">Select company size</option>
                {COMPANY_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </FormSelect>
            </div>

            <FormTextarea
              label="Company Description"
              rows={4}
              placeholder="Share what your company builds, team culture, and the skills you look for..."
              error={step2Form.formState.errors.company_description?.message}
              {...step2Form.register('company_description')}
            />

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton type="submit" variant="primary">
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </motion.form>
        )}

        {step === 2 && (
          <motion.form
            key="c-step-2"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            onSubmit={step3Form.handleSubmit(() => setStep(3))}
            className="space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-text-main">
              Step 3 — Recruiter Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label="Recruiter / Hiring Lead Name"
                placeholder="e.g., Vikram Rao"
                error={step3Form.formState.errors.recruiter_name?.message}
                {...step3Form.register('recruiter_name')}
              />
              <FormInput
                label="Recruiter Designation"
                placeholder="e.g., Head of Talent, Engineering Manager"
                error={step3Form.formState.errors.recruiter_designation?.message}
                {...step3Form.register('recruiter_designation')}
              />
            </div>

            <FormInput
              label="Contact Number"
              type="tel"
              placeholder="+91 98765 43210"
              error={step3Form.formState.errors.contact_number?.message}
              {...step3Form.register('contact_number')}
            />

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton type="submit" variant="primary">
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </motion.form>
        )}

        {step === 3 && (
          <motion.div
            key="c-step-3"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">
                Step 4 — Verification (Optional)
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                Upload a verification document now or later from your dashboard.
              </p>
            </div>

            <CompanyVerification
              mode="draft"
              documents={[]}
              draftDoc={draftDoc}
              onDraftDocChange={setDraftDoc}
            />

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton type="button" variant="primary" onClick={() => setStep(4)}>
                <span>Review Summary</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="c-step-4"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-text-main">
                  Review Summary
                </h2>
                <p className="mt-1 text-xs text-text-muted">
                  Check your details before finishing registration.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-semibold text-amber-700 dark:text-amber-200">
                <Clock className="h-3.5 w-3.5" />
                Pending Verification
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-sky-600 dark:text-[#00D4FF]">Company</p>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm font-bold text-text-main">
                  <Building2 className="h-4 w-4 text-[#7C5CFF]" />
                  {step2Form.getValues('company_name')}
                </p>
                <p className="mt-1 text-xs text-text-soft">
                  {step2Form.getValues('industry')} • {step2Form.getValues('company_size')}
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  {step2Form.getValues('company_website')}
                </p>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-sky-600 dark:text-[#00D4FF]">Recruiter</p>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="mt-2 text-sm font-bold text-text-main">
                  {step3Form.getValues('recruiter_name')}
                </p>
                <p className="text-xs text-text-soft">
                  {step3Form.getValues('recruiter_designation')}
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  {step1Form.getValues('official_email')} • {step3Form.getValues('contact_number')}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-text-soft">
              <p className="font-semibold text-text-main">Verification Status</p>
              <p className="mt-1 text-text-muted">
                New accounts start as <strong className="text-text-main">Pending Verification</strong>{' '}
                until employer review is complete.
              </p>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
              >
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                <div>
                  <p className="font-semibold">Unable to Register Company</p>
                  <p className="mt-1">{submitError}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton
                type="button"
                variant="primary"
                size="lg"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Completing Registration...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Complete Registration</span>
                  </>
                )}
              </MagneticButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </AuthShell>
  );
};
