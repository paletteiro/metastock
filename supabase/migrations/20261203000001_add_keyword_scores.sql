ALTER TABLE public.results
  ADD COLUMN IF NOT EXISTS keyword_scores JSONB NOT NULL DEFAULT '{}';
