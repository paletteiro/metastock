import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { useSettingsStore } from '../store/settingsStore';
import { useAuthStore } from '../store/authStore';
import {
  fetchOfferings,
  purchasePackage,
  restorePurchases,
  isProActive,
  coinsForProductId,
  COIN_PRODUCTS,
} from '../lib/purchases';

// ── Gumroad product URLs (web) ──
const GUMROAD_URLS: Record<string, string> = {
  coins_100:     'https://paletteiro.gumroad.com/l/metastock-coins-100',
  coins_300:     'https://paletteiro.gumroad.com/l/metastock-coins-300',
  coins_800:     'https://paletteiro.gumroad.com/l/metastock-coins-800',
  pro_lifetime:  'https://paletteiro.gumroad.com/l/metastock-pro-lifetime',
}

// ── Fallback prices (shown on web or if RevenueCat is unconfigured) ──
const CREDIT_PACKS = [
  { id: 'coins_100', coins: 100, price: '$1.99', perCoin: '$0.020', label: 'Micro' },
  { id: 'coins_300', coins: 300, price: '$3.99', perCoin: '$0.013', label: 'Starter', popular: true },
  { id: 'coins_800', coins: 800, price: '$7.99', perCoin: '$0.010', label: 'Best Value' },
];

const PRO_PLANS = [
  { id: 'pro_lifetime', label: 'Lifetime', price: '$49', sub: 'one-time · forever', savings: 'Limited 100 slots', trial: null },
];

export default function UpgradeScreen() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const { plan, credits, addCredits, setPlan, loadSubscription } = useSettingsStore();
  const { session } = useAuthStore();
  const isPro = plan === 'pro';
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [offerings, setOfferings] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRefresh, setShowRefresh] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

  useEffect(() => {
    if (!isNative) return;
    fetchOfferings().then(setOfferings);
  }, []);

  // Find a RevenueCat package by product ID
  const rcPackage = (productId: string) =>
    offerings?.availablePackages?.find(
      (p: any) => p.product?.identifier === productId
    ) ?? null;

  // Price string — use RevenueCat's localized price if available, else fallback
  const priceFor = (productId: string, fallback: string): string => {
    const pkg = rcPackage(productId);
    return pkg?.product?.priceString ?? fallback;
  };

  const handleBuyCredits = async (pack: typeof CREDIT_PACKS[number]) => {
    if (!session) { router.push('/login'); return; }
    setErrorMsg(null);
    setPurchasing(pack.id);
    try {
      if (isNative) {
        const pkg = rcPackage(pack.id);
        if (!pkg) throw new Error('Product not found. Make sure RevenueCat is configured.');
        await purchasePackage(pkg);
        addCredits(pack.coins);
        Alert.alert('Coins added!', `+${pack.coins} coins.\nBalance: ${credits + pack.coins}.`, [
          { text: 'Got it!', onPress: () => router.back() },
        ]);
      } else {
        const url = GUMROAD_URLS[pack.id];
        if (!url) throw new Error('Product not found.');
        (window as any).open(url, '_blank');
        setShowRefresh(true);
      }
    } catch (err: any) {
      if (!err?.userCancelled) {
        setErrorMsg(err?.message ?? 'Something went wrong. Please try again.');
      }
    } finally {
      setPurchasing(null);
    }
  };

  const handleUpgradePro = async (planId: string) => {
    if (!session) { router.push('/login'); return; }
    setErrorMsg(null);
    setPurchasing(planId);
    try {
      if (isNative) {
        const pkg = rcPackage(planId);
        if (!pkg) throw new Error('Product not found. Make sure RevenueCat is configured.');
        const customerInfo = await purchasePackage(pkg);
        if (isProActive(customerInfo)) {
          setPlan('pro');
          Alert.alert('Welcome to Pro!', 'Unlimited generations with enhanced AI quality.', [
            { text: "Let's go!", onPress: () => router.back() },
          ]);
        }
      } else {
        const url = GUMROAD_URLS[planId];
        if (!url) throw new Error('Product not found.');
        (window as any).open(url, '_blank');
        setShowRefresh(true);
      }
    } catch (err: any) {
      if (!err?.userCancelled) {
        setErrorMsg(err?.message ?? 'Something went wrong. Please try again.');
      }
    } finally {
      setPurchasing(null);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadSubscription();
      setShowRefresh(false);
      Alert.alert('Updated!', 'Your coins and plan have been refreshed.');
    } catch {
      Alert.alert('Error', 'Could not refresh. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleRestore = async () => {
    if (!isNative) {
      Alert.alert('Not available on web', 'Restore purchases from the iOS or Android app.');
      return;
    }
    setRestoring(true);
    try {
      const customerInfo = await restorePurchases();
      if (customerInfo && isProActive(customerInfo)) {
        setPlan('pro');
        Alert.alert('Restored!', 'Your Pro subscription has been restored.', [
          { text: 'Great!', onPress: () => router.back() },
        ]);
      } else {
        Alert.alert('Nothing to restore', 'No active Pro subscription found on this account.');
      }
    } catch (err: any) {
      Alert.alert('Restore failed', err?.message ?? 'Something went wrong.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Upgrade</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        {/* Current status */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View>
              <Text style={styles.statusLabel}>Current plan</Text>
              <Text style={styles.statusValue}>{isPro ? 'Pro' : 'Free'}</Text>
            </View>
            <View style={[styles.planBadge, isPro && styles.planBadgePro]}>
              <Text style={[styles.planBadgeText, isPro && styles.planBadgeTextPro]}>
                {isPro ? 'PRO' : 'FREE'}
              </Text>
            </View>
          </View>
          {!isPro && (
            <View style={styles.statusDivider} />
          )}
          {!isPro && (
            <View style={styles.statusRow}>
              <View>
                <Text style={styles.statusLabel}>Total coins</Text>
                <Text style={styles.statusValue}>{credits} coins</Text>
                <Text style={styles.statusNote}>Free + purchased, combined</Text>
              </View>
              <Text style={styles.coinsIcon}>◈</Text>
            </View>
          )}
        </View>

        {/* Usage rates */}
        {!isPro && (
          <View style={styles.rateCard}>
            <Text style={styles.rateTitle}>Coin usage · per file</Text>
            <View style={styles.rateRow}>
              <Text style={styles.rateLabel}>◉  Photo / Vector / PNG</Text>
              <Text style={styles.rateValue}>1 coin</Text>
            </View>
            <View style={[styles.rateRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.rateLabel}>▶  Video (4-frame AI analysis)</Text>
              <Text style={styles.rateValue}>2 coins</Text>
            </View>
          </View>
        )}

        {/* Error banner */}
        {errorMsg && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>✕  {errorMsg}</Text>
            <TouchableOpacity onPress={() => setErrorMsg(null)} activeOpacity={0.7}>
              <Text style={styles.errorBannerDismiss}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Refresh banner after Gumroad purchase */}
        {showRefresh && !isNative && (
          <TouchableOpacity style={styles.refreshBanner} onPress={handleRefresh} disabled={refreshing} activeOpacity={0.85}>
            {refreshing
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.refreshBannerText}>✓  Paid? Tap to refresh your coins</Text>
            }
          </TouchableOpacity>
        )}

        {/* Credit packs */}
        {!isPro && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Buy coins</Text>
            <Text style={styles.sectionSub}>One-time purchase · No subscription · Never expire</Text>

            <View style={styles.packsRow}>
              {CREDIT_PACKS.map((pack) => (
                <TouchableOpacity
                  key={pack.id}
                  style={[styles.packCard, pack.popular && styles.packCardPopular]}
                  onPress={() => handleBuyCredits(pack)}
                  activeOpacity={0.85}
                  disabled={!!purchasing}
                >
                  {pack.popular && (
                    <View style={styles.popularTag}>
                      <Text style={styles.popularTagText}>Most popular</Text>
                    </View>
                  )}
                  <Text style={styles.packCoins}>{pack.coins}</Text>
                  <Text style={styles.packCoinsLabel}>coins</Text>
                  <Text style={styles.packPrice}>{priceFor(pack.id, pack.price)}</Text>
                  <Text style={styles.packPerCoin}>{pack.perCoin}/coin</Text>
                  <View style={[styles.packBtn, pack.popular && styles.packBtnPopular, purchasing === pack.id && styles.packBtnLoading]}>
                    {purchasing === pack.id ? (
                      <ActivityIndicator size="small" color={pack.popular ? '#fff' : colors.violet} />
                    ) : (
                      <Text style={[styles.packBtnText, pack.popular && styles.packBtnTextPopular]}>
                        Buy
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Pro subscription */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Go Pro</Text>
          <Text style={styles.sectionSub}>Unlimited generations · Enhanced AI (Sonnet)</Text>

          <View style={styles.proFeatures}>
            {[
              '✦  Unlimited single & batch generations',
              '◈  Enhanced AI quality (Claude Sonnet)',
              '◉  Priority processing',
              '⊞  No credit tracking needed',
            ].map((f, i) => (
              <Text key={i} style={styles.proFeatureText}>{f}</Text>
            ))}
          </View>

          {PRO_PLANS.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.proCard, isPro && styles.proCardDisabled]}
              onPress={() => !isPro && handleUpgradePro(p.id)}
              activeOpacity={isPro ? 1 : 0.85}
              disabled={!!purchasing || isPro}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.proCardTop}>
                  <Text style={styles.proCardLabel}>{p.label}</Text>
                  {p.savings && (
                    <View style={styles.savingsTag}>
                      <Text style={styles.savingsTagText}>{p.savings}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.proCardSub}>{p.sub}</Text>
                {p.trial && !isPro && (
                  <Text style={styles.trialText}>{p.trial}</Text>
                )}
              </View>
              <View style={styles.proCardRight}>
                <Text style={styles.proCardPrice}>{priceFor(p.id, p.price)}</Text>
                {isPro ? (
                  <Text style={styles.activeText}>Active</Text>
                ) : (
                  <View style={[styles.proBtn, purchasing === p.id && styles.packBtnLoading]}>
                    {purchasing === p.id ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.proBtnText}>Select</Text>
                    )}
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Restore purchases */}
        {isNative && (
          <TouchableOpacity style={styles.restoreBtn} onPress={handleRestore} disabled={restoring} activeOpacity={0.7}>
            {restoring
              ? <ActivityIndicator size="small" color={colors.textTertiary} />
              : <Text style={styles.restoreBtnText}>Restore purchases</Text>
            }
          </TouchableOpacity>
        )}

        <Text style={styles.disclaimer}>
          {isNative
            ? 'Payment processed securely via your app store account.'
            : 'Payment processed securely via Gumroad.'}{'\n'}
          Coins do not expire. Pro Lifetime is a one-time purchase.
        </Text>

      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: c.border },
    backBtn: { width: 60 },
    backText: { fontSize: 15, fontFamily: Typography.body, color: c.violet },
    headerTitle: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    content: { padding: 20, paddingBottom: 48, gap: 24 },

    // Status card
    statusCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 16, gap: 14 },
    statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    statusLabel: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, marginBottom: 2 },
    statusValue: { fontSize: 18, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    statusNote: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary, marginTop: 2 },
    statusDivider: { height: 0.5, backgroundColor: c.border },
    coinsIcon: { fontSize: 24, color: c.amber },
    planBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, backgroundColor: c.surfaceHigh, borderWidth: 0.5, borderColor: c.border },
    planBadgeText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.textTertiary, letterSpacing: 1 },
    planBadgePro: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    planBadgeTextPro: { color: c.violetLight },

    // Rate card
    rateCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, overflow: 'hidden' },
    rateTitle: { fontSize: 11, fontFamily: Typography.bodyMedium, color: c.textTertiary, letterSpacing: 0.5, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
    rateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: c.border },
    rateLabel: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary },
    rateValue: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    // Section
    section: { gap: 12 },
    sectionTitle: { fontSize: 20, fontFamily: Typography.displayItalic, color: c.textPrimary },
    sectionSub: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary, marginTop: -6 },

    // Credit packs
    packsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    packCard: { width: '47%', backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 12, alignItems: 'center', gap: 2 },
    packCardPopular: { borderColor: c.violet, backgroundColor: c.violetBg },
    popularTag: { position: 'absolute', top: -1, alignSelf: 'center', backgroundColor: c.violet, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full },
    popularTagText: { fontSize: 8, fontFamily: Typography.bodyMedium, color: '#fff', letterSpacing: 0.3 },
    packCoins: { fontSize: 28, fontFamily: Typography.display, color: c.textPrimary, marginTop: 10 },
    packCoinsLabel: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary },
    packPrice: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.textPrimary, marginTop: 6 },
    packPerCoin: { fontSize: 9, fontFamily: Typography.body, color: c.textTertiary },
    packBtn: { marginTop: 10, width: '100%', paddingVertical: 8, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, alignItems: 'center' },
    packBtnPopular: { backgroundColor: c.violet, borderColor: c.violet },
    packBtnLoading: { opacity: 0.5 },
    packBtnText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    packBtnTextPopular: { color: '#fff' },

    // Pro features list
    proFeatures: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 14, gap: 10 },
    proFeatureText: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary },

    // Pro plans
    proCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 16, flexDirection: 'row', alignItems: 'center' },
    proCardDisabled: { opacity: 0.6 },
    proCardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
    proCardLabel: { fontSize: 15, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    proCardSub: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    trialText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.green, marginTop: 3 },
    proCardRight: { alignItems: 'flex-end', gap: 6 },
    proCardPrice: { fontSize: 18, fontFamily: Typography.display, color: c.textPrimary },
    activeText: { fontSize: 11, fontFamily: Typography.bodyMedium, color: c.green },
    proBtn: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: Radius.full, backgroundColor: c.violet },
    proBtnText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: '#fff' },
    savingsTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radius.full, backgroundColor: c.greenBg, borderWidth: 0.5, borderColor: c.greenDim },
    savingsTagText: { fontSize: 9, fontFamily: Typography.bodyMedium, color: c.green },

    webNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceHigh, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, padding: 12 },
    webNoticeIcon: { fontSize: 16 },
    webNoticeText: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary, flex: 1 },
    packCardWeb: { opacity: 0.6 },
    packBtnWeb: { backgroundColor: c.surfaceHigh, borderColor: c.border },
    packBtnTextWeb: { color: c.textTertiary },
    webOnlyLabel: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },

    refreshBanner: { backgroundColor: c.green, borderRadius: Radius.md, padding: 14, alignItems: 'center' },
    refreshBannerText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },
    errorBanner: { backgroundColor: c.redBg, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.redDim, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    errorBannerText: { flex: 1, fontSize: 13, fontFamily: Typography.body, color: c.red },
    errorBannerDismiss: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.red },
    restoreBtn: { alignItems: 'center', paddingVertical: 12 },
    restoreBtnText: { fontSize: 13, fontFamily: Typography.body, color: c.textTertiary },
    disclaimer: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center', lineHeight: 15 },
  });
}
