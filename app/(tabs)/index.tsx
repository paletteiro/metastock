import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { Radius, Typography, ColorPalette } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore, MediaFile } from '../../store/appStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useAuthStore } from '../../store/authStore';
import { FileThumb, MediaTypeBadge } from '../../components/MediaTypeBadge';
import { LogoLockup } from '../../components/LogoMark';
import { generateMetadata } from '../../lib/generateMetadata';
import { extractZip } from '../../lib/extractZip';
import { GeneratingLoader } from '../../components/GeneratingLoader';

function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function formatBytes(bytes: number) {
  if (bytes < 1000000) return (bytes / 1000).toFixed(0) + ' KB';
  return (bytes / 1000000).toFixed(1) + ' MB';
}

export default function GenerateScreen() {
  const { pendingFiles, addFiles, removeFile, clearPending, addResult, isGenerating, generationProgress, setGenerating, setProgress } =
    useAppStore();
  const { plan, credits, spendCredits } = useSettingsStore();
  const { session } = useAuthStore();
  const isPro = plan === 'pro';

  const [urlText, setUrlText] = useState('');
  const [activeType, setActiveType] = useState<'photo' | 'video' | 'vector'>('photo');
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [generateError, setGenerateError] = useState<string | null>(null);

  const fileCost = (type: string) => type === 'video' ? 2 : 1;
  const creditCost = pendingFiles.length > 0
    ? pendingFiles.reduce((sum, f) => sum + fileCost(f.type), 0)
    : fileCost(activeType);
  const hasEnoughCredits = credits >= creditCost;
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  const [zipName, setZipName] = useState('');
  const [singleImgError, setSingleImgError] = useState(false);
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const singleFile = pendingFiles[0] ?? null;

  const switchMode = (m: 'single' | 'batch') => {
    setMode(m);
    clearPending();
    setSingleImgError(false);
  };

  // ── Pick individual files via document picker ─────────────────
  const pickDocument = useCallback(async (multiple: boolean) => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'video/*', 'application/postscript', 'application/illustrator'],
      multiple,
    });
    if (!res.canceled) {
      const assets = multiple ? res.assets : [res.assets[0]];
      const files: MediaFile[] = assets.map((a) => ({
        id: uuid(),
        uri: a.uri,
        name: a.name,
        size: a.size ?? 0,
        type: a.name.match(/\.(eps|ai|svg)$/i) ? 'vector' : a.name.match(/\.(mp4|mov|avi)$/i) ? 'video' : a.name.match(/\.png$/i) ? 'png' : 'photo',
        mimeType: a.mimeType ?? undefined,
      }));
      setSingleImgError(false);
      addFiles(files);
    }
  }, [addFiles]);

  // ── Pick and extract ZIP file ─────────────────────────────────
  const pickZip = useCallback(async () => {
    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.zip,application/zip,application/x-zip-compressed';
      input.onchange = async (e: any) => {
        const file: File = e.target.files?.[0];
        if (!file) return;
        const uri = URL.createObjectURL(file);
        setZipName(file.name);
        setIsExtracting(true);
        setExtractProgress(0);
        try {
          const extracted = await extractZip(uri, setExtractProgress);
          URL.revokeObjectURL(uri);
          if (extracted.length === 0) {
            Alert.alert('No media found', 'The ZIP did not contain any supported image or video files.');
          } else {
            addFiles(extracted);
          }
        } catch (err: any) {
          Alert.alert('ZIP error', err?.message ?? 'Failed to extract ZIP.');
        } finally {
          setIsExtracting(false);
          setZipName('');
        }
      };
      input.click();
    } else {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (!asset.name.toLowerCase().endsWith('.zip')) {
        Alert.alert('Invalid file', 'Please select a .zip file.');
        return;
      }
      setZipName(asset.name);
      setIsExtracting(true);
      setExtractProgress(0);
      try {
        const extracted = await extractZip(asset.uri, setExtractProgress);
        if (extracted.length === 0) {
          Alert.alert('No media found', 'The ZIP did not contain any supported image or video files.');
        } else {
          addFiles(extracted);
        }
      } catch (err: any) {
        Alert.alert('ZIP error', err?.message ?? 'Failed to extract ZIP.');
      } finally {
        setIsExtracting(false);
        setZipName('');
      }
    }
  }, [addFiles]);

  // ── Generate ──────────────────────────────────────────────────
  const handleGenerate = useCallback(async () => {
    if (pendingFiles.length === 0) return;
    if (!session) {
      router.push('/login');
      return;
    }
    if (!isPro && !hasEnoughCredits) {
      router.push('/upgrade');
      return;
    }
    setGenerating(true);
    setProgress(0);
    setGenerateError(null);
    try {
      const batchId = mode === 'batch' && pendingFiles.length > 1
        ? Math.random().toString(36).slice(2) + Date.now().toString(36)
        : undefined;
      const results = await generateMetadata(pendingFiles, setProgress, batchId);
      await Promise.all(results.map(addResult));
      if (!isPro) spendCredits(creditCost); // optimistic local update; server already deducted
      clearPending();
      router.push('/history');
    } catch (e: any) {
      setGenerateError(e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setGenerating(false);
      setProgress(0);
    }
  }, [pendingFiles, mode, isPro, hasEnoughCredits, creditCost, spendCredits, setGenerating, setProgress, addResult, clearPending]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <LogoLockup size={30} />
          <View style={[styles.planBadge, !isPro && styles.planBadgeCoin]}>
            <Text style={[styles.planText, !isPro && styles.planTextCoin]}>
              {isPro ? 'PRO' : `◈ ${credits}`}
            </Text>
          </View>
        </View>

        <Text style={styles.pageTitle}>Generate{'\n'}metadata</Text>
        <Text style={styles.pageSub}>AI-powered for microstocker</Text>

        {/* Mode toggle */}
        <View style={styles.modeToggle}>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'single' && styles.modeBtnActive]}
            onPress={() => switchMode('single')}
            activeOpacity={0.8}
          >
            <Text style={[styles.modeBtnIcon, mode === 'single' && styles.modeBtnIconActive]}>◉</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.modeBtnLabel, mode === 'single' && styles.modeBtnLabelActive]}>Single file</Text>
              <Text style={styles.modeBtnSub}>{isPro ? '1 image · instant preview' : 'photo=1 · video=2 coins'}</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.modeDivider} />

          <TouchableOpacity
            style={[styles.modeBtn, mode === 'batch' && styles.modeBtnActive]}
            onPress={() => switchMode('batch')}
            activeOpacity={0.8}
          >
            <Text style={[styles.modeBtnIcon, mode === 'batch' && styles.modeBtnIconActive]}>⊞</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.modeBtnLabel, mode === 'batch' && styles.modeBtnLabelActive]}>Batch</Text>
              <Text style={styles.modeBtnSub}>{isPro ? 'Multiple files · ZIP' : 'photo=1 · video=2 per file'}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Coin balance */}
        {!isPro && (
          <View style={styles.freeBar}>
            <Text style={[styles.freeBarText, !hasEnoughCredits && { color: colors.red }]}>
              ◈ {credits} coin{credits !== 1 ? 's' : ''} · costs {creditCost} coin{creditCost !== 1 ? 's' : ''}{pendingFiles.length > 1 ? ' total' : ' per file'}
              {!hasEnoughCredits ? ' · insufficient' : ''}
            </Text>
          </View>
        )}

        {/* ── SINGLE MODE ── */}
        {mode === 'single' && (
          <View style={styles.singleWrap}>
            {/* Media type */}
            <View style={styles.typeRow}>
              {(['photo', 'video', 'vector'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeChip, activeType === t && styles.typeChipActive]}
                  onPress={() => setActiveType(t)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.typeChipText, activeType === t && styles.typeChipTextActive]}>
                    {t === 'photo' ? 'Photo / Illus' : t === 'video' ? 'Video' : 'Vector / PNG'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {singleFile ? (
              /* Preview card */
              <View style={styles.singleCard}>
                {/* Image preview */}
                {(singleFile.type === 'photo' || singleFile.type === 'png') && singleFile.uri && !singleImgError ? (
                  <Image
                    source={{ uri: singleFile.uri }}
                    style={styles.singlePreview}
                    resizeMode="cover"
                    onError={() => setSingleImgError(true)}
                  />
                ) : (
                  <View style={[styles.singlePreview, styles.singlePreviewFallback]}>
                    <Text style={styles.singlePreviewIcon}>
                      {singleFile.type === 'video' ? '▶' : singleFile.type === 'vector' ? '◈' : '◉'}
                    </Text>
                  </View>
                )}

                {/* File info */}
                <View style={styles.singleInfo}>
                  <View style={styles.singleInfoRow}>
                    <MediaTypeBadge type={singleFile.type} />
                    <Text style={styles.singleSize}>{singleFile.size > 0 ? formatBytes(singleFile.size) : '—'}</Text>
                  </View>
                  <Text style={styles.singleName} numberOfLines={2}>{singleFile.name}</Text>
                  <TouchableOpacity onPress={() => { clearPending(); setSingleImgError(false); }}>
                    <Text style={styles.singleChange}>↩ Change file</Text>
                  </TouchableOpacity>
                </View>

                {/* Generate */}
                {isGenerating ? (
                  <GeneratingLoader progress={generationProgress} fileCount={pendingFiles.length} />
                ) : !session ? (
                  <View style={styles.signInWrap}>
                    <Text style={styles.signInText}>Sign in to generate metadata</Text>
                    <Text style={styles.signInSub}>Free account · 30 coins included</Text>
                    <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/login')} activeOpacity={0.85}>
                      <Text style={styles.signInBtnText}>Sign in with Google</Text>
                    </TouchableOpacity>
                  </View>
                ) : !isPro && !hasEnoughCredits ? (
                  <View style={styles.limitWrap}>
                    <Text style={styles.limitText}>Not enough coins</Text>
                    <Text style={styles.limitSub}>You have {credits} coin{credits !== 1 ? 's' : ''} · need {creditCost}</Text>
                    <TouchableOpacity style={styles.limitBtn} onPress={() => router.push('/upgrade')} activeOpacity={0.85}>
                      <Text style={styles.limitBtnText}>Get coins</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.generateBtn} onPress={handleGenerate} activeOpacity={0.85}>
                    <Text style={styles.generateBtnText}>
                      ✦{'  '}Generate metadata{!isPro ? ` · ${creditCost} coin` : ''}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              /* Drop zone */
              <TouchableOpacity style={styles.singleDropZone} onPress={() => pickDocument(false)} activeOpacity={0.8}>
                <View style={styles.uploadIconWrap}>
                  <Text style={styles.uploadIconText}>↑</Text>
                </View>
                <Text style={styles.uploadTitle}>Tap to select a file</Text>
                <Text style={styles.uploadSub}>JPEG · PNG · SVG · EPS · MP4</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ── BATCH MODE ── */}
        {mode === 'batch' && (
          <View style={styles.batchWrap}>
            {/* Upload actions */}
            <View style={styles.batchActions}>
              <TouchableOpacity style={styles.batchActionBtn} onPress={() => pickDocument(true)} activeOpacity={0.8}>
                <Text style={styles.batchActionIcon}>◧</Text>
                <Text style={styles.batchActionLabel}>Add files</Text>
                <Text style={styles.batchActionSub}>Multi-select</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.batchActionBtn, isExtracting && { opacity: 0.6 }]}
                onPress={pickZip}
                activeOpacity={0.8}
                disabled={isExtracting}
              >
                <Text style={styles.batchActionIcon}>⊞</Text>
                <Text style={styles.batchActionLabel}>Upload .zip</Text>
                <Text style={styles.batchActionSub}>Auto-extracted</Text>
              </TouchableOpacity>

            </View>

            {/* ZIP extraction progress */}
            {isExtracting && (
              <View style={styles.extractProgress}>
                <Text style={styles.extractProgressText} numberOfLines={1}>
                  Extracting {zipName}… {extractProgress}%
                </Text>
                <View style={styles.extractBarBg}>
                  <View style={[styles.extractBarFill, { width: `${extractProgress}%` as any }]} />
                </View>
              </View>
            )}

            {/* URL input */}
            <View style={styles.urlInputRow}>
              <TextInput
                style={styles.urlInput}
                value={urlText}
                onChangeText={setUrlText}
                placeholder="Or paste image URL…"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={styles.fetchBtn}
                onPress={() => {
                  if (urlText.trim()) {
                    addFiles([{ id: uuid(), uri: urlText.trim(), name: urlText.split('/').pop() ?? 'url-image', size: 0, type: activeType === 'video' ? 'video' : 'photo' }]);
                    setUrlText('');
                  }
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.fetchBtnText}>Add</Text>
              </TouchableOpacity>
            </View>

            {/* File queue */}
            {pendingFiles.length > 0 && (
              <View style={styles.batchQueue}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>
                    {pendingFiles.length} file{pendingFiles.length > 1 ? 's' : ''} queued
                    {'  '}<Text style={styles.sectionSub}>
                      {pendingFiles.reduce((s, f) => s + f.size, 0) > 0
                        ? formatBytes(pendingFiles.reduce((s, f) => s + f.size, 0))
                        : ''}
                    </Text>
                  </Text>
                  <TouchableOpacity onPress={clearPending}>
                    <Text style={styles.clearText}>Clear all</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow}>
                  {pendingFiles.map((f) => (
                    <FileThumb key={f.id} file={f} onRemove={() => removeFile(f.id)} />
                  ))}
                </ScrollView>

                {isGenerating ? (
                  <GeneratingLoader progress={generationProgress} fileCount={pendingFiles.length} />
                ) : !session ? (
                  <View style={styles.signInWrap}>
                    <Text style={styles.signInText}>Sign in to generate metadata</Text>
                    <Text style={styles.signInSub}>Free account · 30 coins included</Text>
                    <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/login')} activeOpacity={0.85}>
                      <Text style={styles.signInBtnText}>Sign in with Google</Text>
                    </TouchableOpacity>
                  </View>
                ) : !isPro && !hasEnoughCredits ? (
                  <View style={styles.limitWrap}>
                    <Text style={styles.limitText}>Not enough coins</Text>
                    <Text style={styles.limitSub}>You have {credits} coin{credits !== 1 ? 's' : ''} · need {creditCost}</Text>
                    <TouchableOpacity style={styles.limitBtn} onPress={() => router.push('/upgrade')} activeOpacity={0.85}>
                      <Text style={styles.limitBtnText}>Get coins</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.generateBtn} onPress={handleGenerate} activeOpacity={0.85}>
                    <Text style={styles.generateBtnText}>
                      ✦{'  '}Generate {pendingFiles.length} file{pendingFiles.length > 1 ? 's' : ''}{!isPro ? ` · ${creditCost} coins` : ''}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}

        {/* Generate error */}
        {generateError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠ {generateError}</Text>
          </View>
        )}

        {/* Tips */}
        <View style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>Tips for best results</Text>
          {[
            'Use high-resolution originals (min. 4MP for photos)',
            'Ensure good lighting and sharp focus',
            'For vectors, upload original EPS or AI files',
            'ZIP files are auto-extracted — works great for bulk batches',
          ].map((tip, i) => (
            <View key={i} style={styles.tipRow}>
              <Text style={styles.tipBullet}>◆</Text>
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { flex: 1 },
    content: { padding: 20, paddingBottom: 40 },

    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
    planBadge: { paddingHorizontal: 10, paddingVertical: 4, backgroundColor: c.violetBg, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.violetDim },
    planText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.violetLight, letterSpacing: 1 },
    planBadgeCoin: { backgroundColor: c.amberBg, borderColor: c.amberDim },
    planTextCoin: { color: c.amber },

    pageTitle: { fontSize: 38, fontFamily: Typography.displayItalic, color: c.textPrimary, lineHeight: 44, marginBottom: 6 },
    pageSub: { fontSize: 14, fontFamily: Typography.body, color: c.textSecondary, marginBottom: 24 },

    // Mode toggle
    modeToggle: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, marginBottom: 20, overflow: 'hidden' },
    modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
    modeBtnActive: { backgroundColor: c.violetBg },
    modeBtnIcon: { fontSize: 20, color: c.textTertiary },
    modeBtnIconActive: { color: c.violet },
    modeBtnLabel: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    modeBtnLabelActive: { color: c.violetLight },
    modeBtnSub: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary, marginTop: 1 },
    modeDivider: { width: 0.5, backgroundColor: c.border },
    freeBar: { marginBottom: 20 },
    freeBarText: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },
    limitWrap: { padding: 16, alignItems: 'center', gap: 8 },
    limitText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    limitSub: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },
    limitBtn: { paddingHorizontal: 20, paddingVertical: 9, borderRadius: Radius.full, backgroundColor: c.violet, marginTop: 2 },
    limitBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: '#fff' },

    // Single mode
    singleWrap: { marginBottom: 24 },
    typeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    typeChip: { flex: 1, paddingVertical: 9, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, alignItems: 'center' },
    typeChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    typeChipText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    typeChipTextActive: { color: c.violetLight },

    singleDropZone: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.border, borderRadius: Radius.lg, padding: 40, alignItems: 'center', backgroundColor: c.surface, gap: 4 },
    uploadIconWrap: { width: 52, height: 52, borderRadius: Radius.md, backgroundColor: c.violetBg, borderWidth: 0.5, borderColor: c.violetDim, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    uploadIconText: { fontSize: 22, color: c.violet },
    uploadTitle: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.textPrimary, marginBottom: 2 },
    uploadSub: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },

    singleCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, overflow: 'hidden', gap: 0 },
    singlePreview: { width: '100%', height: 240 },
    singlePreviewFallback: { backgroundColor: c.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
    singlePreviewIcon: { fontSize: 48, color: c.textTertiary },
    singleInfo: { padding: 14, gap: 6 },
    singleInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    singleSize: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    singleName: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textPrimary, lineHeight: 20 },
    singleChange: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary, marginTop: 2 },

    // Batch mode
    batchWrap: { marginBottom: 24 },
    batchActions: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    batchActionBtn: { flex: 1, backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 14, alignItems: 'center', gap: 4 },
    batchActionIcon: { fontSize: 22, color: c.violet, marginBottom: 2 },
    batchActionLabel: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    batchActionSub: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary },

    extractProgress: { backgroundColor: c.surface, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, padding: 12, gap: 8, marginBottom: 12 },
    extractProgressText: { fontSize: 12, fontFamily: Typography.body, color: c.textSecondary, textAlign: 'center' },
    extractBarBg: { height: 3, borderRadius: 2, backgroundColor: c.border, overflow: 'hidden' },
    extractBarFill: { height: '100%', borderRadius: 2, backgroundColor: c.violet },

    urlInputRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    urlInput: { flex: 1, height: 42, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surface, color: c.textPrimary, paddingHorizontal: 12, fontSize: 13, fontFamily: Typography.body },
    fetchBtn: { height: 42, paddingHorizontal: 18, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
    fetchBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    batchQueue: { gap: 12 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sectionTitle: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    sectionSub: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },
    clearText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },
    thumbRow: { marginBottom: 4 },

    // Sign-in prompt (guest)
    signInWrap: { padding: 16, alignItems: 'center', gap: 8 },
    signInText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textPrimary, textAlign: 'center' },
    signInSub: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    signInBtn: { marginTop: 4, paddingHorizontal: 24, paddingVertical: 10, borderRadius: Radius.full, backgroundColor: c.violet },
    signInBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: '#fff' },

    // Shared generate + progress
    generateBtn: { backgroundColor: c.violet, borderRadius: Radius.lg, paddingVertical: 16, alignItems: 'center', margin: 14, marginTop: 0 },
    generateBtnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: '#fff' },
    errorBanner: { marginHorizontal: 14, marginTop: 0, marginBottom: 12, backgroundColor: c.redBg, borderWidth: 0.5, borderColor: c.redDim, borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 14 },
    errorBannerText: { fontSize: 13, fontFamily: Typography.body, color: c.red, lineHeight: 18 },

    tipsCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 16, gap: 10 },
    tipsTitle: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textSecondary, marginBottom: 4 },
    tipRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
    tipBullet: { fontSize: 8, color: c.violet, marginTop: 5 },
    tipText: { flex: 1, fontSize: 13, fontFamily: Typography.body, color: c.textTertiary, lineHeight: 18 },
  });
}
