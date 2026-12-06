// supabase/functions/fulfill-checkout/index.ts
// Verifies a Stripe Checkout session and credits the user's account.
// Called from the payment-success page immediately after Stripe redirects back.
// Idempotent — safe to call multiple times with the same session_id.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@14?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const COIN_AMOUNTS: Record<string, number> = {
  coins_100:  50,    // Micro pack
  coins_300:  200,   // Starter pack
  coins_400:  400,   // Standard pack
  coins_1000: 1000,  // Pro Pack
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
    const { session_id } = await req.json()
    if (!session_id) return json({ error: 'session_id required' }, 400)

    // ── Idempotency check ─────────────────────────────────────
    const { data: existing } = await sb
      .from('stripe_fulfillments')
      .select('id')
      .eq('session_id', session_id)
      .single()

    if (existing) {
      // Already fulfilled — return current subscription state
      const { data: sub } = await sb
        .from('user_subscriptions')
        .select('plan, credits')
        .eq('user_id', user.id)
        .single()
      return json({ already_fulfilled: true, plan: sub?.plan ?? 'free', credits: sub?.credits ?? 0 })
    }

    // ── Verify Stripe session ─────────────────────────────────
    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
      apiVersion: '2024-06-20',
    })
    const session = await stripe.checkout.sessions.retrieve(session_id)

    // Security: session must belong to this user
    if (session.metadata?.user_id !== user.id) {
      return json({ error: 'Forbidden' }, 403)
    }

    if (session.payment_status !== 'paid') {
      return json({ error: 'Payment not completed', payment_status: session.payment_status }, 402)
    }

    const productId = session.metadata?.product_id ?? ''

    // ── Fulfill ───────────────────────────────────────────────
    let result: Record<string, unknown> = {}

    if (productId.startsWith('coins_')) {
      const coinsAdded = COIN_AMOUNTS[productId] ?? 0
      // Get current credits (or 0 if first purchase on web)
      const { data: sub } = await sb
        .from('user_subscriptions')
        .select('credits')
        .eq('user_id', user.id)
        .single()
      const newCredits = (sub?.credits ?? 0) + coinsAdded
      await sb.from('user_subscriptions').upsert(
        { user_id: user.id, credits: newCredits, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
      result = { credits_added: coinsAdded, credits: newCredits }
    } else if (productId.startsWith('pro_')) {
      await sb.from('user_subscriptions').upsert(
        { user_id: user.id, plan: 'pro', updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
      result = { plan: 'pro' }
    }

    // Record fulfillment for idempotency
    await sb.from('stripe_fulfillments').insert({
      session_id,
      user_id: user.id,
      product_id: productId,
    })

    return json(result)
  } catch (e: any) {
    console.error('fulfill-checkout error:', e)
    return json({ error: e.message ?? 'Internal error' }, 500)
  }
})

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}
