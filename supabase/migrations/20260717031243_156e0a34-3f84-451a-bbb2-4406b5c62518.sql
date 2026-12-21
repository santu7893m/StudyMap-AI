
CREATE TABLE public.atlas_memories (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id uuid REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('preference','goal','struggle','strength','fact','schedule','style')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  importance smallint NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  source text NOT NULL DEFAULT 'atlas' CHECK (source IN ('atlas','user','system')),
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_atlas_memories_user ON public.atlas_memories(user_id, importance DESC, created_at DESC);
CREATE INDEX idx_atlas_memories_roadmap ON public.atlas_memories(roadmap_id) WHERE roadmap_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.atlas_memories TO authenticated;
GRANT ALL ON public.atlas_memories TO service_role;

ALTER TABLE public.atlas_memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own_memories_select" ON public.atlas_memories FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own_memories_insert" ON public.atlas_memories FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own_memories_update" ON public.atlas_memories FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own_memories_delete" ON public.atlas_memories FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER trg_atlas_memories_updated
  BEFORE UPDATE ON public.atlas_memories
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
