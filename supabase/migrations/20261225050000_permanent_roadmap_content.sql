ALTER TABLE public.roadmaps
  ADD CONSTRAINT roadmaps_id_user_unique UNIQUE (id, user_id);

CREATE TABLE public.roadmap_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  title TEXT NOT NULL,
  document_content TEXT NOT NULL,
  pdf_storage_path TEXT,
  content_version INTEGER NOT NULL DEFAULT 1 CHECK (content_version > 0),
  language TEXT NOT NULL DEFAULT 'English',
  generation_status TEXT NOT NULL DEFAULT 'complete'
    CHECK (generation_status IN ('pending', 'generating', 'complete', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_documents_roadmap_topic_unique UNIQUE (roadmap_id, topic_id),
  CONSTRAINT roadmap_documents_owner_matches_roadmap
    FOREIGN KEY (roadmap_id, user_id)
    REFERENCES public.roadmaps(id, user_id) ON DELETE CASCADE
);

CREATE INDEX roadmap_documents_user_roadmap_idx
  ON public.roadmap_documents(user_id, roadmap_id);
ALTER TABLE public.roadmap_documents ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_documents TO authenticated;
GRANT ALL ON public.roadmap_documents TO service_role;
CREATE POLICY "Owners manage roadmap documents"
  ON public.roadmap_documents FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id = roadmap_id AND r.user_id = auth.uid()
    )
  );
CREATE TRIGGER roadmap_documents_touch_updated_at
  BEFORE UPDATE ON public.roadmap_documents
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.roadmap_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  resource_type TEXT NOT NULL
    CHECK (resource_type IN ('video', 'reading', 'textbook', 'chapter_guide', 'course_guide', 'quiz')),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  source TEXT,
  description TEXT,
  duration TEXT,
  language TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'verified', 'failed', 'missing')),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_resources_owner_matches_roadmap
    FOREIGN KEY (roadmap_id, user_id)
    REFERENCES public.roadmaps(id, user_id) ON DELETE CASCADE,
  CONSTRAINT roadmap_resources_unique_url
    UNIQUE (roadmap_id, topic_id, resource_type, url)
);

CREATE INDEX roadmap_resources_user_roadmap_idx
  ON public.roadmap_resources(user_id, roadmap_id, resource_type);
CREATE INDEX roadmap_resources_topic_idx
  ON public.roadmap_resources(roadmap_id, topic_id);
ALTER TABLE public.roadmap_resources ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_resources TO authenticated;
GRANT ALL ON public.roadmap_resources TO service_role;
CREATE POLICY "Owners manage roadmap resources"
  ON public.roadmap_resources FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id = roadmap_id AND r.user_id = auth.uid()
    )
  );

CREATE TABLE public.generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  generation_type TEXT NOT NULL
    CHECK (generation_type IN ('document', 'resource', 'quiz', 'chapter_guide', 'course_guide')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  error_category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT generation_jobs_owner_matches_roadmap
    FOREIGN KEY (roadmap_id, user_id)
    REFERENCES public.roadmaps(id, user_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX generation_jobs_active_unique
  ON public.generation_jobs(user_id, roadmap_id, topic_id, generation_type)
  WHERE status IN ('queued', 'running');
CREATE INDEX generation_jobs_user_roadmap_idx
  ON public.generation_jobs(user_id, roadmap_id, created_at DESC);
ALTER TABLE public.generation_jobs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.generation_jobs TO authenticated;
GRANT ALL ON public.generation_jobs TO service_role;
CREATE POLICY "Owners manage generation jobs"
  ON public.generation_jobs FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id = roadmap_id AND r.user_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.claim_roadmap_generation_job(
  p_user_id UUID,
  p_roadmap_id UUID,
  p_topic_id TEXT,
  p_generation_type TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  inserted_count INTEGER;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.roadmaps
    WHERE id = p_roadmap_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Roadmap not found';
  END IF;

  UPDATE public.generation_jobs
  SET status = 'failed',
      error_category = 'stale_lock',
      completed_at = now()
  WHERE user_id = p_user_id
    AND roadmap_id = p_roadmap_id
    AND topic_id = p_topic_id
    AND generation_type = p_generation_type
    AND status IN ('queued', 'running')
    AND created_at < now() - INTERVAL '15 minutes';

  INSERT INTO public.generation_jobs (
    user_id, roadmap_id, topic_id, generation_type, status, attempt_count
  ) VALUES (
    p_user_id, p_roadmap_id, p_topic_id, p_generation_type, 'running', 1
  )
  ON CONFLICT (user_id, roadmap_id, topic_id, generation_type)
    WHERE status IN ('queued', 'running')
  DO NOTHING;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count > 0;
END;
$$;
GRANT EXECUTE ON FUNCTION public.claim_roadmap_generation_job(UUID, UUID, TEXT, TEXT)
  TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('roadmap-pdfs', 'roadmap-pdfs', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = ARRAY['application/pdf'];

CREATE POLICY "Owners read roadmap PDFs"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'roadmap-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id::text = (storage.foldername(name))[2]
        AND r.user_id = auth.uid()
    )
  );
CREATE POLICY "Owners upload roadmap PDFs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'roadmap-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id::text = (storage.foldername(name))[2]
        AND r.user_id = auth.uid()
    )
  );
CREATE POLICY "Owners update roadmap PDFs"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'roadmap-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id::text = (storage.foldername(name))[2]
        AND r.user_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'roadmap-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id::text = (storage.foldername(name))[2]
        AND r.user_id = auth.uid()
    )
  );
CREATE POLICY "Owners delete roadmap PDFs"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'roadmap-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.roadmaps r
      WHERE r.id::text = (storage.foldername(name))[2]
        AND r.user_id = auth.uid()
    )
  );
