// supabase/functions/stripe-webhook/index.ts
// Handles Stripe webhook events as a reliable backup to fulfill-checkout.
// Register this URL in Stripe Dashboard → Developers → Webhooks.
// Listen for: checkout.session.completed, customer.subscription.deleted
//
// Required Supabase secrets:
//   STRIPE_SECRET_KEY
//   STRIPE_WEBHOOK_SECRET  (from Stripe webhook signing secret)

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@14?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const COIN_AMOUNTS: Record<string, number> = {
  coins_100:  50,    // Micro pack
  coins_300:  200,   // Starter pack
  coins_400:  400,   // Standard pack
  coins_1000: 1000,  // Pro Pack
}

serve(async (req) => {
  const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
    apiVersion: '2024-06-20',
  })
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')

  // ── Verify signature ──────────────────────────────────────
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')

  if (!sig || !webhookSecret) {
    return new Response('Webhook secret not configured', { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, webhookSecret)
  } catch (e: any) {
    console.error('Webhook signature verification failed:', e.message)
    return new Response(`Webhook Error: ${e.message}`, { status: 400 })
  }

  const sb = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  // ── Handle events ─────────────────────────────────────────
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.CheckoutSession
    if (session.payment_status !== 'paid') return new Response('ok')

    const userId = session.metadata?.user_id
    const productId = session.metadata?.product_id
    if (!userId || !productId) return new Response('ok')

    // Idempotency check
    const { data: existing } = await sb
      .from('stripe_fulfillments')
      .select('id')
      .eq('session_id', session.id)
      .single()
    if (existing) return new Response('ok')

    if (productId.startsWith('coins_')) {
      const amount = COIN_AMOUNTS[productId] ?? 0
      const { data: sub } = await sb
        .from('user_subscriptions')
        .select('credits')
        .eq('user_id', userId)
        .single()
      const newCredits = (sub?.credits ?? 0) + amount
      await sb.from('user_subscriptions').upsert(
        { user_id: userId, credits: newCredits, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
    } else if (productId.startsWith('pro_')) {
      await sb.from('user_subscriptions').upsert(
        { user_id: userId, plan: 'pro', updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
    }

    await sb.from('stripe_fulfillments').insert({
      session_id: session.id,
      user_id: userId,
      product_id: productId,
    })
  }

  if (event.type === 'customer.subscription.deleted') {
    // Pro subscription cancelled/expired — revert to free
    const subscription = event.data.object as Stripe.Subscription
    const customerId = subscription.customer as string

    // Look up user by stripe_customer_id
    const { data: sub } = await sb
      .from('user_subscriptions')
      .select('user_id')
      .eq('stripe_customer_id', customerId)
      .single()

    if (sub?.user_id) {
      await sb.from('user_subscriptions').update({
        plan: 'free',
        updated_at: new Date().toISOString(),
      }).eq('user_id', sub.user_id)
    }
  }

  return new Response('ok')
})
