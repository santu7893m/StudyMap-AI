CREATE TABLE public.resource_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL UNIQUE,
  title text,
  content text NOT NULL,
  fetch_source text NOT NULL DEFAULT 'jina',
  fetched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX resource_cache_url_idx ON public.resource_cache (url);
CREATE INDEX resource_cache_fetched_at_idx ON public.resource_cache (fetched_at);

GRANT SELECT ON public.resource_cache TO authenticated;
GRANT ALL ON public.resource_cache TO service_role;

ALTER TABLE public.resource_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read resource cache"
  ON public.resource_cache
  FOR SELECT
  TO authenticated
  USING (true);

CREATE TRIGGER resource_cache_touch_updated_at
  BEFORE UPDATE ON public.resource_cache
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();