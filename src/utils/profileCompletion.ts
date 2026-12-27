import type {
  ApplicantProfile,
  ApplicantProject,
  ApplicantResume,
  ApplicantSkill,
} from '@/types/applicant';
import type { CompanyDocument, CompanyProfile } from '@/types/company';

export interface CompletionSectionStatus {
  id: string;
  label: string;
  completed: boolean;
  weight: number;
  suggestion: string;
}

export interface ProfileCompletionResult {
  percentage: number;
  completedCount: number;
  totalCount: number;
  sections: CompletionSectionStatus[];
  missingSuggestions: string[];
}

/**
 * Calculates Applicant profile completion from actual saved fields.
 * Optional fields (date_of_birth, cgpa, project URLs) are never treated as mandatory.
 */
export function calculateApplicantCompletion(
  profile: Partial<ApplicantProfile> | null | undefined,
  skills: ApplicantSkill[] = [],
  projects: ApplicantProject[] = [],
  resume: ApplicantResume | null = null
): ProfileCompletionResult {
  const hasPersonal = Boolean(
    profile?.full_name?.trim() &&
      profile?.phone?.trim() &&
      profile?.current_location?.trim() &&
      profile?.bio?.trim()
  );

  const hasEducation = Boolean(
    profile?.education_level?.trim() &&
      profile?.college_name?.trim() &&
      profile?.degree?.trim() &&
      profile?.graduation_year
  );

  const hasPreferredRoles = Boolean(
    profile?.preferred_job_roles && profile.preferred_job_roles.length > 0
  );

  const hasSkills = skills.length >= 3;
  const hasProjects = projects.length >= 1;
  const hasResume = Boolean(resume?.storage_path);

  const sections: CompletionSectionStatus[] = [
    {
      id: 'personal',
      label: 'Personal Information',
      completed: hasPersonal,
      weight: 20,
      suggestion: 'Complete your full name, phone, current city, and short bio.',
    },
    {
      id: 'education',
      label: 'Education Details',
      completed: hasEducation,
      weight: 20,
      suggestion: 'Complete your education level, degree, college/institution, and graduation year.',
    },
    {
      id: 'roles',
      label: 'Target Job Roles',
      completed: hasPreferredRoles,
      weight: 10,
      suggestion: 'Select at least one preferred job role.',
    },
    {
      id: 'skills',
      label: 'Verified Skill List (3+ skills)',
      completed: hasSkills,
      weight: 20,
      suggestion:
        skills.length > 0
          ? `Add ${3 - skills.length} more skill${3 - skills.length === 1 ? '' : 's'} to strengthen your profile.`
          : 'Add at least 3 technical or domain skills.',
    },
    {
      id: 'projects',
      label: 'Practical Projects',
      completed: hasProjects,
      weight: 15,
      suggestion: 'Add at least one project showcasing real work.',
    },
    {
      id: 'resume',
      label: 'Private Resume Document',
      completed: hasResume,
      weight: 15,
      suggestion: 'Upload your resume (PDF or DOCX) for private profile storage.',
    },
  ];

  const earnedWeight = sections.reduce((sum, s) => sum + (s.completed ? s.weight : 0), 0);
  const completedCount = sections.filter((s) => s.completed).length;

  return {
    percentage: Math.min(100, Math.round(earnedWeight)),
    completedCount,
    totalCount: sections.length,
    sections,
    missingSuggestions: sections.filter((s) => !s.completed).map((s) => s.suggestion),
  };
}

/**
 * Calculates Company profile completion from actual saved fields.
 * Verification documents are optional in MVP and surfaced separately as a helpful next step.
 */
export function calculateCompanyCompletion(
  company: Partial<CompanyProfile> | null | undefined,
  documents: CompanyDocument[] = []
): ProfileCompletionResult {
  const hasCompanyBasics = Boolean(
    company?.company_name?.trim() && company?.industry?.trim() && company?.company_size?.trim()
  );

  const hasWebsite = Boolean(company?.company_website?.trim());
  const hasDescription = Boolean(
    company?.company_description?.trim() && company.company_description.trim().length >= 20
  );
  const hasRecruiter = Boolean(
    company?.recruiter_name?.trim() && company?.recruiter_designation?.trim()
  );
  const hasContact = Boolean(
    company?.official_email?.trim() && company?.contact_number?.trim()
  );

  const sections: CompletionSectionStatus[] = [
    {
      id: 'company-basics',
      label: 'Company Name, Industry & Size',
      completed: hasCompanyBasics,
      weight: 25,
      suggestion: 'Provide your company name, industry, and team size.',
    },
    {
      id: 'website',
      label: 'Official Website',
      completed: hasWebsite,
      weight: 20,
      suggestion: 'Add your official company website URL.',
    },
    {
      id: 'description',
      label: 'Company Description',
      completed: hasDescription,
      weight: 20,
      suggestion: 'Add a short company description (20+ characters) so candidates understand your mission.',
    },
    {
      id: 'recruiter',
      label: 'Recruiter Information',
      completed: hasRecruiter,
      weight: 20,
      suggestion: 'Complete recruiter name and designation.',
    },
    {
      id: 'contact',
      label: 'Contact Details',
      completed: hasContact,
      weight: 15,
      suggestion: 'Confirm official email and contact phone number.',
    },
  ];

  const earnedWeight = sections.reduce((sum, s) => sum + (s.completed ? s.weight : 0), 0);
  const completedCount = sections.filter((s) => s.completed).length;
  const missingSuggestions = sections.filter((s) => !s.completed).map((s) => s.suggestion);

  if (documents.length === 0) {
    missingSuggestions.push(
      'Optional: Upload a business registration or domain verification document to speed up verification review.'
    );
  }

  return {
    percentage: Math.min(100, Math.round(earnedWeight)),
    completedCount,
    totalCount: sections.length,
    sections,
    missingSuggestions,
  };
}
