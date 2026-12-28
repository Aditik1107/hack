-- ============================================================================
-- MeritIQ — Migration 012: Security & Performance Hardening
-- Resolves Supabase Security & Performance Advisor findings:
--   1. Pins search_path = public on all 11 trigger/guard functions
--   2. Revokes PUBLIC/anon EXECUTE on all SECURITY DEFINER functions (and
--      revokes authenticated EXECUTE on SECURITY DEFINER trigger functions)
--   3. Optimizes 16 RLS policies to use (select auth.uid()) initPlan caching
--   4. Adds covering B-tree indexes for 16 foreign key columns
-- ============================================================================

-- 1. Pin immutable search_path on functions with mutable search_path
ALTER FUNCTION public.bump_ranking_config_version() SET search_path = public;
ALTER FUNCTION public.guard_companies_immutable_fields() SET search_path = public;
ALTER FUNCTION public.guard_immutable_identity_access_logs() SET search_path = public;
ALTER FUNCTION public.guard_locked_shortlist_records() SET search_path = public;
ALTER FUNCTION public.guard_locked_shortlist_snapshots() SET search_path = public;
ALTER FUNCTION public.guard_users_immutable_fields() SET search_path = public;
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.sync_and_guard_company_documents() SET search_path = public;
ALTER FUNCTION public.sync_applicant_profile_fields() SET search_path = public;
ALTER FUNCTION public.sync_applicant_project_fields() SET search_path = public;
ALTER FUNCTION public.sync_applicant_resume_fields() SET search_path = public;

-- 2a. Revoke direct API execution from PUBLIC, anon, and authenticated on
--     SECURITY DEFINER trigger functions (triggers run internally via table events)
REVOKE ALL ON FUNCTION public.guard_applicant_interview_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_closed_campaign_decisions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_final_assignment_submission() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_auth_user_verified() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_ranking_stale_on_eval_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_hiring_campaign_metadata() FROM PUBLIC, anon, authenticated;

-- 2b. Revoke PUBLIC and anon execution on all authenticated SECURITY DEFINER RPCs
--     and RLS/Storage helper functions, keeping execution for authenticated & service_role
REVOKE ALL ON FUNCTION public.admin_correct_locked_shortlist(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_correct_locked_shortlist(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.applicant_respond_to_interview(uuid, text, date, time without time zone, time without time zone, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.applicant_respond_to_interview(uuid, text, date, time without time zone, time without time zone, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.applicant_respond_to_offer(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.applicant_respond_to_offer(uuid, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.applicant_update_interview_availability(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.applicant_update_interview_availability(uuid, boolean, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.apply_to_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_to_campaign(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_access_submission_object(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_submission_object(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_company_reveal_candidate(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_company_reveal_candidate(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_upload_submission_object(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_upload_submission_object(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.cancel_company_interview(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_company_interview(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.close_recruitment_campaign(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_recruitment_campaign(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_can_read_shortlisted_resume(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_can_read_shortlisted_resume(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_owns_application_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_owns_application_campaign(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_owns_evaluation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_owns_evaluation(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_owns_question(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_owns_question(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_owns_submission(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_owns_submission(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_update_application_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_update_application_status(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.company_update_interview_record(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_update_interview_record(uuid, uuid, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.correct_closed_campaign_decision(uuid, uuid, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.correct_closed_campaign_decision(uuid, uuid, text, text, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.finalize_company_shortlist(uuid, uuid[], text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_company_shortlist(uuid, uuid[], text, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_applicant_application_result(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_applicant_application_result(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_applicant_interviews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_applicant_interviews() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_applicant_shortlisted_updates() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_applicant_shortlisted_updates() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_analytics_snapshot(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_analytics_snapshot(uuid, date, date) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_blind_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_blind_applications() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_decision_workspace(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_decision_workspace(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_evaluation_context(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_evaluation_context(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_interviews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_interviews() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_ranked_candidates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_ranked_candidates(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_company_ranking_inputs(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_ranking_inputs(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_shortlisted_campaign_candidates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shortlisted_campaign_candidates(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_open_published_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_open_published_campaign(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_shortlisted_for_decision(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_shortlisted_for_decision(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.lock_campaign_shortlist(uuid, uuid[], text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lock_campaign_shortlist(uuid, uuid[], text, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.log_shortlist_audit_event(uuid, text, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_shortlist_audit_event(uuid, text, text, jsonb, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.owns_applicant_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_applicant_profile(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.owns_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_application(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.owns_campaign(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_campaign(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.owns_company(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_company(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.record_company_final_decision(uuid, uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_company_final_decision(uuid, uuid, text, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.record_identity_access_action(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_identity_access_action(uuid, uuid, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.schedule_company_interview(uuid, uuid, date, time without time zone, time without time zone, timestamp with time zone, timestamp with time zone, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.schedule_company_interview(uuid, uuid, date, time without time zone, time without time zone, timestamp with time zone, timestamp with time zone, text, text, text, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.submit_assignment_final(uuid, text, text, text, bigint, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_assignment_final(uuid, text, text, text, bigint, text, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.submit_interview_feedback_and_stage(uuid, integer, integer, integer, integer, integer, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_interview_feedback_and_stage(uuid, integer, integer, integer, integer, integer, text, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.upsert_company_offer(uuid, uuid, text, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_company_offer(uuid, uuid, text, text, text, date) TO authenticated, service_role;

-- 3. Optimize RLS policies to cache (select auth.uid()) per statement (initPlan)
DROP POLICY IF EXISTS "Users can view own account" ON public.users;
CREATE POLICY "Users can view own account" ON public.users
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update own onboarding flag" ON public.users;
CREATE POLICY "Users can update own onboarding flag" ON public.users
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Applicants can read own profile" ON public.applicant_profiles;
CREATE POLICY "Applicants can read own profile" ON public.applicant_profiles
  FOR SELECT TO authenticated
  USING (((select auth.uid()) = user_id) AND (current_user_role() = 'applicant'));

DROP POLICY IF EXISTS "Applicants can insert own profile" ON public.applicant_profiles;
CREATE POLICY "Applicants can insert own profile" ON public.applicant_profiles
  FOR INSERT TO authenticated
  WITH CHECK (((select auth.uid()) = user_id) AND (current_user_role() = 'applicant'));

DROP POLICY IF EXISTS "Applicants can update own profile" ON public.applicant_profiles;
CREATE POLICY "Applicants can update own profile" ON public.applicant_profiles
  FOR UPDATE TO authenticated
  USING (((select auth.uid()) = user_id) AND (current_user_role() = 'applicant'))
  WITH CHECK (((select auth.uid()) = user_id) AND (current_user_role() = 'applicant'));

DROP POLICY IF EXISTS "Companies can read own profile" ON public.companies;
CREATE POLICY "Companies can read own profile" ON public.companies
  FOR SELECT TO authenticated
  USING (((select auth.uid()) = user_id) AND (current_user_role() = 'company'));

DROP POLICY IF EXISTS "Companies can insert own profile" ON public.companies;
CREATE POLICY "Companies can insert own profile" ON public.companies
  FOR INSERT TO authenticated
  WITH CHECK (((select auth.uid()) = user_id) AND (current_user_role() = 'company'));

DROP POLICY IF EXISTS "Companies can update own profile" ON public.companies;
CREATE POLICY "Companies can update own profile" ON public.companies
  FOR UPDATE TO authenticated
  USING (((select auth.uid()) = user_id) AND (current_user_role() = 'company'))
  WITH CHECK (((select auth.uid()) = user_id) AND (current_user_role() = 'company'));

DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications" ON public.notifications
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications" ON public.notifications
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Companies manage own reviewer evaluations" ON public.reviewer_evaluations;
CREATE POLICY "Companies manage own reviewer evaluations" ON public.reviewer_evaluations
  FOR ALL TO authenticated
  USING ((reviewer_id = (select auth.uid())) AND company_owns_evaluation(evaluation_id))
  WITH CHECK ((reviewer_id = (select auth.uid())) AND company_owns_evaluation(evaluation_id));

DROP POLICY IF EXISTS "Companies manage shortlisted interview feedback" ON public.interview_feedback;
CREATE POLICY "Companies manage shortlisted interview feedback" ON public.interview_feedback
  FOR ALL TO authenticated
  USING (can_company_reveal_candidate(campaign_id, application_id))
  WITH CHECK ((reviewer_id = (select auth.uid())) AND can_company_reveal_candidate(campaign_id, application_id));

DROP POLICY IF EXISTS "Applicants read and insert own interview availability" ON public.interview_availability;
CREATE POLICY "Applicants read and insert own interview availability" ON public.interview_availability
  FOR SELECT TO authenticated
  USING ((applicant_user_id = (select auth.uid())) AND owns_application(application_id));

-- 4. Add covering indexes for foreign keys without indexes
CREATE INDEX IF NOT EXISTS idx_application_status_history_updated_by
  ON public.application_status_history (updated_by);
CREATE INDEX IF NOT EXISTS idx_campaign_closure_logs_closed_by
  ON public.campaign_closure_logs (closed_by);
CREATE INDEX IF NOT EXISTS idx_hiring_decision_audit_logs_application_id
  ON public.hiring_decision_audit_logs (application_id);
CREATE INDEX IF NOT EXISTS idx_hiring_decision_audit_logs_performed_by
  ON public.hiring_decision_audit_logs (performed_by);
CREATE INDEX IF NOT EXISTS idx_hiring_decisions_decided_by
  ON public.hiring_decisions (decided_by);
CREATE INDEX IF NOT EXISTS idx_interview_availability_applicant_user_id
  ON public.interview_availability (applicant_user_id);
CREATE INDEX IF NOT EXISTS idx_interview_feedback_application_id
  ON public.interview_feedback (application_id);
CREATE INDEX IF NOT EXISTS idx_interview_feedback_reviewer_id
  ON public.interview_feedback (reviewer_id);
CREATE INDEX IF NOT EXISTS idx_interview_status_history_updated_by
  ON public.interview_status_history (updated_by);
CREATE INDEX IF NOT EXISTS idx_notifications_application_id
  ON public.notifications (application_id);
CREATE INDEX IF NOT EXISTS idx_notifications_campaign_id
  ON public.notifications (campaign_id);
CREATE INDEX IF NOT EXISTS idx_offer_records_created_by
  ON public.offer_records (created_by);
CREATE INDEX IF NOT EXISTS idx_ranking_audit_logs_triggered_by
  ON public.ranking_audit_logs (triggered_by);
CREATE INDEX IF NOT EXISTS idx_shortlist_audit_logs_performed_by
  ON public.shortlist_audit_logs (performed_by);
CREATE INDEX IF NOT EXISTS idx_shortlist_records_approved_by
  ON public.shortlist_records (approved_by);
CREATE INDEX IF NOT EXISTS idx_shortlist_snapshots_finalized_by
  ON public.shortlist_snapshots (finalized_by);
