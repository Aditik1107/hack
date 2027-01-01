import React, { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Globe, Image as ImageIcon, Loader2, Save, Trash2, Upload, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { useToast } from '@/components/ui/ToastProvider';
import { COMPANY_SIZE_OPTIONS, INDUSTRY_OPTIONS } from '@/data/options';
import { companyProfileEditSchema } from '@/schemas/companySchema';
import { updateCompanyProfile } from '@/services/companyService';
import { uploadCompanyLogoImage } from '@/services/storageService';
import type { CompanyProfile } from '@/types/company';
import { handlePhoneInputChange, normalizeStoredPhone } from '@/utils/phone';

type CompanyFormValues = z.infer<typeof companyProfileEditSchema>;

interface CompanyProfileFormProps {
  company: CompanyProfile;
  onUpdated: (updated: CompanyProfile) => void;
}

export const CompanyProfileForm: React.FC<CompanyProfileFormProps> = ({
  company,
  onUpdated,
}) => {
  const { pushToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CompanyFormValues>({
    resolver: zodResolver(companyProfileEditSchema),
    defaultValues: {
      company_name: company.company_name,
      industry: company.industry,
      company_website: company.company_website,
      company_size: company.company_size,
      location: company.location ?? '',
      logo_url: company.logo_url ?? '',
      company_description: company.company_description,
      recruiter_name: company.recruiter_name,
      recruiter_designation: company.recruiter_designation,
      contact_number: normalizeStoredPhone(company.contact_number),
    },
  });

  const watchedLogoUrl = watch('logo_url');

  useEffect(() => {
    reset({
      company_name: company.company_name,
      industry: company.industry,
      company_website: company.company_website,
      company_size: company.company_size,
      location: company.location ?? '',
      logo_url: company.logo_url ?? '',
      company_description: company.company_description,
      recruiter_name: company.recruiter_name,
      recruiter_designation: company.recruiter_designation,
      contact_number: normalizeStoredPhone(company.contact_number),
    });
  }, [company, reset]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingLogo(true);
    const res = await uploadCompanyLogoImage({ userId: company.user_id, file });
    setUploadingLogo(false);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Logo Upload Failed', description: res.message, variant: 'warning' });
      return;
    }

    setValue('logo_url', res.data.logoUrl, { shouldValidate: true, shouldDirty: true });
    pushToast({
      title: 'Logo Ready',
      description: 'Click Save Changes to apply this logo across your company dashboard.',
      variant: 'success',
    });
  };

  const onSubmit = async (values: CompanyFormValues) => {
    const res = await updateCompanyProfile(company.id, values);
    if (res.ok && res.data) {
      onUpdated(res.data);
      setEditing(false);
      pushToast({
        title: 'Company Profile Saved',
        description: 'Organization and recruiter details updated.',
        variant: 'success',
      });
    } else {
      pushToast({ title: 'Save Failed', description: res.message, variant: 'warning' });
    }
  };

  if (!editing) {
    const activeLogo = (company.logo_url || '').trim();
    return (
      <div className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle/10 pb-4">
          <div className="flex items-center gap-3.5">
            <ProfileAvatar
              src={activeLogo}
              alt={company.company_name || 'Company logo'}
              className="h-12 w-12 rounded-2xl"
              iconClassName="h-5 w-5"
            />
            <div>
              <h2 className="font-display text-xl font-bold text-text-main">Company Profile</h2>
              <p className="mt-1 text-xs text-text-muted">
                Keep company details, logo, and recruiter contact up to date.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-lime-600/40 bg-lime-500/10 px-4 py-2 text-xs font-semibold text-lime-800 transition hover:bg-lime-500/20 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E] dark:hover:bg-[#C8FF2E]/20"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Company Profile</span>
          </button>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-text-muted">Company Name</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.company_name || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Company Logo</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {activeLogo
                ? activeLogo.startsWith('data:image/')
                  ? 'Uploaded logo image active (shown as profile icon)'
                  : activeLogo
                : 'Default icon (upload logo image or add URL in Edit)'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Official Email</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.official_email || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Industry</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.industry || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Company Size</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.company_size || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Company Website</p>
            {company.company_website ? (
              <a
                href={company.company_website}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{company.company_website}</span>
              </a>
            ) : (
              <p className="mt-1 text-sm text-text-muted">Not added yet</p>
            )}
          </div>
          <div>
            <p className="text-xs text-text-muted">Primary Recruiter</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.recruiter_name || 'Not added yet'}
              {company.recruiter_designation ? ` • ${company.recruiter_designation}` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Contact Number</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.contact_number || 'Not added yet'}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Headquarters / Location</p>
            <p className="mt-1 text-sm font-semibold text-text-main">
              {company.location || 'Not added yet'}
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-line-subtle/10 pt-5">
          <p className="text-xs text-text-muted">Company Description</p>
          <p className="mt-1.5 text-sm leading-relaxed text-text-soft">
            {company.company_description ||
              'Add a clear description of your engineering culture, domain, and mission.'}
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
        <h2 className="font-display text-xl font-bold text-text-main">Edit Company Profile</h2>
        <button
          type="button"
          onClick={() => {
            reset();
            setEditing(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-main"
        >
          <X className="h-3.5 w-3.5" />
          <span>Cancel</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          label="Company Name"
          error={errors.company_name?.message}
          {...register('company_name')}
        />
        <FormSelect label="Industry" error={errors.industry?.message} {...register('industry')}>
          <option value="">Select industry</option>
          {INDUSTRY_OPTIONS.map((ind) => (
            <option key={ind} value={ind}>
              {ind}
            </option>
          ))}
        </FormSelect>

        <FormInput
          label="Company Website"
          placeholder="https://company.com"
          error={errors.company_website?.message}
          {...register('company_website')}
        />
        <FormSelect
          label="Company Size"
          error={errors.company_size?.message}
          {...register('company_size')}
        >
          <option value="">Select company size</option>
          {COMPANY_SIZE_OPTIONS.map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </FormSelect>

        <FormInput
          label="Company Location / HQ"
          placeholder="e.g., Bengaluru, India"
          error={errors.location?.message}
          {...register('location')}
        />
      </div>

      {/* Company Logo Upload or URL */}
      <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ProfileAvatar
              src={watchedLogoUrl}
              alt="Company logo preview"
              fallbackIcon={ImageIcon}
              className="h-12 w-12 rounded-full"
              iconClassName="h-5 w-5"
            />
            <div>
              <p className="text-xs font-semibold text-text-main">
                Company Logo (Dashboard Profile Icon)
              </p>
              <p className="text-[11px] text-text-muted">
                Upload a PNG, JPG, or WEBP logo or paste a direct image URL below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleLogoUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingLogo}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 bg-lime-500/15 px-3 py-1.5 text-xs font-semibold text-lime-800 transition hover:bg-lime-500/25 disabled:opacity-50 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E] dark:hover:bg-[#C8FF2E]/25"
            >
              {uploadingLogo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploadingLogo ? 'Processing...' : 'Upload Logo Image'}</span>
            </button>
            {watchedLogoUrl?.trim() && (
              <button
                type="button"
                onClick={() => {
                  setValue('logo_url', '', { shouldValidate: true, shouldDirty: true });
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-3">
          <FormInput
            label="Company Logo URL"
            hint="(Optional)"
            placeholder="https://yourcompany.com/logo.png"
            error={errors.logo_url?.message}
            {...register('logo_url')}
          />
        </div>
      </div>

      <FormTextarea
        label="Company Description"
        rows={4}
        error={errors.company_description?.message}
        {...register('company_description')}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <FormInput
          label="Recruiter Name"
          error={errors.recruiter_name?.message}
          {...register('recruiter_name')}
        />
        <FormInput
          label="Recruiter Designation"
          error={errors.recruiter_designation?.message}
          {...register('recruiter_designation')}
        />
        <FormInput
          label="Contact Number"
          hint="(10 digits)"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          pattern="[0-9]{10}"
          placeholder="10-digit contact number"
          error={errors.contact_number?.message}
          {...register('contact_number', { onChange: handlePhoneInputChange })}
        />
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line-subtle/10 pt-4">
        <button
          type="button"
          onClick={() => {
            reset();
            setEditing(false);
          }}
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
