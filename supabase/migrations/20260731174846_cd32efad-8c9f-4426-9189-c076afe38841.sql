DROP POLICY IF EXISTS "link_verifications_read_all_auth" ON public.link_verifications;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.link_verifications FROM authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.link_verifications FROM anon;
GRANT ALL ON public.link_verifications TO service_role;