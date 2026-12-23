import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';

function Section({ title, children, styles }: { title: string; children: React.ReactNode; styles: any }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function P({ children, styles }: { children: React.ReactNode; styles: any }) {
  return <Text style={styles.body}>{children}</Text>;
}

function Li({ children, styles }: { children: React.ReactNode; styles: any }) {
  return (
    <View style={styles.liRow}>
      <Text style={styles.liBullet}>·</Text>
      <Text style={styles.liText}>{children}</Text>
    </View>
  );
}

export default function PrivacyPolicyScreen() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy Policy</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.updated}>Last updated: December 23, 2026</Text>

        <P styles={styles}>
          MetaStock ("we", "us", or "our") is committed to protecting your privacy. This policy explains what data we collect, how we use it, and your rights.
        </P>

        <Section title="1. Data We Collect" styles={styles}>
          <P styles={styles}>When you use MetaStock, we may collect:</P>
          <Li styles={styles}>Account information: your name and email address when you sign in with Google.</Li>
          <Li styles={styles}>Media files: images and videos you upload for metadata generation. These are processed by AI and not stored permanently unless you explicitly save results.</Li>
          <Li styles={styles}>Generated metadata: titles, descriptions, keywords, and other metadata you generate and choose to save.</Li>
          <Li styles={styles}>Usage data: coin balance, subscription plan, app settings, and generation history.</Li>
          <Li styles={styles}>Payment information: processed securely by Gumroad (web) or Apple/Google (mobile). We do not store card details.</Li>
          <Li styles={styles}>Cookies and similar tracking technologies used to operate the service and serve relevant advertising.</Li>
        </Section>

        <Section title="2. How We Use Your Data" styles={styles}>
          <P styles={styles}>We use your data to:</P>
          <Li styles={styles}>Provide and improve the MetaStock service.</Li>
          <Li styles={styles}>Generate AI-powered metadata from your media files using Anthropic Claude.</Li>
          <Li styles={styles}>Sync your history and settings across devices.</Li>
          <Li styles={styles}>Process payments and manage your subscription or coin balance.</Li>
          <Li styles={styles}>Send important service notifications (no marketing emails without consent).</Li>
        </Section>

        <Section title="3. Cookies" styles={styles}>
          <P styles={styles}>
            MetaStock uses cookies and similar technologies to operate the service, remember your preferences, and deliver relevant advertising.
          </P>
          <Li styles={styles}>Essential cookies: required for authentication and core app functionality.</Li>
          <Li styles={styles}>Analytics cookies: help us understand how the app is used so we can improve it.</Li>
          <Li styles={styles}>Advertising cookies: used by Google AdSense to serve ads based on your prior visits to this and other websites. You can opt out of personalised advertising at g.co/adsettings.</Li>
          <P styles={styles}>You can control cookies through your browser settings. Disabling cookies may affect some features of the service.</P>
        </Section>

        <Section title="4. Advertising" styles={styles}>
          <P styles={styles}>
            We use Google AdSense to display advertisements on our website. Google AdSense uses cookies to serve ads based on your prior visits to our site and other sites on the internet.
          </P>
          <P styles={styles}>
            Google's use of advertising cookies enables it and its partners to serve ads based on your visit to our site and/or other sites on the internet. You may opt out of personalised advertising by visiting Google's Ads Settings at g.co/adsettings. Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to our website.
          </P>
        </Section>

        <Section title="5. Third-Party Services" styles={styles}>
          <P styles={styles}>MetaStock uses the following third-party services:</P>
          <Li styles={styles}>Supabase — database, authentication, and file storage (supabase.com)</Li>
          <Li styles={styles}>Anthropic Claude — AI model for metadata generation (anthropic.com)</Li>
          <Li styles={styles}>Gumroad — payment processing for web purchases (gumroad.com)</Li>
          <Li styles={styles}>RevenueCat — in-app purchase management on iOS and Android (revenuecat.com)</Li>
          <Li styles={styles}>Google OAuth — sign-in authentication (google.com)</Li>
          <Li styles={styles}>Google AdSense — advertising (google.com/adsense)</Li>
          <P styles={styles}>Each service has its own privacy policy. We encourage you to review them.</P>
        </Section>

        <Section title="6. Data Storage & Security" styles={styles}>
          <P styles={styles}>
            Your data is stored on Supabase servers. Media thumbnails are stored in Supabase Storage and are only accessible to you. We use row-level security to ensure users can only access their own data.
          </P>
          <P styles={styles}>
            We do not sell, rent, or share your personal data with third parties for marketing purposes.
          </P>
        </Section>

        <Section title="7. Data Retention" styles={styles}>
          <P styles={styles}>
            We retain your account data as long as your account is active. You can delete your generation history at any time from Settings → Data → Clear all history. To delete your account and all associated data, go to Settings → Account → Delete Account, or contact us at the email below.
          </P>
        </Section>

        <Section title="8. Your Rights" styles={styles}>
          <P styles={styles}>You have the right to:</P>
          <Li styles={styles}>Access the personal data we hold about you.</Li>
          <Li styles={styles}>Request correction of inaccurate data.</Li>
          <Li styles={styles}>Request deletion of your data.</Li>
          <Li styles={styles}>Withdraw consent at any time by deleting your account.</Li>
        </Section>

        <Section title="9. Children's Privacy" styles={styles}>
          <P styles={styles}>
            MetaStock is not intended for children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal information, please contact us immediately.
          </P>
        </Section>

        <Section title="10. Changes to This Policy" styles={styles}>
          <P styles={styles}>
            We may update this Privacy Policy from time to time. We will notify you of significant changes by updating the date at the top of this page. Continued use of the app after changes constitutes acceptance of the new policy.
          </P>
        </Section>

        <Section title="11. Contact Us" styles={styles}>
          <P styles={styles}>
            If you have questions or requests regarding your privacy, please contact us at:
          </P>
          <Text style={styles.email}>metastock.creative@gmail.com</Text>
        </Section>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: c.border,
    },
    backBtn: { width: 60 },
    backText: { fontSize: 15, fontFamily: Typography.body, color: c.violet },
    headerTitle: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    content: { padding: 24, gap: 4 },
    updated: {
      fontSize: 11,
      fontFamily: Typography.body,
      color: c.textTertiary,
      marginBottom: 16,
    },

    section: { marginTop: 24, gap: 8 },
    sectionTitle: {
      fontSize: 15,
      fontFamily: Typography.bodyMedium,
      color: c.textPrimary,
      marginBottom: 4,
    },
    body: {
      fontSize: 14,
      fontFamily: Typography.body,
      color: c.textSecondary,
      lineHeight: 22,
    },
    liRow: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
    liBullet: { fontSize: 14, color: c.textTertiary, marginTop: 1 },
    liText: {
      flex: 1,
      fontSize: 14,
      fontFamily: Typography.body,
      color: c.textSecondary,
      lineHeight: 22,
    },
    email: {
      fontSize: 14,
      fontFamily: Typography.bodyMedium,
      color: c.violet,
      marginTop: 4,
    },
  });
}
