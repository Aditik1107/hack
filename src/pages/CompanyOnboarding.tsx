import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AuthLoading } from '@/components/auth/AuthLoading';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { CompanyVerification } from '@/components/company/CompanyVerification';
import { FormInput } from '@/components/forms/FormInput';
import { FormProgress } from '@/components/forms/FormProgress';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/components/ui/ToastProvider';
import { COMPANY_SIZE_OPTIONS, INDUSTRY_OPTIONS } from '@/data/options';
import { AuthShell } from '@/features/auth/AuthShell';
import { useAuth } from '@/hooks/useAuth';
import { useCompanyProfile } from '@/hooks/useCompanyProfile';
import { companyStep2Schema, companyStep3Schema } from '@/schemas/companySchema';
import { markUserOnboardingCompleted } from '@/services/authService';
import { syncCompanyCompletion, updateCompanyProfile } from '@/services/companyService';
import type { CompanyDocument } from '@/types/company';
import { handlePhoneInputChange, normalizeStoredPhone } from '@/utils/phone';
import {
  clearCompanyRegistrationDraft,
  loadCompanyRegistrationDraft,
} from '@/utils/registrationDraft';

const STEPS = ['Company Info', 'Recruiter Details', 'Verification'];

type Step2Values = z.infer<typeof companyStep2Schema>;
type Step3Values = z.infer<typeof companyStep3Schema>;

export const CompanyOnboarding: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { authUser, refreshAccount } = useAuth();
  const { bundle, loading, error, reload } = useCompanyProfile();

  const [step, setStep] = useState(0);
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const companyForm = useForm<Step2Values>({
    resolver: zodResolver(companyStep2Schema),
    defaultValues: {
      company_name: '',
      industry: '',
      company_website: '',
      company_size: '',
      company_description: '',
    },
  });

  const recruiterForm = useForm<Step3Values>({
    resolver: zodResolver(companyStep3Schema),
    defaultValues: {
      recruiter_name: '',
      recruiter_designation: '',
      contact_number: '',
    },
  });

  useEffect(() => {
    if (!bundle || hydrated) return;
    const c = bundle.company;

    const draft = (authUser?.email ? loadCompanyRegistrationDraft(authUser.email) : null) ?? {};

    companyForm.reset({
      company_name: draft.company_name || c.company_name || '',
      industry: draft.industry || c.industry || '',
      company_website: draft.company_website || c.company_website || '',
      company_size: draft.company_size || c.company_size || '',
      company_description: draft.company_description || c.company_description || '',
    });

    recruiterForm.reset({
      recruiter_name: draft.recruiter_name || c.recruiter_name || '',
      recruiter_designation: draft.recruiter_designation || c.recruiter_designation || '',
      contact_number: normalizeStoredPhone(draft.contact_number || c.contact_number),
    });

    setDocuments(bundle.documents);
    setHydrated(true);
  }, [bundle, hydrated, authUser, companyForm, recruiterForm]);

  if (loading) {
    return <AuthLoading message="Loading company onboarding..." />;
  }

  if (error || !bundle) {
    return (
      <AuthShell
        badge="Company Onboarding"
        title="Unable to Load Company Record"
        subtitle={error ?? 'Could not load company record.'}
      >
        <div className="text-center">
          <MagneticButton variant="primary" onClick={() => void reload()}>
            Retry
          </MagneticButton>
        </div>
      </AuthShell>
    );
  }

  const companyId = bundle.company.id;

  const handleSaveCompany = companyForm.handleSubmit(async (vals) => {
    const res = await updateCompanyProfile(companyId, vals);
    if (!res.ok) {
      pushToast({ title: 'Save Failed', description: res.message, variant: 'warning' });
      return;
    }
    setStep(1);
  });

  const handleSaveRecruiter = recruiterForm.handleSubmit(async (vals) => {
    const res = await updateCompanyProfile(companyId, {
      ...vals,
      official_email: authUser?.email ?? bundle.company.official_email,
    });
    if (!res.ok) {
      pushToast({ title: 'Save Failed', description: res.message, variant: 'warning' });
      return;
    }
    setStep(2);
  });

  const handleComplete = async () => {
    if (!authUser) return;
    setFinishing(true);
    await syncCompanyCompletion(companyId);
    const res = await markUserOnboardingCompleted(authUser.id);
    if (authUser.email) {
      clearCompanyRegistrationDraft(authUser.email);
    }
    await refreshAccount();
    setFinishing(false);

    if (res.ok) {
      pushToast({
        title: 'Company Onboarding Complete',
        description: 'Verification remains Pending until reviewed.',
        variant: 'success',
      });
      navigate('/company/dashboard', { replace: true });
    } else {
      pushToast({ title: 'Error', description: res.message, variant: 'warning' });
    }
  };

  return (
    <AuthShell
      badge="Onboarding"
      title="Complete Company Setup"
      subtitle="Confirm your company and recruiter details to enter your dashboard."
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
        <form onSubmit={handleSaveCompany} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              label="Company Name"
              error={companyForm.formState.errors.company_name?.message}
              {...companyForm.register('company_name')}
            />
            <FormSelect
              label="Industry"
              error={companyForm.formState.errors.industry?.message}
              {...companyForm.register('industry')}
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
              error={companyForm.formState.errors.company_website?.message}
              {...companyForm.register('company_website')}
            />
            <FormSelect
              label="Company Size"
              error={companyForm.formState.errors.company_size?.message}
              {...companyForm.register('company_size')}
            >
              <option value="">Select size</option>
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
            error={companyForm.formState.errors.company_description?.message}
            {...companyForm.register('company_description')}
          />

          <div className="flex justify-end">
            <MagneticButton
              type="submit"
              variant="primary"
              disabled={companyForm.formState.isSubmitting}
            >
              {companyForm.formState.isSubmitting ? (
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
        <form onSubmit={handleSaveRecruiter} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              label="Recruiter Name"
              error={recruiterForm.formState.errors.recruiter_name?.message}
              {...recruiterForm.register('recruiter_name')}
            />
            <FormInput
              label="Recruiter Designation"
              error={recruiterForm.formState.errors.recruiter_designation?.message}
              {...recruiterForm.register('recruiter_designation')}
            />
          </div>

          <FormInput
            label="Contact Number"
            hint="(10 digits)"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            pattern="[0-9]{10}"
            placeholder="10-digit contact number"
            error={recruiterForm.formState.errors.contact_number?.message}
            {...recruiterForm.register('contact_number', { onChange: handlePhoneInputChange })}
          />

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5 text-sm font-medium text-text-main"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <MagneticButton
              type="submit"
              variant="primary"
              disabled={recruiterForm.formState.isSubmitting}
            >
              {recruiterForm.formState.isSubmitting ? (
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
        <div className="space-y-6">
          <CompanyVerification
            mode="persisted"
            userId={authUser?.id}
            company={bundle.company}
            documents={documents}
            onDocumentsChange={setDocuments}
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
            <MagneticButton
              type="button"
              variant="primary"
              size="lg"
              disabled={finishing}
              onClick={() => void handleComplete()}
            >
              {finishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Entering Dashboard...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Enter Company Dashboard</span>
                </>
              )}
            </MagneticButton>
          </div>
        </div>
      )}
    </AuthShell>
  );
};
