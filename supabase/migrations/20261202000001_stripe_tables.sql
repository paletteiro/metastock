-- User subscriptions table (source of truth for plan/credits on web)
CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  user_id       UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan          TEXT        NOT NULL DEFAULT 'free',
  credits       INTEGER     NOT NULL DEFAULT 0,
  stripe_customer_id TEXT,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can read their own row
CREATE POLICY "user_subscriptions_select_own"
  ON public.user_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Only service role can insert/update (Edge Functions run as service role)
-- Users cannot modify their own subscription directly


-- Stripe fulfillment idempotency table
CREATE TABLE IF NOT EXISTS public.stripe_fulfillments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  TEXT        NOT NULL UNIQUE,
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id  TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.stripe_fulfillments ENABLE ROW LEVEL SECURITY;
-- No RLS policies needed — only accessed by service role
