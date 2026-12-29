import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import {
  extractTextFromBuffer,
  fetchSafeProjectUrlSummary,
  MAX_SUBMISSION_FILE_BYTES,
  validateSubmissionArtifactMeta,
} from './submissionParsers.mjs';
import {
  getConfiguredAIProviderInfo,
  runSubmissionEvaluation,
  summarizeCandidateAnswer,
} from './evaluatorCore.mjs';
import {
  rankCampaignCandidates,
  validateRankingWeights,
} from './rankingEngine.mjs';

// Load local env vars without leaking keys to frontend
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const ROOT_DIR = process.cwd();
loadEnvFile(path.join(ROOT_DIR, '.env.local'));
loadEnvFile(path.join(ROOT_DIR, 'server', '.env'));

const PORT = Number(process.env.PORT || 8787);
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

const MAX_BODY_BYTES = 256 * 1024; // 256 KB JSON cap

const ALLOWED_ORIGINS = new Set(
  [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    ...(process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL.trim()}`] : []),
  ].filter(Boolean)
);

function resolveCorsOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return 'http://localhost:5173';
  if (ALLOWED_ORIGINS.has(origin)) return origin;
  return 'http://localhost:5173';
}

function sendJson(req, res, statusCode, payload) {
  const allowOrigin = resolveCorsOrigin(req);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': allowOrigin,
    Vary: 'Origin',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function createUserScopedSupabase(authHeader) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Supabase URL/key not configured on evaluation server.');
  }
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    const allowOrigin = resolveCorsOrigin(req);
    res.writeHead(204, {
      'Access-Control-Allow-Origin': allowOrigin,
      Vary: 'Origin',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    });
    res.end();
    return;
  }

  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/health') {
    const providerInfo = getConfiguredAIProviderInfo();
    sendJson(req, res, 200, {
      ok: true,
      service: 'meritiq-ai-evaluator',
      provider_configured: providerInfo.configured,
      provider: providerInfo.provider,
      model: providerInfo.model,
    });
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/evaluate-submission') {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendJson(req, res, 401, { ok: false, error: 'Missing authenticated Bearer token.' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err.message });
      return;
    }

    const submissionId = String(body.submissionId || '').trim();
    if (!/^[0-9a-fA-F-]{36}$/.test(submissionId)) {
      sendJson(req, res, 400, { ok: false, error: 'Valid submissionId UUID is required.' });
      return;
    }

    try {
      const supabase = createUserScopedSupabase(authHeader);

      // 1. Fetch blind evaluation context via company-scoped RPC
      const { data: context, error: ctxError } = await supabase.rpc(
        'get_company_evaluation_context',
        { p_submission_id: submissionId }
      );

      if (ctxError || !context) {
        sendJson(req, res, 403, {
          ok: false,
          error: ctxError?.message || 'Unauthorized or submission not found.',
        });
        return;
      }

      // 2. Check existing evaluation to prevent duplicate creation
      const { data: existingEval } = await supabase
        .from('assignment_evaluations')
        .select('id, evaluation_status')
        .eq('submission_id', submissionId)
        .maybeSingle();

      if (existingEval && !body.forceReevaluate) {
        sendJson(req, res, 409, {
          ok: false,
          code: 'already_evaluated',
          evaluationId: existingEval.id,
          error: 'An evaluation already exists for this submission.',
        });
        return;
      }

      // 3. Validate & parse submission artifacts safely (never executing code)
      const parsersUsed = ['written-text-parser'];
      const extractedFiles = [];
      let combinedText = String(context.submission?.submission_text || '');

      const filePath = context.submission?.file_path;
      const fileName = context.submission?.file_name;
      const fileSizeBytes = context.submission?.file_size_bytes;

      if (filePath && fileName) {
        const metaErr = validateSubmissionArtifactMeta(fileName, fileSizeBytes);
        if (metaErr) {
          sendJson(req, res, 400, { ok: false, error: metaErr });
          return;
        }

        const { data: fileBlob, error: dlError } = await supabase.storage
          .from('assignment-submissions')
          .download(filePath);

        if (!dlError && fileBlob) {
          const arrayBuf = await fileBlob.arrayBuffer();
          if (arrayBuf.byteLength <= MAX_SUBMISSION_FILE_BYTES) {
            const parsed = extractTextFromBuffer(fileName, Buffer.from(arrayBuf));
            parsersUsed.push(parsed.parserUsed);
            extractedFiles.push(...parsed.extractedFiles);
            combinedText += `\n\n${parsed.text}`;
          }
        }
      }

      const urlSummary = await fetchSafeProjectUrlSummary(context.submission?.submission_url);
      if (urlSummary?.accessible && urlSummary?.excerpt) {
        parsersUsed.push(`url:${urlSummary.sourceType}`);
        combinedText += `\n\n--- PROJECT LINK EXCERPT ---\n${urlSummary.excerpt}`;
      }

      // 4. Mark evaluation processing (or upsert initial status)
      const evaluationResult = await runSubmissionEvaluation(context, {
        parsersUsed: Array.from(new Set(parsersUsed)),
        extractedFiles,
        urlSummary,
        combinedText,
      });

      // 5. Persist evaluation & 10 personalized questions under caller's RLS
      const { data: savedEval, error: saveEvalErr } = await supabase
        .from('assignment_evaluations')
        .upsert(
          {
            submission_id: submissionId,
            overall_score: evaluationResult.overall_score,
            technical_score: evaluationResult.technical_score,
            problem_solving_score: evaluationResult.problem_solving_score,
            completeness_score: evaluationResult.completeness_score,
            evaluation_report: evaluationResult.evaluation_report,
            confidence: evaluationResult.confidence,
            evaluation_status: evaluationResult.evaluation_status,
          },
          { onConflict: 'submission_id' }
        )
        .select('*')
        .single();

      if (saveEvalErr || !savedEval) {
        sendJson(req, res, 500, {
          ok: false,
          error: saveEvalErr?.message || 'Failed to save evaluation to PostgreSQL.',
        });
        return;
      }

      // Replace questions cleanly if re-evaluating
      await supabase
        .from('personalized_questions')
        .delete()
        .eq('evaluation_id', savedEval.id);

      const questionRows = evaluationResult.questions.map((q) => ({
        evaluation_id: savedEval.id,
        question_order: q.question_order,
        category: q.category,
        question_text: q.question_text,
        competency: q.competency,
        difficulty: q.difficulty,
        evidence_reference: q.evidence_reference,
        expected_answer_outline: q.expected_answer_outline,
      }));

      const { data: savedQuestions, error: qErr } = await supabase
        .from('personalized_questions')
        .insert(questionRows)
        .select('*')
        .order('question_order', { ascending: true });

      if (qErr) {
        sendJson(req, res, 500, {
          ok: false,
          error: qErr.message || 'Evaluation saved, but questions insertion failed.',
        });
        return;
      }

      sendJson(req, res, 200, {
        ok: true,
        evaluation: savedEval,
        questions: savedQuestions ?? [],
      });
    } catch (err) {
      sendJson(req, res, 500, {
        ok: false,
        error: err?.message || 'Unexpected evaluation backend error.',
      });
    }
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/recalculate-rankings') {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendJson(req, res, 401, { ok: false, error: 'Missing authenticated Bearer token.' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err.message });
      return;
    }

    const campaignId = String(body.campaignId || '').trim();
    if (!/^[0-9a-fA-F-]{36}$/.test(campaignId)) {
      sendJson(req, res, 400, { ok: false, error: 'Valid campaignId UUID is required.' });
      return;
    }

    try {
      const supabase = createUserScopedSupabase(authHeader);

      const {
        data: { user: authCaller },
      } = await supabase.auth.getUser();

      // 1. Fetch blind inputs under company ownership RPC
      const { data: inputs, error: inputErr } = await supabase.rpc(
        'get_company_ranking_inputs',
        { p_campaign_id: campaignId }
      );

      if (inputErr || !inputs) {
        sendJson(req, res, 403, {
          ok: false,
          error: inputErr?.message || 'Unauthorized or campaign not found.',
        });
        return;
      }

      const weightCheck = validateRankingWeights(inputs.config);
      if (!weightCheck.valid) {
        sendJson(req, res, 400, { ok: false, error: weightCheck.error });
        return;
      }

      // 2. Compute normalized scores, rankings & grounded explanations on trusted server
      const ranked = rankCampaignCandidates(inputs);

      if (ranked.length > 0) {
        const rows = ranked.map((r) => ({
          application_id: r.application_id,
          campaign_id: campaignId,
          overall_score: r.overall_score,
          score_breakdown: r.score_breakdown,
          ranking_position: r.ranking_position,
          evaluation_status: r.evaluation_status,
          explanation: r.explanation,
          calculated_at: new Date().toISOString(),
        }));

        const { error: upsertErr } = await supabase
          .from('candidate_rankings')
          .upsert(rows, { onConflict: 'application_id' });

        if (upsertErr) {
          sendJson(req, res, 500, { ok: false, error: upsertErr.message });
          return;
        }
      }

      await supabase.from('ranking_audit_logs').insert({
        campaign_id: campaignId,
        triggered_by: authCaller?.id ?? null,
        trigger_reason: String(body.triggerReason || 'manual_recalculate'),
        config_version: Number(inputs.config?.config_version || 1),
        summary: {
          candidate_count: ranked.length,
          evaluated_count: ranked.filter((r) => r.overall_score !== null).length,
          pending_count: ranked.filter((r) => r.overall_score === null).length,
        },
      });

      sendJson(req, res, 200, {
        ok: true,
        config: inputs.config,
        rankings: ranked,
      });
    } catch (err) {
      sendJson(req, res, 500, {
        ok: false,
        error: err?.message || 'Unexpected ranking calculation error.',
      });
    }
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/summarize-response') {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendJson(req, res, 401, { ok: false, error: 'Authentication required.' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err.message });
      return;
    }

    try {
      const supabase = createUserScopedSupabase(authHeader);
      const {
        data: { user },
        error: authErr,
      } = await supabase.auth.getUser();
      if (authErr || !user) {
        sendJson(req, res, 401, { ok: false, error: 'Invalid or expired authentication token.' });
        return;
      }

      const responseText = String(body.responseText || '').slice(0, 10000);
      if (!responseText.trim()) {
        sendJson(req, res, 400, { ok: false, error: 'responseText is required.' });
        return;
      }

      const result = await summarizeCandidateAnswer({
        questionText: String(body.questionText || '').slice(0, 2000),
        expectedOutline: String(body.expectedOutline || '').slice(0, 4000),
        responseText,
      });
      sendJson(req, res, 200, { ok: true, ...result });
    } catch (err) {
      sendJson(req, res, 500, { ok: false, error: err?.message || 'Summarization failed.' });
    }
    return;
  }

  // Week 5 Secure Identity Reveal Endpoints (delegating strictly under caller JWT & PostgreSQL RLS)
  if (req.method === 'GET' && urlPath === '/api/shortlisted-candidates') {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendJson(req, res, 401, { ok: false, error: 'Missing authenticated Bearer token.' });
      return;
    }

    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const campaignId = String(reqUrl.searchParams.get('campaignId') || '').trim();
    if (!/^[0-9a-fA-F-]{36}$/.test(campaignId)) {
      sendJson(req, res, 400, { ok: false, error: 'Valid campaignId UUID is required.' });
      return;
    }

    try {
      const supabase = createUserScopedSupabase(authHeader);
      const { data, error } = await supabase.rpc('get_shortlisted_campaign_candidates', {
        p_campaign_id: campaignId,
      });

      if (error || !data) {
        sendJson(req, res, 403, {
          ok: false,
          error: error?.message || 'Identity reveal blocked or unauthorized.',
        });
        return;
      }

      sendJson(req, res, 200, { ok: true, ...data });
    } catch (err) {
      sendJson(req, res, 500, { ok: false, error: err?.message || 'Identity reveal error.' });
    }
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/reveal-candidate-action') {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendJson(req, res, 401, { ok: false, error: 'Missing authenticated Bearer token.' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err.message });
      return;
    }

    const campaignId = String(body.campaignId || '').trim();
    const applicationId = String(body.applicationId || '').trim();
    const action = String(body.action || '').trim();
    const purpose = String(body.purpose || 'post_shortlist_interview_coordination').trim();
    const storagePath = body.storagePath ? String(body.storagePath).trim() : null;

    if (!/^[0-9a-fA-F-]{36}$/.test(campaignId) || !/^[0-9a-fA-F-]{36}$/.test(applicationId)) {
      sendJson(req, res, 400, { ok: false, error: 'Valid campaignId and applicationId UUIDs required.' });
      return;
    }

    try {
      const supabase = createUserScopedSupabase(authHeader);
      const { data: logId, error: logErr } = await supabase.rpc('record_identity_access_action', {
        p_campaign_id: campaignId,
        p_application_id: applicationId,
        p_action: action,
        p_purpose: purpose,
      });

      if (logErr) {
        sendJson(req, res, 403, { ok: false, error: logErr.message });
        return;
      }

      let signedUrl = null;
      if (action === 'download_resume' && storagePath) {
        const { data: signData, error: signErr } = await supabase.storage
          .from('applicant-resumes')
          .createSignedUrl(storagePath, 120);
        if (signErr || !signData?.signedUrl) {
          sendJson(req, res, 403, {
            ok: false,
            error: signErr?.message || 'Unauthorized resume storage access.',
          });
          return;
        }
        signedUrl = signData.signedUrl;
      }

      sendJson(req, res, 200, { ok: true, logId, signedUrl });
    } catch (err) {
      sendJson(req, res, 500, { ok: false, error: err?.message || 'Reveal audit error.' });
    }
    return;
  }

  // Server-side MeitY Bhashini Translation Proxy (secrets stay strictly in server process.env)
  if (req.method === 'POST' && urlPath === '/api/bhashini/translate') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err?.message || 'Invalid JSON body.' });
      return;
    }

    const text = String(body.text || '').trim();
    const sourceLang = String(body.sourceLang || 'en').slice(0, 5);
    const targetLang = String(body.targetLang || 'hi').slice(0, 5);
    const apiKey = process.env.BHASHINI_API_KEY || '';
    const inferenceUrl =
      process.env.BHASHINI_INFERENCE_URL ||
      'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';
    const serviceId = process.env.BHASHINI_NMT_SERVICE_ID || '';

    if (!text || !apiKey || !serviceId) {
      sendJson(req, res, 200, {
        ok: true,
        mode: 'cached',
        translatedText: text,
        notice: 'Bhashini Live API credentials not set on server — using graceful cached fallback.',
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3200);
    try {
      const resp = await fetch(inferenceUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: apiKey,
        },
        body: JSON.stringify({
          pipelineTasks: [
            {
              taskType: 'translation',
              config: {
                language: { sourceLanguage: sourceLang, targetLanguage: targetLang },
                serviceId,
              },
            },
          ],
          inputData: { input: [{ source: text }] },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await resp.json();
      const translatedText =
        data?.pipelineResponse?.[0]?.output?.[0]?.target || text;
      sendJson(req, res, 200, { ok: true, mode: 'live', translatedText });
    } catch {
      clearTimeout(timeoutId);
      sendJson(req, res, 200, {
        ok: true,
        mode: 'cached',
        translatedText: text,
        notice: 'Bhashini Live API timed out — fell back gracefully.',
      });
    }
    return;
  }

  // Server-side MeitY Bhashini ASR Proxy (audio base64 -> text with timeout guard)
  if (req.method === 'POST' && urlPath === '/api/bhashini/asr') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: err?.message || 'Invalid JSON body.' });
      return;
    }

    const audioBase64 = String(body.audioBase64 || '').trim();
    const sourceLang = String(body.sourceLang || 'en').slice(0, 5);
    const apiKey = process.env.BHASHINI_API_KEY || '';
    const inferenceUrl =
      process.env.BHASHINI_INFERENCE_URL ||
      'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';
    const serviceId = process.env.BHASHINI_ASR_SERVICE_ID || '';

    if (!audioBase64 || !apiKey || !serviceId) {
      sendJson(req, res, 200, {
        ok: false,
        mode: 'cached',
        transcript: '',
        notice: 'Bhashini Live ASR not configured — client Web Speech or text typing active.',
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(inferenceUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: apiKey,
        },
        body: JSON.stringify({
          pipelineTasks: [
            {
              taskType: 'asr',
              config: {
                language: { sourceLanguage: sourceLang },
                serviceId,
                audioFormat: 'wav',
                samplingRate: 16000,
              },
            },
          ],
          inputData: { audio: [{ audioContent: audioBase64 }] },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await resp.json();
      const transcript = data?.pipelineResponse?.[0]?.output?.[0]?.source || '';
      sendJson(req, res, 200, { ok: Boolean(transcript), mode: 'live', transcript });
    } catch {
      clearTimeout(timeoutId);
      sendJson(req, res, 200, {
        ok: false,
        mode: 'cached',
        transcript: '',
        notice: 'Bhashini ASR timed out — please continue typing.',
      });
    }
    return;
  }

  sendJson(req, res, 404, { ok: false, error: 'Route not found.' });
});

server.listen(PORT, '127.0.0.1', () => {
  const info = getConfiguredAIProviderInfo();
  console.log(
    `[MeritIQ AI Evaluation Server] Listening on http://127.0.0.1:${PORT} | AI Configured: ${info.configured} (${info.model})`
  );
});
