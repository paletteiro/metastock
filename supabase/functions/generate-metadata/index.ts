const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { prompt, image, images, model } = await req.json();

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!anthropicKey) {
      throw new Error('ANTHROPIC_API_KEY secret not set.');
    }

    const content: any[] = [];

    // Support both single `image` and multiple `images` array
    const imageList: { data: string; mediaType: string }[] =
      Array.isArray(images) ? images : image?.data ? [image] : [];

    for (const img of imageList) {
      if (img?.data && img?.mediaType) {
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mediaType,
            data: img.data,
          },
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

    return new Response(JSON.stringify({ text: data.content[0].text }), {
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });
  } catch (err: any) {
    console.error('Edge function error:', err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    });
  }
});
