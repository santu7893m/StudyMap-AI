
-- =========================================================
-- Phase 1: Study foundation tables (tasks, sessions, XP, SRS, exams)
-- =========================================================

-- ---------- enums ----------
DO $$ BEGIN
  CREATE TYPE public.task_status AS ENUM ('pending', 'done', 'skipped');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.session_kind AS ENUM ('focus', 'review', 'quiz');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.session_source AS ENUM ('pomodoro', 'manual', 'auto');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.xp_kind AS ENUM ('topic_done', 'streak', 'quiz', 'session', 'task_done', 'review_done');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- study_sessions ----------
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id uuid REFERENCES public.roadmaps(id) ON DELETE SET NULL,
  topic_id text,
  started_at timestamptz NOT NULL DEFAULT now(),
  duration_seconds integer NOT NULL CHECK (duration_seconds >= 0),
  kind public.session_kind NOT NULL DEFAULT 'focus',
  source public.session_source NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_sessions TO authenticated;
GRANT ALL ON public.study_sessions TO service_role;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage sessions" ON public.study_sessions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS study_sessions_user_started_idx ON public.study_sessions (user_id, started_at DESC);

-- ---------- daily_tasks ----------
CREATE TABLE IF NOT EXISTS public.daily_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id uuid REFERENCES public.roadmaps(id) ON DELETE SET NULL,
  topic_id text,
  title text NOT NULL,
  due_date date NOT NULL DEFAULT CURRENT_DATE,
  estimated_minutes integer NOT NULL DEFAULT 30 CHECK (estimated_minutes >= 0),
  status public.task_status NOT NULL DEFAULT 'pending',
  priority integer NOT NULL DEFAULT 2,
  position integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_tasks TO authenticated;
GRANT ALL ON public.daily_tasks TO service_role;
ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage tasks" ON public.daily_tasks FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS daily_tasks_user_due_idx ON public.daily_tasks (user_id, due_date);
CREATE TRIGGER daily_tasks_touch BEFORE UPDATE ON public.daily_tasks
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- xp_events ----------
CREATE TABLE IF NOT EXISTS public.xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind public.xp_kind NOT NULL,
  amount integer NOT NULL CHECK (amount >= 0),
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.xp_events TO authenticated;
GRANT ALL ON public.xp_events TO service_role;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read xp" ON public.xp_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Owners insert xp" ON public.xp_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS xp_events_user_created_idx ON public.xp_events (user_id, created_at DESC);

-- ---------- user_stats ----------
CREATE TABLE IF NOT EXISTS public.user_stats (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  xp_total integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_active_date date,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.user_stats TO authenticated;
GRANT ALL ON public.user_stats TO service_role;
ALTER TABLE public.user_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read stats" ON public.user_stats FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Owners write stats" ON public.user_stats FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners update stats" ON public.user_stats FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER user_stats_touch BEFORE UPDATE ON public.user_stats
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- review_items (SM-2-lite, used Phase 3) ----------
CREATE TABLE IF NOT EXISTS public.review_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id uuid REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  topic_id text NOT NULL,
  topic_title text NOT NULL,
  ease real NOT NULL DEFAULT 2.5,
  interval_days integer NOT NULL DEFAULT 1,
  due_date date NOT NULL DEFAULT CURRENT_DATE,
  last_reviewed_at timestamptz,
  lapses integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, roadmap_id, topic_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.review_items TO authenticated;
GRANT ALL ON public.review_items TO service_role;
ALTER TABLE public.review_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage reviews" ON public.review_items FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS review_items_user_due_idx ON public.review_items (user_id, due_date);
CREATE TRIGGER review_items_touch BEFORE UPDATE ON public.review_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- exam_targets ----------
CREATE TABLE IF NOT EXISTS public.exam_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id uuid REFERENCES public.roadmaps(id) ON DELETE SET NULL,
  name text NOT NULL,
  exam_date date NOT NULL,
  target_score integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_targets TO authenticated;
GRANT ALL ON public.exam_targets TO service_role;
ALTER TABLE public.exam_targets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage exam targets" ON public.exam_targets FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS exam_targets_user_date_idx ON public.exam_targets (user_id, exam_date);
CREATE TRIGGER exam_targets_touch BEFORE UPDATE ON public.exam_targets
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- award_xp function + streak recompute ----------
CREATE OR REPLACE FUNCTION public.award_xp(_kind public.xp_kind, _amount integer, _meta jsonb DEFAULT '{}'::jsonb)
RETURNS public.user_stats
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := CURRENT_DATE;
  _row public.user_stats;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  INSERT INTO public.xp_events (user_id, kind, amount, meta)
  VALUES (_uid, _kind, GREATEST(_amount, 0), COALESCE(_meta, '{}'::jsonb));

  INSERT INTO public.user_stats (user_id, xp_total, level, current_streak, longest_streak, last_active_date)
  VALUES (_uid, _amount, 1, 1, 1, _today)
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

REVOKE ALL ON FUNCTION public.award_xp(public.xp_kind, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.award_xp(public.xp_kind, integer, jsonb) TO authenticated;

-- ---------- public landing aggregates (safe, no PII) ----------
CREATE OR REPLACE FUNCTION public.landing_stats()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'plans_generated', (SELECT COUNT(*)::int FROM public.roadmaps),
    'students_helped', (SELECT COUNT(DISTINCT user_id)::int FROM public.roadmaps),
    'hours_saved',     (SELECT COALESCE(SUM(duration_seconds), 0)::int / 3600 FROM public.study_sessions)
  );
$$;
REVOKE ALL ON FUNCTION public.landing_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.landing_stats() TO anon, authenticated;
