import { extractSubmissionCodeSignals } from './submissionParsers.mjs';

const QUESTION_DIMENSIONS = [
  { order: 1, category: 'Approach Understanding', difficulty: 'foundational' },
  { order: 2, category: 'Implementation Decisions', difficulty: 'medium' },
  { order: 3, category: 'Technical Concepts', difficulty: 'medium' },
  { order: 4, category: 'Alternative Solutions', difficulty: 'medium' },
  { order: 5, category: 'Edge Cases', difficulty: 'medium' },
  { order: 6, category: 'Error Handling', difficulty: 'medium' },
  { order: 7, category: 'Performance Considerations', difficulty: 'advanced' },
  { order: 8, category: 'Limitations', difficulty: 'medium' },
  { order: 9, category: 'Improvements', difficulty: 'advanced' },
  { order: 10, category: 'Real-World Application', difficulty: 'advanced' },
];

export function getConfiguredAIProviderInfo() {
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (openaiKey) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    };
  }
  if (geminiKey) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    };
  }
  return {
    configured: false,
    provider: 'none',
    model: 'none (mock_demo_mode)',
  };
}

function clampScore(value, fallback = 70) {
  const num = Number(value);
  if (Number.isNaN(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num * 100) / 100));
}

function computeWeightedCampaignScore(subScores, evaluationParameters) {
  const params = Array.isArray(evaluationParameters) ? evaluationParameters : [];
  if (params.length === 0) {
    return clampScore(
      subScores.technical_score * 0.4 +
        subScores.problem_solving_score * 0.35 +
        subScores.completeness_score * 0.25
    );
  }

  let totalWeight = 0;
  let weightedSum = 0;
  for (const param of params) {
    const w = Number(param?.weight || 0);
    if (w <= 0) continue;
    const nameLower = String(param?.name || '').toLowerCase();
    let base = subScores.completeness_score;
    if (/code|quality|tech|implement|arch/.test(nameLower)) {
      base = subScores.technical_score;
    } else if (/problem|logic|correct|edge|solve|understand/.test(nameLower)) {
      base = subScores.problem_solving_score;
    }
    weightedSum += base * w;
    totalWeight += w;
  }

  if (totalWeight <= 0) {
    return clampScore(
      (subScores.technical_score +
        subScores.problem_solving_score +
        subScores.completeness_score) /
        3
    );
  }

  return clampScore(weightedSum / totalWeight);
}

function buildGroundedMockEvaluation(context, parsedArtifacts) {
  const { campaign, assignment, criteria, skills } = context;
  const combinedEvidenceText = parsedArtifacts.combinedText;
  const signals = extractSubmissionCodeSignals(combinedEvidenceText);

  const requiredSkills = (Array.isArray(skills) ? skills : [])
    .filter((s) => s.skill_category === 'required_technical')
    .map((s) => s.skill_name);

  const matchedSkills = requiredSkills.filter((skill) =>
    combinedEvidenceText.toLowerCase().includes(skill.toLowerCase())
  );

  const textLen = (context.submission?.submission_text || '').trim().length;
  const hasFile = Boolean(context.submission?.file_name);
  const hasUrl = Boolean(context.submission?.submission_url);

  // Campaign-aware deterministic rubric signals (labelled honestly as Mock/Demo Mode)
  const techRaw =
    52 +
    (signals.symbols.length > 0 ? 12 : 0) +
    (signals.usesErrorHandling ? 10 : 0) +
    (signals.usesTests ? 10 : 0) +
    Math.min(14, matchedSkills.length * 4);

  const probRaw =
    50 +
    (textLen > 220 ? 14 : textLen > 80 ? 8 : 0) +
    (signals.usesAsyncOrConcurrency ? 10 : 0) +
    (signals.usesDatabaseOrSql ? 8 : 0) +
    (signals.usesAuthOrSecurity ? 8 : 0);

  const compRaw =
    45 +
    (textLen > 80 ? 18 : textLen > 20 ? 10 : 0) +
    (hasFile ? 18 : 0) +
    (hasUrl ? 12 : 0) +
    (signals.lineCount > 25 ? 7 : 0);

  const technical_score = clampScore(techRaw);
  const problem_solving_score = clampScore(probRaw);
  const completeness_score = clampScore(compRaw);
  const overall_score = computeWeightedCampaignScore(
    { technical_score, problem_solving_score, completeness_score },
    criteria?.evaluation_parameters
  );

  const coveragePct =
    requiredSkills.length > 0
      ? Math.round((matchedSkills.length / requiredSkills.length) * 100)
      : hasFile || textLen > 120
        ? 75
        : 45;

  const evidenceItems = [];
  if (textLen > 0) {
    evidenceItems.push(
      `Written submission provided (${textLen} chars): "${(context.submission.submission_text || '').trim().slice(0, 140)}..."`
    );
  }
  if (hasFile) {
    evidenceItems.push(
      `Attached artifact "${context.submission.file_name}" parsed via ${parsedArtifacts.parsersUsed.join(', ') || 'parser'}${parsedArtifacts.extractedFiles.length > 0 ? ` (${parsedArtifacts.extractedFiles.slice(0, 4).join(', ')})` : ''}.`
    );
  }
  if (hasUrl) {
    evidenceItems.push(
      `External link referenced: ${context.submission.submission_url}${parsedArtifacts.urlSummary?.accessible ? ' (fetched & inspected metadata)' : ' (could not fetch external content directly)'}.`
    );
  }
  if (signals.symbols.length > 0) {
    evidenceItems.push(`Code symbols observed: ${signals.symbols.slice(0, 6).join(', ')}.`);
  }
  if (evidenceItems.length === 0) {
    evidenceItems.push('Minimal textual or file evidence was provided in this submission.');
  }

  const strengths = [];
  if (textLen > 150) strengths.push('Included clear written explanation of implementation decisions.');
  if (signals.usesErrorHandling) strengths.push('Evidence of explicit error handling / boundary checks in submitted content.');
  if (signals.usesTests) strengths.push('Test assertions or verification scaffolding detected.');
  if (matchedSkills.length > 0) strengths.push(`Demonstrated alignment with campaign skills: ${matchedSkills.join(', ')}.`);
  if (strengths.length === 0) strengths.push('Submitted an initial artifact within the blind workflow.');

  const areasNeedingClarification = [];
  if (!signals.usesErrorHandling) {
    areasNeedingClarification.push('Error handling and invalid-input behavior should be verified with the candidate.');
  }
  if (!signals.usesTests) {
    areasNeedingClarification.push('Automated tests or reproducible verification steps were not clearly visible.');
  }
  if (requiredSkills.length > matchedSkills.length) {
    const missing = requiredSkills.filter((s) => !matchedSkills.includes(s)).slice(0, 4);
    areasNeedingClarification.push(`Verify hands-on proficiency in: ${missing.join(', ')}.`);
  }
  if (areasNeedingClarification.length === 0) {
    areasNeedingClarification.push('Explore scalability trade-offs and production failure modes in technical verification.');
  }

  const primaryArtifact =
    context.submission?.file_name ||
    (parsedArtifacts.extractedFiles[0] ?? null) ||
    (hasUrl ? context.submission.submission_url : 'your written submission notes');

  const firstSymbol = signals.symbols[0] || null;
  const firstSnippet =
    signals.sampleSnippets[0]?.slice(0, 110) ||
    (context.submission?.submission_text || '').trim().slice(0, 110) ||
    'the submitted solution outline';

  const assignmentTitle = assignment?.assignment_title || campaign?.job_title || 'this assignment';

  const questions = [
    {
      question_order: 1,
      category: 'Approach Understanding',
      difficulty: 'foundational',
      competency: 'Architecture & Problem Decomposition',
      evidence_reference: `Submission artifact: ${primaryArtifact} ("${firstSnippet}")`,
      question_text: `Walk through the core structure you chose in ${primaryArtifact} for "${assignmentTitle}". Why did you organize the solution this way instead of a simpler single-pass design?`,
      expected_answer_outline: 'Explains data flow, module boundaries, key assumptions, and why responsibilities were separated as submitted.',
    },
    {
      question_order: 2,
      category: 'Implementation Decisions',
      difficulty: 'medium',
      competency: matchedSkills[0] || 'Core Implementation',
      evidence_reference: firstSymbol
        ? `Observed symbol "${firstSymbol}" in ${primaryArtifact}`
        : `Submitted content in ${primaryArtifact}`,
      question_text: firstSymbol
        ? `In ${firstSymbol} (${primaryArtifact}), what specific design constraints shaped how inputs and state are handled, and what alternatives did you rule out?`
        : `In your implementation for "${assignmentTitle}", which step was hardest to get right and how did you verify its behavior?`,
      expected_answer_outline: 'Identifies concrete design trade-offs tied directly to their submitted logic rather than textbook definitions.',
    },
    {
      question_order: 3,
      category: 'Technical Concepts',
      difficulty: 'medium',
      competency: signals.imports[0] || matchedSkills[0] || 'Technical Fundamentals',
      evidence_reference:
        signals.imports.length > 0
          ? `Observed dependencies/imports: ${signals.imports.slice(0, 4).join(', ')}`
          : `Role skill focus: ${requiredSkills.slice(0, 3).join(', ') || campaign?.job_title}`,
      question_text:
        signals.imports.length > 0
          ? `Your submission uses ${signals.imports.slice(0, 3).join(', ')}. How do those choices behave under concurrent requests or unexpected state transitions?`
          : `Explain the primary technical concepts underlying your submission for ${campaign?.job_title} and how they prevent data corruption or stale state.`,
      expected_answer_outline: 'Demonstrates accurate mental model of underlying primitives (lifecycle, consistency, or data types used).',
    },
    {
      question_order: 4,
      category: 'Alternative Solutions',
      difficulty: 'medium',
      competency: 'Engineering Trade-offs',
      evidence_reference: `Submission snippet: "${firstSnippet}"`,
      question_text: `Suppose you had to rebuild ${primaryArtifact} without ${signals.imports[0] || 'your primary library/helper'}. What alternative architecture would you use and what would you gain or lose?`,
      expected_answer_outline: 'Compares time complexity, maintainability, operational overhead, and team velocity across two valid options.',
    },
    {
      question_order: 5,
      category: 'Edge Cases',
      difficulty: 'medium',
      competency: 'Boundary & Input Rigor',
      evidence_reference: `Referenced deliverable: ${primaryArtifact}`,
      question_text: `Looking at your submission for "${assignmentTitle}", what happens if an input payload is empty, duplicated, oversized, or arrives out of order?`,
      expected_answer_outline: 'Identifies concrete boundary cases and explains whether the current code guards them or needs additional checks.',
    },
    {
      question_order: 6,
      category: 'Error Handling',
      difficulty: 'medium',
      competency: 'Fault Tolerance & Recovery',
      evidence_reference: signals.usesErrorHandling
        ? 'Error handling patterns detected in submission'
        : 'Limited explicit error handling observed in parsed submission',
      question_text: signals.usesErrorHandling
        ? `Where in your submission could a downstream dependency or I/O call fail silently, and how do your catch/error paths surface actionable feedback without leaking internals?`
        : `Your current excerpt does not show full failure recovery paths. Where should validation, retries, or structured error responses live in your design?`,
      expected_answer_outline: 'Distinguishes user errors vs transient failures vs bugs, avoids silent failures, and avoids leaking sensitive stack traces.',
    },
    {
      question_order: 7,
      category: 'Performance Considerations',
      difficulty: 'advanced',
      competency: 'Scalability & Latency',
      evidence_reference: `Analyzed size (${signals.lineCount} non-empty lines) across ${primaryArtifact}`,
      question_text: `If traffic or dataset volume against your solution grew 100x tomorrow, which step in ${primaryArtifact} would become the first bottleneck and how would you measure it?`,
      expected_answer_outline: 'Pinpoints database/network/CPU hotspot, names profiling or query-plan metrics, and proposes caching/indexing/batching.',
    },
    {
      question_order: 8,
      category: 'Limitations',
      difficulty: 'medium',
      competency: 'Self-Critique & Honesty',
      evidence_reference: `Submission scope in ${primaryArtifact}`,
      question_text: `What is the biggest current limitation or technical debt item inside ${primaryArtifact} that you would flag before shipping it to production?`,
      expected_answer_outline: 'Candidly names a real limitation in their submission (auth edge case, missing tests, concurrency gap, hardcoding) without defensiveness.',
    },
    {
      question_order: 9,
      category: 'Improvements',
      difficulty: 'advanced',
      competency: 'Iteration & Testability',
      evidence_reference: signals.usesTests
        ? 'Test patterns detected in submission'
        : 'No automated test suite detected in parsed text',
      question_text: `With one extra day on "${assignmentTitle}", what specific refactoring or automated tests would give you the highest confidence before release?`,
      expected_answer_outline: 'Prioritizes high-value integration/unit tests, observability, or decoupling tied to actual risk in their work.',
    },
    {
      question_order: 10,
      category: 'Real-World Application',
      difficulty: 'advanced',
      competency: 'Production Readiness',
      evidence_reference: `Campaign role context: ${campaign?.job_title} (${campaign?.department || 'Engineering'})`,
      question_text: `In a real ${campaign?.job_title} production environment, how would you monitor, secure, and deploy updates to the component you built in ${primaryArtifact} with zero downtime?`,
      expected_answer_outline: 'Covers logging/metrics, secrets/access control, backward-compatible migrations/rollouts, and rollback strategy.',
    },
  ];

  return {
    overall_score,
    technical_score,
    problem_solving_score,
    completeness_score,
    confidence: parsedArtifacts.combinedText.length > 500 ? 'medium' : 'low',
    evaluation_status: 'mock_completed',
    evaluation_report: {
      evaluation_mode: 'mock_demo',
      provider_status: 'unconfigured_mock',
      model_used: 'none (mock_demo_mode)',
      notice:
        'Mock / Demo Evaluation Mode: No server AI provider key (OPENAI_API_KEY or GEMINI_API_KEY) is configured. Scores and questions below are deterministically grounded in parsed submission artifacts as a transparent placeholder.',
      requirement_coverage: coveragePct,
      matched_skills: matchedSkills,
      missing_skills: requiredSkills.filter((s) => !matchedSkills.includes(s)),
      strengths,
      areas_needing_clarification: areasNeedingClarification,
      evidence_items: evidenceItems,
      score_explanations: {
        overall: `Computed using campaign evaluation weights (or default 40/35/25 blend) in Mock/Demo mode.`,
        technical: `Based on parsed symbols (${signals.symbols.length}), error handling (${signals.usesErrorHandling ? 'yes' : 'not detected'}), tests (${signals.usesTests ? 'yes' : 'not detected'}), and matched campaign skills.`,
        problem_solving: `Based on solution rationale length (${textLen} chars) and architectural patterns observed.`,
        completeness: `Based on delivered text notes, attached artifacts (${hasFile ? context.submission.file_name : 'none'}), and project link (${hasUrl ? 'provided' : 'none'}).`,
      },
      parsed_sources: parsedArtifacts.parsersUsed,
      extracted_files: parsedArtifacts.extractedFiles,
      attempt_count: 1,
    },
    questions,
  };
}

function buildEvaluationPrompt(context, parsedArtifacts) {
  return `You are a senior blind technical evaluator for MeritIQ.
Evaluate ONLY the actual evidence in the submission below against the company's campaign-specific criteria.
CRITICAL RULES:
1. NEVER fabricate files, symbols, or claims not present in the parsed submission content.
2. NEVER judge or penalize based on English fluency style, presumed accent, or AI-text suspicion.
3. Generate EXACTLY 10 personalized technical questions matching the 10 dimensions below, each referencing concrete parts/decisions of THIS submission.
4. Return valid JSON ONLY matching the schema:
{
  "technical_score": number (0-100),
  "problem_solving_score": number (0-100),
  "completeness_score": number (0-100),
  "requirement_coverage": number (0-100),
  "confidence": "low" | "medium" | "high",
  "strengths": string[],
  "areas_needing_clarification": string[],
  "evidence_items": string[],
  "score_explanations": { "overall": string, "technical": string, "problem_solving": string, "completeness": string },
  "questions": [
    {
      "question_order": 1..10,
      "category": string,
      "difficulty": "foundational" | "medium" | "advanced",
      "competency": string,
      "evidence_reference": string,
      "question_text": string,
      "expected_answer_outline": string
    }
  ]
}

10 REQUIRED QUESTION CATEGORIES (in order 1..10):
${QUESTION_DIMENSIONS.map((d) => `${d.order}. ${d.category} (default difficulty: ${d.difficulty})`).join('\n')}

CAMPAIGN CONTEXT:
Role: ${context.campaign?.job_title} (${context.campaign?.department})
Assignment Title: ${context.assignment?.assignment_title}
Instructions: ${context.assignment?.instructions}
Rubric: ${context.assignment?.evaluation_rubric}
Required Capabilities: ${context.criteria?.required_capabilities}
Problem Solving Expectations: ${context.criteria?.problem_solving_expectations}
Evaluation Parameters: ${JSON.stringify(context.criteria?.evaluation_parameters || [])}
Skills: ${JSON.stringify(context.skills || [])}

ANONYMOUS SUBMISSION EVIDENCE (ID: ${context.application?.anonymous_applicant_id}):
Written Text:
${(context.submission?.submission_text || '').slice(0, 6000)}

External URL: ${context.submission?.submission_url || 'None'}
URL Summary: ${JSON.stringify(parsedArtifacts.urlSummary || null)}
Attached File: ${context.submission?.file_name || 'None'}
Parsed File Content:
${parsedArtifacts.combinedText.slice(0, 14000)}`;
}

async function callOpenAIJson(prompt, apiKey, model) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return strict valid JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  return JSON.parse(content);
}

async function callGeminiJson(prompt, apiKey, model) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return JSON.parse(raw);
}

function normalizeLiveAIOutput(raw, context, parsedArtifacts, providerInfo, attemptCount) {
  const technical_score = clampScore(raw.technical_score, 70);
  const problem_solving_score = clampScore(raw.problem_solving_score, 70);
  const completeness_score = clampScore(raw.completeness_score, 70);
  const overall_score = computeWeightedCampaignScore(
    { technical_score, problem_solving_score, completeness_score },
    context.criteria?.evaluation_parameters
  );

  const mockFallback = buildGroundedMockEvaluation(context, parsedArtifacts);
  const incomingQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const questions = QUESTION_DIMENSIONS.map((dim, idx) => {
    const item = incomingQuestions[idx] || {};
    const fallbackItem = mockFallback.questions[idx];
    const diff = ['foundational', 'medium', 'advanced'].includes(item.difficulty)
      ? item.difficulty
      : dim.difficulty;
    return {
      question_order: dim.order,
      category: String(item.category || dim.category),
      difficulty: diff,
      competency: String(item.competency || fallbackItem.competency),
      evidence_reference: String(item.evidence_reference || fallbackItem.evidence_reference),
      question_text: String(item.question_text || fallbackItem.question_text),
      expected_answer_outline: String(
        item.expected_answer_outline || fallbackItem.expected_answer_outline
      ),
    };
  });

  const confidence = ['low', 'medium', 'high'].includes(raw.confidence)
    ? raw.confidence
    : 'medium';

  return {
    overall_score,
    technical_score,
    problem_solving_score,
    completeness_score,
    confidence,
    evaluation_status: 'completed',
    evaluation_report: {
      evaluation_mode: 'live_ai',
      provider_status: 'connected',
      model_used: `${providerInfo.provider}:${providerInfo.model}`,
      notice: `Evaluated by server-side ${providerInfo.provider} (${providerInfo.model}). Human reviewer approval is still required before shortlisting.`,
      requirement_coverage: clampScore(raw.requirement_coverage, overall_score),
      strengths: Array.isArray(raw.strengths) ? raw.strengths : mockFallback.evaluation_report.strengths,
      areas_needing_clarification: Array.isArray(raw.areas_needing_clarification)
        ? raw.areas_needing_clarification
        : mockFallback.evaluation_report.areas_needing_clarification,
      evidence_items: Array.isArray(raw.evidence_items)
        ? raw.evidence_items
        : mockFallback.evaluation_report.evidence_items,
      score_explanations: raw.score_explanations || mockFallback.evaluation_report.score_explanations,
      parsed_sources: parsedArtifacts.parsersUsed,
      extracted_files: parsedArtifacts.extractedFiles,
      attempt_count: attemptCount,
    },
    questions,
  };
}

export async function runSubmissionEvaluation(context, parsedArtifacts) {
  const providerInfo = getConfiguredAIProviderInfo();
  if (!providerInfo.configured) {
    return buildGroundedMockEvaluation(context, parsedArtifacts);
  }

  const prompt = buildEvaluationPrompt(context, parsedArtifacts);
  const maxAttempts = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const rawJson =
        providerInfo.provider === 'openai'
          ? await callOpenAIJson(prompt, process.env.OPENAI_API_KEY.trim(), providerInfo.model)
          : await callGeminiJson(prompt, process.env.GEMINI_API_KEY.trim(), providerInfo.model);

      return normalizeLiveAIOutput(rawJson, context, parsedArtifacts, providerInfo, attempt);
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }

  // Fallback with explicit failure logging inside evaluation_report
  const fallback = buildGroundedMockEvaluation(context, parsedArtifacts);
  return {
    ...fallback,
    evaluation_status: 'mock_completed',
    evaluation_report: {
      ...fallback.evaluation_report,
      provider_status: 'provider_error_fallback',
      model_used: `${providerInfo.provider}:${providerInfo.model} (failed)`,
      attempt_count: maxAttempts,
      error_log: lastError?.message || 'AI provider request failed after retries.',
      notice: `Server AI provider (${providerInfo.provider}) failed (${lastError?.message || 'error'}). Showing deterministic mock fallback for continuity.`,
    },
  };
}

export async function summarizeCandidateAnswer({ questionText, expectedOutline, responseText }) {
  const providerInfo = getConfiguredAIProviderInfo();
  const trimmed = String(responseText || '').trim();
  if (!trimmed) {
    return {
      mode: 'empty',
      summary: 'No written candidate response recorded yet.',
    };
  }

  if (!providerInfo.configured) {
    const keyTerms = String(expectedOutline || '')
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((w) => w.length >= 4);
    const matchedTerms = Array.from(
      new Set(keyTerms.filter((w) => trimmed.toLowerCase().includes(w)))
    ).slice(0, 6);

    return {
      mode: 'mock_demo',
      summary: `Mock Summary (no AI key configured): Response has ${trimmed.length} chars. Technical alignment keywords matched from expected outline: ${matchedTerms.length > 0 ? matchedTerms.join(', ') : 'none matched directly — human review recommended'}.`,
    };
  }

  const prompt = `Summarize the candidate's technical explanation objectively based ONLY on technical concepts and accuracy (ignore grammar, fluency style, or wording polish).
Question: ${questionText}
Expected Technical Points: ${expectedOutline}
Candidate Written Answer: ${trimmed.slice(0, 4000)}
Return JSON: { "summary": string }`;

  try {
    const json =
      providerInfo.provider === 'openai'
        ? await callOpenAIJson(prompt, process.env.OPENAI_API_KEY.trim(), providerInfo.model)
        : await callGeminiJson(prompt, process.env.GEMINI_API_KEY.trim(), providerInfo.model);
    return {
      mode: 'live_ai',
      summary: String(json.summary || 'Summary generated.'),
    };
  } catch (err) {
    return {
      mode: 'error',
      summary: `AI summary unavailable (${err?.message || 'error'}). Please evaluate response manually.`,
    };
  }
}
