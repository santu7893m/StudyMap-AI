
-- Drop old award_xp so we can change its signature
DROP FUNCTION IF EXISTS public.award_xp(public.xp_kind, integer, jsonb);

-- Recreate with explicit user_id + hard 500 cap; only service_role can execute
CREATE OR REPLACE FUNCTION public.award_xp(_user_id uuid, _kind public.xp_kind, _amount integer, _meta jsonb DEFAULT '{}'::jsonb)
RETURNS public.user_stats
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _today date := CURRENT_DATE;
  _row public.user_stats;
  _capped integer := LEAST(GREATEST(COALESCE(_amount, 0), 0), 500);
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'user_id required';
  END IF;

  INSERT INTO public.xp_events (user_id, kind, amount, meta)
  VALUES (_user_id, _kind, _capped, COALESCE(_meta, '{}'::jsonb));

  INSERT INTO public.user_stats (user_id, xp_total, level, current_streak, longest_streak, last_active_date)
  VALUES (_user_id, _capped, 1, 1, 1, _today)
  ON CONFLICT (user_id) DO UPDATE SET
    xp_total = public.user_stats.xp_total + EXCLUDED.xp_total,
    current_streak = CASE
      WHEN public.user_stats.last_active_date = _today THEN public.user_stats.current_streak
      WHEN public.user_stats.last_active_date = _today - 1 THEN public.user_stats.current_streak + 1
      ELSE 1
    END,
    longest_streak = GREATEST(
      public.user_stats.longest_streak,
      CASE
        WHEN public.user_stats.last_active_date = _today THEN public.user_stats.current_streak
        WHEN public.user_stats.last_active_date = _today - 1 THEN public.user_stats.current_streak + 1
        ELSE 1
      END
    ),
    last_active_date = _today,
    level = GREATEST(1, FLOOR(SQRT((public.user_stats.xp_total + EXCLUDED.xp_total) / 50.0))::int + 1),
    updated_at = now()
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.award_xp(uuid, public.xp_kind, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_xp(uuid, public.xp_kind, integer, jsonb) TO service_role;

-- landing_stats: no longer callable via anon/authenticated RPC; server calls it via service_role
REVOKE ALL ON FUNCTION public.landing_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.landing_stats() TO service_role;
