// lib/stripeWeb.ts
// Web-only helpers for Stripe Checkout. Never call these on native.
import { supabase } from './supabase';

export type StripeProductId =
  | 'coins_100'
  | 'coins_300'
  | 'coins_800'
  | 'pro_monthly'
  | 'pro_yearly';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;

async function getAuthHeader(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');
  return `Bearer ${session.access_token}`;
}

/** Redirects the browser to a Stripe-hosted checkout page. */
export async function createStripeCheckout(productId: StripeProductId): Promise<void> {
  const auth = await getAuthHeader();
  const origin = (window as any).location.origin;

  const res = await fetch(`${SUPABASE_URL}/functions/v1/create-checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: auth },
    body: JSON.stringify({
      product_id: productId,
      success_url: `${origin}/payment-success`,
      cancel_url: `${origin}/upgrade`,
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Failed to create checkout session');
  (window as any).location.href = data.url;
}

export interface FulfillResult {
  plan?: 'free' | 'pro';
  credits_added?: number;
  credits?: number;
  already_fulfilled?: boolean;
}

/** Called from the payment-success page to verify the session and credit the account. */
export async function fulfillCheckout(sessionId: string): Promise<FulfillResult> {
  const auth = await getAuthHeader();

  const res = await fetch(`${SUPABASE_URL}/functions/v1/fulfill-checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: auth },
    body: JSON.stringify({ session_id: sessionId }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Failed to verify payment');
  return data as FulfillResult;
}

/** Loads the user's latest plan/credits from Supabase (web sync on login). */
export async function fetchSubscription(): Promise<{ plan: 'free' | 'pro'; credits: number } | null> {
  const { data, error } = await supabase
    .from('user_subscriptions')
    .select('plan, credits')
    .single();

  if (error || !data) return null;
  return { plan: (data.plan === 'pro' ? 'pro' : 'free'), credits: data.credits as number };
}
