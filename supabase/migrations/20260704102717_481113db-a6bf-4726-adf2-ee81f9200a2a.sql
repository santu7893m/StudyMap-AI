CREATE TABLE public.topic_resource_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key text NOT NULL UNIQUE,
  youtube jsonb,
  docs jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX topic_resource_cache_fetched_at_idx ON public.topic_resource_cache (fetched_at);

GRANT SELECT ON public.topic_resource_cache TO authenticated;
GRANT ALL ON public.topic_resource_cache TO service_role;

ALTER TABLE public.topic_resource_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read topic_resource_cache"
  ON public.topic_resource_cache FOR SELECT TO authenticated USING (true);
CREATE TRIGGER topic_resource_cache_touch_updated_at
  BEFORE UPDATE ON public.topic_resource_cache
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.textbook_resource_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key text NOT NULL UNIQUE,
  docs jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX textbook_resource_cache_fetched_at_idx ON public.textbook_resource_cache (fetched_at);

GRANT SELECT ON public.textbook_resource_cache TO authenticated;
GRANT ALL ON public.textbook_resource_cache TO service_role;

ALTER TABLE public.textbook_resource_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read textbook_resource_cache"
  ON public.textbook_resource_cache FOR SELECT TO authenticated USING (true);
CREATE TRIGGER textbook_resource_cache_touch_updated_at
  BEFORE UPDATE ON public.textbook_resource_cache
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();