import type {
  ApplicantDashboardDemo,
  CompanyCandidateRow,
  EcosystemNodeData,
} from '@/types';

export const ECOSYSTEM_NODES: EcosystemNodeData[] = [
  {
    id: 'skills',
    label: 'Practical Assignments',
    shortTitle: '100-Point Rubric Tasks',
    step: 'Step 1',
    color: '#E5E7EB',
    accentBg: 'rgba(229, 231, 235, 0.12)',
    summary:
      'Submit GitHub repos or live demos under a Blind ID, scored on clear 100-point rubrics.',
    metrics: [
      { label: 'Scoring', value: '100-pt Rubric' },
      { label: 'Authoring', value: 'Company / MeritIQ' },
    ],
  },
  {
    id: 'assignments',
    label: '6-Format Quiz',
    shortTitle: 'Beyond Plain MCQs',
    step: 'Step 2',
    color: '#D1D5DB',
    accentBg: 'rgba(156, 163, 175, 0.14)',
    summary:
      'Verify authorship through Bug Spotter, Code Trace, Pipeline Ordering, and Trade-Off diagnostics.',
    metrics: [
      { label: 'Formats', value: '6 Interactive Types' },
      { label: 'Output', value: 'Skill Signal Map' },
    ],
  },
  {
    id: 'verification',
    label: 'Timed Coding OA',
    shortTitle: 'Proctored Code Sandbox',
    step: 'Step 3',
    color: '#C8FF2E',
    accentBg: 'rgba(200, 255, 46, 0.14)',
    summary:
      'Unlocked by the company after Stage 2—timed JS/TS/Python tests with hidden server cases.',
    metrics: [
      { label: 'Release', value: 'Company-Unlocked' },
      { label: 'Integrity', value: 'SHA-256 Proctoring' },
    ],
  },
  {
    id: 'shortlisting',
    label: 'Blind Shortlist Lock',
    shortTitle: 'Reveal Only After Lock',
    step: 'Step 4',
    color: '#E5E7EB',
    accentBg: 'rgba(229, 231, 235, 0.12)',
    summary:
      'Compare weighted evidence side by side; candidate names and colleges unlock only after lock.',
    metrics: [
      { label: 'Reveal', value: 'Shortlist Lock Only' },
      { label: 'Pre-Lock PII', value: 'Zero Exposed' },
    ],
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Build Your Skill & Project Profile',
    description:
      'Document verifiable skills, repositories, and portfolio work. Names, emails, and college details stay separated from blind campaign screening.',
    tag: 'Structured Profile',
  },
  {
    step: '02',
    title: 'Apply With a Campaign-Scoped Blind ID',
    description:
      'Receive a unique anonymous ID per role (such as MI-AP-1048) so every company evaluates your output without institutional labels.',
    tag: 'Blind ID',
  },
  {
    step: '03',
    title: 'Submit Rubric-Scored Practical Work',
    description:
      'Complete a role-relevant GitHub, SQL, or code deliverable scored transparently across documented 100-point rubric criteria.',
    tag: '100-pt Rubric',
  },
  {
    step: '04',
    title: 'Pass 6-Format Quiz & Timed Coding OA',
    description:
      'Verify authentic authorship via Bug Spotter, Code Trace, Ordering, and Trade-Off Matrix quizzes—followed by a company-unlocked timed Coding OA.',
    tag: '6-Format Quiz + OA',
  },
  {
    step: '05',
    title: 'Lock Shortlist & Reveal Identities',
    description:
      'Reviewers compare blind scores, skill signal profiles, and SHA-256 proctoring logs, unlocking candidate identities only after locking the shortlist.',
    tag: 'Locked Reveal',
  },
];

export const APPLICANT_DEMO: ApplicantDashboardDemo = {
  candidateId: 'MI-AP-1048',
  roleTitle: 'Junior Data Analyst',
  skills: ['Python', 'SQL', 'Data Analysis', 'Machine Learning'],
  assignmentScore: 92,
  verificationScore: 88,
  status: 'Under Evaluation',
  collegeMasked: 'Identity masked',
};

export const COMPANY_DEMO_CANDIDATES: CompanyCandidateRow[] = [
  {
    rank: 1,
    candidateId: 'MI-DA-1048',
    assignment: 92,
    verification: 88,
    overall: 89.2,
    topSkill: 'SQL & Cohort Modeling',
    shortlisted: true,
    revealedName: 'Aarav Mehta (Demo)',
    revealedCollege: 'Regional Engineering Institute',
    verificationNote: 'Clear window-function reasoning and accurate churn threshold fix.',
  },
  {
    rank: 2,
    candidateId: 'MI-DA-1091',
    assignment: 85,
    verification: 90,
    overall: 84.5,
    topSkill: 'Python & Anomaly Detection',
    shortlisted: true,
    revealedName: 'Priya Nair (Demo)',
    revealedCollege: 'Open University B.Sc.',
    verificationNote: 'Strong explanation of leakage prevention in cross-validation.',
  },
  {
    rank: 3,
    candidateId: 'MI-DA-1013',
    assignment: 76,
    verification: 70,
    overall: 77.0,
    topSkill: 'Data Visualization',
    shortlisted: false,
    revealedName: 'Rohan Kulkarni (Demo)',
    revealedCollege: 'State Polytechnic College',
    verificationNote: 'Solid KPI pipeline; needed guidance on null-handling trade-offs.',
  },
  {
    rank: 4,
    candidateId: 'MI-DA-1124',
    assignment: 81,
    verification: 84,
    overall: 82.1,
    topSkill: 'Statistical Testing',
    shortlisted: false,
    revealedName: 'Sneha Verma (Demo)',
    revealedCollege: 'City Arts & Science College',
    verificationNote: 'Accurate p-value interpretation and sample size sensitivity check.',
  },
];

export const TRUST_PRINCIPLES = [
  {
    title: 'Campaign-Scoped Blind IDs',
    description: 'Isolated MI-IDs hide names, emails, and colleges throughout review.',
  },
  {
    title: '100-Point Rubrics & Hidden Tests',
    description: 'Deliverables grade on weighted rubrics; coding OAs run hidden server tests.',
  },
  {
    title: '6-Format Authorship Quizzes',
    description: 'Bug Spotter, Code Trace, Ordering, and Trade-Off prompts verify real mastery.',
  },
  {
    title: 'SHA-256 Logs & Human Lock',
    description: 'On-device checks upload zero photos; humans lock every final shortlist.',
  },
];

export const ABOUT_PRINCIPLES = [
  {
    title: 'Rubric-Scored Assignments',
    description:
      'Author custom company tasks or generate role-specific projects evaluated on explicit 100-point technical rubrics.',
  },
  {
    title: 'Timed Coding Challenges (OA)',
    description:
      'Run JavaScript, TypeScript, and Python coding tests with live sample cases, hidden server evaluations, and fullscreen lockdown.',
  },
  {
    title: 'Multi-Format Skill Extraction',
    description:
      'Go beyond MCQs with clickable Bug Spotter lines, Code Output Traces, Pipeline Ordering, and Engineering Diagnostic Matrices.',
  },
  {
    title: 'Controlled OA & Reveal Gates',
    description:
      'Hiring teams inspect Stage 1–2 blind evidence before unlocking Stage 3 OAs and locking final shortlists to reveal identities.',
  },
];

export const COLLEGE_OPTIONS: string[] = [
  'IIT Bombay',
  'IIT Delhi',
  'IIT Madras',
  'IIT Kanpur',
  'IIT Kharagpur',
  'NIT Trichy',
  'NIT Surathkal',
  'NIT Warangal',
  'IIIT Hyderabad',
  'IIIT Bangalore',
  'BITS Pilani',
  'Delhi University (DU)',
  'Jadavpur University',
  'Anna University / CEG',
  'COEP Technological University, Pune',
  'VJTI Mumbai',
  'VIT Vellore',
  'SRM Institute of Science and Technology',
  'Manipal Institute of Technology',
  'PSG College of Technology',
  'RV College of Engineering',
  'State / Regional Engineering College',
  'State Arts & Science College',
  'Polytechnic / Diploma Institute',
  'Open University / Online Degree',
  'Self-Taught / Independent Learner',
  'Other (Enter Manually)',
];

export const JOB_ROLE_OPTIONS: string[] = [
  'Junior Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'Frontend Developer (React / TypeScript)',
  'Backend Developer (Node.js / Python)',
  'Full-Stack Developer',
  'Software Development Engineer (SDE)',
  'Cloud / DevOps Engineer',
  'UI/UX Product Designer',
  'Product Analyst',
  'QA / Test Automation Engineer',
  'Cybersecurity Analyst',
  'Other (Specify Role)',
];

