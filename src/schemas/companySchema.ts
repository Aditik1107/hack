import { z } from 'zod';
import { phoneNumberSchema } from '@/utils/phone';
import { passwordSchema } from './authSchema';

export const companyStep1Schema = z
  .object({
    recruiter_name: z.string().trim().min(2, "Please enter the contact person's full name."),
    company_name: z.string().trim().min(2, 'Please enter your company name.'),
    official_email: z.string().trim().email('Please enter a valid official work email.'),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms to register your company.' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const companyStep2Schema = z.object({
  company_name: z.string().trim().min(2, 'Company name is required.'),
  industry: z.string().min(1, 'Please select your industry.'),
  company_website: z
    .string()
    .trim()
    .url('Please enter a valid website URL (including https://).'),
  company_size: z.string().min(1, 'Please select company size.'),
  company_description: z
    .string()
    .trim()
    .min(20, 'Please describe your company (at least 20 characters).')
    .max(1200, 'Description cannot exceed 1200 characters.'),
});

export const companyStep3Schema = z.object({
  recruiter_name: z.string().trim().min(2, 'Recruiter name is required.'),
  recruiter_designation: z.string().trim().min(2, 'Recruiter designation is required.'),
  contact_number: phoneNumberSchema,
});

const isSafeLogoSource = (val: string): boolean => {
  if (!val) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val.length <= 280000;
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const companyProfileEditSchema = z.object({
  company_name: z.string().trim().min(2, 'Company name is required.'),
  industry: z.string().min(1, 'Industry is required.'),
  company_website: z.string().trim().url('Enter a valid URL starting with https:// or http://.'),
  company_size: z.string().min(1, 'Company size is required.'),
  location: z.string().trim().min(2, 'Company location / HQ is required.'),
  logo_url: z
    .string()
    .trim()
    .refine(isSafeLogoSource, 'Enter a valid image URL (https://...) or upload a PNG/JPG/WEBP image.')
    .optional()
    .default(''),
  company_description: z.string().trim().min(20, 'Minimum 20 characters required.').max(1200),
  recruiter_name: z.string().trim().min(2, 'Recruiter name is required.'),
  recruiter_designation: z.string().trim().min(2, 'Recruiter designation is required.'),
  contact_number: phoneNumberSchema,
});
