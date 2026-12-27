import type { AIJDAnalysisResult } from '../types/campaign';

const AI_ENDPOINT = import.meta.env.VITE_AI_JD_ANALYZER_ENDPOINT as string | undefined;

export const isAIAnalyzerConfigured = Boolean(AI_ENDPOINT && AI_ENDPOINT.trim().length > 0);

const SKILL_KEYWORDS: { pattern: RegExp; skill: string; category: 'required' | 'preferred' | 'soft' }[] = [
  { pattern: /\bpython\b/i, skill: 'Python', category: 'required' },
  { pattern: /\bsql\b|postgres|mysql/i, skill: 'SQL', category: 'required' },
  { pattern: /\breact\b/i, skill: 'React', category: 'required' },
  { pattern: /\btypescript\b|\bts\b/i, skill: 'TypeScript', category: 'required' },
  { pattern: /\bjavascript\b|\bjs\b/i, skill: 'JavaScript', category: 'required' },
  { pattern: /\bnode(\.js)?\b/i, skill: 'Node.js', category: 'required' },
  { pattern: /\bdata analysis\b|\banalytics\b|\bpandas\b/i, skill: 'Data Analysis', category: 'required' },
  { pattern: /\bmachine learning\b|\bml\b|\bscikit/i, skill: 'Machine Learning', category: 'required' },
  { pattern: /\bapi\b|\brest\b|\bgraphql\b/i, skill: 'API Design', category: 'required' },
  { pattern: /\bdocker\b|\bkubernetes\b/i, skill: 'Docker', category: 'preferred' },
  { pattern: /\baws\b|\bgcp\b|\bazure\b|\bcloud\b/i, skill: 'Cloud Infrastructure', category: 'preferred' },
  { pattern: /\btesting\b|\bunit test\b|\bjest\b|\bpytest\b/i, skill: 'Automated Testing', category: 'preferred' },
  { pattern: /\bcommunication\b|\bstakeholder\b|\bpresent/i, skill: 'Communication', category: 'soft' },
  { pattern: /\bproblem[- ]solving\b|\bdebug/i, skill: 'Problem Solving', category: 'soft' },
  { pattern: /\bcollaborat|\bteam/i, skill: 'Cross-functional Collaboration', category: 'soft' },
  { pattern: /\bdocument|\btechnical writing\b/i, skill: 'Technical Writing', category: 'soft' },
];

const VAGUE_OR_BIASED_CHECKS: { pattern: RegExp; warning: string }[] = [
  {
    pattern: /\b(top[- ]tier|tier[- ]1|ivy|premier)\s*(college|university|institute|school)/i,
    warning:
      'Mentions college prestige ("top-tier / tier-1 college"). MeritIQ recommends replacing institutional filters with measurable skill criteria.',
  },
  {
    pattern: /\b(rockstar|ninja|guru|wizard)\b/i,
    warning:
      'Uses informal buzzwords ("rockstar / ninja / guru") which can feel vague or exclusionary. Replace with concrete role expectations.',
  },
  {
    pattern: /\b(young|energetic|recent graduate only|digital native)\b/i,
    warning:
      'Contains age-proxy wording ("young / energetic / digital native"). Focus on verifiable skills instead.',
  },
  {
    pattern: /\b(native speaker|mother tongue)\b/i,
    warning:
      'Requests "native speaker" fluency. Specify required working proficiency in written/spoken communication instead.',
  },
  {
    pattern: /\b(he\/him|she\/her|guys|manpower)\b/i,
    warning:
      'Uses gendered phrasing. Consider neutral alternatives such as "team members" or "workforce capacity".',
  },
];

function buildStructuralPlaceholderAnalysis(
  jobTitle: string,
  jobDescription: string
): AIJDAnalysisResult {
  const text = `${jobTitle}\n${jobDescription}`.trim();

  const extractedRequiredSkills: string[] = [];
  const extractedPreferredSkills: string[] = [];
  const extractedSoftSkills: string[] = [];

  for (const item of SKILL_KEYWORDS) {
    if (item.pattern.test(text)) {
      if (item.category === 'required' && !extractedRequiredSkills.includes(item.skill)) {
        extractedRequiredSkills.push(item.skill);
      } else if (item.category === 'preferred' && !extractedPreferredSkills.includes(item.skill)) {
        extractedPreferredSkills.push(item.skill);
      } else if (item.category === 'soft' && !extractedSoftSkills.includes(item.skill)) {
        extractedSoftSkills.push(item.skill);
      }
    }
  }

  const missingInformation: string[] = [];
  if (jobDescription.trim().length < 150) {
    missingInformation.push(
      'Job description is brief (< 150 chars); expand core day-to-day responsibilities and deliverables.'
    );
  }
  if (!/\b(responsibilit|you will|deliver|build|design|analy|manage)\b/i.test(jobDescription)) {
    missingInformation.push('Explicit day-to-day responsibilities or expected outcomes are not clearly listed.');
  }
  if (!/\b(tool|stack|language|framework|python|sql|react|excel|figma)\b/i.test(jobDescription)) {
    missingInformation.push('Primary tools, domain frameworks, or core technical environment are not mentioned.');
  }
  if (!/\b(collaborat|team|report|stakeholder|cross-functional)\b/i.test(jobDescription)) {
    missingInformation.push('Team structure or collaboration context is missing.');
  }

  const biasOrVagueWarnings = VAGUE_OR_BIASED_CHECKS.filter((c) => c.pattern.test(text)).map(
    (c) => c.warning
  );

  const roleLabel = jobTitle.trim() || 'this role';

  return {
    isConfigured: false,
    sourceLabel: 'AI API Not Configured — Local Structural Checklist Preview',
    extractedRequiredSkills,
    extractedPreferredSkills,
    extractedSoftSkills,
    missingInformation,
    suggestedResponsibilities: [
      `Design, implement, and verify practical deliverables aligned with ${roleLabel} priorities.`,
      'Document assumptions, edge cases, and technical trade-offs clearly for blind reviewer evaluation.',
      'Collaborate asynchronously with engineering/product stakeholders and iterate on structured feedback.',
    ],
    suggestedEvaluationCriteria: [
      'Demonstrates reproducible output and handles malformed or boundary inputs gracefully.',
      'Explains architectural or analytical choices concisely without relying on external buzzwords.',
    ],
    biasOrVagueWarnings,
    disclaimer:
      'Live AI JD analysis API (VITE_AI_JD_ANALYZER_ENDPOINT) is not configured in this environment. Below is a clearly labelled deterministic keyword & fairness-check preview. Nothing is saved or applied unless you explicitly approve and apply selected items.',
  };
}

/**
 * Analyzes a job description via an optional configured AI endpoint, or falls back
 * to a clearly labelled placeholder preview without pretending live LLM inference ran.
 */
export async function analyzeJobDescription(
  jobTitle: string,
  jobDescription: string
): Promise<AIJDAnalysisResult> {
  if (!isAIAnalyzerConfigured || !AI_ENDPOINT) {
    return buildStructuralPlaceholderAnalysis(jobTitle, jobDescription);
  }

  try {
    const response = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jobTitle,
        jobDescription,
      }),
    });

    if (!response.ok) {
      throw new Error(`AI endpoint returned status ${response.status}`);
    }

    const payload = (await response.json()) as Partial<AIJDAnalysisResult>;
    return {
      isConfigured: true,
      sourceLabel: 'AI JD Analyzer Response (Requires Company Review)',
      extractedRequiredSkills: payload.extractedRequiredSkills ?? [],
      extractedPreferredSkills: payload.extractedPreferredSkills ?? [],
      extractedSoftSkills: payload.extractedSoftSkills ?? [],
      missingInformation: payload.missingInformation ?? [],
      suggestedResponsibilities: payload.suggestedResponsibilities ?? [],
      suggestedEvaluationCriteria: payload.suggestedEvaluationCriteria ?? [],
      biasOrVagueWarnings: payload.biasOrVagueWarnings ?? [],
      disclaimer:
        payload.disclaimer ??
        'Review and explicitly select which AI suggestions to include. MeritIQ never auto-applies criteria or auto-rejects candidates.',
    };
  } catch {
    const fallback = buildStructuralPlaceholderAnalysis(jobTitle, jobDescription);
    return {
      ...fallback,
      sourceLabel: 'AI Endpoint Unavailable — Showing Local Checklist Preview',
      disclaimer:
        'Could not reach the configured AI endpoint. Showing local deterministic keyword & fairness checks instead. Review before applying.',
    };
  }
}
