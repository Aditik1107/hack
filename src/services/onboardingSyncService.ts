import type { User } from '@supabase/supabase-js';
import {
  addApplicantProject,
  addApplicantSkill,
  fetchApplicantBundle,
  syncApplicantCompletion,
  updateApplicantProfile,
} from '@/services/applicantService';
import { fetchUserAccountRecord, markUserOnboardingCompleted } from '@/services/authService';
import {
  fetchCompanyBundle,
  syncCompanyCompletion,
  updateCompanyProfile,
} from '@/services/companyService';
import {
  clearApplicantRegistrationDraft,
  clearCompanyRegistrationDraft,
  loadApplicantRegistrationDraft,
  loadCompanyRegistrationDraft,
} from '@/utils/registrationDraft';

export interface DraftSyncResult {
  synced: boolean;
  onboardingCompleted: boolean;
}

/**
 * After a user verifies their email (often in a brand-new browser tab opened from Gmail),
 * automatically hydrates and saves any multi-step registration form draft from localStorage
 * into Supabase PostgreSQL so zero registration details are lost.
 */
export async function syncRegistrationDraftToDatabase(user: User): Promise<DraftSyncResult> {
  const email = user.email?.trim().toLowerCase();
  if (!email) {
    return { synced: false, onboardingCompleted: false };
  }

  const accountRes = await fetchUserAccountRecord(user.id);
  const role =
    accountRes.data?.role ??
    (user.user_metadata?.intended_role === 'company' ? 'company' : 'applicant');

  if (accountRes.data?.onboarding_completed) {
    clearApplicantRegistrationDraft(email);
    clearCompanyRegistrationDraft(email);
    return { synced: false, onboardingCompleted: true };
  }

  if (role === 'applicant') {
    const draft = loadApplicantRegistrationDraft(email);
    if (!draft) {
      return { synced: false, onboardingCompleted: false };
    }

    const bundleRes = await fetchApplicantBundle(user.id);
    if (!bundleRes.ok || !bundleRes.data) {
      return { synced: false, onboardingCompleted: false };
    }

    const applicantId = bundleRes.data.profile.id;
    const dp = draft.profile;

    if (dp) {
      await updateApplicantProfile(applicantId, {
        full_name: dp.full_name || bundleRes.data.profile.full_name,
        phone: dp.phone ?? bundleRes.data.profile.phone,
        current_location: dp.current_location ?? bundleRes.data.profile.current_location,
        date_of_birth: dp.date_of_birth ?? bundleRes.data.profile.date_of_birth,
        bio: dp.bio ?? bundleRes.data.profile.bio,
        avatar_url: dp.avatar_url ?? bundleRes.data.profile.avatar_url,
        preferred_job_roles:
          dp.preferred_job_roles && dp.preferred_job_roles.length > 0
            ? dp.preferred_job_roles
            : bundleRes.data.profile.preferred_job_roles,
        education_level: dp.education_level ?? bundleRes.data.profile.education_level,
        degree: dp.degree ?? bundleRes.data.profile.degree,
        specialization: dp.specialization ?? bundleRes.data.profile.specialization,
        college_name: dp.college_name ?? bundleRes.data.profile.college_name,
        graduation_year:
          dp.graduation_year !== undefined
            ? dp.graduation_year
            : bundleRes.data.profile.graduation_year,
        cgpa: dp.cgpa !== undefined ? dp.cgpa : bundleRes.data.profile.cgpa,
      });
    }

    if (bundleRes.data.skills.length === 0 && draft.skills?.length) {
      for (const sk of draft.skills) {
        await addApplicantSkill(applicantId, sk);
      }
    }

    if (bundleRes.data.projects.length === 0 && draft.projects?.length) {
      for (const pr of draft.projects) {
        await addApplicantProject(applicantId, pr);
      }
    }

    await syncApplicantCompletion(applicantId);

    // If user finished the full multi-step form and did not have an unuploaded local File object,
    // complete onboarding immediately so they land directly inside their dashboard.
    if (draft.completedFullForm && !draft.hadResumeFile) {
      const doneRes = await markUserOnboardingCompleted(user.id);
      clearApplicantRegistrationDraft(email);
      return { synced: true, onboardingCompleted: doneRes.ok };
    }

    // Otherwise keep draft cleared (profile/skills/projects are now in PostgreSQL) and let onboarding finish optional resume upload.
    clearApplicantRegistrationDraft(email);
    return { synced: true, onboardingCompleted: false };
  }

  // Company draft sync
  const companyDraft = loadCompanyRegistrationDraft(email);
  if (!companyDraft) {
    return { synced: false, onboardingCompleted: false };
  }

  const companyBundleRes = await fetchCompanyBundle(user.id);
  if (!companyBundleRes.ok || !companyBundleRes.data) {
    return { synced: false, onboardingCompleted: false };
  }

  const companyId = companyBundleRes.data.company.id;
  await updateCompanyProfile(companyId, {
    company_name: companyDraft.company_name || companyBundleRes.data.company.company_name,
    industry: companyDraft.industry ?? companyBundleRes.data.company.industry,
    company_website: companyDraft.company_website ?? companyBundleRes.data.company.company_website,
    company_size: companyDraft.company_size ?? companyBundleRes.data.company.company_size,
    company_description:
      companyDraft.company_description ?? companyBundleRes.data.company.company_description,
    recruiter_name: companyDraft.recruiter_name || companyBundleRes.data.company.recruiter_name,
    recruiter_designation:
      companyDraft.recruiter_designation ?? companyBundleRes.data.company.recruiter_designation,
    contact_number: companyDraft.contact_number ?? companyBundleRes.data.company.contact_number,
    official_email: email,
  });

  await syncCompanyCompletion(companyId);

  if (companyDraft.completedFullForm && !companyDraft.hadDocumentFile) {
    const doneRes = await markUserOnboardingCompleted(user.id);
    clearCompanyRegistrationDraft(email);
    return { synced: true, onboardingCompleted: doneRes.ok };
  }

  clearCompanyRegistrationDraft(email);
  return { synced: true, onboardingCompleted: false };
}
