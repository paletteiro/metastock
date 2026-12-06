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

export default function TermsOfServiceScreen() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Terms of Service</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.updated}>Last updated: December 6, 2026</Text>

        <P styles={styles}>
          By downloading, installing, or using MetaStock ("the App"), you agree to be bound by these Terms of Service. If you do not agree, do not use the App.
        </P>

        <Section title="1. Description of Service" styles={styles}>
          <P styles={styles}>
            MetaStock is an AI-powered stock media metadata generator that helps photographers, videographers, and content creators generate optimised titles, descriptions, and keywords for stock platforms including Shutterstock, Adobe Stock, Getty Images, and others.
          </P>
        </Section>

        <Section title="2. Eligibility" styles={styles}>
          <P styles={styles}>You must be at least 13 years old to use MetaStock. By using the App, you represent that you meet this requirement. If you are under 18, you must have parental consent.</P>
        </Section>

        <Section title="3. User Accounts" styles={styles}>
          <P styles={styles}>You are responsible for:</P>
          <Li styles={styles}>Maintaining the confidentiality of your account credentials.</Li>
          <Li styles={styles}>All activity that occurs under your account.</Li>
          <Li styles={styles}>Notifying us immediately of any unauthorised access at metastock.creative@gmail.com.</Li>
          <P styles={styles}>We reserve the right to terminate accounts that violate these Terms.</P>
        </Section>

        <Section title="4. Acceptable Use" styles={styles}>
          <P styles={styles}>You agree not to use MetaStock to:</P>
          <Li styles={styles}>Upload illegal, infringing, or harmful content.</Li>
          <Li styles={styles}>Generate metadata for content you do not own or have rights to.</Li>
          <Li styles={styles}>Circumvent, reverse-engineer, or exploit the App's systems.</Li>
          <Li styles={styles}>Use automated scripts or bots to access the App beyond normal use.</Li>
          <Li styles={styles}>Resell or redistribute the App's output as a standalone competing service.</Li>
        </Section>

        <Section title="5. Credits & Payments" styles={styles}>
          <P styles={styles}>
            MetaStock operates on a credit ("coin") system for free users. Each metadata generation consumes coins (1 coin per photo/vector, 2 coins per video). Pro subscribers have unlimited generations.
          </P>
          <P styles={styles}>All purchases — coin packs and Pro subscriptions — are final and non-refundable, except where required by applicable law. Coins do not expire while your account is active.</P>
          <P styles={styles}>Payments on web are processed by Stripe. Payments on iOS and Android are processed by Apple and Google respectively via RevenueCat. We do not store payment card details.</P>
          <P styles={styles}>Pro subscriptions auto-renew until cancelled. You can manage or cancel your subscription through your App Store or Google Play account settings at any time.</P>
        </Section>

        <Section title="6. AI-Generated Content" styles={styles}>
          <P styles={styles}>
            MetaStock uses Anthropic Claude to generate metadata. You acknowledge that:
          </P>
          <Li styles={styles}>AI-generated content may not always be accurate, complete, or suitable for every platform.</Li>
          <Li styles={styles}>You are responsible for reviewing and approving all generated metadata before use.</Li>
          <Li styles={styles}>MetaStock does not guarantee that generated metadata will improve discoverability or sales on any stock platform.</Li>
          <Li styles={styles}>Generated metadata is not a substitute for professional editorial judgement.</Li>
        </Section>

        <Section title="7. Intellectual Property" styles={styles}>
          <P styles={styles}>
            You retain all rights to the media files you upload. MetaStock does not claim ownership over your content or the metadata generated from it.
          </P>
          <P styles={styles}>
            The MetaStock application, branding, design, and software are owned by MetaStock and protected by intellectual property laws. You may not copy, modify, or distribute our software.
          </P>
        </Section>

        <Section title="8. Privacy" styles={styles}>
          <P styles={styles}>
            Your use of the App is also governed by our Privacy Policy, which is incorporated into these Terms by reference. Please review it at Settings → Privacy Policy.
          </P>
        </Section>

        <Section title="9. Disclaimer of Warranties" styles={styles}>
          <P styles={styles}>
            The App is provided "as is" and "as available" without warranties of any kind, either express or implied. We do not warrant that the App will be uninterrupted, error-free, or free of harmful components.
          </P>
        </Section>

        <Section title="10. Limitation of Liability" styles={styles}>
          <P styles={styles}>
            To the maximum extent permitted by law, MetaStock shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of profits, data, or goodwill, arising from your use of the App.
          </P>
          <P styles={styles}>
            Our total liability to you for any claim arising from these Terms shall not exceed the amount you paid us in the 12 months preceding the claim.
          </P>
        </Section>

        <Section title="11. Termination" styles={styles}>
          <P styles={styles}>
            You may terminate your account at any time from Settings → Data → Delete account. We may suspend or terminate your account if you violate these Terms. Upon termination, your right to use the App ceases and your data will be deleted as described in our Privacy Policy.
          </P>
        </Section>

        <Section title="12. Changes to Terms" styles={styles}>
          <P styles={styles}>
            We may update these Terms from time to time. We will notify you of material changes by updating the date at the top of this page. Continued use of the App after changes constitutes acceptance of the revised Terms.
          </P>
        </Section>

        <Section title="13. Governing Law" styles={styles}>
          <P styles={styles}>
            These Terms are governed by the laws of the jurisdiction in which MetaStock operates. Any disputes shall be resolved in the courts of that jurisdiction.
          </P>
        </Section>

        <Section title="14. Contact" styles={styles}>
          <P styles={styles}>For questions about these Terms, contact us at:</P>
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
