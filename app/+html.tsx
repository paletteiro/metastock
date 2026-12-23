import { ScrollViewStyleReset } from 'expo-router/html';

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />

        <title>MetaStock — AI Metadata Generator for Stock Creators</title>
        <meta name="description" content="Generate optimized titles, descriptions, and 40+ keywords for your stock photos, videos, and vectors in seconds. AI-powered metadata for Shutterstock, Adobe Stock, Getty Images and more." />
        <meta name="keywords" content="stock photo metadata generator, AI keywords for stock photos, Shutterstock keyword generator, Adobe Stock metadata, Getty Images keywords, microstock metadata tool, stock media SEO, AI metadata" />
        <meta name="author" content="MetaStock" />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://metastock.dev" />

        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://metastock.dev" />
        <meta property="og:title" content="MetaStock — AI Metadata Generator for Stock Creators" />
        <meta property="og:description" content="Generate optimized titles, descriptions, and 40+ keywords for your stock photos, videos, and vectors in seconds." />
        <meta property="og:image" content="https://metastock.dev/og.png" />
        <meta property="og:site_name" content="MetaStock" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://metastock.dev" />
        <meta name="twitter:title" content="MetaStock — AI Metadata Generator for Stock Creators" />
        <meta name="twitter:description" content="Generate optimized titles, descriptions, and 40+ keywords for your stock photos, videos, and vectors in seconds." />
        <meta name="twitter:image" content="https://metastock.dev/og.png" />

        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{
          __html: `
            html, body, #root { height: 100%; background: #0F0E17; }
            * { box-sizing: border-box; }
            ::-webkit-scrollbar { width: 6px; }
            ::-webkit-scrollbar-track { background: #0F0E17; }
            ::-webkit-scrollbar-thumb { background: #2E2B42; border-radius: 3px; }
          `
        }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
