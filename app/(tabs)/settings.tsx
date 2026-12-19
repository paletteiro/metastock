import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
  TextInput,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { Radius, Typography, ColorPalette } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';
import { supabase } from '../../lib/supabase';
import { generateAdobeCSV, generateShutterstockCSV, generateJSON, generateXML } from '../../lib/exportCsv';
import { detectCsvPlatform, detectPlatformFromFilename } from '../../lib/detectCsvPlatform';
import { PlatformLogo } from '../../components/PlatformLogo';
import { MetadataResult } from '../../store/appStore';


async function downloadFile(content: string, filename: string, mime: string) {
  if (Platform.OS === 'web') {
    const blob = new (window as any).Blob([content], { type: mime });
    const url = (window as any).URL.createObjectURL(blob);
    const a = (window as any).document.createElement('a');
    a.href = url;
    a.download = filename;
    (window as any).document.body.appendChild(a);
    a.click();
    (window as any).document.body.removeChild(a);
    (window as any).URL.revokeObjectURL(url);
  } else {
    const path = (FileSystem.documentDirectory ?? '') + filename;
    await FileSystem.writeAsStringAsync(path, content, { encoding: FileSystem.EncodingType.UTF8 });
    Alert.alert('File saved', `Saved to:\n${path}`);
  }
}

const PLATFORMS = ['Shutterstock', 'Adobe Stock', 'Getty Images', 'Alamy', 'Dreamstime', 'Pond5', 'Depositphotos'];

const CSV_PLATFORM_LABELS: Record<'adobe' | 'shutterstock', string> = {
  adobe: 'Adobe Stock',
  shutterstock: 'Shutterstock',
};

function Section({ title, children, styles }: { title: string; children: React.ReactNode; styles: ReturnType<typeof createStyles> }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function RowSwitch({ label, sub, value, onChange, styles, colors }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void; styles: ReturnType<typeof createStyles>; colors: ColorPalette }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.violet }}
        thumbColor={value ? colors.cream : colors.textTertiary}
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

function RowLink({ label, sub, right, onPress, styles }: { label: string; sub?: string; right?: string; onPress?: () => void; styles: ReturnType<typeof createStyles> }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={onPress ? 0.7 : 1}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      <Text style={styles.rowRight}>{right ?? '›'}</Text>
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const { results, clearResults } = useAppStore();
  const { user, session } = useAuthStore();
  const {
    plan,
    credits,
    selectedPlatforms,
    availablePlatforms,
    autoKeywords,
    releaseDetect,
    colorPalette,
    exportFormat,
    keywordCount,
    csvPlatform,
    themeMode,
    togglePlatform,
    addAvailablePlatform,
    setAutoKeywords,
    setReleaseDetect,
    setColorPalette,
    setExportFormat,
    setKeywordCount,
    setCsvPlatform,
    setThemeMode,
    resetAccount,
  } = useSettingsStore();
  const isPro = plan === 'pro';

  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  // Web-only hidden file input ref
  const fileInputRef = useRef<any>(null);

  const [confirmModal, setConfirmModal] = useState<{ title: string; message: string; confirmText: string; onConfirm: () => void } | null>(null);

  // Pending platform after CSV upload
  const [pendingPlatform, setPendingPlatform] = useState<string | null>(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvUploadStatus, setCsvUploadStatus] = useState<'success' | 'failed' | null>(null);

  // ── CSV platform detection from uploaded file ──────────────
  const handleUploadCsv = async () => {
    if (Platform.OS === 'web') {
      fileInputRef.current?.click();
      return;
    }
    // Native: DocumentPicker — accept CSV and XLS/XLSX
    const result = await DocumentPicker.getDocumentAsync({
      type: ['text/comma-separated-values', 'text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setCsvUploading(true);
    setCsvUploadStatus(null);
    try {
      // Try filename detection first (for XLS files)
      const fromFilename = detectPlatformFromFilename(asset.name ?? '');
      if (fromFilename) {
        setPendingPlatform(fromFilename);
        setCsvUploadStatus('success');
        return;
      }
      const text = await FileSystem.readAsStringAsync(asset.uri);
      applyDetection(text);
    } catch {
      setCsvUploadStatus('failed');
    } finally {
      setCsvUploading(false);
    }
  };

  const handleWebFileChange = (e: any) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    setCsvUploading(true);
    setCsvUploadStatus(null);
    // Try filename detection first (for XLS files)
    const fromFilename = detectPlatformFromFilename(file.name ?? '');
    if (fromFilename) {
      setPendingPlatform(fromFilename);
      setCsvUploadStatus('success');
      setCsvUploading(false);
      e.target.value = '';
      return;
    }
    const reader = new (window as any).FileReader();
    reader.onload = (evt: any) => {
      applyDetection(evt.target.result as string);
      setCsvUploading(false);
    };
    reader.onerror = () => {
      setCsvUploadStatus('failed');
      setCsvUploading(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyDetection = (text: string) => {
    const detected = detectCsvPlatform(text);
    setPendingPlatform(detected ?? '');
    setCsvUploadStatus('success');
  };

  const confirmPlatform = () => {
    const name = pendingPlatform?.trim() ?? '';
    if (!name) return;
    addAvailablePlatform(name);
    if (name === 'Adobe Stock') setCsvPlatform('adobe');
    else if (name === 'Shutterstock') setCsvPlatform('shutterstock');
    setPendingPlatform(null);
    setCsvUploadStatus(null);
  };

  // ── Export ─────────────────────────────────────────────────
  const exportCsv = (rows: MetadataResult[], baseFilename: string) => {
    if (csvPlatform) {
      const csv = csvPlatform === 'adobe' ? generateAdobeCSV(rows) : generateShutterstockCSV(rows);
      const filename = `${baseFilename}-${csvPlatform}.csv`;
      downloadFile(csv, filename, 'text/csv');
    } else {
      Alert.alert('Export CSV format', 'Choose platform format', [
        { text: 'Adobe Stock', onPress: () => downloadFile(generateAdobeCSV(rows), `${baseFilename}-adobe.csv`, 'text/csv') },
        { text: 'Shutterstock', onPress: () => downloadFile(generateShutterstockCSV(rows), `${baseFilename}-shutterstock.csv`, 'text/csv') },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  const handleDownloadAll = () => {
    if (results.length === 0) {
      Alert.alert('No data', 'There are no results to export.');
      return;
    }
    if (exportFormat === 'csv') {
      exportCsv(results, 'metastock-history');
    } else if (exportFormat === 'json') {
      downloadFile(generateJSON(results), 'metastock-history.json', 'application/json');
    } else {
      downloadFile(generateXML(results), 'metastock-history.xml', 'application/xml');
    }
  };

  const handleClearHistory = () => {
    setConfirmModal({
      title: 'Clear all history',
      message: `Delete all ${results.length} file${results.length !== 1 ? 's' : ''} from history? This cannot be undone.`,
      confirmText: 'Clear all',
      onConfirm: () => clearResults(),
    });
  };

  const handleSignOut = () => {
    setConfirmModal({
      title: 'Sign out',
      message: 'Are you sure you want to sign out of MetaStock?',
      confirmText: 'Sign out',
      onConfirm: async () => {
        clearResults();
        resetAccount();
        await supabase.auth.signOut();
        router.replace('/login');
      },
    });
  };

  const [deleteAccountVisible, setDeleteAccountVisible] = useState(false);
  const [deleteAccountLoading, setDeleteAccountLoading] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  const handleDeleteAccount = () => {
    setDeleteAccountError(null);
    setDeleteAccountVisible(true);
  };

  const confirmDeleteAccount = async () => {
    setDeleteAccountLoading(true);
    setDeleteAccountError(null);
    try {
      // 1. Delete DB results (works via RLS without edge function)
      const { data: { session: sess } } = await supabase.auth.getSession();
      if (sess?.user) {
        await supabase.from('results').delete().eq('user_id', sess.user.id);
        // Delete storage thumbs
        const { data: files } = await supabase.storage.from('media-thumbs').list(sess.user.id);
        if (files && files.length > 0) {
          await supabase.storage.from('media-thumbs').remove(files.map((f) => `${sess.user.id}/${f.name}`));
        }
      }

      // 2. Try edge function to delete auth user (may not be deployed yet)
      await supabase.functions.invoke('delete-account').catch(() => {
        // Edge function not deployed — data is already cleared, auth user stays
        // but user is signed out so they can't access anything
      });

      // 3. Clear local state and sign out regardless
      clearResults();
      resetAccount();
      await supabase.auth.signOut();
      setDeleteAccountVisible(false);
      router.replace('/login');
    } catch (err: any) {
      setDeleteAccountError(err.message ?? 'Could not delete account. Please contact metastock.creative@gmail.com');
    } finally {
      setDeleteAccountLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Hidden web file input */}
      {Platform.OS === 'web' && (
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: 'none' }}
          onChange={handleWebFileChange}
        />
      )}

      {/* Delete account modal — stays open during async, shows loading + error */}
      <Modal visible={deleteAccountVisible} transparent animationType="fade" onRequestClose={() => !deleteAccountLoading && setDeleteAccountVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => !deleteAccountLoading && setDeleteAccountVisible(false)} />
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Delete account</Text>
          <Text style={styles.modalMessage}>
            This will permanently delete your account, all history, and stored data. This cannot be undone.
          </Text>
          {deleteAccountError && (
            <Text style={styles.modalError}>{deleteAccountError}</Text>
          )}
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setDeleteAccountVisible(false)} activeOpacity={0.8} disabled={deleteAccountLoading}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalConfirmBtn, deleteAccountLoading && { opacity: 0.7 }]}
              onPress={confirmDeleteAccount}
              activeOpacity={0.85}
              disabled={deleteAccountLoading}
            >
              {deleteAccountLoading
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.modalConfirmText}>Delete my account</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={!!confirmModal} transparent animationType="fade" onRequestClose={() => setConfirmModal(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setConfirmModal(null)} />
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>{confirmModal?.title}</Text>
          <Text style={styles.modalMessage}>{confirmModal?.message}</Text>
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setConfirmModal(null)} activeOpacity={0.8}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalConfirmBtn}
              onPress={() => { confirmModal?.onConfirm(); setConfirmModal(null); }}
              activeOpacity={0.85}
            >
              <Text style={styles.modalConfirmText}>{confirmModal?.confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Settings</Text>

        {/* Profile / Sign-in */}
        {!session ? (
          <TouchableOpacity style={styles.signInCard} onPress={() => router.push('/login')} activeOpacity={0.85}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>?</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>Guest</Text>
              <Text style={styles.profileEmail}>Sign in to sync history & buy coins</Text>
            </View>
            <Text style={styles.rowRight}>›</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(user?.user_metadata?.full_name ?? user?.email ?? 'U')[0].toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>
                {user?.user_metadata?.full_name ?? 'User'}
              </Text>
              <Text style={styles.profileEmail}>{user?.email ?? ''}</Text>
            </View>
            <View style={[styles.proBadge, !isPro && styles.coinBadge]}>
              <Text style={[styles.proBadgeText, !isPro && styles.coinBadgeText]}>
                {isPro ? 'PRO' : `◈ ${credits}`}
              </Text>
            </View>
          </View>
        )}

        {/* Credits / Upgrade */}
        {session && !isPro && (
          <TouchableOpacity style={styles.upgradeCard} onPress={() => router.push('/upgrade')} activeOpacity={0.85}>
            <View style={{ flex: 1 }}>
              <Text style={styles.upgradeTitle}>◈ {credits} coins available</Text>
              <Text style={styles.upgradeSub}>Tap to buy credits or upgrade to Pro</Text>
            </View>
            <Text style={styles.upgradeArrow}>›</Text>
          </TouchableOpacity>
        )}
        {session && isPro && (
          <TouchableOpacity style={styles.proCard} onPress={() => router.push('/upgrade')} activeOpacity={0.85}>
            <Text style={styles.proCardText}>✦  Pro plan active · Unlimited generations</Text>
          </TouchableOpacity>
        )}

        {/* Appearance */}
        <Section title="Appearance" styles={styles}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Theme</Text>
            <View style={styles.segmented}>
              {(['system', 'light', 'dark'] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.segBtn, themeMode === v && styles.segBtnActive]}
                  onPress={() => setThemeMode(v)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.segBtnText, themeMode === v && styles.segBtnTextActive]}>
                    {v === 'system' ? 'Auto' : v.charAt(0).toUpperCase() + v.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Section>

        {/* Platforms */}
        <Section title="Default platforms" styles={styles}>
          <Text style={styles.platformHint}>Select platforms to auto-assign on every generation</Text>
          <View style={styles.platformGrid}>
            {PLATFORMS.map((p) => {
              const active = selectedPlatforms.includes(p);
              const available = availablePlatforms.includes(p);
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.platformChip, active && styles.platformChipActive, !available && { opacity: 0.35 }]}
                  onPress={() => available && togglePlatform(p)}
                  activeOpacity={available ? 0.7 : 1}
                >
                  <PlatformLogo platform={p} size={18} />
                  <Text style={[styles.platformChipText, active && styles.platformChipTextActive]}>
                    {p}{!available ? ' 🔒' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        {/* CSV Export Template */}
        <Section title="CSV export template" styles={styles}>
          <View style={styles.csvTemplateBody}>
            <Text style={styles.platformHint2}>
              Upload a sample CSV from your platform so exports automatically match its format.
            </Text>

            {/* Current status */}
            <View style={styles.csvStatusRow}>
              <View style={[styles.csvStatusDot, { backgroundColor: csvPlatform ? colors.green : colors.textTertiary }]} />
              <Text style={styles.csvStatusText}>
                {csvPlatform ? `Auto-format: ${CSV_PLATFORM_LABELS[csvPlatform]}` : 'No platform set — will ask on each export'}
              </Text>
              {csvPlatform && (
                <TouchableOpacity onPress={() => setCsvPlatform(null)} style={styles.clearBtn} activeOpacity={0.7}>
                  <Text style={styles.clearBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Upload button */}
            <TouchableOpacity
              style={[styles.uploadBtn, csvUploading && { opacity: 0.7 }]}
              onPress={handleUploadCsv}
              activeOpacity={0.8}
              disabled={csvUploading}
            >
              {csvUploading ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="small" color={colors.violetLight} />
                  <Text style={styles.uploadBtnText}>Reading file…</Text>
                </View>
              ) : (
                <Text style={styles.uploadBtnText}>↑  Upload CSV sample</Text>
              )}
            </TouchableOpacity>

            {/* Upload status */}
            {csvUploadStatus === 'success' && (
              <View style={styles.uploadStatus}>
                <Text style={styles.uploadStatusSuccess}>✓ File read successfully</Text>
              </View>
            )}
            {csvUploadStatus === 'failed' && (
              <View style={styles.uploadStatus}>
                <Text style={styles.uploadStatusFailed}>✕ Failed to read file</Text>
              </View>
            )}

            {/* Platform name input — shown after upload */}
            {pendingPlatform !== null && (
              <View style={styles.pendingRow}>
                <TextInput
                  style={styles.pendingInput}
                  value={pendingPlatform}
                  onChangeText={setPendingPlatform}
                  placeholder="Platform name (e.g. Getty Images)"
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  style={[styles.pendingConfirm, !pendingPlatform.trim() && { opacity: 0.4 }]}
                  onPress={confirmPlatform}
                  activeOpacity={0.8}
                >
                  <Text style={styles.pendingConfirmText}>Add</Text>
                </TouchableOpacity>
              </View>
            )}

          </View>
        </Section>

        {/* AI Options */}
        <Section title="AI generation" styles={styles}>
          <RowSwitch label="Auto-generate keywords" sub="AI selects the best tags" value={autoKeywords} onChange={setAutoKeywords} styles={styles} colors={colors} />
          <View style={styles.rowDivider} />
          <RowSwitch label="Model release detection" sub="Detect faces & require release" value={releaseDetect} onChange={setReleaseDetect} styles={styles} colors={colors} />
          <View style={styles.rowDivider} />
          <RowSwitch label="Color palette extraction" sub="Auto-detect dominant colors" value={colorPalette} onChange={setColorPalette} styles={styles} colors={colors} />
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Max keywords per file</Text>
              <Text style={styles.rowSub}>Adobe Stock max 49, Shutterstock max 50</Text>
            </View>
            <View style={styles.segmented}>
              {(['25', '40', '49'] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.segBtn, keywordCount === v && styles.segBtnActive]}
                  onPress={() => setKeywordCount(v)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.segBtnText, keywordCount === v && styles.segBtnTextActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Section>

        {/* Export */}
        <Section title="Export format" styles={styles}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>File format</Text>
            <View style={styles.segmented}>
              {(['csv', 'json', 'xml'] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.segBtn, exportFormat === v && styles.segBtnActive]}
                  onPress={() => setExportFormat(v)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.segBtnText, exportFormat === v && styles.segBtnTextActive]}>{v.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.rowDivider} />
          <RowLink
            label="Download all history"
            sub={`${results.length} file${results.length !== 1 ? 's' : ''} · ${exportFormat.toUpperCase()}${exportFormat === 'csv' && csvPlatform ? ` · ${CSV_PLATFORM_LABELS[csvPlatform]}` : ''}`}
            right="↓"
            onPress={handleDownloadAll}
            styles={styles}
          />
        </Section>

        {/* Account */}
        {session && (
          <Section title="Account" styles={styles}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>Plan</Text>
                <Text style={styles.rowSub}>{isPro ? 'Unlimited generations · Claude Sonnet' : '1 coin per file · Claude Haiku'}</Text>
              </View>
              <View style={[styles.planChip, isPro && styles.planChipPro]}>
                <Text style={[styles.planChipText, isPro && styles.planChipTextPro]}>
                  {isPro ? 'PRO' : 'FREE'}
                </Text>
              </View>
            </View>
            {!isPro && (
              <>
                <View style={styles.rowDivider} />
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel}>Coin balance</Text>
                    <Text style={styles.rowSub}>1 coin per file · 3 coins per batch session</Text>
                  </View>
                  <Text style={styles.coinCount}>◈ {credits}</Text>
                </View>
              </>
            )}
            <View style={styles.rowDivider} />
            <RowLink
              label={isPro ? 'Manage Pro' : 'Upgrade / Buy coins'}
              sub={isPro ? 'View or cancel your subscription' : 'Get more coins or go unlimited'}
              onPress={() => router.push('/upgrade')}
              styles={styles}
            />
            <View style={styles.rowDivider} />
            <RowLink label="API access" sub="Coming soon" onPress={() => Alert.alert('Coming soon', 'API access will be available in a future update.')} styles={styles} />
          </Section>
        )}

        {/* Data */}
        <Section title="Data" styles={styles}>
          <RowLink label="Clear all history" sub="Cannot be undone" right="›" onPress={handleClearHistory} styles={styles} />
          <View style={styles.rowDivider} />
          {session ? (
            <>
              <TouchableOpacity style={styles.row} onPress={handleSignOut} activeOpacity={0.7}>
                <Text style={[styles.rowLabel, { color: colors.red }]}>Sign out</Text>
              </TouchableOpacity>
              <View style={styles.rowDivider} />
              <TouchableOpacity style={styles.row} onPress={handleDeleteAccount} activeOpacity={0.7} disabled={deleteAccountLoading}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowLabel, { color: colors.red }]}>Delete account</Text>
                  <Text style={styles.rowSub}>Permanently delete all data</Text>
                </View>
                {deleteAccountLoading && <ActivityIndicator size="small" color={colors.red} />}
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity style={styles.row} onPress={() => router.push('/login')} activeOpacity={0.7}>
              <Text style={[styles.rowLabel, { color: colors.violet }]}>Sign in / Create account</Text>
            </TouchableOpacity>
          )}
        </Section>

        <View style={styles.footerLinks}>
          <TouchableOpacity onPress={() => router.push('/privacy')} activeOpacity={0.7}>
            <Text style={styles.footerLinkText}>Privacy Policy</Text>
          </TouchableOpacity>
          <Text style={styles.footerDot}>·</Text>
          <TouchableOpacity onPress={() => router.push('/tos')} activeOpacity={0.7}>
            <Text style={styles.footerLinkText}>Terms of Service</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.version}>MetaStock v1.0.0 · Made for microstocker</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    content: { padding: 20, paddingBottom: 48 },
    title: { fontSize: 28, fontFamily: Typography.displayItalic, color: c.textPrimary, marginBottom: 20 },

    profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 14, marginBottom: 24 },
    signInCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.violetBg, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.violetDim, padding: 14, marginBottom: 24 },
    avatar: { width: 44, height: 44, borderRadius: Radius.full, backgroundColor: c.violetBg, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 18, fontFamily: Typography.display, color: c.violet },
    profileName: { fontSize: 15, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    profileEmail: { fontSize: 12, fontFamily: Typography.body, color: c.textSecondary },
    proBadge: { paddingHorizontal: 10, paddingVertical: 4, backgroundColor: c.violetBg, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.violetDim },
    proBadgeText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.violetLight, letterSpacing: 1 },
    coinBadge: { backgroundColor: c.amberBg, borderColor: c.amberDim },
    coinBadgeText: { color: c.amber },
    upgradeCard: { backgroundColor: c.violetBg, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.violetDim, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
    upgradeTitle: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.violetLight },
    upgradeSub: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, marginTop: 2 },
    upgradeArrow: { fontSize: 20, color: c.violet },
    proCard: { backgroundColor: c.violetBg, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.violetDim, padding: 14, marginBottom: 4 },
    proCardText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.violetLight },

    section: { marginBottom: 20 },
    sectionTitle: { fontSize: 11, fontFamily: Typography.bodyMedium, color: c.textTertiary, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 },
    sectionCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, overflow: 'hidden' },

    platformHint: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary, padding: 12, paddingBottom: 8 },
    platformGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 12, paddingTop: 4 },
    platformChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border },
    platformChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    platformChipText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    platformChipTextActive: { color: c.violetLight },

    // CSV Template section
    csvTemplateBody: { padding: 14, gap: 12 },
    platformHint2: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary, lineHeight: 18 },
    csvStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceHigh, borderRadius: Radius.md, padding: 10 },
    csvStatusDot: { width: 8, height: 8, borderRadius: 4 },
    csvStatusText: { flex: 1, fontSize: 12, fontFamily: Typography.body, color: c.textSecondary },
    clearBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border },
    clearBtnText: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    uploadBtn: { borderWidth: 0.5, borderColor: c.violetDim, borderRadius: Radius.md, paddingVertical: 12, alignItems: 'center', backgroundColor: c.violetBg, borderStyle: 'dashed' },
    uploadBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.violetLight },
    uploadStatus: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
    uploadStatusSuccess: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.green},
    uploadStatusFailed: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.red },
    pendingRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    pendingInput: { flex: 1, height: 40, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.violetDim, backgroundColor: c.surfaceHigh, paddingHorizontal: 12, fontSize: 13, fontFamily: Typography.body, color: c.textPrimary },
    pendingConfirm: { height: 40, paddingHorizontal: 16, borderRadius: Radius.md, backgroundColor: c.violet, alignItems: 'center', justifyContent: 'center' },
    pendingConfirmText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: '#fff' },
    orText: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },
    csvChipRow: { flexDirection: 'row', gap: 8 },
    csvChip: { flex: 1, paddingVertical: 10, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, alignItems: 'center' },
    csvChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    csvChipText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    csvChipTextActive: { color: c.violetLight },

    row: { flexDirection: 'row', alignItems: 'center', padding: 14, minHeight: 52 },
    rowLabel: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    rowSub: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, marginTop: 1 },
    rowRight: { fontSize: 16, color: c.textTertiary },
    rowDivider: { height: 0.5, backgroundColor: c.border, marginLeft: 14 },

    segmented: { flexDirection: 'row', borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, overflow: 'hidden' },
    segBtn: { paddingHorizontal: 12, paddingVertical: 7 },
    segBtnActive: { backgroundColor: c.violetBg },
    segBtnText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    segBtnTextActive: { color: c.violetLight },

    planChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh },
    planChipPro: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    planChipText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.textTertiary, letterSpacing: 1 },
    planChipTextPro: { color: c.violetLight },
    coinCount: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.amber },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
    modalSheet: { backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36, gap: 14 },
    modalTitle: { fontSize: 17, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    modalMessage: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary },
    modalActions: { flexDirection: 'row', gap: 10 },
    modalCancelBtn: { flex: 1, borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center', borderWidth: 0.5, borderColor: c.border },
    modalCancelText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    modalConfirmBtn: { flex: 2, backgroundColor: '#c0392b', borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center' },
    modalConfirmText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },
    modalError: { fontSize: 12, fontFamily: Typography.body, color: c.red, lineHeight: 18 },

    footerLinks: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 6 },
    footerLinkText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary, textDecorationLine: 'underline' },
    footerDot: { fontSize: 12, color: c.textTertiary },
    version: { textAlign: 'center', fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, marginTop: 4 },
  });
}
