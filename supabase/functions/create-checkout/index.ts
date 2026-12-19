// supabase/functions/create-checkout/index.ts
// Creates a Stripe Checkout session for web payments.
//
// Required Supabase secrets (set via `supabase secrets set`):
//   STRIPE_SECRET_KEY
//   STRIPE_PRICE_COINS_100   STRIPE_PRICE_COINS_300   STRIPE_PRICE_COINS_400   STRIPE_PRICE_COINS_1000
//   STRIPE_PRICE_PRO_MONTHLY STRIPE_PRICE_PRO_YEARLY

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@14?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    // ── Auth ──────────────────────────────────────────────────
    const jwt = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!jwt) return json({ error: 'Unauthorized' }, 401)

    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )
    const { data: { user }, error: authErr } = await sb.auth.getUser(jwt)
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    // ── Body ──────────────────────────────────────────────────
    const { product_id, success_url, cancel_url } = await req.json()

    const PRICES: Record<string, string | undefined> = {
      coins_100:   Deno.env.get('STRIPE_PRICE_COINS_100'),
      coins_300:   Deno.env.get('STRIPE_PRICE_COINS_300'),
      coins_400:   Deno.env.get('STRIPE_PRICE_COINS_400'),
      coins_1000:  Deno.env.get('STRIPE_PRICE_COINS_1000'),
      pro_monthly: Deno.env.get('STRIPE_PRICE_PRO_MONTHLY'),
      pro_yearly:  Deno.env.get('STRIPE_PRICE_PRO_YEARLY'),
    }

    const price = PRICES[product_id as string]
    if (!price) return json({ error: `Unknown product_id: ${product_id}` }, 400)

    // ── Stripe ────────────────────────────────────────────────
    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
      apiVersion: '2024-06-20',
    })

    const isSubscription = (product_id as string).startsWith('pro_')

    const session = await stripe.checkout.sessions.create({
      mode: isSubscription ? 'subscription' : 'payment',
      line_items: [{ price, quantity: 1 }],
      // Stripe replaces {CHECKOUT_SESSION_ID} with the actual session id
      success_url: `${success_url}?session_id={CHECKOUT_SESSION_ID}&product_id=${product_id}`,
      cancel_url,
      customer_email: user.email,
      metadata: { user_id: user.id, product_id },
      // Allow promo codes
      allow_promotion_codes: true,
    })

    return json({ url: session.url })
  } catch (e: any) {
    console.error('create-checkout error:', e)
    return json({ error: e.message ?? 'Internal error' }, 500)
  }
})

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}
