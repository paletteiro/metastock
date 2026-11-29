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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { Radius, Typography, ColorPalette } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore, MediaFile } from '../../store/appStore';
import { FileThumb } from '../../components/MediaTypeBadge';
import { LogoLockup } from '../../components/LogoMark';
import { generateMetadata } from '../../lib/generateMetadata';
import { extractZip } from '../../lib/extractZip';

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
  const [urlText, setUrlText] = useState('');
  const [activeType, setActiveType] = useState<'photo' | 'video' | 'vector'>('photo');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  const [zipName, setZipName] = useState('');
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  // ── Pick images from media library ───────────────────────────
  const pickImage = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow access to your photo library.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes:
        activeType === 'video'
          ? ImagePicker.MediaTypeOptions.Videos
          : ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (!res.canceled) {
      const files: MediaFile[] = res.assets.map((a) => ({
        id: uuid(),
        uri: a.uri,
        name: a.fileName ?? a.uri.split('/').pop() ?? 'file',
        size: a.fileSize ?? 0,
        type: activeType === 'video' ? 'video' : 'photo',
        mimeType: a.mimeType,
      }));
      addFiles(files);
    }
  }, [activeType, addFiles]);

  // ── Pick individual files via document picker ─────────────────
  const pickDocument = useCallback(async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'video/*', 'application/postscript', 'application/illustrator'],
      multiple: true,
    });
    if (!res.canceled) {
      const files: MediaFile[] = res.assets.map((a) => ({
        id: uuid(),
        uri: a.uri,
        name: a.name,
        size: a.size ?? 0,
        type: a.name.match(/\.(eps|ai|svg)$/i) ? 'vector' : a.name.match(/\.(mp4|mov|avi)$/i) ? 'video' : a.name.match(/\.png$/i) ? 'png' : 'photo',
        mimeType: a.mimeType ?? undefined,
      }));
      addFiles(files);
    }
  }, [addFiles]);

  // ── Pick and extract ZIP file ─────────────────────────────────
  const pickZip = useCallback(async () => {
    if (Platform.OS === 'web') {
      // Web: use hidden file input for .zip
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

  // ── Generate metadata for all pending files ───────────────────
  const handleGenerate = useCallback(async () => {
    if (pendingFiles.length === 0) return;
    setGenerating(true);
    setProgress(0);
    try {
      const results = await generateMetadata(pendingFiles, setProgress);
      results.forEach(addResult);
      clearPending();
      router.push('/history');
    } catch (e: any) {
      Alert.alert('Generation failed', e?.message ?? 'Something went wrong. Check your API key and try again.');
    } finally {
      setGenerating(false);
      setProgress(0);
    }
  }, [pendingFiles, setGenerating, setProgress, addResult, clearPending]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <LogoLockup size={30} />
          <View style={styles.planBadge}>
            <Text style={styles.planText}>PRO</Text>
          </View>
        </View>

        <Text style={styles.pageTitle}>Generate{'\n'}metadata</Text>
        <Text style={styles.pageSub}>AI-powered for microstocker</Text>

        {/* Media type selector */}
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

        {/* Upload zone */}
        <TouchableOpacity
          style={styles.uploadZone}
          onPress={pickImage}
          activeOpacity={0.8}
        >
          <View style={styles.uploadIconWrap}>
            <Text style={styles.uploadIconText}>↑</Text>
          </View>
          <Text style={styles.uploadTitle}>Drop or tap to upload</Text>
          <Text style={styles.uploadSub}>JPEG · PNG · SVG · EPS · MP4 · MOV · ZIP</Text>

          {/* ZIP extraction progress */}
          {isExtracting && (
            <View style={styles.extractProgress}>
              <Text style={styles.extractProgressText} numberOfLines={1}>
                Extracting {zipName}…  {extractProgress}%
              </Text>
              <View style={styles.extractBarBg}>
                <View style={[styles.extractBarFill, { width: `${extractProgress}%` as any }]} />
              </View>
            </View>
          )}

          {/* Action buttons */}
          {!isExtracting && (
            <View style={styles.uploadBtnRow}>
              <TouchableOpacity
                style={styles.browseBtn}
                onPress={pickDocument}
                activeOpacity={0.8}
              >
                <Text style={styles.browseBtnText}>Browse files</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.browseBtn, styles.zipBtn]}
                onPress={pickZip}
                activeOpacity={0.8}
              >
                <Text style={styles.zipBtnText}>⊞  Upload .zip</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>

        {/* URL input */}
        <View style={styles.urlRow}>
          <View style={styles.urlDivider}><Text style={styles.urlDividerText}>or paste URL</Text></View>
          <View style={styles.urlInputRow}>
            <TextInput
              style={styles.urlInput}
              value={urlText}
              onChangeText={setUrlText}
              placeholder="https://example.com/image.jpg"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={styles.fetchBtn}
              onPress={() => {
                if (urlText.trim()) {
                  addFiles([{
                    id: uuid(),
                    uri: urlText.trim(),
                    name: urlText.split('/').pop() ?? 'url-image',
                    size: 0,
                    type: activeType === 'video' ? 'video' : 'photo',
                  }]);
                  setUrlText('');
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.fetchBtnText}>Fetch</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Pending files */}
        {pendingFiles.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {pendingFiles.length} file{pendingFiles.length > 1 ? 's' : ''} ready
                {'  '}
                <Text style={styles.sectionSub}>
                  ({pendingFiles.reduce((s, f) => s + f.size, 0) > 0
                    ? formatBytes(pendingFiles.reduce((s, f) => s + f.size, 0))
                    : 'unknown size'})
                </Text>
              </Text>
              <TouchableOpacity onPress={clearPending}>
                <Text style={styles.clearText}>Clear all</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow}>
              {pendingFiles.map((f) => (
                <FileThumb
                  key={f.id}
                  file={f}
                  onRemove={() => removeFile(f.id)}
                />
              ))}
            </ScrollView>

            {/* Generate button / progress */}
            {isGenerating ? (
              <View style={styles.progressWrap}>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${generationProgress}%` as any }]} />
                </View>
                <Text style={styles.progressText}>
                  Analysing with AI… {generationProgress}%
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.generateBtn}
                onPress={handleGenerate}
                activeOpacity={0.85}
              >
                <Text style={styles.generateBtnText}>
                  ✦{'  '}Generate metadata for {pendingFiles.length} file{pendingFiles.length > 1 ? 's' : ''}
                </Text>
              </TouchableOpacity>
            )}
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

    pageTitle: { fontSize: 38, fontFamily: Typography.displayItalic, color: c.textPrimary, lineHeight: 44, marginBottom: 6 },
    pageSub: { fontSize: 14, fontFamily: Typography.body, color: c.textSecondary, marginBottom: 24 },

    typeRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    typeChip: { flex: 1, paddingVertical: 9, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, alignItems: 'center' },
    typeChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    typeChipText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    typeChipTextActive: { color: c.violetLight },

    uploadZone: {
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: c.border,
      borderRadius: Radius.lg,
      padding: 28,
      alignItems: 'center',
      backgroundColor: c.surface,
      marginBottom: 16,
      gap: 4,
    },
    uploadIconWrap: { width: 52, height: 52, borderRadius: Radius.md, backgroundColor: c.violetBg, borderWidth: 0.5, borderColor: c.violetDim, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    uploadIconText: { fontSize: 22, color: c.violet },
    uploadTitle: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.textPrimary, marginBottom: 2 },
    uploadSub: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary, marginBottom: 12 },

    extractProgress: { width: '100%', gap: 6, marginVertical: 8 },
    extractProgressText: { fontSize: 12, fontFamily: Typography.body, color: c.textSecondary, textAlign: 'center' },
    extractBarBg: { height: 3, borderRadius: 2, backgroundColor: c.border, overflow: 'hidden', width: '100%' },
    extractBarFill: { height: '100%', borderRadius: 2, backgroundColor: c.violet },

    uploadBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
    browseBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.violet, backgroundColor: c.violetBg },
    browseBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.violetLight },
    zipBtn: { borderColor: c.border, backgroundColor: c.surfaceHigh },
    zipBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textSecondary },

    urlRow: { marginBottom: 24 },
    urlDivider: { alignItems: 'center', marginBottom: 10 },
    urlDividerText: { fontSize: 12, color: c.textTertiary, fontFamily: Typography.body },
    urlInputRow: { flexDirection: 'row', gap: 8 },
    urlInput: { flex: 1, height: 42, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surface, color: c.textPrimary, paddingHorizontal: 12, fontSize: 13, fontFamily: Typography.body },
    fetchBtn: { height: 42, paddingHorizontal: 18, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
    fetchBtnText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    section: { marginBottom: 24 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    sectionTitle: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    sectionSub: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },
    clearText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },
    thumbRow: { marginBottom: 16 },

    progressWrap: { gap: 8 },
    progressBarBg: { height: 4, borderRadius: 2, backgroundColor: c.border, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 2, backgroundColor: c.violet },
    progressText: { fontSize: 12, fontFamily: Typography.body, color: c.textSecondary, textAlign: 'center' },

    generateBtn: {
      backgroundColor: c.violet,
      borderRadius: Radius.lg,
      paddingVertical: 16,
      alignItems: 'center',
    },
    generateBtnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: '#fff' },

    tipsCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 16, gap: 10 },
    tipsTitle: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textSecondary, marginBottom: 4 },
    tipRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
    tipBullet: { fontSize: 8, color: c.violet, marginTop: 5 },
    tipText: { flex: 1, fontSize: 13, fontFamily: Typography.body, color: c.textTertiary, lineHeight: 18 },
  });
}
