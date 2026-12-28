ALTER TABLE public.generation_jobs
  ADD COLUMN provider TEXT,
  ADD COLUMN model TEXT,
  ADD COLUMN input_tokens INTEGER CHECK (input_tokens IS NULL OR input_tokens >= 0),
  ADD COLUMN output_tokens INTEGER CHECK (output_tokens IS NULL OR output_tokens >= 0);
