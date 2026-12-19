import { Platform } from 'react-native';

// ── Product ID → coin amount mapping ────────────────────────
// These IDs must match exactly what you create in:
//   App Store Connect → In-App Purchases
//   Google Play Console → Products
//   RevenueCat dashboard → Products + Offerings
export const COIN_PRODUCTS: Record<string, number> = {
  coins_100: 100,
  coins_300: 300,
  coins_800: 800,
};

// Entitlement ID configured in RevenueCat dashboard
export const PRO_ENTITLEMENT = 'pro';

// RevenueCat API keys — set in your .env file
const API_KEY_APPLE = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_APPLE ?? '';
const API_KEY_GOOGLE = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_GOOGLE ?? '';

function isSupported(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

// ── Initialize ───────────────────────────────────────────────
export async function initializePurchases(): Promise<void> {
  if (!isSupported()) return;
  try {
    const Purchases = (await import('react-native-purchases')).default;
    const { LOG_LEVEL } = await import('react-native-purchases');
    Purchases.setLogLevel(LOG_LEVEL.ERROR);
    const apiKey = Platform.OS === 'ios' ? API_KEY_APPLE : API_KEY_GOOGLE;
    if (!apiKey) {
      console.warn('[purchases] No RevenueCat API key configured — set EXPO_PUBLIC_REVENUECAT_API_KEY_APPLE / _GOOGLE in .env');
      return;
    }
    Purchases.configure({ apiKey });
  } catch (err: any) {
    console.error('[purchases] init error:', err?.message ?? err);
  }
}

// ── Fetch current offerings ───────────────────────────────────
export async function fetchOfferings() {
  if (!isSupported()) return null;
  try {
    const Purchases = (await import('react-native-purchases')).default;
    const offerings = await Purchases.getOfferings();
    return offerings.current ?? null;
  } catch (err: any) {
    console.error('[purchases] fetchOfferings error:', err?.message ?? err);
    return null;
  }
}

// ── Purchase a package ────────────────────────────────────────
export async function purchasePackage(pkg: any) {
  const Purchases = (await import('react-native-purchases')).default;
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo;
}

// ── Restore purchases ─────────────────────────────────────────
export async function restorePurchases() {
  if (!isSupported()) return null;
  try {
    const Purchases = (await import('react-native-purchases')).default;
    const customerInfo = await Purchases.restorePurchases();
    return customerInfo;
  } catch (err: any) {
    console.error('[purchases] restorePurchases error:', err?.message ?? err);
    return null;
  }
}

// ── Check if Pro entitlement is active ───────────────────────
export function isProActive(customerInfo: any): boolean {
  return !!customerInfo?.entitlements?.active?.[PRO_ENTITLEMENT];
}

// ── Map product ID to coin amount ─────────────────────────────
export function coinsForProductId(productId: string): number {
  return COIN_PRODUCTS[productId] ?? 0;
}
