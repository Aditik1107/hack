-- ============================================================================
-- MeritIQ — Migration 013: Fix apply_to_campaign pgcrypto search_path &
--                          explicit auth trigger grants
-- Fixes:
--   1. `public.apply_to_campaign(uuid)` calls `gen_random_bytes(4)` from
--      pgcrypto, which lives in Supabase's `extensions` schema. Include
--      `extensions` in its pinned search_path so applying to a campaign
--      succeeds without `function gen_random_bytes(integer) does not exist`.
--   2. Explicitly grant EXECUTE on auth.users trigger functions to
--      `supabase_auth_admin` while keeping them revoked from PUBLIC, anon,
--      and authenticated.
-- ============================================================================

ALTER FUNCTION public.apply_to_campaign(uuid)
  SET search_path = public, extensions;

GRANT EXECUTE ON FUNCTION public.handle_new_auth_user() TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.handle_auth_user_verified() TO supabase_auth_admin;
