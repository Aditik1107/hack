import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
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
import { ProjectManager } from '@/components/applicant/ProjectManager';
import { ResumeUploader } from '@/components/applicant/ResumeUploader';
import { SkillManager } from '@/components/applicant/SkillManager';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { FormProgress } from '@/components/forms/FormProgress';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { LegalModal, type LegalDocType } from '@/components/modals/LegalModal';
import { useToast } from '@/components/ui/ToastProvider';
import { COLLEGE_OPTIONS, JOB_ROLE_OPTIONS } from '@/data/demoData';
import { EDUCATION_LEVEL_OPTIONS } from '@/data/options';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import {
  applicantStep1Schema,
  applicantStep2Schema,
  applicantStep3Schema,
} from '@/schemas/applicantSchema';
import { evaluatePasswordStrength } from '@/schemas/authSchema';
import {
  addApplicantProject,
  addApplicantSkill,
  fetchApplicantBundle,
  updateApplicantProfile,
  uploadAndSaveApplicantResume,
} from '@/services/applicantService';
import {
  markUserOnboardingCompleted,
  resendVerificationEmail,
  signUpApplicant,
} from '@/services/authService';
import type { ApplicantProject, ApplicantSkill } from '@/types/applicant';
import { cn } from '@/utils/cn';

const STEPS = [
  'Account',
  'Personal',
  'Education',
  'Skills',
  'Projects',
  'Resume',
  'Review',
];

const OTHER_COLLEGE = 'Other (Enter Manually)';
const OTHER_ROLE = 'Other (Specify Role)';
const DRAFT_KEY_PREFIX = 'meritiq-applicant-draft:';

type Step1Values = z.infer<typeof applicantStep1Schema>;
type Step2Values = z.infer<typeof applicantStep2Schema>;
type Step3Values = z.infer<typeof applicantStep3Schema>;

export const ApplicantRegister: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { refreshAccount } = useAuth();
  const reducedMotion = useReducedMotionPreference();

  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verificationState, setVerificationState] = useState<{
    email: string;
    message: string;
  } | null>(null);
  const [resending, setResending] = useState(false);

  // Step 4, 5, 6 local draft state
  const [skills, setSkills] = useState<ApplicantSkill[]>([
    {
      id: 'init-1',
      applicant_id: 'draft',
      skill_name: 'Python',
      proficiency_level: 'Intermediate',
      years_of_experience: null,
      created_at: new Date().toISOString(),
    },
    {
      id: 'init-2',
      applicant_id: 'draft',
      skill_name: 'SQL',
      proficiency_level: 'Intermediate',
      years_of_experience: null,
      created_at: new Date().toISOString(),
    },
  ]);
  const [projects, setProjects] = useState<ApplicantProject[]>([]);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const step1Form = useForm<Step1Values>({
    resolver: zodResolver(applicantStep1Schema),
    defaultValues: {
      full_name: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: undefined as unknown as true,
    },
  });

  const step2Form = useForm<Step2Values>({
    resolver: zodResolver(applicantStep2Schema),
    defaultValues: {
      full_name: '',
      phone: '',
      current_location: '',
      date_of_birth: '',
      bio: '',
      preferred_job_role: '',
      custom_job_role: '',
    },
  });

  const step3Form = useForm<Step3Values>({
    resolver: zodResolver(applicantStep3Schema),
    defaultValues: {
      education_level: '',
      degree: '',
      specialization: '',
      college_name: '',
      custom_college_name: '',
      graduation_year: '',
      cgpa: '',
    },
  });

  const passwordVal = step1Form.watch('password') ?? '';
  const strength = evaluatePasswordStrength(passwordVal);
  const selectedRole = step2Form.watch('preferred_job_role');
  const selectedCollege = step3Form.watch('college_name');

  const handleNextStep1 = step1Form.handleSubmit((vals) => {
    setSubmitError(null);
    step2Form.setValue('full_name', vals.full_name);
    setStep(1);
  });

  const handleQuickApplicantSignup = step1Form.handleSubmit(async (vals) => {
    setSubmitError(null);
    setSubmitting(true);

    const signUpRes = await signUpApplicant({
      email: vals.email,
      password: vals.password,
      full_name: vals.full_name,
    });

    if (!signUpRes.ok) {
      setSubmitting(false);
      setSubmitError(signUpRes.message);
      pushToast({ title: 'Registration Issue', description: signUpRes.message, variant: 'warning' });
      return;
    }

    if (signUpRes.requiresEmailConfirmation || !signUpRes.data?.session || !signUpRes.data?.user) {
      setSubmitting(false);
      setVerificationState({
        email: vals.email,
        message: signUpRes.message,
      });
      pushToast({
        title: 'Verify Your Email',
        description: `Confirmation link sent to ${vals.email}.`,
        variant: 'success',
      });
      return;
    }

    await refreshAccount();
    setSubmitting(false);
    pushToast({
      title: 'Applicant Account Created',
      description: 'Complete your profile details to unlock your dashboard.',
      variant: 'success',
    });
    navigate('/applicant/onboarding', { replace: true });
  });

  const handleNextStep2 = step2Form.handleSubmit((vals) => {
    if (vals.preferred_job_role === OTHER_ROLE && (!vals.custom_job_role || vals.custom_job_role.trim().length < 2)) {
      step2Form.setError('custom_job_role', { message: 'Specify your preferred job role.' });
      return;
    }
    setStep(2);
  });

  const handleNextStep3 = step3Form.handleSubmit((vals) => {
    if (vals.college_name === OTHER_COLLEGE && (!vals.custom_college_name || vals.custom_college_name.trim().length < 2)) {
      step3Form.setError('custom_college_name', { message: 'Enter your college or institution name.' });
      return;
    }
    setStep(3);
  });

  const handleNextStep4 = () => {
    if (skills.length === 0) {
      pushToast({
        title: 'Add at least one skill',
        description: 'Add your technical or domain skills to continue.',
        variant: 'warning',
      });
      return;
    }
    setStep(4);
  };

  const resolvedRole =
    step2Form.getValues('preferred_job_role') === OTHER_ROLE
      ? (step2Form.getValues('custom_job_role') ?? '').trim()
      : step2Form.getValues('preferred_job_role');

  const resolvedCollege =
    step3Form.getValues('college_name') === OTHER_COLLEGE
      ? (step3Form.getValues('custom_college_name') ?? '').trim()
      : step3Form.getValues('college_name');

  const handleFinalSubmit = async () => {
    setSubmitError(null);
    setSubmitting(true);

    const s1 = step1Form.getValues();
    const s2 = step2Form.getValues();
    const s3 = step3Form.getValues();

    const signUpRes = await signUpApplicant({
      email: s1.email,
      password: s1.password,
      full_name: s2.full_name || s1.full_name,
      phone: s2.phone,
      current_location: s2.current_location,
      education_level: s3.education_level,
      degree: s3.degree,
      specialization: s3.specialization,
      college_name: resolvedCollege,
      bio: s2.bio,
      preferred_job_roles: resolvedRole ? [resolvedRole] : [],
    });

    if (!signUpRes.ok) {
      setSubmitting(false);
      setSubmitError(signUpRes.message);
      pushToast({ title: 'Registration Issue', description: signUpRes.message, variant: 'warning' });
      return;
    }

    // Case A: Email verification required -> session is null until verified.
    // Persist non-sensitive onboarding draft in sessionStorage (never passwords) so /applicant/onboarding finishes seamlessly after verification.
    if (signUpRes.requiresEmailConfirmation || !signUpRes.data?.session || !signUpRes.data?.user) {
      try {
        sessionStorage.setItem(
          `${DRAFT_KEY_PREFIX}${s1.email.toLowerCase()}`,
          JSON.stringify({
            profile: {
              full_name: s2.full_name,
              phone: s2.phone,
              current_location: s2.current_location,
              date_of_birth: s2.date_of_birth || null,
              bio: s2.bio,
              preferred_job_roles: resolvedRole ? [resolvedRole] : [],
              education_level: s3.education_level,
              degree: s3.degree,
              specialization: s3.specialization,
              college_name: resolvedCollege,
              graduation_year: s3.graduation_year ? Number(s3.graduation_year) : null,
              cgpa: s3.cgpa ? Number(s3.cgpa) : null,
            },
            skills: skills.map((sk) => ({
              skill_name: sk.skill_name,
              proficiency_level: sk.proficiency_level,
              years_of_experience: sk.years_of_experience,
            })),
            projects: projects.map((pr) => ({
              project_title: pr.project_title,
              project_description: pr.project_description,
              technologies: pr.technologies,
              project_url: pr.project_url ?? '',
              github_url: pr.github_url ?? '',
            })),
          })
        );
      } catch {
        // Ignore storage quota issues gracefully
      }

      setSubmitting(false);
      setVerificationState({
        email: s1.email,
        message: signUpRes.message,
      });
      pushToast({
        title: 'Verify Your Email',
        description: `Confirmation link sent to ${s1.email}.`,
        variant: 'success',
      });
      return;
    }

    // Case B: Immediate session returned -> save full profile, skills, projects, resume directly to PostgreSQL & Storage
    const userId = signUpRes.data.user.id;
    const bundleRes = await fetchApplicantBundle(userId);

    if (bundleRes.ok && bundleRes.data) {
      const applicantId = bundleRes.data.profile.id;

      await updateApplicantProfile(applicantId, {
        full_name: s2.full_name,
        phone: s2.phone,
        current_location: s2.current_location,
        date_of_birth: s2.date_of_birth?.trim() ? s2.date_of_birth : null,
        bio: s2.bio,
        preferred_job_roles: resolvedRole ? [resolvedRole] : [],
        education_level: s3.education_level,
        degree: s3.degree,
        specialization: s3.specialization,
        college_name: resolvedCollege,
        graduation_year: s3.graduation_year ? Number(s3.graduation_year) : null,
        cgpa: s3.cgpa?.trim() ? Number(s3.cgpa) : null,
      });

      for (const sk of skills) {
        await addApplicantSkill(applicantId, {
          skill_name: sk.skill_name,
          proficiency_level: sk.proficiency_level,
          years_of_experience: sk.years_of_experience,
        });
      }

      for (const pr of projects) {
        await addApplicantProject(applicantId, {
          project_title: pr.project_title,
          project_description: pr.project_description,
          technologies: pr.technologies,
          project_url: pr.project_url ?? '',
          github_url: pr.github_url ?? '',
        });
      }

      if (resumeFile) {
        await uploadAndSaveApplicantResume({
          userId,
          applicantId,
          file: resumeFile,
          existingResume: null,
        });
      }

      await markUserOnboardingCompleted(userId);
      await refreshAccount();
    }

    setSubmitting(false);
    pushToast({
      title: 'Welcome to MeritIQ!',
      description: 'Your applicant profile has been saved.',
      variant: 'success',
    });
    navigate('/applicant/dashboard');
  };

  if (verificationState) {
    return (
      <AuthShell
        badge="Check Your Inbox"
        title="Verify Your Email"
        subtitle="Confirm your email to access your dashboard."
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:bg-[#A8FFCB]/15 dark:text-[#A8FFCB]">
            <MailCheck className="h-8 w-8" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-main">{verificationState.message}</p>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              Sent to <span className="font-mono text-text-main">{verificationState.email}</span>.
              Open the link in your inbox, then sign in.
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
                const r = await resendVerificationEmail(verificationState.email);
                setResending(false);
                pushToast({
                  title: r.ok ? 'Verification Email Resent' : 'Could Not Resend',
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
      badge="Applicant Sign Up"
      title="Create Applicant Account"
      subtitle="Build your skill-first profile. Personal details stay masked during screening."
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
            key="step-0"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleQuickApplicantSignup}
            className="space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-text-main">
                Step 1 — Account Information
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-3 py-1 font-mono text-[11px] font-semibold text-sky-700 dark:text-[#00D4FF]">
                Account Type: Applicant
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label="Full Name"
                type="text"
                placeholder="e.g., Ananya Sharma"
                error={step1Form.formState.errors.full_name?.message}
                {...step1Form.register('full_name')}
              />

              <FormInput
                label="Email Address"
                type="email"
                placeholder="you@example.com"
                error={step1Form.formState.errors.email?.message}
                {...step1Form.register('email')}
              />
            </div>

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
                {/* Password Strength Meter */}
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
                placeholder="Re-enter your password"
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
                  <p className="font-semibold">Unable to Create Account</p>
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
                  onClick={() => void handleNextStep1()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main transition hover:border-[#00D4FF]/50 disabled:opacity-55"
                >
                  <span>Add Full Profile First</span>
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
                      <span>Create Applicant Account</span>
                    </>
                  )}
                </MagneticButton>
              </div>
            </div>
          </motion.form>
        )}

        {step === 1 && (
          <motion.form
            key="step-1"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleNextStep2}
            className="space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-text-main">
              Step 2 — Personal Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label="Full Name"
                placeholder="e.g., Ananya Sharma"
                error={step2Form.formState.errors.full_name?.message}
                {...step2Form.register('full_name')}
              />
              <FormInput
                label="Phone Number"
                type="tel"
                placeholder="+91 98765 43210"
                error={step2Form.formState.errors.phone?.message}
                {...step2Form.register('phone')}
              />
              <FormInput
                label="Current City"
                placeholder="e.g., Bengaluru, Mumbai, Pune"
                error={step2Form.formState.errors.current_location?.message}
                {...step2Form.register('current_location')}
              />
              <FormInput
                label="Date of Birth (Optional)"
                type="date"
                error={step2Form.formState.errors.date_of_birth?.message}
                {...step2Form.register('date_of_birth')}
              />
            </div>

            <div>
              <FormSelect
                label="Preferred Job Role"
                error={step2Form.formState.errors.preferred_job_role?.message}
                {...step2Form.register('preferred_job_role')}
              >
                <option value="">Select preferred role</option>
                {JOB_ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </FormSelect>

              {selectedRole === OTHER_ROLE && (
                <div className="mt-2.5">
                  <FormInput
                    label="Specify Job Role"
                    placeholder="Enter your target role"
                    error={step2Form.formState.errors.custom_job_role?.message}
                    {...step2Form.register('custom_job_role')}
                  />
                </div>
              )}
            </div>

            <FormTextarea
              label="Short Bio"
              rows={3}
              placeholder="Tell teams what kind of problems you enjoy solving and what you have built..."
              error={step2Form.formState.errors.bio?.message}
              {...step2Form.register('bio')}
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
            key="step-2"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleNextStep3}
            className="space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-text-main">
              Step 3 — Education
            </h2>
            <p className="text-xs text-text-muted">
              College name stays hidden from companies during blind screening.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormSelect
                label="Education Level"
                error={step3Form.formState.errors.education_level?.message}
                {...step3Form.register('education_level')}
              >
                <option value="">Select education level</option>
                {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </FormSelect>

              <FormInput
                label="Degree / Program"
                placeholder="e.g., B.Tech, B.Sc., Self-Taught Track"
                error={step3Form.formState.errors.degree?.message}
                {...step3Form.register('degree')}
              />

              <FormInput
                label="Specialization"
                placeholder="e.g., Computer Science, Data Analytics"
                error={step3Form.formState.errors.specialization?.message}
                {...step3Form.register('specialization')}
              />

              <div>
                <FormSelect
                  label="College / Institution Name"
                  hint="(Blind-protected)"
                  error={step3Form.formState.errors.college_name?.message}
                  {...step3Form.register('college_name')}
                >
                  <option value="">Select college / institution</option>
                  {COLLEGE_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </FormSelect>
                {selectedCollege === OTHER_COLLEGE && (
                  <div className="mt-2.5">
                    <FormInput
                      label="Enter College / Institution"
                      placeholder="Enter your college or institution name"
                      error={step3Form.formState.errors.custom_college_name?.message}
                      {...step3Form.register('custom_college_name')}
                    />
                  </div>
                )}
              </div>

              <FormInput
                label="Graduation Year"
                type="number"
                placeholder="2026"
                error={step3Form.formState.errors.graduation_year?.message}
                {...step3Form.register('graduation_year')}
              />

              <FormInput
                label="CGPA (Optional)"
                type="number"
                step="0.01"
                placeholder="Optional (0–10)"
                error={step3Form.formState.errors.cgpa?.message}
                {...step3Form.register('cgpa')}
              />
            </div>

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
            key="step-3"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">Step 4 — Skills</h2>
              <p className="mt-1 text-xs text-text-muted">
                Add your key technical and domain skills.
              </p>
            </div>

            <SkillManager mode="draft" skills={skills} onSkillsChange={setSkills} />

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton type="button" variant="primary" onClick={handleNextStep4}>
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="step-4"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">Step 5 — Projects</h2>
              <p className="mt-1 text-xs text-text-muted">
                Optional—you can add projects later from your dashboard.
              </p>
            </div>

            <ProjectManager mode="draft" projects={projects} onProjectsChange={setProjects} />

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton type="button" variant="primary" onClick={() => setStep(5)}>
                <span>{projects.length === 0 ? 'Skip for Now' : 'Continue'}</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </motion.div>
        )}

        {step === 5 && (
          <motion.div
            key="step-5"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">
                Step 6 — Resume Upload
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                Optional PDF or DOCX resume. Stored privately.
              </p>
            </div>

            <ResumeUploader
              mode="draft"
              resume={null}
              draftFile={resumeFile}
              onDraftFileChange={setResumeFile}
            />

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <MagneticButton type="button" variant="primary" onClick={() => setStep(6)}>
                <span>Review Summary</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </motion.div>
        )}

        {step === 6 && (
          <motion.div
            key="step-6"
            initial={reducedMotion ? undefined : { opacity: 0, x: 12 }}
            animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">
                Review Summary
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                Check your details before creating your account.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-sky-600 dark:text-[#00D4FF]">Account &amp; Personal</p>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="mt-2 text-sm font-bold text-text-main">
                  {step2Form.getValues('full_name')}
                </p>
                <p className="text-xs text-text-muted">{step1Form.getValues('email')}</p>
                <p className="mt-1 text-xs text-text-soft">
                  {step2Form.getValues('current_location')} • {resolvedRole}
                </p>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-sky-600 dark:text-[#00D4FF]">Education</p>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="mt-2 text-sm font-bold text-text-main">
                  {step3Form.getValues('degree')} ({step3Form.getValues('education_level')})
                </p>
                <p className="text-xs text-text-soft">{step3Form.getValues('specialization')}</p>
                <p className="mt-1 text-xs text-text-muted">
                  {resolvedCollege} • Class of {step3Form.getValues('graduation_year')}
                </p>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-sky-600 dark:text-[#00D4FF]">
                    Skills ({skills.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {skills.map((sk) => (
                    <span
                      key={sk.id}
                      className="rounded-lg bg-[#7C5CFF]/15 px-2 py-0.5 text-[11px] font-medium text-text-main"
                    >
                      {sk.skill_name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-sky-600 dark:text-[#00D4FF]">
                    Projects &amp; Resume
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="mt-2 text-xs text-text-soft">
                  {projects.length} project{projects.length === 1 ? '' : 's'} attached
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  Resume: {resumeFile ? resumeFile.name : 'Not uploaded yet (can add in dashboard)'}
                </p>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200"
              >
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                <div>
                  <p className="font-semibold">Unable to Create Applicant Account</p>
                  <p className="mt-1">{submitError}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(5)}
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
                    <span>Creating Applicant Account...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Submit &amp; Create Account</span>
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
