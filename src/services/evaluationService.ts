import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';
import type {
  AssignmentEvaluation,
  CandidateQuestionResponse,
  EvaluationBundle,
  EvaluatorHealthStatus,
  FinalReviewStatus,
  PersonalizedQuestion,
  ResponseReviewStatus,
  ReviewerEvaluation,
} from '@/types/evaluation';

export function getEvaluatorEndpointUrl(): string | null {
  const configured = (import.meta.env.VITE_AI_EVALUATOR_ENDPOINT as string | undefined)?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return 'http://localhost:8787';
  }
  return null;
}

function mapEvalError(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Week 4 evaluation tables are not installed yet. Run supabase/migrations/005_meritiq_week4_evaluations.sql in Supabase SQL Editor.';
  }
  if (msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'You are not authorized to access evaluation records for this campaign.';
  }
  return error.message;
}

export async function checkEvaluatorHealth(): Promise<EvaluatorHealthStatus> {
  const baseUrl = getEvaluatorEndpointUrl();
  if (!baseUrl) {
    return {
      reachable: false,
      providerConfigured: false,
      provider: 'none',
      model: 'unconfigured',
    };
  }

  try {
    const res = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      return { reachable: false, providerConfigured: false, provider: 'none', model: 'offline' };
    }
    const json = (await res.json()) as {
      provider_configured?: boolean;
      provider?: string;
      model?: string;
    };
    return {
      reachable: true,
      providerConfigured: Boolean(json.provider_configured),
      provider: json.provider || 'none',
      model: json.model || 'none (mock_demo_mode)',
    };
  } catch {
    return {
      reachable: false,
      providerConfigured: false,
      provider: 'none',
      model: 'offline',
    };
  }
}

export async function fetchCompanyEvaluations(): Promise<
  AuthServiceResponse<Record<string, EvaluationBundle>>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data: evalsData, error: evalsErr } = await supabase
    .from('assignment_evaluations')
    .select('*')
    .order('updated_at', { ascending: false });

  if (evalsErr) {
    return {
      ok: false,
      code: 'network_error',
      message: mapEvalError(evalsErr, 'Failed to load AI assignment evaluations.'),
    };
  }

  const evals = (evalsData ?? []) as AssignmentEvaluation[];
  if (evals.length === 0) {
    return { ok: true, message: 'No evaluations generated yet.', data: {} };
  }

  const evalIds = evals.map((e) => e.id);

  const [questionsRes, reviewerRes] = await Promise.all([
    supabase
      .from('personalized_questions')
      .select('*')
      .in('evaluation_id', evalIds)
      .order('question_order', { ascending: true }),
    supabase.from('reviewer_evaluations').select('*').in('evaluation_id', evalIds),
  ]);

  if (questionsRes.error || reviewerRes.error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapEvalError(
        questionsRes.error || reviewerRes.error,
        'Failed to load evaluation questions or reviewer notes.'
      ),
    };
  }

  const questions = (questionsRes.data ?? []) as PersonalizedQuestion[];
  const reviewerEvals = (reviewerRes.data ?? []) as ReviewerEvaluation[];
  const questionIds = questions.map((q) => q.id);

  let responses: CandidateQuestionResponse[] = [];
  if (questionIds.length > 0) {
    const respRes = await supabase
      .from('candidate_question_responses')
      .select('*')
      .in('question_id', questionIds);
    if (!respRes.error && respRes.data) {
      responses = respRes.data as CandidateQuestionResponse[];
    }
  }

  const bySubmissionId: Record<string, EvaluationBundle> = {};
  for (const ev of evals) {
    const evQuestions = questions.filter((q) => q.evaluation_id === ev.id);
    const evQIds = new Set(evQuestions.map((q) => q.id));
    bySubmissionId[ev.submission_id] = {
      evaluation: ev,
      questions: evQuestions,
      responses: responses.filter((r) => evQIds.has(r.question_id)),
      reviewerEval: reviewerEvals.find((re) => re.evaluation_id === ev.id) ?? null,
    };
  }

  return { ok: true, message: 'Evaluations loaded.', data: bySubmissionId };
}

export async function triggerSubmissionEvaluation(
  submissionId: string,
  forceReevaluate = false
): Promise<
  AuthServiceResponse<{ evaluation: AssignmentEvaluation; questions: PersonalizedQuestion[] }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const baseUrl = getEvaluatorEndpointUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message:
        'No evaluation backend endpoint is configured (VITE_AI_EVALUATOR_ENDPOINT). Start the backend server locally (`npm run ai-server`) or deploy the Supabase Edge Function.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return { ok: false, code: 'auth_error', message: 'Active session expired. Please log in again.' };
  }

  try {
    const res = await fetch(`${baseUrl}/api/evaluate-submission`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ submissionId, forceReevaluate }),
    });

    const json = (await res.json()) as {
      ok?: boolean;
      error?: string;
      evaluation?: AssignmentEvaluation;
      questions?: PersonalizedQuestion[];
    };

    if (!res.ok || !json.ok || !json.evaluation) {
      return {
        ok: false,
        code: 'network_error',
        message: json.error || `Evaluation backend returned HTTP ${res.status}.`,
      };
    }

    return {
      ok: true,
      message:
        json.evaluation.evaluation_status === 'completed'
          ? 'Live AI evaluation & 10 personalized questions generated.'
          : 'Mock/Demo evaluation generated cleanly from parsed submission.',
      data: {
        evaluation: json.evaluation,
        questions: json.questions ?? [],
      },
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: `Could not connect to AI evaluation backend at ${baseUrl}. Run "npm run ai-server" in your workspace terminal.`,
    };
  }
}

export async function summarizeCandidateQuestionAnswer(
  questionText: string,
  expectedOutline: string,
  responseText: string
): Promise<AuthServiceResponse<{ mode: string; summary: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }
  const baseUrl = getEvaluatorEndpointUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Backend evaluator URL is not configured.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return { ok: false, code: 'auth_error', message: 'Authentication required.' };
  }

  try {
    const res = await fetch(`${baseUrl}/api/summarize-response`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ questionText, expectedOutline, responseText }),
    });
    const json = (await res.json()) as { ok?: boolean; mode?: string; summary?: string; error?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, code: 'network_error', message: json.error || 'Summary failed.' };
    }
    return {
      ok: true,
      message: 'Answer summary ready.',
      data: { mode: json.mode || 'mock_demo', summary: json.summary || '' },
    };
  } catch {
    return { ok: false, code: 'network_error', message: 'AI evaluation backend unreachable.' };
  }
}

export async function saveCandidateQuestionResponse(
  questionId: string,
  payload: {
    response_text: string;
    reviewer_notes: string;
    ai_summary: string | null;
    review_status: ResponseReviewStatus;
  }
): Promise<AuthServiceResponse<CandidateQuestionResponse>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('candidate_question_responses')
    .upsert(
      {
        question_id: questionId,
        response_text: payload.response_text,
        reviewer_notes: payload.reviewer_notes,
        ai_summary: payload.ai_summary,
        review_status: payload.review_status,
      },
      { onConflict: 'question_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapEvalError(error, 'Failed to save verification response.'),
    };
  }

  return {
    ok: true,
    message: 'Candidate verification response saved.',
    data: data as CandidateQuestionResponse,
  };
}

export async function saveReviewerEvaluation(
  evaluationId: string,
  reviewerId: string,
  payload: {
    reviewer_score: number | null;
    reviewer_notes: string;
    final_review_status: FinalReviewStatus;
  }
): Promise<AuthServiceResponse<ReviewerEvaluation>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('reviewer_evaluations')
    .upsert(
      {
        evaluation_id: evaluationId,
        reviewer_id: reviewerId,
        reviewer_score: payload.reviewer_score,
        reviewer_notes: payload.reviewer_notes,
        final_review_status: payload.final_review_status,
      },
      { onConflict: 'evaluation_id,reviewer_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapEvalError(error, 'Failed to save human reviewer evaluation.'),
    };
  }

  return {
    ok: true,
    message: 'Human reviewer evaluation saved.',
    data: data as ReviewerEvaluation,
  };
}
