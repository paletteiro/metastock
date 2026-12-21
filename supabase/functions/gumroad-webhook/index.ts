// supabase/functions/gumroad-webhook/index.ts
// Receives Gumroad Ping webhooks and credits the user's account.
//
// Required Supabase secrets (already set):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Map Gumroad product permalink → reward
const PERMALINK_MAP: Record<string, { coins?: number; plan?: string }> = {
  'metastock-coins-100':    { coins: 100 },
  'metastock-coins-300':    { coins: 300 },
  'metastock-coins-800':    { coins: 800 },
  'metastock-pro-lifetime': { plan: 'pro' },
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    // Verify secret token in URL to prevent forged requests
    const url = new URL(req.url)
    const secret = url.searchParams.get('secret')
    const expectedSecret = Deno.env.get('GUMROAD_WEBHOOK_SECRET')
    if (!expectedSecret || secret !== expectedSecret) {
      console.warn('[gumroad-webhook] Invalid or missing secret')
      return json({ error: 'Unauthorized' }, 401)
    }

    // Gumroad sends application/x-www-form-urlencoded
    const text = await req.text()
    const params = Object.fromEntries(new URLSearchParams(text))

    const { email, permalink, sale_id } = params
    const isTest = params['test'] === 'true'

    console.log('[gumroad-webhook]', { email, permalink, sale_id, isTest })

    if (!email || !permalink || !sale_id) {
      return json({ error: 'Missing required fields' }, 400)
    }

    const reward = PERMALINK_MAP[permalink]
    if (!reward) {
      console.warn(`[gumroad-webhook] Unknown permalink: ${permalink}`)
      return json({ ok: true, skipped: `unknown permalink: ${permalink}` })
    }

    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Idempotency: check if sale already fulfilled
    const { data: alreadyDone } = await sb
      .from('gumroad_sales')
      .select('id')
      .eq('sale_id', sale_id)
      .maybeSingle()

    if (alreadyDone) {
      console.log('[gumroad-webhook] Already fulfilled:', sale_id)
      return json({ ok: true, already_fulfilled: true })
    }

    // Find user by email
    const { data: listData, error: listErr } = await sb.auth.admin.listUsers({ perPage: 1000 })
    if (listErr) throw listErr

    const user = listData?.users?.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    )

    if (!user) {
      console.warn(`[gumroad-webhook] No user found for email: ${email}`)
      // Record the sale anyway so we can manually credit later
      await sb.from('gumroad_sales').insert({ sale_id, email, permalink, user_id: null, fulfilled: false })
      return json({ ok: true, warning: 'User not found — will need manual credit' })
    }

    // Apply reward
    if (reward.coins) {
      const { data: sub } = await sb
        .from('user_subscriptions')
        .select('credits')
        .eq('user_id', user.id)
        .maybeSingle()

      const current = sub?.credits ?? 0
      await sb
        .from('user_subscriptions')
        .upsert({ user_id: user.id, credits: current + reward.coins }, { onConflict: 'user_id' })
    }

    if (reward.plan) {
      await sb
        .from('user_subscriptions')
        .upsert({ user_id: user.id, plan: reward.plan }, { onConflict: 'user_id' })
    }

    // Record fulfilled sale
    await sb.from('gumroad_sales').insert({ sale_id, email, permalink, user_id: user.id, fulfilled: true })

    console.log('[gumroad-webhook] Fulfilled:', { email, permalink, reward })
    return json({ ok: true })
  } catch (err: any) {
    console.error('[gumroad-webhook] Error:', err.message)
    return json({ error: err.message }, 500)
  }
})

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}
