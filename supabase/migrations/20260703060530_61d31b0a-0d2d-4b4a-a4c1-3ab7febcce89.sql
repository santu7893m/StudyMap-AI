-- learning_events: one row per Learning Hub session
CREATE TABLE public.learning_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id uuid REFERENCES public.roadmaps(id) ON DELETE SET NULL,
  topic_id text,
  resource_kind text NOT NULL CHECK (resource_kind IN ('video','doc')),
  resource_url text NOT NULL,
  resource_title text,
  duration_seconds int NOT NULL DEFAULT 0,
  video_unique_seconds int,
  video_total_seconds int,
  video_pct numeric(5,2),
  pause_count int DEFAULT 0,
  rewind_count int DEFAULT 0,
  seek_events jsonb DEFAULT '[]'::jsonb,
  away_events jsonb DEFAULT '[]'::jsonb,
  doc_scroll_pct numeric(5,2),
  doc_estimated_seconds int,
  atlas_questions int DEFAULT 0,
  completed boolean DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_events TO authenticated;
GRANT ALL ON public.learning_events TO service_role;

ALTER TABLE public.learning_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "learning_events owner all"
  ON public.learning_events
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX learning_events_user_topic_idx
  ON public.learning_events (user_id, topic_id);
CREATE INDEX learning_events_user_roadmap_idx
  ON public.learning_events (user_id, roadmap_id);

CREATE TRIGGER learning_events_touch_updated_at
  BEFORE UPDATE ON public.learning_events
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- youtube_meta_cache: shared read cache for video duration/title
CREATE TABLE public.youtube_meta_cache (
  video_id text PRIMARY KEY,
  duration_seconds int NOT NULL,
  title text,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.youtube_meta_cache TO anon, authenticated;
GRANT ALL ON public.youtube_meta_cache TO service_role;

ALTER TABLE public.youtube_meta_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "youtube_meta_cache readable"
  ON public.youtube_meta_cache
  FOR SELECT
  USING (true);
