import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AuthLoading } from '@/components/auth/AuthLoading';
import { BitmojiCreator } from '@/components/applicant/BitmojiCreator';
import { ProjectManager } from '@/components/applicant/ProjectManager';
import { ResumeUploader } from '@/components/applicant/ResumeUploader';
import { SkillManager } from '@/components/applicant/SkillManager';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { FormProgress } from '@/components/forms/FormProgress';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/components/ui/ToastProvider';
import { COLLEGE_OPTIONS, JOB_ROLE_OPTIONS } from '@/data/demoData';
import { EDUCATION_LEVEL_OPTIONS } from '@/data/options';
import { AuthShell } from '@/features/auth/AuthShell';
import { useApplicantProfile } from '@/hooks/useApplicantProfile';
import { useAuth } from '@/hooks/useAuth';
import { applicantStep2Schema, applicantStep3Schema } from '@/schemas/applicantSchema';
import {
  addApplicantProject,
  addApplicantSkill,
  syncApplicantCompletion,
  updateApplicantProfile,
} from '@/services/applicantService';
import { markUserOnboardingCompleted } from '@/services/authService';
import type { ApplicantProject, ApplicantResume, ApplicantSkill } from '@/types/applicant';
import { handlePhoneInputChange, normalizeStoredPhone } from '@/utils/phone';
import {
  clearApplicantRegistrationDraft,
  loadApplicantRegistrationDraft,
} from '@/utils/registrationDraft';

const STEPS = ['Personal Info', 'Education', 'Skills', 'Projects & Resume'];
const OTHER_COLLEGE = 'Other (Enter Manually)';
const OTHER_ROLE = 'Other (Specify Role)';

type Step2Values = z.infer<typeof applicantStep2Schema>;
type Step3Values = z.infer<typeof applicantStep3Schema>;

export const ApplicantOnboarding: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { authUser, refreshAccount } = useAuth();
  const { bundle, loading, error, reload } = useApplicantProfile();

  const [step, setStep] = useState(0);
  const [skills, setSkills] = useState<ApplicantSkill[]>([]);
  const [projects, setProjects] = useState<ApplicantProject[]>([]);
  const [resume, setResume] = useState<ApplicantResume | null>(null);
  const [draftApplied, setDraftApplied] = useState(false);
  const [savingFinal, setSavingFinal] = useState(false);

  const personalForm = useForm<Step2Values>({
    resolver: zodResolver(applicantStep2Schema),
    defaultValues: {
      full_name: '',
      phone: '',
      current_location: '',
      date_of_birth: '',
      bio: '',
      preferred_job_role: '',
      custom_job_role: '',
      avatar_url: '',
    },
  });

  const eduForm = useForm<Step3Values>({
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

  // Hydrate from saved PostgreSQL bundle + any temporary registration draft
  useEffect(() => {
    if (!bundle || draftApplied) return;

    const p = bundle.profile;
    const draft = authUser?.email ? loadApplicantRegistrationDraft(authUser.email) : null;

    const dp = draft?.profile ?? {};
    const savedRole =
      (Array.isArray(dp.preferred_job_roles) ? (dp.preferred_job_roles[0] as string) : undefined) ??
      p.preferred_job_roles?.[0] ??
      '';
    const isStandardRole = JOB_ROLE_OPTIONS.includes(savedRole);

    const savedCollege = (dp.college_name as string) || p.college_name || '';
    const isStandardCollege = COLLEGE_OPTIONS.includes(savedCollege);

    personalForm.reset({
      full_name: (dp.full_name as string) || p.full_name || '',
      phone: normalizeStoredPhone((dp.phone as string) || p.phone),
      current_location: (dp.current_location as string) || p.current_location || '',
      date_of_birth: (dp.date_of_birth as string) || p.date_of_birth || '',
      bio: (dp.bio as string) || p.bio || '',
      preferred_job_role: savedRole ? (isStandardRole ? savedRole : OTHER_ROLE) : '',
      custom_job_role: savedRole && !isStandardRole ? savedRole : '',
      avatar_url: (dp.avatar_url as string) || p.avatar_url || '',
    });

    eduForm.reset({
      education_level: (dp.education_level as string) || p.education_level || '',
      degree: (dp.degree as string) || p.degree || '',
      specialization: (dp.specialization as string) || p.specialization || '',
      college_name: savedCollege ? (isStandardCollege ? savedCollege : OTHER_COLLEGE) : '',
      custom_college_name: savedCollege && !isStandardCollege ? savedCollege : '',
      graduation_year:
        dp.graduation_year !== undefined && dp.graduation_year !== null
          ? String(dp.graduation_year)
          : p.graduation_year
            ? String(p.graduation_year)
            : '',
      cgpa:
        dp.cgpa !== undefined && dp.cgpa !== null
          ? String(dp.cgpa)
          : p.cgpa !== null && p.cgpa !== undefined
            ? String(p.cgpa)
            : '',
    });

    setSkills(bundle.skills);
    setProjects(bundle.projects);
    setResume(bundle.resume);

    // Sync any draft skills/projects created pre-verification into PostgreSQL now that session is active
    const syncDraftCollections = async () => {
      if (bundle.skills.length === 0 && draft?.skills?.length) {
        const created: ApplicantSkill[] = [];
        for (const s of draft.skills) {
          const r = await addApplicantSkill(p.id, s);
          if (r.ok && r.data) created.push(r.data);
        }
        if (created.length > 0) setSkills(created);
      }

      if (bundle.projects.length === 0 && draft?.projects?.length) {
        const createdProj: ApplicantProject[] = [];
        for (const pr of draft.projects) {
          const r = await addApplicantProject(p.id, pr);
          if (r.ok && r.data) createdProj.push(r.data);
        }
        if (createdProj.length > 0) setProjects(createdProj);
      }
    };

    void syncDraftCollections();
    setDraftApplied(true);
  }, [bundle, draftApplied, authUser, personalForm, eduForm]);

  if (loading) {
    return <AuthLoading message="Loading your onboarding workspace..." />;
  }

  if (error || !bundle) {
    return (
      <AuthShell
        badge="Applicant Onboarding"
        title="Unable to Load Profile"
        subtitle={error ?? 'Could not initialize your applicant record.'}
      >
        <div className="text-center">
          <MagneticButton variant="primary" onClick={() => void reload()}>
            Retry
          </MagneticButton>
        </div>
      </AuthShell>
    );
  }

  const applicantId = bundle.profile.id;
  const selectedRole = personalForm.watch('preferred_job_role');
  const selectedCollege = eduForm.watch('college_name');

  const handleSavePersonal = personalForm.handleSubmit(async (vals) => {
    if (vals.preferred_job_role === OTHER_ROLE && (!vals.custom_job_role || vals.custom_job_role.trim().length < 2)) {
      personalForm.setError('custom_job_role', { message: 'Specify your preferred job role.' });
      return;
    }

    const roleValue =
      vals.preferred_job_role === OTHER_ROLE
        ? (vals.custom_job_role ?? '').trim()
        : vals.preferred_job_role;

    const res = await updateApplicantProfile(applicantId, {
      full_name: vals.full_name,
      phone: vals.phone,
      current_location: vals.current_location,
      date_of_birth: vals.date_of_birth?.trim() ? vals.date_of_birth : null,
      bio: vals.bio,
      preferred_job_roles: [roleValue],
      avatar_url: vals.avatar_url ?? '',
    });

    if (!res.ok) {
      pushToast({ title: 'Save Failed', description: res.message, variant: 'warning' });
      return;
    }
    setStep(1);
  });

  const handleSaveEducation = eduForm.handleSubmit(async (vals) => {
    if (vals.college_name === OTHER_COLLEGE && (!vals.custom_college_name || vals.custom_college_name.trim().length < 2)) {
      eduForm.setError('custom_college_name', { message: 'Enter your college or institution name.' });
      return;
    }

    const collegeValue =
      vals.college_name === OTHER_COLLEGE
        ? (vals.custom_college_name ?? '').trim()
        : vals.college_name;

    const res = await updateApplicantProfile(applicantId, {
      education_level: vals.education_level,
      degree: vals.degree,
      specialization: vals.specialization,
      college_name: collegeValue,
      graduation_year: vals.graduation_year ? Number(vals.graduation_year) : null,
      cgpa: vals.cgpa?.trim() ? Number(vals.cgpa) : null,
    });

    if (!res.ok) {
      pushToast({ title: 'Save Failed', description: res.message, variant: 'warning' });
      return;
    }
    setStep(2);
  });

  const handleFinishOnboarding = async () => {
    if (!authUser) return;
    setSavingFinal(true);
    await syncApplicantCompletion(applicantId);
    const res = await markUserOnboardingCompleted(authUser.id);
    if (authUser.email) {
      clearApplicantRegistrationDraft(authUser.email);
    }
    await refreshAccount();
    setSavingFinal(false);

    if (res.ok) {
      pushToast({
        title: 'Onboarding Complete!',
        description: 'Your MeritIQ Applicant Dashboard is ready.',
        variant: 'success',
      });
      navigate('/applicant/dashboard', { replace: true });
    } else {
      pushToast({ title: 'Could Not Finish', description: res.message, variant: 'warning' });
    }
  };

  return (
    <AuthShell
      badge="Onboarding"
      title="Complete Your Profile"
      subtitle="Add your details, skills, and optional resume to enter your dashboard."
      maxWidthClass="max-w-4xl"
    >
      <FormProgress
        steps={STEPS}
        currentStep={step}
        onStepClick={(idx) => {
          if (idx < step) setStep(idx);
        }}
      />

      {step === 0 && (
        <form onSubmit={handleSavePersonal} className="space-y-5">
          <BitmojiCreator
            value={personalForm.watch('avatar_url')}
            onChange={(nextUrl) =>
              personalForm.setValue('avatar_url', nextUrl, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              label="Full Name"
              error={personalForm.formState.errors.full_name?.message}
              {...personalForm.register('full_name')}
            />
            <FormInput
              label="Phone Number"
              hint="(10 digits)"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="[0-9]{10}"
              placeholder="10-digit mobile number"
              error={personalForm.formState.errors.phone?.message}
              {...personalForm.register('phone', { onChange: handlePhoneInputChange })}
            />
            <FormInput
              label="Current City"
              error={personalForm.formState.errors.current_location?.message}
              {...personalForm.register('current_location')}
            />
            <FormInput
              label="Date of Birth (Optional)"
              type="date"
              error={personalForm.formState.errors.date_of_birth?.message}
              {...personalForm.register('date_of_birth')}
            />
          </div>

          <FormSelect
            label="Preferred Job Role"
            error={personalForm.formState.errors.preferred_job_role?.message}
            {...personalForm.register('preferred_job_role')}
          >
            <option value="">Select preferred role</option>
            {JOB_ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </FormSelect>

          {selectedRole === OTHER_ROLE && (
            <FormInput
              label="Specify Job Role"
              error={personalForm.formState.errors.custom_job_role?.message}
              {...personalForm.register('custom_job_role')}
            />
          )}

          <FormTextarea
            label="Short Bio"
            rows={3}
            error={personalForm.formState.errors.bio?.message}
            {...personalForm.register('bio')}
          />

          <div className="flex justify-end">
            <MagneticButton
              type="submit"
              variant="primary"
              disabled={personalForm.formState.isSubmitting}
            >
              {personalForm.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Save &amp; Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </MagneticButton>
          </div>
        </form>
      )}

      {step === 1 && (
        <form onSubmit={handleSaveEducation} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              label="Education Level"
              error={eduForm.formState.errors.education_level?.message}
              {...eduForm.register('education_level')}
            >
              <option value="">Select education level</option>
              {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </FormSelect>

            <FormInput
              label="Degree"
              error={eduForm.formState.errors.degree?.message}
              {...eduForm.register('degree')}
            />

            <FormInput
              label="Specialization"
              error={eduForm.formState.errors.specialization?.message}
              {...eduForm.register('specialization')}
            />

            <div>
              <FormSelect
                label="College / Institution"
                hint="(Blind-protected)"
                error={eduForm.formState.errors.college_name?.message}
                {...eduForm.register('college_name')}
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
                    error={eduForm.formState.errors.custom_college_name?.message}
                    {...eduForm.register('custom_college_name')}
                  />
                </div>
              )}
            </div>

            <FormInput
              label="Graduation Year"
              type="number"
              error={eduForm.formState.errors.graduation_year?.message}
              {...eduForm.register('graduation_year')}
            />

            <FormInput
              label="CGPA (Optional)"
              type="number"
              step="0.01"
              error={eduForm.formState.errors.cgpa?.message}
              {...eduForm.register('cgpa')}
            />
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <MagneticButton type="submit" variant="primary" disabled={eduForm.formState.isSubmitting}>
              {eduForm.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Save &amp; Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </MagneticButton>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <SkillManager
            mode="persisted"
            applicantId={applicantId}
            skills={skills}
            onSkillsChange={setSkills}
          />
          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <MagneticButton type="button" variant="primary" onClick={() => setStep(3)}>
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-8">
          <div>
            <h2 className="mb-3 font-display text-lg font-bold text-text-main">
              Projects (Optional)
            </h2>
            <ProjectManager
              mode="persisted"
              applicantId={applicantId}
              projects={projects}
              onProjectsChange={setProjects}
            />
          </div>

          <div className="border-t border-line-subtle/10 pt-6">
            <h2 className="mb-3 font-display text-lg font-bold text-text-main">
              Private Resume Upload (Optional)
            </h2>
            <ResumeUploader
              mode="persisted"
              userId={authUser?.id}
              applicantId={applicantId}
              resume={resume}
              onResumeChange={setResume}
            />
          </div>

          <div className="flex justify-between border-t border-line-subtle/10 pt-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <MagneticButton
              type="button"
              variant="primary"
              size="lg"
              disabled={savingFinal}
              onClick={() => void handleFinishOnboarding()}
            >
              {savingFinal ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Finalizing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Enter Applicant Dashboard</span>
                </>
              )}
            </MagneticButton>
          </div>
        </div>
      )}
    </AuthShell>
  );
};
