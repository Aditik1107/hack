# MeritIQ Supabase Database & Storage Setup (Week 2)

## 1. Environment Variables
- `.env.local` is already configured with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **Never** add `sb_secret_...` or `service_role` keys to `.env.local` or Vercel `VITE_*` variables.

## 2. Run the Non-Destructive SQL Migrations
1. Open your Supabase Dashboard (`revocrnplubtxuoterbj`) -> **SQL Editor** -> **New query**.
2. Run `supabase/migrations/002_meritiq_database_foundation.sql` (Week 2 tables, triggers, RLS, and storage).
3. Run `supabase/migrations/003_meritiq_week3_campaigns.sql` (Week 3 hiring campaigns, skills, assignments, confidential evaluation criteria, and `campaign-references` storage bucket).
4. Run `supabase/migrations/004_meritiq_week3_applications.sql` (Week 3 Step 2 applications, assignment submissions, status history, in-app notifications, blind company RPCs, and `assignment-submissions` storage bucket).
5. Run `supabase/migrations/005_meritiq_week4_evaluations.sql` (Week 4 AI evaluation reports, 10 personalized technical questions, candidate verification responses, and human reviewer evaluations).
6. Run `supabase/migrations/006_meritiq_week4_rankings.sql` (Week 4 Step 2 campaign ranking configs, candidate rankings, shortlist records, ranking audit logs, and advisory-locked blind shortlist RPCs).
7. Run `supabase/migrations/007_meritiq_week4_shortlist.sql` (Week 4 Step 3 immutable `shortlist_snapshots`, `shortlist_audit_logs`, shortlist locking RPCs, and applicant-facing shortlist statuses).
8. Run `supabase/migrations/008_meritiq_week5_identity_reveal.sql` (Week 5 controlled identity reveal RPCs, `identity_access_logs`, `interview_records`, and shortlisted resume storage RLS).
9. Run `supabase/migrations/009_meritiq_week5_interviews.sql` (Week 5 Step 2 interview scheduling, `interview_feedback`, `interview_status_history`, `interview_availability`, conflict prevention, and recruitment tracking).
10. Run `supabase/migrations/010_meritiq_step19_decisions_closure.sql` (Step 19 final hiring decisions, non-binding offer management, campaign closure snapshots, and applicant result access).
11. Run `supabase/migrations/011_meritiq_step20_analytics.sql` (Step 20 company-scoped blind recruitment analytics snapshot RPC and read indexes).
12. Verify the installation by running this verification query in SQL Editor:
   ```sql
   -- Verify tables & RLS status
   SELECT tablename, rowsecurity
   FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename IN (
       'users',
       'profiles',
       'applicant_profiles',
       'applicant_skills',
       'applicant_projects',
       'applicant_resumes',
       'companies',
       'company_documents'
     )
   ORDER BY tablename;

   -- Verify private storage buckets
   SELECT id, name, public, file_size_limit
   FROM storage.buckets
   WHERE id IN ('applicant-resumes', 'company-documents');
   ```
   Expected: every table has `rowsecurity = true`, and both buckets have `public = false`.

## 3. Configure Authentication URLs
In **Authentication -> URL Configuration**:
- Set **Site URL** to `http://localhost:5173` (or your Vercel production domain).
- Add **Redirect URLs**:
  - `http://localhost:5173/login`
  - `http://localhost:5173/reset-password`
  - `http://localhost:5173/applicant/dashboard`
  - `http://localhost:5173/company/dashboard`
  - Plus your Vercel production URL (e.g., `https://your-app.vercel.app/**`).

In **Authentication -> Providers -> Email**:
- Ensure **Enable Email provider** and **Confirm email** are enabled.
