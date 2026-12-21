
-- Lock down SECURITY DEFINER functions: remove blanket PUBLIC execute, grant only where needed.
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.landing_stats() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.award_xp(public.xp_kind, integer, jsonb) FROM PUBLIC, anon, authenticated;

-- landing_stats is intentionally callable by anyone (used for public landing page stats)
GRANT EXECUTE ON FUNCTION public.landing_stats() TO anon, authenticated;

-- award_xp is called by signed-in users via RPC
GRANT EXECUTE ON FUNCTION public.award_xp(public.xp_kind, integer, jsonb) TO authenticated;

-- Trigger functions only need service_role / postgres; no anon/authenticated EXECUTE required.
