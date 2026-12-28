import type { EvaluationParameter, JobType, WorkMode } from '../types/campaign';

export const JOB_TYPE_OPTIONS: { value: JobType; label: string }[] = [
  { value: 'Full-time', label: 'Full-time' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Part-time', label: 'Part-time' },
];

export const WORK_MODE_OPTIONS: { value: WorkMode; label: string }[] = [
  { value: 'Remote', label: 'Remote' },
  { value: 'Hybrid', label: 'Hybrid' },
  { value: 'On-site', label: 'On-site' },
];

export const ACCEPTED_ASSIGNMENT_FORMATS: string[] = [
  'GitHub Repository',
  'PDF Report',
  'Hosted Demo URL',
  'ZIP Archive',
  'Jupyter Notebook',
  'Figma / Design Link',
  'SQL / Query Script',
];

export const SUBMISSION_FORMAT_PRESETS: string[] = [
  'GitHub repository + README walkthrough',
  'PDF technical report + code appendix',
  'Live hosted URL + architecture notes',
  'Jupyter Notebook + dataset analysis',
  'Design prototype link + case study PDF',
];

export const DEFAULT_EVALUATION_PARAMETERS: EvaluationParameter[] = [
  {
    name: 'Problem Solving & Correctness',
    weight: 40,
    description: 'Edge-case handling, functional accuracy, and logical rigor.',
  },
  {
    name: 'Code / Deliverable Quality',
    weight: 30,
    description: 'Clarity, modularity, maintainability, and structure.',
  },
  {
    name: 'Conceptual Understanding',
    weight: 30,
    description: 'Ability to explain trade-offs and implementation decisions.',
  },
];

export const CAMPAIGN_SUGGESTED_SKILLS: string[] = [
  'Python',
  'TypeScript',
  'React',
  'SQL',
  'Node.js',
  'PostgreSQL',
  'Data Analysis',
  'Machine Learning',
  'System Design',
  'API Design',
  'Docker',
  'Problem Solving',
  'Technical Writing',
  'Communication',
  'Product Thinking',
];
