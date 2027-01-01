import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Edit3, Loader2, Plus, Save, User, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BitmojiCreator } from '@/components/applicant/BitmojiCreator';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { useToast } from '@/components/ui/ToastProvider';
import { COLLEGE_OPTIONS, JOB_ROLE_OPTIONS } from '@/data/demoData';
import { EDUCATION_LEVEL_OPTIONS, EXPERIENCE_LEVEL_OPTIONS } from '@/data/options';
import { applicantProfileEditSchema } from '@/schemas/applicantSchema';
import { updateApplicantProfile } from '@/services/applicantService';
import type { ApplicantProfile } from '@/types/applicant';
import { handlePhoneInputChange, normalizeStoredPhone } from '@/utils/phone';

type ProfileFormValues = z.infer<typeof applicantProfileEditSchema>;

interface ApplicantProfileFormProps {
  profile: ApplicantProfile;
  onUpdated: (updated: ApplicantProfile) => void;
}

export const ApplicantProfileForm: React.FC<ApplicantProfileFormProps> = ({
  profile,
  onUpdated,
}) => {
  const { pushToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [roleSelect, setRoleSelect] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(applicantProfileEditSchema),
    defaultValues: {
      full_name: profile.full_name,
      phone: normalizeStoredPhone(profile.phone),
      current_location: profile.current_location,
      date_of_birth: profile.date_of_birth ?? '',
      bio: profile.bio,
      education_level: profile.education_level,
      degree: profile.degree,
      specialization: profile.specialization,
      college_name: profile.college_name,
      graduation_year: profile.graduation_year ? String(profile.graduation_year) : '',
      cgpa: profile.cgpa !== null && profile.cgpa !== undefined ? String(profile.cgpa) : '',
      experience_level: profile.experience_level ?? '',
      avatar_url: profile.avatar_url ?? '',
      preferred_job_roles: profile.preferred_job_roles ?? [],
    },
  });

  useEffect(() => {
    reset({
      full_name: profile.full_name,
      phone: normalizeStoredPhone(profile.phone),
      current_location: profile.current_location,
      date_of_birth: profile.date_of_birth ?? '',
      bio: profile.bio,
      education_level: profile.education_level,
      degree: profile.degree,
      specialization: profile.specialization,
      college_name: profile.college_name,
      graduation_year: profile.graduation_year ? String(profile.graduation_year) : '',
      cgpa: profile.cgpa !== null && profile.cgpa !== undefined ? String(profile.cgpa) : '',
      experience_level: profile.experience_level ?? '',
      avatar_url: profile.avatar_url ?? '',
      preferred_job_roles: profile.preferred_job_roles ?? [],
    });
  }, [profile, reset]);

  const preferredRoles = watch('preferred_job_roles');
  const watchedAvatarUrl = watch('avatar_url');

  const addPreferredRole = (roleName: string) => {
    const cleaned = roleName.trim();
    if (!cleaned || cleaned === 'Other (Specify Role)') return;
    if (!preferredRoles.includes(cleaned)) {
      setValue('preferred_job_roles', [...preferredRoles, cleaned], { shouldValidate: true });
    }
    setRoleSelect('');
  };

  const removePreferredRole = (roleName: string) => {
    setValue(
      'preferred_job_roles',
      preferredRoles.filter((r) => r !== roleName),
      { shouldValidate: true }
    );
  };

  const handleCancel = () => {
    reset();
    setEditing(false);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    const res = await updateApplicantProfile(profile.id, {
      full_name: values.full_name,
      phone: values.phone,
      current_location: values.current_location,
      date_of_birth: values.date_of_birth?.trim() ? values.date_of_birth : null,
      bio: values.bio,
      education_level: values.education_level,
      degree: values.degree,
      specialization: values.specialization,
      college_name: values.college_name,
      graduation_year: values.graduation_year?.trim() ? Number(values.graduation_year) : null,
      cgpa: values.cgpa?.trim() ? Number(values.cgpa) : null,
      experience_level: values.experience_level ?? '',
      avatar_url: values.avatar_url ?? '',
      preferred_job_roles: values.preferred_job_roles,
    });

    if (res.ok && res.data) {
      onUpdated(res.data);
      setEditing(false);
      pushToast({
        title: 'Profile Saved',
        description: 'Your personal and education details have been saved.',
        variant: 'success',
      });
    } else {
      pushToast({
        title: 'Could Not Save Profile',
        description: res.message,
        variant: 'warning',
      });
    }
  };

  if (!editing) {
    return (
      <div className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle/10 pb-4">
          <div className="flex items-center gap-3.5">
            <ProfileAvatar
              src={profile.avatar_url}
              alt={profile.full_name || 'Applicant Bitmoji'}
              fallbackIcon={User}
              className="h-12 w-12 rounded-full"
              iconClassName="h-5 w-5"
            />
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">My Profile</h2>
              <p className="mt-1 text-xs text-text-muted">
                Personal details stay hidden during blind screening; customize your Bitmoji in Edit.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-lime-600/40 bg-lime-500/10 px-4 py-2 text-xs font-semibold text-lime-800 transition hover:bg-lime-500/20 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E] dark:hover:bg-[#C8FF2E]/20"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Profile &amp; Bitmoji</span>
          </button>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-text-muted">Full Name</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.full_name || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Phone Number</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.phone || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Current City</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.current_location || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Date of Birth</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.date_of_birth || 'Optional — not provided'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Education &amp; Degree</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.education_level ? `${profile.education_level} • ${profile.degree}` : 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Specialization</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.specialization || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">College / Institution (Blind Protected)</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.college_name || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Graduation Year &amp; CGPA</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.graduation_year || '—'}
              {profile.cgpa !== null && profile.cgpa !== undefined ? ` • CGPA ${profile.cgpa}` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Experience Level</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {profile.experience_level || 'Not specified yet'}
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-line-subtle/10 pt-5">
          <p className="text-xs text-text-muted">Preferred Job Roles</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {profile.preferred_job_roles?.length ? (
              profile.preferred_job_roles.map((r) => (
                <span
                  key={r}
                  className="inline-flex items-center gap-1 rounded-xl border border-lime-600/35 bg-lime-500/10 px-3 py-1 text-xs font-medium text-text-main dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-[#A8FFCB]" />
                  {r}
                </span>
              ))
            ) : (
              <span className="text-xs text-text-muted">No preferred roles selected yet</span>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-line-subtle/10 pt-5">
          <p className="text-xs text-text-muted">Short Bio</p>
          <p className="mt-1.5 text-sm leading-relaxed text-text-soft">
            {profile.bio || 'Add a short summary of what you enjoy building and solving.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="glass-panel gradient-border-box space-y-5 rounded-3xl p-6 shadow-glass"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle/10 pb-4">
        <h2 className="font-display text-xl font-bold text-text-main">Edit Profile</h2>
        <button
          type="button"
          onClick={handleCancel}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-main"
        >
          <X className="h-3.5 w-3.5" />
          <span>Cancel</span>
        </button>
      </div>

      <BitmojiCreator
        value={watchedAvatarUrl}
        onChange={(nextUrl) =>
          setValue('avatar_url', nextUrl, { shouldValidate: true, shouldDirty: true })
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          label="Full Name"
          error={errors.full_name?.message}
          {...register('full_name')}
        />
        <FormInput
          label="Phone Number"
          hint="(10 digits)"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          pattern="[0-9]{10}"
          placeholder="10-digit mobile number"
          error={errors.phone?.message}
          {...register('phone', { onChange: handlePhoneInputChange })}
        />
        <FormInput
          label="Current City"
          error={errors.current_location?.message}
          {...register('current_location')}
        />
        <FormInput
          label="Date of Birth (Optional)"
          type="date"
          error={errors.date_of_birth?.message}
          {...register('date_of_birth')}
        />
      </div>

      <FormTextarea
        label="Short Bio"
        rows={3}
        error={errors.bio?.message}
        {...register('bio')}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormSelect
          label="Education Level"
          error={errors.education_level?.message}
          {...register('education_level')}
        >
          <option value="">Select level</option>
          {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </FormSelect>

        <FormInput label="Degree" error={errors.degree?.message} {...register('degree')} />
        <FormInput
          label="Specialization"
          error={errors.specialization?.message}
          {...register('specialization')}
        />

        <div>
          <FormInput
            label="College / Institution"
            hint="(Hidden in blind review)"
            list="college-suggestions-list"
            error={errors.college_name?.message}
            {...register('college_name')}
          />
          <datalist id="college-suggestions-list">
            {COLLEGE_OPTIONS.filter((c) => c !== 'Other (Enter Manually)').map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>

        <FormInput
          label="Graduation Year"
          type="number"
          placeholder="2026"
          error={errors.graduation_year?.message}
          {...register('graduation_year')}
        />
        <FormInput
          label="CGPA (Optional)"
          type="number"
          step="0.01"
          placeholder="e.g., 8.4"
          error={errors.cgpa?.message}
          {...register('cgpa')}
        />
        <FormSelect
          label="Experience Level"
          error={errors.experience_level?.message}
          {...register('experience_level')}
        >
          <option value="">Select experience level</option>
          {EXPERIENCE_LEVEL_OPTIONS.map((exp) => (
            <option key={exp} value={exp}>
              {exp}
            </option>
          ))}
        </FormSelect>
      </div>

      <div>
        <label className="block text-xs font-semibold text-text-soft">Preferred Job Roles</label>
        <div className="mt-1.5 flex gap-2">
          <select
            value={roleSelect}
            onChange={(e) => addPreferredRole(e.target.value)}
            className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-sm text-text-main focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
          >
            <option value="">Add a preferred job role...</option>
            {JOB_ROLE_OPTIONS.filter((r) => r !== 'Other (Specify Role)').map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => addPreferredRole(roleSelect)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-lime-600/40 bg-lime-500/15 px-3 py-2 text-xs font-semibold text-lime-800 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {preferredRoles.map((r) => (
            <span
              key={r}
              className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 bg-lime-500/12 px-3 py-1 text-xs font-medium text-text-main dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/12"
            >
              {r}
              <button
                type="button"
                onClick={() => removePreferredRole(r)}
                aria-label={`Remove ${r}`}
                className="text-text-muted hover:text-text-main"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        {errors.preferred_job_roles && (
          <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">
            {errors.preferred_job_roles.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line-subtle/10 pt-4">
        <button
          type="button"
          onClick={handleCancel}
          className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-muted hover:text-text-main"
        >
          Cancel
        </button>
        <MagneticButton type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Save Changes</span>
            </>
          )}
        </MagneticButton>
      </div>
    </form>
  );
};
