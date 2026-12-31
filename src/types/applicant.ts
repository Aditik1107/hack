export type SkillProficiency = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export interface ApplicantProfile {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  date_of_birth: string | null;
  current_location: string;
  education_level: string;
  degree: string;
  specialization: string;
  college_name: string;
  graduation_year: number | null;
  cgpa: number | null;
  bio: string;
  preferred_job_roles: string[];
  experience_level: string;
  avatar_url?: string;
  profile_completion: number;
  created_at: string;
  updated_at: string;
}

export interface ApplicantSkill {
  id: string;
  applicant_id: string;
  skill_name: string;
  proficiency_level: SkillProficiency;
  years_of_experience: number | null;
  created_at: string;
}

export interface ApplicantProject {
  id: string;
  applicant_id: string;
  project_title: string;
  project_description: string;
  technologies: string[];
  project_url: string | null;
  github_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicantResume {
  id: string;
  applicant_id: string;
  storage_path: string;
  original_filename: string;
  file_size_bytes: number;
  uploaded_at: string;
}

export interface ApplicantBundle {
  profile: ApplicantProfile;
  skills: ApplicantSkill[];
  projects: ApplicantProject[];
  resume: ApplicantResume | null;
}

export interface DraftSkillInput {
  skill_name: string;
  proficiency_level: SkillProficiency;
  years_of_experience: number | null;
}

export interface DraftProjectInput {
  project_title: string;
  project_description: string;
  technologies: string[];
  project_url: string;
  github_url: string;
}
