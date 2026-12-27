// Supabase Edge Function (Deno) deployment option for MeritIQ Week 4 AI Evaluation.
// Server secrets live in Supabase Secrets (`supabase secrets set OPENAI_API_KEY=...` or `GEMINI_API_KEY=...`).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { submissionId } = await req.json();
    const { data: context, error } = await supabase.rpc('get_company_evaluation_context', {
      p_submission_id: submissionId,
    });

    if (error || !context) {
      return new Response(
        JSON.stringify({ ok: false, error: error?.message ?? 'Unauthorized context access' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const openaiKey = Deno.env.get('OPENAI_API_KEY');
    const geminiKey = Deno.env.get('GEMINI_API_KEY');

    if (!openaiKey && !geminiKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          provider_status: 'unconfigured_mock',
          error:
            'No AI provider secret configured in Supabase Edge Function secrets (OPENAI_API_KEY or GEMINI_API_KEY).',
        }),
        { status: 501, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        contextLoaded: Boolean(context),
        providerReady: Boolean(openaiKey || geminiKey),
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Edge error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
