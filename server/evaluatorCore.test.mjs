import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  extractSubmissionCodeSignals,
  extractTextFromBuffer,
  fetchSafeProjectUrlSummary,
  validateSubmissionArtifactMeta,
} from './submissionParsers.mjs';
import {
  runSubmissionEvaluation,
  summarizeCandidateAnswer,
} from './evaluatorCore.mjs';

function makeMinimalZip(fileName, contentStr) {
  const nameBuf = Buffer.from(fileName, 'utf8');
  const rawData = Buffer.from(contentStr, 'utf8');
  const compressed = zlib.deflateRawSync(rawData);

  const header = Buffer.alloc(30 + nameBuf.length);
  header.writeUInt32LE(0x04034b50, 0); // Local file header signature
  header.writeUInt16LE(20, 4); // version
  header.writeUInt16LE(0, 6); // flags
  header.writeUInt16LE(8, 8); // compression method: deflate
  header.writeUInt32LE(compressed.length, 18); // compressed size
  header.writeUInt32LE(rawData.length, 22); // uncompressed size
  header.writeUInt16LE(nameBuf.length, 26); // filename length
  header.writeUInt16LE(0, 28); // extra len
  nameBuf.copy(header, 30);

  return Buffer.concat([header, compressed]);
}

test('validateSubmissionArtifactMeta rejects disallowed extensions and oversized files', () => {
  assert.ok(validateSubmissionArtifactMeta('malware.exe', 1024)?.includes('Unsupported'));
  assert.ok(validateSubmissionArtifactMeta('big.pdf', 20 * 1024 * 1024)?.includes('exceeds'));
  assert.equal(validateSubmissionArtifactMeta('solution.py', 2048), null);
  assert.equal(validateSubmissionArtifactMeta('report.pdf', 2048), null);
});

test('extractTextFromBuffer parses source code, ipynb, zip, and pdf safely', () => {
  const pySrc = Buffer.from('import asyncio\nasync def rateLimiter(user_id):\n  try:\n    return True\n  except Exception as err:\n    raise err\n');
  const pyParsed = extractTextFromBuffer('limiter.py', pySrc);
  assert.equal(pyParsed.parserUsed, 'utf8-source-parser');
  assert.match(pyParsed.text, /rateLimiter/);

  const nbJson = Buffer.from(
    JSON.stringify({
      cells: [
        { cell_type: 'markdown', source: ['# Data Cleaning Pipeline'] },
        { cell_type: 'code', source: ['import pandas as pd\ndef clean_rows(df):\n    return df.dropna()'] },
      ],
    })
  );
  const nbParsed = extractTextFromBuffer('analysis.ipynb', nbJson);
  assert.equal(nbParsed.parserUsed, 'jupyter-notebook-json');
  assert.match(nbParsed.text, /clean_rows/);

  const zipBuf = makeMinimalZip('src/authGuard.ts', 'export async function verifySessionToken(jwt: string) { try { return jwt.length > 10; } catch { return false; } }');
  const zipParsed = extractTextFromBuffer('repo.zip', zipBuf);
  assert.equal(zipParsed.parserUsed, 'zip-archive-inspector');
  assert.deepEqual(zipParsed.extractedFiles, ['src/authGuard.ts']);
  assert.match(zipParsed.text, /verifySessionToken/);

  const pdfBuf = Buffer.from('%PDF-1.4\n(MeritIQ Blind Evaluation Design Report) Tj\n%%EOF', 'latin1');
  const pdfParsed = extractTextFromBuffer('design.pdf', pdfBuf);
  assert.equal(pdfParsed.parserUsed, 'pdf-text-stream-extractor');
  assert.match(pdfParsed.text, /MeritIQ Blind Evaluation Design Report/);
});

test('runSubmissionEvaluation produces weighted scores and 10 submission-grounded questions in Mock/Demo mode', async () => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const sampleCode = `
    import { createClient } from '@supabase/supabase-js';
    export async function handleSupabaseSessionLogin(email, password) {
      try {
        const res = await fetch('/api/login');
        if (!res.ok) throw new Error('Auth failed');
        return res;
      } catch (err) {
        return { error: err.message };
      }
    }
  `;

  const signals = extractSubmissionCodeSignals(sampleCode);
  assert.ok(signals.symbols.includes('handleSupabaseSessionLogin'));
  assert.equal(signals.usesErrorHandling, true);

  const context = {
    submission: {
      submission_text: 'Implemented React + Supabase Auth flow with explicit error handling and RLS.',
      file_name: 'authHandler.ts',
      submission_url: 'https://github.com/example/meritiq-task',
    },
    application: { anonymous_applicant_id: 'MI-8812ABCD' },
    campaign: { job_title: 'Full-Stack React Engineer', department: 'Platform' },
    assignment: { assignment_title: 'Build Auth & RLS Role Guard' },
    criteria: {
      evaluation_parameters: [
        { name: 'Technical Quality', weight: 50 },
        { name: 'Problem Solving', weight: 30 },
        { name: 'Completeness', weight: 20 },
      ],
    },
    skills: [
      { skill_name: 'React', skill_category: 'required_technical' },
      { skill_name: 'Supabase', skill_category: 'required_technical' },
    ],
  };

  const result = await runSubmissionEvaluation(context, {
    parsersUsed: ['written-text-parser', 'utf8-source-parser'],
    extractedFiles: ['authHandler.ts'],
    urlSummary: null,
    combinedText: `${context.submission.submission_text}\n${sampleCode}`,
  });

  assert.equal(result.evaluation_status, 'mock_completed');
  assert.equal(result.evaluation_report.evaluation_mode, 'mock_demo');
  assert.ok(result.overall_score >= 0 && result.overall_score <= 100);
  assert.equal(result.questions.length, 10);
  assert.equal(result.questions[0].category, 'Approach Understanding');
  assert.equal(result.questions[9].category, 'Real-World Application');
  assert.ok(
    result.questions.some((q) => q.evidence_reference.includes('authHandler.ts') || q.evidence_reference.includes('handleSupabaseSessionLogin'))
  );
});

test('runSubmissionEvaluation handles failed live AI provider call cleanly with fallback log', async () => {
  process.env.OPENAI_API_KEY = 'sk-invalid-test-key';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('Upstream error', { status: 500 });

  try {
    const result = await runSubmissionEvaluation(
      {
        submission: { submission_text: 'Simple algorithm implementation in Python.' },
        application: { anonymous_applicant_id: 'MI-11223344' },
        campaign: { job_title: 'Backend Intern', department: 'Core' },
        assignment: { assignment_title: 'Rate Limiter' },
        criteria: { evaluation_parameters: [] },
        skills: [],
      },
      {
        parsersUsed: ['written-text-parser'],
        extractedFiles: [],
        urlSummary: null,
        combinedText: 'def allow_request(key): return True',
      }
    );

    assert.equal(result.evaluation_report.provider_status, 'provider_error_fallback');
    assert.equal(result.evaluation_report.attempt_count, 2);
    assert.match(result.evaluation_report.error_log, /OpenAI HTTP 500/);
    assert.equal(result.questions.length, 10);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.OPENAI_API_KEY;
  }
});

test('summarizeCandidateAnswer runs cleanly in mock mode without penalizing style', async () => {
  const res = await summarizeCandidateAnswer({
    questionText: 'How does RLS prevent cross-tenant reads?',
    expectedOutline: 'Uses auth.uid() policy scoping per user/company ownership',
    responseText: 'Every select policy checks auth.uid() and company ownership helper.',
  });
  assert.equal(res.mode, 'mock_demo');
  assert.match(res.summary, /ownership|policy|auth/i);
});

test('fetchSafeProjectUrlSummary blocks localhost, IPv6 loopback, private metadata IPs, and CGNAT', async () => {
  const blockedUrls = [
    'http://localhost:8787/health',
    'http://127.0.0.1:54321',
    'http://[::1]:8080/secret',
    'http://169.254.169.254/latest/meta-data/',
    'http://100.64.0.1/internal',
    'ftp://example.com/file',
  ];
  for (const url of blockedUrls) {
    const res = await fetchSafeProjectUrlSummary(url);
    assert.equal(res.accessible, false, `Expected blocked URL: ${url}`);
    assert.match(res.note, /Blocked/i);
  }
});
