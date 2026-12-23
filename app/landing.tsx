import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSettingsStore } from '../store/settingsStore';

const { width } = Dimensions.get('window');
const isWide = width > 768;

const C = {
  bg: '#0F0E17',
  surface: '#1A1926',
  border: '#2E2B42',
  violet: '#7C6FE0',
  violetLight: '#A89EF0',
  violetBg: '#1E1B30',
  amber: '#FBBF24',
  green: '#4ADE80',
  text: '#F5F0E8',
  textSub: '#8B85A0',
  textDim: '#524F6A',
};

const FEATURES = [
  { icon: '◉', color: C.violet,  title: 'AI-Powered Analysis',    body: 'Claude AI reads your image, video, or vector and generates accurate metadata — not generic templates.' },
  { icon: '⊞', color: C.amber,   title: 'Bulk ZIP Upload',         body: 'Drop an entire folder as a ZIP. MetaStock extracts and processes every file automatically.' },
  { icon: '◈', color: C.green,   title: '40+ Targeted Keywords',   body: 'Single-word and two-word tags ranked by commercial demand score, most searchable first.' },
  { icon: '▶', color: C.violet,  title: 'Video Frame Analysis',    body: 'Multi-frame extraction gives the AI full context of your video clip, not just a thumbnail.' },
  { icon: '⟡', color: C.amber,   title: 'Multi-Platform Export',   body: 'CSV export formatted for Shutterstock, Adobe Stock, Getty Images, Alamy, and more.' },
  { icon: '✦', color: C.green,   title: 'Score & Quality Check',   body: 'Every result gets a 0–100 quality score with color palette and release detection.' },
];

const PLATFORMS = ['Shutterstock', 'Adobe Stock', 'Getty Images', 'Alamy', 'Depositphotos', 'Dreamstime'];

const STEPS = [
  { n: '01', title: 'Upload your file', body: 'Photo, video, vector, or ZIP batch. Paste a URL or pick from your device.' },
  { n: '02', title: 'AI generates metadata', body: 'Claude AI analyzes the visual content and writes title, description, and keywords in seconds.' },
  { n: '03', title: 'Export anywhere', body: 'Edit, copy to clipboard, or download CSV formatted for your platform.' },
];

function FadeIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 600, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 600, delay, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

export default function LandingScreen() {
  const { setHasSeenOnboarding } = useSettingsStore();

  const handleStart = () => {
    router.push('/onboarding');
  };

  const handleLogin = () => {
    router.push('/login');
  };

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

      {/* Nav */}
      <View style={s.nav}>
        <View style={s.navLogo}>
          <View style={s.navMark}><Text style={s.navMarkIcon}>✦</Text></View>
          <Text style={s.navLogoText}>MetaStock</Text>
        </View>
        <View style={s.navActions}>
          <TouchableOpacity onPress={handleLogin} activeOpacity={0.8} style={s.navLoginBtn}>
            <Text style={s.navLoginText}>Sign in</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={s.navCtaBtn}>
            <Text style={s.navCtaText}>Start free</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Hero */}
      <View style={s.hero}>
        <LinearGradient
          colors={['#1E1B3040', '#7C6FE010', '#0F0E1700']}
          style={s.heroGlow}
          pointerEvents="none"
        />

        <FadeIn delay={100}>
          <View style={s.heroBadge}>
            <Text style={s.heroBadgeText}>✦  AI-powered · 30 coins free</Text>
          </View>
        </FadeIn>

        <FadeIn delay={200}>
          <Text style={s.heroTitle}>
            Generate stock{'\n'}metadata{'\n'}
            <Text style={s.heroTitleAccent}>in seconds.</Text>
          </Text>
        </FadeIn>

        <FadeIn delay={350}>
          <Text style={s.heroSub}>
            Upload a photo, video, or vector — MetaStock instantly writes{'\n'}
            titles, descriptions, and 40+ keywords optimized for{'\n'}
            Shutterstock, Adobe Stock, Getty Images, and more.
          </Text>
        </FadeIn>

        <FadeIn delay={450}>
          <View style={s.heroCtas}>
            <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={s.heroBtn}>
              <LinearGradient colors={['#9D8FF0', '#7C6FE0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.heroBtnGrad}>
                <Text style={s.heroBtnText}>✦{'  '}Start generating free</Text>
              </LinearGradient>
            </TouchableOpacity>
            <Text style={s.heroNote}>30 coins included · no credit card required</Text>
          </View>
        </FadeIn>

        {/* Mock terminal card */}
        <FadeIn delay={550}>
          <View style={s.mockCard}>
            <View style={s.mockDots}>
              {['#F87171','#FBBF24','#4ADE80'].map((c, i) => (
                <View key={i} style={[s.mockDot, { backgroundColor: c }]} />
              ))}
            </View>
            <View style={s.mockRow}>
              <Text style={s.mockLabel}>Title</Text>
              <Text style={s.mockVal}>Aerial View of Green Rice Terraces at Sunset</Text>
            </View>
            <View style={s.mockRow}>
              <Text style={s.mockLabel}>Category</Text>
              <Text style={s.mockVal}>Nature & Landscapes</Text>
            </View>
            <View style={s.mockRow}>
              <Text style={s.mockLabel}>Keywords</Text>
              <View style={s.mockTags}>
                {['rice terraces','aerial view','sunset','agriculture','drone','landscape','green','asia','travel','nature'].map((t, i) => (
                  <View key={i} style={[s.mockTag, i < 3 && s.mockTagHot]}>
                    <Text style={[s.mockTagText, i < 3 && s.mockTagTextHot]}>{t}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={[s.mockRow, { borderBottomWidth: 0 }]}>
              <Text style={s.mockLabel}>Score</Text>
              <View style={s.mockScore}>
                <View style={s.mockScoreBar}>
                  <LinearGradient colors={['#4ADE80','#7C6FE0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[s.mockScoreFill, { width: '94%' }]} />
                </View>
                <Text style={s.mockScoreText}>94</Text>
              </View>
            </View>
          </View>
        </FadeIn>
      </View>

      {/* Platform logos */}
      <View style={s.platformsSection}>
        <Text style={s.platformsLabel}>Optimized for every major platform</Text>
        <View style={s.platformsRow}>
          {PLATFORMS.map((p) => (
            <View key={p} style={s.platformChip}>
              <Text style={s.platformChipText}>{p}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* How it works */}
      <View style={s.section}>
        <View style={s.sectionHead}>
          <Text style={s.sectionEye}>HOW IT WORKS</Text>
          <Text style={s.sectionTitle}>Three steps to{'\n'}perfect metadata.</Text>
        </View>
        <View style={s.stepsRow}>
          {STEPS.map((step, i) => (
            <View key={i} style={s.stepCard}>
              <Text style={s.stepNum}>{step.n}</Text>
              <Text style={s.stepTitle}>{step.title}</Text>
              <Text style={s.stepBody}>{step.body}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Features */}
      <View style={s.section}>
        <View style={s.sectionHead}>
          <Text style={s.sectionEye}>FEATURES</Text>
          <Text style={s.sectionTitle}>Everything a{'\n'}microstocker needs.</Text>
        </View>
        <View style={s.featuresGrid}>
          {FEATURES.map((f, i) => (
            <View key={i} style={s.featureCard}>
              <View style={[s.featureIconWrap, { backgroundColor: f.color + '20' }]}>
                <Text style={[s.featureIcon, { color: f.color }]}>{f.icon}</Text>
              </View>
              <Text style={s.featureTitle}>{f.title}</Text>
              <Text style={s.featureBody}>{f.body}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Pricing */}
      <View style={s.section}>
        <View style={s.sectionHead}>
          <Text style={s.sectionEye}>PRICING</Text>
          <Text style={s.sectionTitle}>Start free,{'\n'}scale as you grow.</Text>
        </View>
        <View style={s.pricingRow}>
          {/* Free */}
          <View style={s.pricingCard}>
            <Text style={s.pricingPlan}>Free</Text>
            <Text style={s.pricingPrice}>$0</Text>
            <Text style={s.pricingPriceSub}>forever</Text>
            <View style={s.pricingDivider} />
            {['30 coins on sign-up','1 coin per photo/vector','2 coins per video','Basic AI (Haiku)','CSV export'].map((f, i) => (
              <View key={i} style={s.pricingFeatureRow}>
                <Text style={s.pricingCheck}>✓</Text>
                <Text style={s.pricingFeature}>{f}</Text>
              </View>
            ))}
            <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={s.pricingBtn}>
              <Text style={s.pricingBtnText}>Get started</Text>
            </TouchableOpacity>
          </View>

          {/* Coins */}
          <View style={s.pricingCard}>
            <Text style={s.pricingPlan}>Coins</Text>
            <Text style={s.pricingPrice}>$1.99</Text>
            <Text style={s.pricingPriceSub}>per 100 coins</Text>
            <View style={s.pricingDivider} />
            {['100 / 300 / 800 packs','Never expire','Pay as you go','No subscription needed','All platforms'].map((f, i) => (
              <View key={i} style={s.pricingFeatureRow}>
                <Text style={s.pricingCheck}>✓</Text>
                <Text style={s.pricingFeature}>{f}</Text>
              </View>
            ))}
            <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={s.pricingBtn}>
              <Text style={s.pricingBtnText}>Buy coins</Text>
            </TouchableOpacity>
          </View>

          {/* Pro */}
          <LinearGradient colors={['#1E1B30','#2A2545']} style={s.pricingCardPro}>
            <View style={s.pricingProTag}>
              <Text style={s.pricingProTagText}>LIMITED · 100 SLOTS</Text>
            </View>
            <Text style={[s.pricingPlan, { color: C.violetLight }]}>Pro Lifetime</Text>
            <Text style={[s.pricingPrice, { color: C.text }]}>$49</Text>
            <Text style={s.pricingPriceSub}>one-time · forever</Text>
            <View style={s.pricingDivider} />
            {['Unlimited generations','Enhanced AI (Sonnet)','Priority processing','No coin tracking','All future features'].map((f, i) => (
              <View key={i} style={s.pricingFeatureRow}>
                <Text style={[s.pricingCheck, { color: C.violetLight }]}>✦</Text>
                <Text style={s.pricingFeature}>{f}</Text>
              </View>
            ))}
            <TouchableOpacity onPress={() => router.push('/upgrade')} activeOpacity={0.85} style={s.pricingBtnPro}>
              <Text style={s.pricingBtnProText}>Get Pro Lifetime</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </View>

      {/* Final CTA */}
      <View style={s.ctaSection}>
        <LinearGradient colors={['#1E1B30', '#0F0E17']} style={s.ctaGrad}>
          <Text style={s.ctaTitle}>Ready to save hours{'\n'}every upload day?</Text>
          <Text style={s.ctaSub}>Join microstockers using MetaStock to generate{'\n'}metadata faster than ever before.</Text>
          <TouchableOpacity onPress={handleStart} activeOpacity={0.85} style={s.ctaBtn}>
            <LinearGradient colors={['#9D8FF0', '#7C6FE0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.ctaBtnGrad}>
              <Text style={s.ctaBtnText}>✦{'  '}Start free — 30 coins included</Text>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </View>

      {/* Footer */}
      <View style={s.footer}>
        <View style={s.footerLogo}>
          <View style={s.navMark}><Text style={s.navMarkIcon}>✦</Text></View>
          <Text style={s.navLogoText}>MetaStock</Text>
        </View>
        <View style={s.footerLinks}>
          {[
            { label: 'Privacy Policy', path: '/privacy' },
            { label: 'Terms of Service', path: '/tos' },
            { label: 'Sign in', path: '/login' },
          ].map((l) => (
            <TouchableOpacity key={l.path} onPress={() => router.push(l.path as any)} activeOpacity={0.7}>
              <Text style={s.footerLink}>{l.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={s.footerCopy}>© 2026 MetaStock. AI metadata for microstockers.</Text>
      </View>

    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { paddingBottom: 0 },

  // Nav
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 16, borderBottomWidth: 0.5, borderBottomColor: C.border },
  navLogo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  navMark: { width: 28, height: 28, borderRadius: 8, backgroundColor: C.violetBg, borderWidth: 0.5, borderColor: C.violet + '60', alignItems: 'center', justifyContent: 'center' },
  navMarkIcon: { fontSize: 12, color: C.violetLight },
  navLogoText: { fontSize: 16, fontFamily: 'Fraunces_700Bold', color: C.text },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navLoginBtn: { paddingHorizontal: 14, paddingVertical: 7 },
  navLoginText: { fontSize: 13, fontFamily: 'DMSans_400Regular', color: C.textSub },
  navCtaBtn: { backgroundColor: C.violetBg, borderWidth: 0.5, borderColor: C.violet + '80', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7 },
  navCtaText: { fontSize: 13, fontFamily: 'DMSans_500Medium', color: C.violetLight },

  // Hero
  hero: { paddingHorizontal: 24, paddingTop: 64, paddingBottom: 80, alignItems: 'center', overflow: 'hidden' },
  heroGlow: { position: 'absolute', top: 0, left: '20%', right: '20%', height: 300, borderRadius: 150 },
  heroBadge: { backgroundColor: C.violetBg, borderWidth: 0.5, borderColor: C.violet + '60', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, marginBottom: 28 },
  heroBadgeText: { fontSize: 12, fontFamily: 'DMSans_500Medium', color: C.violetLight, letterSpacing: 0.3 },
  heroTitle: { fontSize: isWide ? 72 : 48, fontFamily: 'Fraunces_700Bold_Italic', color: C.text, textAlign: 'center', lineHeight: isWide ? 80 : 54, marginBottom: 24 },
  heroTitleAccent: { color: C.violetLight },
  heroSub: { fontSize: 16, fontFamily: 'DMSans_400Regular', color: C.textSub, textAlign: 'center', lineHeight: 26, marginBottom: 40 },
  heroCtas: { alignItems: 'center', gap: 12, marginBottom: 56 },
  heroBtn: { borderRadius: 999, overflow: 'hidden' },
  heroBtnGrad: { paddingHorizontal: 28, paddingVertical: 14 },
  heroBtnText: { fontSize: 15, fontFamily: 'DMSans_500Medium', color: '#fff' },
  heroNote: { fontSize: 11, fontFamily: 'DMSans_400Regular', color: C.textDim },

  // Mock card
  mockCard: { width: '100%', maxWidth: 520, backgroundColor: C.surface, borderRadius: 16, borderWidth: 0.5, borderColor: C.border, padding: 20, gap: 0 },
  mockDots: { flexDirection: 'row', gap: 6, marginBottom: 16 },
  mockDot: { width: 10, height: 10, borderRadius: 5 },
  mockRow: { paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: C.border, gap: 6 },
  mockLabel: { fontSize: 10, fontFamily: 'DMSans_500Medium', color: C.textDim, letterSpacing: 0.5, textTransform: 'uppercase' },
  mockVal: { fontSize: 13, fontFamily: 'DMSans_400Regular', color: C.text },
  mockTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  mockTag: { backgroundColor: C.bg, borderWidth: 0.5, borderColor: C.border, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  mockTagHot: { backgroundColor: C.violetBg, borderColor: C.violet + '60' },
  mockTagText: { fontSize: 11, fontFamily: 'DMSans_400Regular', color: C.textSub },
  mockTagTextHot: { color: C.violetLight },
  mockScore: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mockScoreBar: { flex: 1, height: 6, backgroundColor: C.border, borderRadius: 3, overflow: 'hidden' },
  mockScoreFill: { height: '100%', borderRadius: 3 },
  mockScoreText: { fontSize: 13, fontFamily: 'Fraunces_700Bold', color: C.green },

  // Platforms
  platformsSection: { paddingVertical: 40, paddingHorizontal: 24, alignItems: 'center', borderTopWidth: 0.5, borderTopColor: C.border, borderBottomWidth: 0.5, borderBottomColor: C.border },
  platformsLabel: { fontSize: 11, fontFamily: 'DMSans_500Medium', color: C.textDim, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 20 },
  platformsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  platformChip: { backgroundColor: C.surface, borderWidth: 0.5, borderColor: C.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  platformChipText: { fontSize: 12, fontFamily: 'DMSans_500Medium', color: C.textSub },

  // Sections
  section: { paddingVertical: 80, paddingHorizontal: 24 },
  sectionHead: { alignItems: 'center', marginBottom: 56 },
  sectionEye: { fontSize: 10, fontFamily: 'DMSans_500Medium', color: C.violet, letterSpacing: 2, marginBottom: 12 },
  sectionTitle: { fontSize: isWide ? 48 : 36, fontFamily: 'Fraunces_700Bold_Italic', color: C.text, textAlign: 'center', lineHeight: isWide ? 56 : 44 },

  // Steps
  stepsRow: { flexDirection: isWide ? 'row' : 'column', gap: 16 },
  stepCard: { flex: 1, backgroundColor: C.surface, borderRadius: 16, borderWidth: 0.5, borderColor: C.border, padding: 24, gap: 10 },
  stepNum: { fontSize: 32, fontFamily: 'Fraunces_700Bold_Italic', color: C.violet + '40' },
  stepTitle: { fontSize: 16, fontFamily: 'DMSans_500Medium', color: C.text },
  stepBody: { fontSize: 13, fontFamily: 'DMSans_400Regular', color: C.textSub, lineHeight: 20 },

  // Features
  featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  featureCard: { width: isWide ? '31%' : '100%', backgroundColor: C.surface, borderRadius: 16, borderWidth: 0.5, borderColor: C.border, padding: 20, gap: 10 },
  featureIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  featureIcon: { fontSize: 16 },
  featureTitle: { fontSize: 14, fontFamily: 'DMSans_500Medium', color: C.text },
  featureBody: { fontSize: 12, fontFamily: 'DMSans_400Regular', color: C.textSub, lineHeight: 18 },

  // Pricing
  pricingRow: { flexDirection: isWide ? 'row' : 'column', gap: 16, alignItems: isWide ? 'stretch' : undefined },
  pricingCard: { flex: 1, backgroundColor: C.surface, borderRadius: 16, borderWidth: 0.5, borderColor: C.border, padding: 24, gap: 6 },
  pricingCardPro: { flex: 1, borderRadius: 16, borderWidth: 0.5, borderColor: C.violet + '60', padding: 24, gap: 6, overflow: 'hidden' },
  pricingProTag: { position: 'absolute', top: 16, right: 16, backgroundColor: C.violetBg, borderWidth: 0.5, borderColor: C.violet + '60', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pricingProTagText: { fontSize: 8, fontFamily: 'DMSans_500Medium', color: C.violetLight, letterSpacing: 0.5 },
  pricingPlan: { fontSize: 12, fontFamily: 'DMSans_500Medium', color: C.textDim, letterSpacing: 0.5 },
  pricingPrice: { fontSize: 36, fontFamily: 'Fraunces_700Bold', color: C.text, marginTop: 4 },
  pricingPriceSub: { fontSize: 11, fontFamily: 'DMSans_400Regular', color: C.textDim, marginBottom: 8 },
  pricingDivider: { height: 0.5, backgroundColor: C.border, marginVertical: 12 },
  pricingFeatureRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingVertical: 3 },
  pricingCheck: { fontSize: 12, color: C.green, marginTop: 1 },
  pricingFeature: { fontSize: 12, fontFamily: 'DMSans_400Regular', color: C.textSub, flex: 1 },
  pricingBtn: { marginTop: 16, paddingVertical: 11, borderRadius: 999, borderWidth: 0.5, borderColor: C.border, alignItems: 'center' },
  pricingBtnText: { fontSize: 13, fontFamily: 'DMSans_500Medium', color: C.text },
  pricingBtnPro: { marginTop: 16, paddingVertical: 11, borderRadius: 999, backgroundColor: C.violet, alignItems: 'center' },
  pricingBtnProText: { fontSize: 13, fontFamily: 'DMSans_500Medium', color: '#fff' },

  // Final CTA
  ctaSection: { overflow: 'hidden' },
  ctaGrad: { paddingVertical: 80, paddingHorizontal: 24, alignItems: 'center', borderTopWidth: 0.5, borderTopColor: C.border },
  ctaTitle: { fontSize: isWide ? 52 : 36, fontFamily: 'Fraunces_700Bold_Italic', color: C.text, textAlign: 'center', lineHeight: isWide ? 60 : 44, marginBottom: 16 },
  ctaSub: { fontSize: 15, fontFamily: 'DMSans_400Regular', color: C.textSub, textAlign: 'center', lineHeight: 24, marginBottom: 40 },
  ctaBtn: { borderRadius: 999, overflow: 'hidden' },
  ctaBtnGrad: { paddingHorizontal: 32, paddingVertical: 16 },
  ctaBtnText: { fontSize: 15, fontFamily: 'DMSans_500Medium', color: '#fff' },

  // Footer
  footer: { paddingVertical: 40, paddingHorizontal: 24, alignItems: 'center', gap: 20, borderTopWidth: 0.5, borderTopColor: C.border },
  footerLogo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  footerLinks: { flexDirection: 'row', gap: 24 },
  footerLink: { fontSize: 12, fontFamily: 'DMSans_400Regular', color: C.textDim },
  footerCopy: { fontSize: 11, fontFamily: 'DMSans_400Regular', color: C.textDim },
});
