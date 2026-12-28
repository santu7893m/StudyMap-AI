CREATE TABLE IF NOT EXISTS public.atlas_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id UUID,
  kind TEXT NOT NULL
    CHECK (kind IN ('preference', 'goal', 'struggle', 'strength', 'fact', 'schedule', 'style')),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  importance INTEGER NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  source TEXT NOT NULL DEFAULT 'atlas' CHECK (source IN ('atlas', 'user')),
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT atlas_memories_roadmap_owner_fkey
    FOREIGN KEY (roadmap_id, user_id)
    REFERENCES public.roadmaps(id, user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS atlas_memories_user_importance_created_idx
  ON public.atlas_memories(user_id, importance DESC, created_at DESC);

ALTER TABLE public.atlas_memories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.atlas_memories TO authenticated;
GRANT ALL ON public.atlas_memories TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'atlas_memories'
      AND policyname = 'Owners manage Atlas memories'
  ) THEN
    CREATE POLICY "Owners manage Atlas memories"
      ON public.atlas_memories FOR ALL TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;
