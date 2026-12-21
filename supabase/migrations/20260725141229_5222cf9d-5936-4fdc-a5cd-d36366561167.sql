
CREATE TABLE public.link_verifications (
  url TEXT PRIMARY KEY,
  ok BOOLEAN NOT NULL,
  final_url TEXT,
  reason TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.link_verifications TO authenticated;
GRANT ALL ON public.link_verifications TO service_role;
ALTER TABLE public.link_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "link_verifications_read_all_auth"
  ON public.link_verifications
  FOR SELECT
  TO authenticated
  USING (true);
