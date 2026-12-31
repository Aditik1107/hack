# MeritIQ — Supabase Database, RLS & Auth Setup

Complete schema and authentication reference covering all **23 idempotent SQL migrations** powering MeritIQ's database-level Blind Shield, 4-stage assessments, Rings RP-4 proof ledger, Google OAuth, and public social job syndication.

---

## 1. Environment Variables

Copy `.env.example` to `.env.local` and configure your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
```

> **Security Rule:** Never place `sb_secret_...`, `service_role`, database passwords, or AI provider API keys (`GROQ_API_KEY`, `GEMINI_API_KEY`, `BHASHINI_API_KEY`) in `.env.local` or any `VITE_*` client variable. Server-side secrets belong strictly in `server/ai-evaluation-server.mjs` or Supabase Edge Function secrets.

---

## 2. Apply SQL Migrations in Numeric Order (`001` – `023`)

Run each file in **Supabase Dashboard → SQL Editor** in numeric order:

| Migration | Scope |
| :--- | :--- |
| `001_meritiq_week2_schema.sql` | Initial base auth & profile schema |
| `002_meritiq_database_foundation.sql` | Core `users`, `applicant_profiles`, `applicant_skills`, `applicant_projects`, `applicant_resumes`, `companies`, `company_documents`, triggers, RLS, and private Storage buckets (`applicant-resumes`, `company-documents`) |
| `003_meritiq_week3_campaigns.sql` | `hiring_campaigns`, `campaign_skills`, `campaign_assignments`, confidential `campaign_evaluation_criteria`, and `campaign-references` Storage bucket |
| `004_meritiq_week3_applications.sql` | `applications` with campaign-scoped `anonymous_applicant_id`, `assignment_submissions`, status history, notifications, blind company RPCs, and private `assignment-submissions` bucket |
| `005_meritiq_week4_evaluations.sql` | AI evaluation reports, submission-grounded technical verification questions, candidate responses, and human reviewer evaluations |
| `006_meritiq_week4_rankings.sql` | `campaign_ranking_configs` (100%-sum check constraint), `candidate_rankings`, ranking audit logs, and advisory-locked ranking RPCs |
| `007_meritiq_week4_shortlist.sql` | Immutable `shortlist_snapshots`, `shortlist_locks`, `shortlist_audit_logs`, and shortlist locking RPCs |
| `008_meritiq_week5_identity_reveal.sql` | Controlled post-lock identity reveal RPCs, append-only `identity_access_logs`, and post-lock shortlisted resume Storage RLS |
| `009_meritiq_week5_interviews.sql` | `interview_records`, `interview_feedback`, `interview_availability`, conflict prevention, and stage transition RPCs |
| `010_meritiq_step19_decisions_closure.sql` | Final hiring decisions, offer management, campaign closure snapshots, and applicant result access |
| `011_meritiq_step20_analytics.sql` | Zero-PII company recruitment analytics snapshot RPC and read indexes |
| `012_meritiq_security_performance_hardening.sql` | RLS init-plan optimization, function `search_path` hardening, and index tuning |
| `013_meritiq_fix_apply_search_path_and_auth_grants.sql` | Hardened `apply_to_campaign` search path and auth grants |
| `014_meritiq_fix_plpgsql_variable_conflicts.sql` | PL/pgSQL variable qualification fixes in blind RPCs |
| `015_meritiq_secure_oa_and_quizzes.sql` | Stage 2/3/4 secure assessment sessions, proctoring event logs, and OA configuration tables |
| `016_meritiq_oa_unlock_and_rich_quizzes.sql` | Company-controlled Stage 3 OA unlock queue and multi-format verification quiz persistence |
| `017_meritiq_fh4_rp4_reviewer_modes.sql` | `rp4_proof_ledger` (hash-only zero-PII SHA-256 receipts), `human_review_decisions`, and interview mode support |
| `018_meritiq_fh4_short_answer_and_gate.sql` | Multi-format short-answer verification schema and two-stage OA gate controls |
| `019_meritiq_fix_shortlist_lock_sync.sql` | Synchronizes shortlist lock status cleanly across `shortlist_locks` and `hiring_campaigns` |
| `020_meritiq_company_logo.sql` | Company brand logo URL support and storage policies |
| `021_meritiq_applicant_bitmoji.sql` | Applicant avatar / Bitmoji support in candidate workspaces |
| `022_meritiq_google_oauth_support.sql` | Server-managed `set_initial_oauth_role` RPC (`authenticated` only, `anon` revoked) for Google OAuth sign-in |
| `023_meritiq_social_syndication.sql` | `company_social_connections`, `campaign_social_posts` (LinkedIn, X, WhatsApp, Telegram, Instagram), and safe `anon` SELECT RLS strictly on `status = 'published'` roles & skills for `/jobs/:campaignId` |

---

## 3. Verify RLS & Storage Security

Run this check in the **Supabase SQL Editor** after applying migrations:

```sql
-- Confirm Row-Level Security is enabled on all core tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'users', 'applicant_profiles', 'companies',
    'hiring_campaigns', 'applications', 'shortlist_locks',
    'identity_access_logs', 'rp4_proof_ledger',
    'human_review_decisions', 'company_social_connections',
    'campaign_social_posts'
  )
ORDER BY tablename;

-- Confirm sensitive buckets remain strictly private (public = false)
SELECT id, name, public, file_size_limit
FROM storage.buckets
WHERE id IN ('applicant-resumes', 'company-documents', 'assignment-submissions');
```

Expected: `rowsecurity = true` on every listed table and `public = false` on all three private buckets.

---

## 4. Configure Authentication URLs & Google OAuth

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://meritiq.vercel.app` (or `http://localhost:5173` for local dev)
- **Redirect URLs:**
  - `https://meritiq.vercel.app/**`
  - `https://meritiq.vercel.app/auth/callback`
  - `http://localhost:5173/**`
  - `http://localhost:5173/auth/callback`

In **Authentication → Providers**:
- **Email:** Enabled.
- **Google:** Configure your Google Cloud OAuth 2.0 Web Client ID & Secret with callback `https://<your-project-ref>.supabase.co/auth/v1/callback`.
