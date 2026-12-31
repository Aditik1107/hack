import { z } from 'zod';
import { isSafeApplicantAvatarSource } from '@/utils/bitmoji';
import { phoneNumberSchema } from '@/utils/phone';
import { passwordSchema } from './authSchema';

export const applicantStep1Schema = z
  .object({
    full_name: z.string().trim().min(2, 'Please enter your full name.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms to continue.' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const applicantStep2Schema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name.'),
  phone: phoneNumberSchema,
  current_location: z.string().trim().min(2, 'Please enter your current city.'),
  date_of_birth: z.string().optional(),
  bio: z
    .string()
    .trim()
    .min(15, 'Write a short bio (at least 15 characters) about your interests or goals.')
    .max(600, 'Bio cannot exceed 600 characters.'),
  preferred_job_role: z.string().min(1, 'Please select a preferred job role.'),
  custom_job_role: z.string().optional(),
  avatar_url: z
    .string()
    .trim()
    .refine(isSafeApplicantAvatarSource, 'Invalid Bitmoji or avatar source.')
    .optional()
    .default(''),
});

export const applicantStep3Schema = z.object({
  education_level: z.string().min(1, 'Please select your education level.'),
  degree: z.string().trim().min(2, 'Please enter your degree or program.'),
  specialization: z.string().trim().min(2, 'Please enter your specialization or stream.'),
  college_name: z.string().min(1, 'Please select your college or institution.'),
  custom_college_name: z.string().optional(),
  graduation_year: z
    .string()
    .refine(
      (val) => {
        if (!val.trim()) return false;
        const num = Number(val);
        return Number.isInteger(num) && num >= 1970 && num <= 2040;
      },
      { message: 'Enter a valid graduation year (1970–2040).' }
    ),
  cgpa: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val || !val.trim()) return true;
        const num = Number(val);
        return !Number.isNaN(num) && num >= 0 && num <= 10;
      },
      { message: 'CGPA must be between 0 and 10 (optional).' }
    ),
});

export const applicantProfileEditSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.'),
  phone: phoneNumberSchema,
  current_location: z.string().trim().min(2, 'Current city is required.'),
  date_of_birth: z.string().optional(),
  bio: z.string().trim().max(600, 'Bio cannot exceed 600 characters.'),
  education_level: z.string().min(1, 'Education level is required.'),
  degree: z.string().trim().min(2, 'Degree is required.'),
  specialization: z.string().trim().min(2, 'Specialization is required.'),
  college_name: z.string().trim().min(2, 'College or institution name is required.'),
  graduation_year: z
    .string()
    .refine((v) => !v.trim() || (Number.isInteger(Number(v)) && Number(v) >= 1970 && Number(v) <= 2040), {
      message: 'Enter a valid year between 1970 and 2040.',
    }),
  cgpa: z
    .string()
    .optional()
    .refine((v) => !v || !v.trim() || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 10), {
      message: 'CGPA must be between 0 and 10.',
    }),
  experience_level: z.string().optional(),
  avatar_url: z
    .string()
    .trim()
    .refine(isSafeApplicantAvatarSource, 'Invalid Bitmoji or avatar source.')
    .optional()
    .default(''),
  preferred_job_roles: z.array(z.string()).min(1, 'Select at least one preferred job role.'),
});

export const applicantSkillSchema = z.object({
  skill_name: z.string().trim().min(1, 'Skill name is required.').max(60),
  proficiency_level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Expert']),
  years_of_experience: z
    .string()
    .optional()
    .refine((v) => !v || !v.trim() || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 50), {
      message: 'Experience must be between 0 and 50 years.',
    }),
});

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || /^https?:\/\/.+/i.test(val), {
    message: 'Enter a valid URL starting with http:// or https://.',
  });

export const applicantProjectSchema = z.object({
  project_title: z.string().trim().min(2, 'Project title is required.').max(120),
  project_description: z
    .string()
    .trim()
    .min(10, 'Describe what you built and the problem solved (10+ chars).')
    .max(1200),
  technologies_input: z.string().trim().min(1, 'List at least one technology used.'),
  project_url: optionalHttpUrl,
  github_url: optionalHttpUrl,
});
