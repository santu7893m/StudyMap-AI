CREATE TABLE public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_id UUID NOT NULL,
  quiz_title TEXT NOT NULL CHECK (char_length(quiz_title) BETWEEN 1 AND 300),
  questions JSONB NOT NULL CHECK (jsonb_typeof(questions) = 'array'),
  answers JSONB NOT NULL CHECK (jsonb_typeof(answers) = 'array'),
  question_count INTEGER NOT NULL CHECK (question_count BETWEEN 1 AND 50),
  correct_count INTEGER NOT NULL CHECK (correct_count BETWEEN 0 AND question_count),
  score_percent SMALLINT NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT quiz_attempts_score_matches_correct
    CHECK (score_percent = round(100.0 * correct_count / question_count)),
  CONSTRAINT quiz_attempts_roadmap_owner_fkey
    FOREIGN KEY (roadmap_id, user_id)
    REFERENCES public.roadmaps(id, user_id) ON DELETE CASCADE
);

CREATE INDEX quiz_attempts_user_history_idx
  ON public.quiz_attempts(user_id, attempted_at DESC);

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.quiz_attempts TO authenticated;
GRANT ALL ON public.quiz_attempts TO service_role;

CREATE POLICY "Owners read quiz attempts"
  ON public.quiz_attempts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Owners add quiz attempts"
  ON public.quiz_attempts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
