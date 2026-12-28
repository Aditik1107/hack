import type {
  ApplicantDashboardDemo,
  CompanyCandidateRow,
  EcosystemNodeData,
} from '@/types';

export const ECOSYSTEM_NODES: EcosystemNodeData[] = [
  {
    id: 'skills',
    label: 'Practical Assignments',
    shortTitle: '100-Point Rubric Work Samples',
    step: 'Step 1',
    color: '#E5E7EB',
    accentBg: 'rgba(229, 231, 235, 0.12)',
    summary:
      'Candidates submit GitHub repos, SQL/code deliverables, or hosted demos under a campaign-scoped Blind ID (MI-XXXXXXXX), graded against weighted 100-point rubric criteria.',
    metrics: [
      { label: 'Scoring Format', value: '100-pt Weighted Rubric' },
      { label: 'Authoring', value: 'Company or MeritIQ' },
    ],
  },
  {
    id: 'assignments',
    label: '6-Format Verification Quiz',
    shortTitle: 'Interactive Skill Signal Extraction',
    step: 'Step 2',
    color: '#D1D5DB',
    accentBg: 'rgba(156, 163, 175, 0.14)',
    summary:
      'Instead of plain MCQs, candidates complete Bug Spotter, Code Output Trace, Pipeline Ordering, Multi-Select Audits, and 3-field Trade-Off Matrices grounded in their assignment.',
    metrics: [
      { label: 'Question Formats', value: '6 Interactive Types' },
      { label: 'Output', value: 'Dimension Signal Map' },
    ],
  },
  {
    id: 'verification',
    label: 'Timed Coding & OA Test',
    shortTitle: 'Proctored Sandbox & Hidden Tests',
    step: 'Step 3',
    color: '#C8FF2E',
    accentBg: 'rgba(200, 255, 46, 0.14)',
    summary:
      'Unlocked by the hiring team after Stage 2 review: timed JavaScript, TypeScript, or Python coding challenges with live test execution, hidden server tests, and ExamSecure proctoring.',
    metrics: [
      { label: 'Release Gate', value: 'Company-Unlocked' },
      { label: 'Proctoring', value: 'SHA-256 Audit Log' },
    ],
  },
  {
    id: 'shortlisting',
    label: 'Blind Shortlist Lock',
    shortTitle: 'Evidence-Ranked Identity Reveal',
    step: 'Step 4',
    color: '#E5E7EB',
    accentBg: 'rgba(229, 231, 235, 0.12)',
    summary:
      'Compare weighted rubric scores, extracted quiz signals, coding OA accuracy, and integrity trust scores—names and colleges unlock only after locking the shortlist.',
    metrics: [
      { label: 'Unlock Trigger', value: 'Final Shortlist Lock' },
      { label: 'Identity Exposure', value: 'Zero Pre-Lock PII' },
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
    description:
      'Every application receives an isolated anonymous ID (MI-XXXXXXXX), hiding names, emails, and colleges throughout blind review.',
  },
  {
    title: '100-Point Rubric & Hidden Test Suites',
    description:
      'Practical deliverables grade against weighted rubrics while timed coding OAs validate submissions against hidden server-side tests.',
  },
  {
    title: '6-Format Authorship Quizzes',
    description:
      'Interactive Bug Spotter, Code Output Trace, Pipeline Ordering, and Trade-Off Matrix prompts verify real understanding of submitted code.',
  },
  {
    title: 'SHA-256 Proctoring & Human Shortlist Lock',
    description:
      'On-device camera presence checks never upload photos; tamper-evident integrity logs assist reviewers, and humans lock every shortlist.',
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

