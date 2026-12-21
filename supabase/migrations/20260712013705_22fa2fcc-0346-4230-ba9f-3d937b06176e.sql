
CREATE TABLE public.resource_clicks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  roadmap_id UUID,
  topic_id TEXT,
  topic_title TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('video','doc','textbook')),
  url TEXT NOT NULL,
  host TEXT NOT NULL,
  tone TEXT,
  label TEXT,
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX resource_clicks_user_host_idx ON public.resource_clicks (user_id, host);
CREATE INDEX resource_clicks_user_clicked_idx ON public.resource_clicks (user_id, clicked_at DESC);

GRANT SELECT, INSERT ON public.resource_clicks TO authenticated;
GRANT ALL ON public.resource_clicks TO service_role;

ALTER TABLE public.resource_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own resource clicks"
  ON public.resource_clicks FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own resource clicks"
  ON public.resource_clicks FOR INSERT
  WITH CHECK (auth.uid() = user_id);
