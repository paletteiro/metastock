import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Verify JWT and get user
    const jwt = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!jwt) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 200, headers: { ...corsHeaders, 'content-type': 'application/json' },
      });
    }

    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { data: { user }, error: authErr } = await sb.auth.getUser(jwt)
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 200, headers: { ...corsHeaders, 'content-type': 'application/json' },
      });
    }

    const { prompt, image, images, model, fileType } = await req.json();

    // Check credits server-side
    const { data: sub } = await sb
      .from('user_subscriptions')
      .select('plan, credits')
      .eq('user_id', user.id)
      .maybeSingle()

    const isPro = sub?.plan === 'pro'
    const credits = sub?.credits ?? 0
    const cost = fileType === 'video' ? 2 : 1

    if (!isPro && credits < cost) {
      return new Response(JSON.stringify({ error: 'Not enough coins' }), {
        status: 200, headers: { ...corsHeaders, 'content-type': 'application/json' },
      });
    }

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!anthropicKey) {
      throw new Error('ANTHROPIC_API_KEY secret not set.');
    }

    const content: any[] = [];

    const imageList: { data: string; mediaType: string }[] =
      Array.isArray(images) ? images : image?.data ? [image] : [];

    for (const img of imageList) {
      if (img?.data && img?.mediaType) {
        content.push({
          type: 'image',
          source: { type: 'base64', media_type: img.mediaType, data: img.data },
        });
      }
    }

    content.push({ type: 'text', text: prompt });

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: model === 'sonnet' ? 'claude-sonnet-4-6' : 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        messages: [{ role: 'user', content }],
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(`Anthropic error ${res.status}: ${JSON.stringify(data)}`);
    }

    // Deduct credits server-side (only for free users)
    if (!isPro) {
      await sb
        .from('user_subscriptions')
        .update({ credits: credits - cost })
        .eq('user_id', user.id)
    }

    return new Response(JSON.stringify({ text: data.content[0].text }), {
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });
  } catch (err: any) {
    console.error('Edge function error:', err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 200,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });
  }
});
