import { z } from 'zod';
import { isDeadlineElapsed } from '@/utils/campaignDeadline';

export const evaluationParameterSchema = z.object({
  name: z.string().trim().min(2, 'Parameter name must be at least 2 characters'),
  weight: z.coerce
    .number()
    .min(1, 'Weight must be at least 1%')
    .max(100, 'Weight cannot exceed 100%'),
  description: z.string().trim().max(300).optional(),
});

export const campaignStep1Schema = z.object({
  job_title: z
    .string()
    .trim()
    .min(3, 'Job title must be at least 3 characters')
    .max(120, 'Job title must be under 120 characters'),
  job_description: z
    .string()
    .trim()
    .min(40, 'Please enter a clear job description (at least 40 characters)')
    .max(8000, 'Job description is too long'),
  department: z
    .string()
    .trim()
    .min(2, 'Department is required')
    .max(80, 'Department is too long'),
  job_type: z.enum(['Full-time', 'Internship', 'Part-time']),
  work_mode: z.enum(['Remote', 'Hybrid', 'On-site']),
  job_location: z.string().trim().max(120).default(''),
  vacancies: z.coerce
    .number()
    .int('Vacancies must be a whole number')
    .min(1, 'At least 1 vacancy is required')
    .max(500, 'Vacancies cannot exceed 500'),
  application_deadline: z
    .string()
    .trim()
    .min(1, 'Application deadline is required'),
});

export const campaignStep2Schema = z.object({
  min_experience_years: z.coerce
    .number()
    .min(0, 'Minimum experience cannot be negative')
    .max(50, 'Minimum experience cannot exceed 50 years'),
  education_requirement: z.string().trim().max(240).nullable().optional(),
  required_technical_skills: z
    .array(z.string().trim().min(1))
    .min(1, 'Add at least one required technical skill'),
  preferred_technical_skills: z.array(z.string().trim().min(1)).default([]),
  soft_skills: z.array(z.string().trim().min(1)).default([]),
});

export const campaignStep3Schema = z.object({
  required_capabilities: z
    .string()
    .trim()
    .min(15, 'Describe required capabilities (at least 15 characters)')
    .max(3000),
  problem_solving_expectations: z
    .string()
    .trim()
    .min(15, 'Describe problem-solving expectations (at least 15 characters)')
    .max(3000),
  project_requirements: z.string().trim().max(3000).default(''),
  evaluation_parameters: z
    .array(evaluationParameterSchema)
    .min(1, 'Define at least one evaluation parameter'),
  submission_format: z
    .string()
    .trim()
    .min(3, 'Specify expected submission format')
    .max(300),
  internal_reviewer_notes: z.string().trim().max(3000).default(''),
});

export const campaignStep4Schema = z.object({
  assignment_source: z.enum(['company_provided', 'meritiq_generated']).default('company_provided'),
  assignment_title: z
    .string()
    .trim()
    .min(4, 'Assignment title must be at least 4 characters')
    .max(160),
  instructions: z
    .string()
    .trim()
    .min(30, 'Provide clear assignment instructions (at least 30 characters)')
    .max(10000),
  submission_deadline: z.string().trim().nullable().optional(),
  accepted_formats: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one accepted submission format'),
  evaluation_rubric: z
    .string()
    .trim()
    .min(15, 'Describe how the assignment will be evaluated')
    .max(4000),
});

export const campaignStep5Schema = z.object({
  max_shortlist_size: z.coerce
    .number()
    .int('Shortlist size must be a whole number')
    .min(1, 'Shortlist size must be at least 1')
    .max(500, 'Shortlist size cannot exceed 500'),
  min_qualifying_score: z.coerce
    .number()
    .min(0, 'Minimum qualifying score must be between 0 and 100')
    .max(100, 'Minimum qualifying score cannot exceed 100'),
  require_technical_questions: z.boolean(),
});

export const campaignPublishSchema = campaignStep1Schema
  .merge(campaignStep2Schema)
  .merge(campaignStep3Schema)
  .merge(campaignStep4Schema)
  .merge(campaignStep5Schema)
  .superRefine((data, ctx) => {
    if (
      (data.work_mode === 'Hybrid' || data.work_mode === 'On-site') &&
      !data.job_location.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['job_location'],
        message: 'Job location is required for Hybrid or On-site roles',
      });
    }

    const totalWeight = data.evaluation_parameters.reduce(
      (sum, item) => sum + Number(item.weight || 0),
      0
    );
    if (Math.round(totalWeight) !== 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['evaluation_parameters'],
        message: `Evaluation parameter weights should total 100% (currently ${totalWeight}%)`,
      });
    }

    if (data.application_deadline) {
      const trimmed = data.application_deadline.trim();
      const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) || !Number.isNaN(Date.parse(trimmed));
      if (!validFormat) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['application_deadline'],
          message: 'Enter a valid application deadline date',
        });
      } else if (isDeadlineElapsed(trimmed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['application_deadline'],
          message: 'Application deadline cannot be in the past',
        });
      }
    }
  });
