import React, { useState, useMemo } from 'react';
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
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import { Radius, Typography, ColorPalette } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore, MetadataResult } from '../../store/appStore';
import { useSettingsStore } from '../../store/settingsStore';
import { ScorePill, MediaTypeBadge } from '../../components/MediaTypeBadge';
import { generateCSVForPlatform, platformToSlug, generateJSON, generateXML } from '../../lib/exportCsv';
import { generateMetadata, generateTitleVariations } from '../../lib/generateMetadata';
import { findSimilarGroups, bestInGroup } from '../../lib/keywordUtils';
import { PlatformLogo } from '../../components/PlatformLogo';
import { zipSync, strToU8 } from 'fflate';

async function triggerDownload(content: string, filename: string, mimeType: string) {
  if (Platform.OS === 'web') {
    const blob = new (window as any).Blob([content], { type: mimeType });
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
    Alert.alert('Export saved', `File saved to:\n${path}`);
  }
}

async function exportSingle(r: MetadataResult, platforms: string[], exportFormat: 'csv' | 'json' | 'xml') {
  const base = r.file.name.replace(/\.[^.]+$/, '');

  if (exportFormat === 'json') {
    await triggerDownload(generateJSON([r]), `${base}.json`, 'application/json');
    return;
  }

  if (exportFormat === 'xml') {
    await triggerDownload(generateXML([r]), `${base}.xml`, 'application/xml');
    return;
  }

  // CSV — per-platform
  const targets = platforms.length > 0 ? platforms : ['Shutterstock'];

  if (targets.length === 1) {
    const csv = generateCSVForPlatform([r], targets[0]);
    await triggerDownload(csv, `${base}-${platformToSlug(targets[0])}.csv`, 'text/csv');
    return;
  }

  // Multiple platforms → ZIP
  if (Platform.OS === 'web') {
    const zipFiles: Record<string, Uint8Array> = {};
    for (const platform of targets) {
      const csv = generateCSVForPlatform([r], platform);
      zipFiles[`${base}-${platformToSlug(platform)}.csv`] = strToU8(csv);
    }
    const zipped = zipSync(zipFiles);
    const blob = new (window as any).Blob([zipped], { type: 'application/zip' });
    const url = (window as any).URL.createObjectURL(blob);
    const a = (window as any).document.createElement('a');
    a.href = url;
    a.download = `${base}-export.zip`;
    (window as any).document.body.appendChild(a);
    a.click();
    (window as any).document.body.removeChild(a);
    (window as any).URL.revokeObjectURL(url);
  } else {
    const paths: string[] = [];
    for (const platform of targets) {
      const csv = generateCSVForPlatform([r], platform);
      const path = (FileSystem.documentDirectory ?? '') + `${base}-${platformToSlug(platform)}.csv`;
      await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
      paths.push(path);
    }
    Alert.alert('Export saved', `${paths.length} CSV files saved to documents folder.`);
  }
}

const PLATFORMS = ['Shutterstock', 'Adobe Stock', 'Depositphotos', 'Getty Images', 'Alamy', 'Dreamstime', 'Pond5'];

const KEYWORD_LIMITS: Record<string, number> = {
  'Shutterstock':  50,
  'Adobe Stock':   50,
  'Getty Images':  50,
  'Depositphotos': 50,
  'Dreamstime':    50,
  'Pond5':         50,
  'Alamy':         50,
};

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { results, updateResult, deleteResult } = useAppStore();
  const availablePlatforms = useSettingsStore((s) => s.availablePlatforms);
  const exportFormat = useSettingsStore((s) => s.exportFormat);
  const autoKeywords = useSettingsStore((s) => s.autoKeywords);
  const colorPalette = useSettingsStore((s) => s.colorPalette);
  const releaseDetect = useSettingsStore((s) => s.releaseDetect);
  const { plan, credits, spendCredits } = useSettingsStore();
  const isPro = plan === 'pro';
  const result = results.find((r) => r.id === id);
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const [editTitle, setEditTitle] = useState(result?.title ?? '');
  const [editDesc, setEditDesc] = useState(result?.description ?? '');
  const [keywords, setKeywords] = useState(() => [...new Set(result?.keywords ?? [])]);
  const keywordScores = result?.keywordScores ?? {};
  const [newKeyword, setNewKeyword] = useState('');
  const [platforms, setPlatforms] = useState(result?.platforms ?? []);
  const [modelRelease, setModelRelease] = useState(result?.modelRelease ?? false);
  const [propertyRelease, setPropertyRelease] = useState(result?.propertyRelease ?? false);
  const [imgError, setImgError] = useState(false);
  const [imgRatio, setImgRatio] = useState<number | null>(null);

  React.useEffect(() => {
    const uri = result?.file.uri;
    if (!uri) return;
    Image.getSize(uri, (w, h) => { if (w && h) setImgRatio(w / h); }, () => {});
  }, [result?.file.uri]);
  const [titleVariants, setTitleVariants] = useState<string[]>([]);
  const [titleVariantsLoading, setTitleVariantsLoading] = useState(false);

  const handleGenerateTitleVariants = async () => {
    if (!result) return;
    setTitleVariantsLoading(true);
    try {
      const variants = await generateTitleVariations(result.file, editTitle, editDesc, keywords);
      setTitleVariants(variants);
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Failed to generate variations');
    } finally {
      setTitleVariantsLoading(false);
    }
  };

  const [deleteVisible, setDeleteVisible] = useState(false);
  const [regenVisible, setRegenVisible] = useState(false);
  const [regenInstruction, setRegenInstruction] = useState('');
  const [regenPreset, setRegenPreset] = useState<string | null>(null);
  const [regenLoading, setRegenLoading] = useState(false);

  const [dedupVisible, setDedupVisible] = useState(false);
  // Which keyword to keep per group (keyed by group index)
  const [dedupKeep, setDedupKeep] = useState<Record<number, string>>({});

  const similarGroups = useMemo(() => findSimilarGroups(keywords), [keywords]);

  const initDedupKeep = () => {
    const initial: Record<number, string> = {};
    similarGroups.forEach((group, i) => {
      initial[i] = bestInGroup(group, keywordScores);
    });
    setDedupKeep(initial);
    setDedupVisible(true);
  };

  const applyDedup = () => {
    const toRemove = new Set<string>();
    similarGroups.forEach((group, i) => {
      const keep = dedupKeep[i] ?? bestInGroup(group, keywordScores);
      group.forEach((kw) => { if (kw !== keep) toRemove.add(kw); });
    });
    setKeywords((prev) => prev.filter((kw) => !toRemove.has(kw)));
    setDedupVisible(false);
  };

  if (!result) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.textSecondary }}>Result not found</Text>
      </View>
    );
  }

  const handleSave = () => {
    updateResult(id, { title: editTitle, description: editDesc, keywords, platforms, modelRelease, propertyRelease });
    Alert.alert('Saved', 'Metadata updated successfully.');
  };

  const handleDelete = () => setDeleteVisible(true);

  const REGEN_PRESETS = [
    'Make it more commercial',
    'Focus on the people',
    'Add more editorial keywords',
    'Emphasize mood & atmosphere',
    'Focus on the background & setting',
    'More nature-focused',
  ];

  const regenCost = result.file.type === 'video' ? 2 : 1;

  const handleRegenerate = async () => {
    if (!isPro && credits < regenCost) {
      setRegenVisible(false);
      router.push('/upgrade');
      return;
    }
    const instruction = regenInstruction.trim() || regenPreset || undefined;
    setRegenLoading(true);
    try {
      const [fresh] = await generateMetadata([result.file], () => {}, undefined, instruction);
      if (!isPro) spendCredits(regenCost);
      updateResult(id, {
        title: fresh.title,
        description: fresh.description,
        keywords: fresh.keywords,
        keywordScores: fresh.keywordScores,
        colors: fresh.colors,
        score: fresh.score,
        modelRelease: fresh.modelRelease,
        propertyRelease: fresh.propertyRelease,
      });
      setEditTitle(fresh.title);
      setEditDesc(fresh.description);
      setKeywords(fresh.keywords);
      setModelRelease(fresh.modelRelease);
      setPropertyRelease(fresh.propertyRelease);
      setRegenVisible(false);
      setRegenInstruction('');
      setRegenPreset(null);
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Regeneration failed');
    } finally {
      setRegenLoading(false);
    }
  };

  const copyAll = async () => {
    const text = [
      `Title: ${editTitle}`,
      `Description: ${editDesc}`,
      `Category: ${result.category}`,
      `Keywords: ${keywords.join(', ')}`,
    ].join('\n\n');
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied', 'All metadata copied to clipboard.');
  };

  const addKeyword = () => {
    const kw = newKeyword.trim().toLowerCase();
    if (kw && !keywords.includes(kw)) {
      setKeywords([...keywords, kw]);
      setNewKeyword('');
    }
  };

  const removeKeyword = (kw: string) => {
    setKeywords(keywords.filter((k) => k !== kw));
  };

  const togglePlatform = (p: string) => {
    setPlatforms((prev) => prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Drag indicator */}
      <View style={styles.dragIndicator} />

      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn} activeOpacity={0.7}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle} numberOfLines={1}>{result.file.name}</Text>
          <View style={styles.topMeta}>
            <MediaTypeBadge type={result.file.type} />
            <ScorePill score={result.score} />
          </View>
        </View>
        <TouchableOpacity onPress={copyAll} style={styles.copyAllBtn} activeOpacity={0.8}>
          <Text style={styles.copyAllText}>Copy all</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn} activeOpacity={0.8}>
          <Text style={styles.deleteBtnText}>🗑</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        {/* Image / video thumbnail preview */}
        {(() => {
          const isVideo = result.file.type === 'video';
          const hasUri = !!result.file.uri && !imgError;
          const canShow = hasUri && (
            result.file.type === 'photo' ||
            result.file.type === 'png' ||
            (isVideo && result.file.uri!.startsWith('https://'))
          );
          if (canShow) {
            return (
              <View>
                <Image
                  source={{ uri: result.file.uri }}
                  style={[
                    styles.previewImgBase,
                    imgRatio
                      ? { aspectRatio: Math.min(Math.max(imgRatio, 0.8), 16 / 9) }
                      : { height: 220 },
                  ]}
                  resizeMode="contain"
                  onError={() => setImgError(true)}
                />
                {isVideo && (
                  <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}>
                    <Text style={{ fontSize: 10, color: '#fff' }}>▶</Text>
                    <Text style={{ fontSize: 10, color: '#fff', fontFamily: 'DMSans_500Medium' }}>Video</Text>
                  </View>
                )}
              </View>
            );
          }
          // Placeholder when URI is unavailable (blob expired after reload)
          const icon = isVideo ? '▶' : result.file.type === 'vector' ? '◈' : '◉';
          return (
            <View style={[styles.previewImg, styles.previewPlaceholder]}>
              <Text style={styles.previewPlaceholderIcon}>{icon}</Text>
              <Text style={styles.previewPlaceholderText}>{result.file.name}</Text>
            </View>
          );
        })()}

        {/* Score card */}
        <View style={styles.scoreCard}>
          <View>
            <Text style={styles.scoreCardLabel}>Metadata score</Text>
            <Text style={styles.scoreCardNum}>{result.score}%</Text>
          </View>
          <View style={styles.scoreBarBig}>
            <View style={[styles.scoreBarFill, {
              width: `${result.score}%` as any,
              backgroundColor: result.score >= 85 ? colors.green : result.score >= 65 ? colors.amber : colors.red,
            }]} />
          </View>
          <Text style={styles.scoreHint}>
            {result.score >= 85 ? 'Excellent — ready to submit' : result.score >= 65 ? 'Good — minor improvements possible' : 'Needs improvement'}
          </Text>
        </View>

        {/* Title */}
        <View style={styles.field}>
          <View style={styles.fieldHeader}>
            <Text style={styles.fieldLabel}>Title</Text>
            <TouchableOpacity onPress={() => Clipboard.setStringAsync(editTitle)}>
              <Text style={styles.copyBtn}>copy</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.titleInput}
            value={editTitle}
            onChangeText={setEditTitle}
            multiline
            placeholderTextColor={colors.textTertiary}
            placeholder="Enter a descriptive title…"
          />
          <Text style={styles.charCount}>{editTitle.length} / 100</Text>

          {/* Title variations */}
          <TouchableOpacity
            style={styles.variantsBtn}
            onPress={handleGenerateTitleVariants}
            activeOpacity={0.8}
            disabled={titleVariantsLoading}
          >
            {titleVariantsLoading
              ? <ActivityIndicator size="small" color={colors.violet} />
              : <Text style={styles.variantsBtnText}>✦ Generate 3 title variations</Text>
            }
          </TouchableOpacity>

          {titleVariants.length > 0 && (
            <View style={styles.variantsList}>
              {titleVariants.map((v, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.variantItem, editTitle === v && styles.variantItemActive]}
                  onPress={() => { setEditTitle(v); setTitleVariants([]); }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.variantNum, editTitle === v && styles.variantNumActive]}>{i + 1}</Text>
                  <Text style={[styles.variantText, editTitle === v && styles.variantTextActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity onPress={() => setTitleVariants([])} style={{ alignSelf: 'flex-end', paddingVertical: 4 }}>
                <Text style={{ fontSize: 11, color: colors.textTertiary, fontFamily: Typography.body }}>Dismiss</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Description */}
        <View style={styles.field}>
          <View style={styles.fieldHeader}>
            <Text style={styles.fieldLabel}>Description</Text>
            <TouchableOpacity onPress={() => Clipboard.setStringAsync(editDesc)}>
              <Text style={styles.copyBtn}>copy</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={[styles.titleInput, styles.descInput]}
            value={editDesc}
            onChangeText={setEditDesc}
            multiline
            numberOfLines={4}
            placeholderTextColor={colors.textTertiary}
            placeholder="Describe your asset in detail…"
          />
        </View>

        {/* Category */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>{result.category || '—'}</Text>
          </View>
        </View>

        {/* Keywords */}
        <View style={styles.field}>
          <View style={styles.fieldHeader}>
            <Text style={styles.fieldLabel}>Keywords ({keywords.length})</Text>
            {keywords.length > 0 && (
              <TouchableOpacity onPress={() => Clipboard.setStringAsync(keywords.join(', '))}>
                <Text style={styles.copyBtn}>copy all</Text>
              </TouchableOpacity>
            )}
          </View>
          {(() => {
            const over = platforms.filter(
              (p) => KEYWORD_LIMITS[p] != null && keywords.length > KEYWORD_LIMITS[p]
            );
            if (over.length === 0) return null;
            const limit = Math.min(...over.map((p) => KEYWORD_LIMITS[p]));
            return (
              <View style={styles.kwLimitBanner}>
                <Text style={styles.kwLimitIcon}>⚠</Text>
                <Text style={styles.kwLimitText}>
                  {keywords.length} keywords · {over.join(', ')} limit is {limit} — tap × to remove {keywords.length - limit}
                </Text>
              </View>
            );
          })()}
          {!autoKeywords && keywords.length === 0 ? (
            <View style={styles.disabledNotice}>
              <Text style={styles.disabledNoticeText}>Auto-keywords disabled in Settings · Add manually below</Text>
            </View>
          ) : keywords.length === 0 ? (
            <View style={styles.disabledNotice}>
              <Text style={styles.disabledNoticeText}>No keywords generated · Add manually below</Text>
            </View>
          ) : (
            <View style={styles.tagsWrap}>
              {[...keywords]
                .sort((a, b) => (keywordScores[b] ?? 0) - (keywordScores[a] ?? 0))
                .map((kw, i) => {
                  const score = keywordScores[kw];
                  const dotColor = score == null ? null
                    : score >= 80 ? colors.green
                    : score >= 60 ? colors.amber
                    : colors.textTertiary;
                  return (
                    <TouchableOpacity
                      key={`${i}-${kw}`}
                      style={styles.tag}
                      onPress={() => removeKeyword(kw)}
                      activeOpacity={0.7}
                    >
                      {dotColor && <View style={[styles.demandDot, { backgroundColor: dotColor }]} />}
                      <Text style={styles.tagText}>{kw}</Text>
                      <Text style={styles.tagX}>×</Text>
                    </TouchableOpacity>
                  );
                })}
            </View>
          )}
          {similarGroups.length > 0 && (
            <TouchableOpacity style={styles.dedupBanner} onPress={initDedupKeep} activeOpacity={0.8}>
              <Text style={styles.dedupBannerIcon}>⚠</Text>
              <Text style={styles.dedupBannerText}>
                {similarGroups.length} group{similarGroups.length > 1 ? 's' : ''} of similar keywords detected
              </Text>
              <Text style={styles.dedupBannerAction}>Review →</Text>
            </TouchableOpacity>
          )}

          <View style={styles.addTagRow}>
            <TextInput
              style={styles.addTagInput}
              value={newKeyword}
              onChangeText={setNewKeyword}
              placeholder="Add keyword…"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={addKeyword}
              returnKeyType="done"
            />
            <TouchableOpacity style={styles.addTagBtn} onPress={addKeyword} activeOpacity={0.8}>
              <Text style={styles.addTagBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Colors */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Color palette</Text>
          {!colorPalette ? (
            <View style={styles.disabledNotice}>
              <Text style={styles.disabledNoticeText}>Color palette disabled in Settings</Text>
            </View>
          ) : result.colors.length === 0 ? (
            <View style={styles.disabledNotice}>
              <Text style={styles.disabledNoticeText}>No colors extracted</Text>
            </View>
          ) : (
            <View style={styles.colorsRow}>
              {result.colors.map((c, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.colorSwatch, { backgroundColor: c }]}
                  onPress={() => Clipboard.setStringAsync(c)}
                  activeOpacity={0.7}
                />
              ))}
              <Text style={styles.colorsHint}>{result.colors.length} dominant colors · tap to copy</Text>
            </View>
          )}
        </View>

        {/* Release */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Release info</Text>
          {!releaseDetect && (
            <View style={[styles.disabledNotice, { marginBottom: 8 }]}>
              <Text style={styles.disabledNoticeText}>Release detection disabled in Settings · values set manually</Text>
            </View>
          )}
          <TouchableOpacity
            style={[styles.releaseBox, { borderColor: modelRelease ? colors.greenDim : colors.border }]}
            onPress={() => setModelRelease((v) => !v)}
            activeOpacity={0.75}
          >
            <View style={[styles.releaseDot, { backgroundColor: modelRelease ? colors.green : colors.textTertiary }]} />
            <Text style={[styles.releaseText, { flex: 1 }]}>
              {modelRelease ? 'Model release attached' : 'No model release needed'}
            </Text>
            <Text style={[styles.releaseToggle, { color: modelRelease ? colors.green : colors.textTertiary }]}>
              {modelRelease ? 'ON' : 'OFF'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.releaseBox, { borderColor: propertyRelease ? colors.greenDim : colors.border, marginTop: 6 }]}
            onPress={() => setPropertyRelease((v) => !v)}
            activeOpacity={0.75}
          >
            <View style={[styles.releaseDot, { backgroundColor: propertyRelease ? colors.green : colors.textTertiary }]} />
            <Text style={[styles.releaseText, { flex: 1 }]}>
              {propertyRelease ? 'Property release attached' : 'No property release needed'}
            </Text>
            <Text style={[styles.releaseToggle, { color: propertyRelease ? colors.green : colors.textTertiary }]}>
              {propertyRelease ? 'ON' : 'OFF'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Platforms */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Export to platforms</Text>
          <View style={styles.platformGrid}>
            {PLATFORMS.map((p) => {
              const active = platforms.includes(p);
              const available = availablePlatforms.includes(p);
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.platformChip, active && styles.platformChipActive, !available && styles.platformChipDisabled]}
                  onPress={() => available && togglePlatform(p)}
                  activeOpacity={available ? 0.7 : 1}
                >
                  <PlatformLogo platform={p} size={16} />
                  <Text style={[styles.platformChipText, active && styles.platformChipTextActive, !available && styles.platformChipTextDisabled]}>
                    {p}{!available ? ' 🔒' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
            <Text style={styles.saveBtnText}>Save changes</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.exportBtn} onPress={() => exportSingle(result, platforms, exportFormat)} activeOpacity={0.85}>
            <Text style={styles.exportBtnText}>Export {exportFormat.toUpperCase()}</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.regenBtn} onPress={() => setRegenVisible(true)} activeOpacity={0.85}>
          <Text style={styles.regenBtnText}>↺  Regenerate with instructions{!isPro ? ` · ${regenCost} coin${regenCost > 1 ? 's' : ''}` : ''}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete} activeOpacity={0.8}>
          <Text style={styles.deleteBtnText}>Delete from history</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Dedup Modal */}
      <Modal visible={dedupVisible} transparent animationType="slide" onRequestClose={() => setDedupVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setDedupVisible(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Similar keywords</Text>
          <Text style={styles.modalSubtitle}>Tap to choose which to keep. Others will be removed.</Text>
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
            {similarGroups.map((group, i) => (
              <View key={i} style={styles.dedupGroup}>
                <View style={styles.dedupGroupChips}>
                  {group.map((kw) => {
                    const isKept = (dedupKeep[i] ?? bestInGroup(group, keywordScores)) === kw;
                    const score = keywordScores[kw];
                    const dotColor = score == null ? null
                      : score >= 80 ? colors.green
                      : score >= 60 ? colors.amber
                      : colors.textTertiary;
                    return (
                      <TouchableOpacity
                        key={kw}
                        style={[styles.dedupChip, isKept ? styles.dedupChipKeep : styles.dedupChipRemove]}
                        onPress={() => setDedupKeep((prev) => ({ ...prev, [i]: kw }))}
                        activeOpacity={0.75}
                      >
                        {dotColor && <View style={[styles.demandDot, { backgroundColor: dotColor }]} />}
                        <Text style={[styles.dedupChipText, isKept && styles.dedupChipTextKeep]}>{kw}</Text>
                        {score != null && (
                          <Text style={[styles.dedupChipScore, isKept && styles.dedupChipScoreKeep]}>{score}</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setDedupVisible(false)} activeOpacity={0.8}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalRegenBtn} onPress={applyDedup} activeOpacity={0.85}>
              <Text style={styles.modalRegenText}>Remove duplicates</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Delete confirm modal */}
      <Modal visible={deleteVisible} transparent animationType="fade" onRequestClose={() => setDeleteVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setDeleteVisible(false)} />
        <View style={styles.deleteSheet}>
          <Text style={styles.deleteSheetTitle}>Delete file</Text>
          <Text style={styles.deleteSheetMsg}>Remove "{result.file.name}" from history? This cannot be undone.</Text>
          <View style={styles.deleteSheetActions}>
            <TouchableOpacity style={styles.deleteSheetCancel} onPress={() => setDeleteVisible(false)} activeOpacity={0.8}>
              <Text style={styles.deleteSheetCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteSheetConfirm}
              onPress={() => { deleteResult(id); router.back(); }}
              activeOpacity={0.85}
            >
              <Text style={styles.deleteSheetConfirmText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Regenerate Modal */}
      <Modal visible={regenVisible} transparent animationType="slide" onRequestClose={() => setRegenVisible(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => !regenLoading && setRegenVisible(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Regenerate metadata</Text>
            <Text style={styles.modalSubtitle}>Choose a preset or write your own instruction</Text>

            <View style={styles.presetWrap}>
              {REGEN_PRESETS.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.presetChip, regenPreset === p && styles.presetChipActive]}
                  onPress={() => { setRegenPreset(regenPreset === p ? null : p); setRegenInstruction(''); }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.presetChipText, regenPreset === p && styles.presetChipTextActive]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.regenInput}
              value={regenInstruction}
              onChangeText={(t) => { setRegenInstruction(t); setRegenPreset(null); }}
              placeholder="Or type a custom instruction…"
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={3}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setRegenVisible(false)} activeOpacity={0.8} disabled={regenLoading}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalRegenBtn, (!regenPreset && !regenInstruction.trim()) && styles.modalRegenBtnDisabled]}
                onPress={handleRegenerate}
                activeOpacity={0.85}
                disabled={regenLoading}
              >
                {regenLoading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.modalRegenText}>Regenerate</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.surface },
    dragIndicator: { width: 36, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: 'center', marginTop: 12, marginBottom: 8 },

    topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: c.border },
    closeBtn: { width: 32, height: 32, borderRadius: Radius.full, backgroundColor: c.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
    closeBtnText: { fontSize: 12, color: c.textSecondary },
    topTitle: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    topMeta: { flexDirection: 'row', gap: 6, marginTop: 4 },
    copyAllBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.violetDim, backgroundColor: c.violetBg },
    copyAllText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.violetLight },
    deleteBtn: { width: 32, height: 32, borderRadius: Radius.full, backgroundColor: 'rgba(255,100,100,0.1)', alignItems: 'center', justifyContent: 'center' },
    deleteBtnText: { fontSize: 14 },
    deleteSheet: { backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36, gap: 14 },
    deleteSheetTitle: { fontSize: 17, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    deleteSheetMsg: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary },
    deleteSheetActions: { flexDirection: 'row', gap: 10 },
    deleteSheetCancel: { flex: 1, borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center', borderWidth: 0.5, borderColor: c.border },
    deleteSheetCancelText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    deleteSheetConfirm: { flex: 2, backgroundColor: '#c0392b', borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center' },
    deleteSheetConfirmText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },

    content: { padding: 16, paddingBottom: 48 },
    previewImg: { width: '100%', height: 220, borderRadius: Radius.lg, marginBottom: 16, backgroundColor: c.surfaceHigh, overflow: 'hidden' },
    previewImgBase: { width: '100%', borderRadius: Radius.lg, marginBottom: 16, backgroundColor: c.surfaceHigh, overflow: 'hidden' },
    previewPlaceholder: { alignItems: 'center', justifyContent: 'center', gap: 8 },
    previewPlaceholderIcon: { fontSize: 40, color: c.textTertiary },
    previewPlaceholderText: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, paddingHorizontal: 24, textAlign: 'center' },

    scoreCard: { backgroundColor: c.surfaceHigh, borderRadius: Radius.lg, padding: 16, marginBottom: 16, gap: 8 },
    scoreCardLabel: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    scoreCardNum: { fontSize: 32, fontFamily: Typography.display, color: c.textPrimary },
    scoreBarBig: { height: 6, borderRadius: 3, backgroundColor: c.border, overflow: 'hidden' },
    scoreBarFill: { height: '100%', borderRadius: 3 },
    scoreHint: { fontSize: 12, fontFamily: Typography.body, color: c.textSecondary },

    field: { marginBottom: 16 },
    fieldHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    fieldLabel: { fontSize: 11, fontFamily: Typography.bodyMedium, color: c.textTertiary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
    copyBtn: { fontSize: 11, fontFamily: Typography.body, color: c.violet },

    titleInput: { backgroundColor: c.surfaceHigh, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, padding: 12, fontSize: 14, fontFamily: Typography.body, color: c.textPrimary, lineHeight: 20 },
    descInput: { minHeight: 80, textAlignVertical: 'top' },
    charCount: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'right', marginTop: 4 },

    variantsBtn: { marginTop: 8, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.violetDim, backgroundColor: c.violetBg },
    variantsBtnText: { fontSize: 11, fontFamily: Typography.bodyMedium, color: c.violetLight },
    variantsList: { marginTop: 8, gap: 6 },
    variantItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh },
    variantItemActive: { borderColor: c.violetDim, backgroundColor: c.violetBg },
    variantNum: { fontSize: 11, fontFamily: Typography.bodyMedium, color: c.textTertiary, minWidth: 14, marginTop: 1 },
    variantNumActive: { color: c.violetLight },
    variantText: { flex: 1, fontSize: 13, fontFamily: Typography.body, color: c.textSecondary, lineHeight: 18 },
    variantTextActive: { color: c.violetLight },

    categoryPill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: c.violetBg, borderWidth: 0.5, borderColor: c.violetDim },
    categoryText: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.violetLight },

    tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
    tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.violetBg, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 5 },
    tagText: { fontSize: 12, fontFamily: Typography.body, color: c.violetLight },
    tagX: { fontSize: 14, color: c.violetDim, lineHeight: 16 },
    demandDot: { width: 6, height: 6, borderRadius: 3 },
    addTagRow: { flexDirection: 'row', gap: 8 },
    addTagInput: { flex: 1, height: 38, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh, paddingHorizontal: 12, fontSize: 13, fontFamily: Typography.body, color: c.textPrimary },
    addTagBtn: { height: 38, paddingHorizontal: 16, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.violetDim, backgroundColor: c.violetBg, alignItems: 'center', justifyContent: 'center' },
    addTagBtnText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.violetLight },

    colorsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    colorSwatch: { width: 28, height: 28, borderRadius: Radius.full },
    colorsHint: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, marginLeft: 4 },

    disabledNotice: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: Radius.md, backgroundColor: c.surfaceHigh, borderWidth: 0.5, borderColor: c.border },
    disabledNoticeText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },
    releaseBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: Radius.md, borderWidth: 0.5 },
    releaseDot: { width: 8, height: 8, borderRadius: 4 },
    releaseText: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary },
    releaseToggle: { fontSize: 10, fontFamily: Typography.bodyMedium, letterSpacing: 0.5 },

    platformGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    platformChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border },
    platformChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    platformChipDisabled: { opacity: 0.35 },
    platformChipText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    platformChipTextActive: { color: c.violetLight },
    platformChipTextDisabled: { color: c.textTertiary },

    actions: { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 10 },
    saveBtn: { flex: 1, backgroundColor: c.violet, borderRadius: Radius.lg, paddingVertical: 14, alignItems: 'center' },
    saveBtnText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },
    exportBtn: { flex: 1, borderRadius: Radius.lg, paddingVertical: 14, alignItems: 'center', borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh },
    exportBtnText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    regenBtn: { borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center', borderWidth: 0.5, borderColor: c.violetDim, backgroundColor: c.violetBg, marginBottom: 10 },
    regenBtnText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.violetLight },
    deleteBtn: { alignItems: 'center', paddingVertical: 12 },
    deleteBtnText: { fontSize: 13, fontFamily: Typography.body, color: c.red },

    // Keyword limit warning
    kwLimitBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: '#2a2200', borderWidth: 0.5, borderColor: '#6b5500', borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8 },
    kwLimitIcon: { fontSize: 12, color: c.amber, marginTop: 1 },
    kwLimitText: { flex: 1, fontSize: 12, fontFamily: Typography.body, color: c.amber, lineHeight: 17 },

    // Dedup banner
    dedupBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#2a2200', borderWidth: 0.5, borderColor: '#6b5500', borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10 },
    dedupBannerIcon: { fontSize: 13, color: c.amber },
    dedupBannerText: { flex: 1, fontSize: 12, fontFamily: Typography.body, color: c.amber },
    dedupBannerAction: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.amber },

    // Dedup modal
    dedupGroup: { marginBottom: 12 },
    dedupGroupChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    dedupChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 0.5 },
    dedupChipKeep: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    dedupChipRemove: { backgroundColor: c.surfaceHigh, borderColor: c.border, opacity: 0.5 },
    dedupChipText: { fontSize: 12, fontFamily: Typography.body, color: c.textSecondary },
    dedupChipTextKeep: { color: c.violetLight, fontFamily: Typography.bodyMedium },
    dedupChipScore: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    dedupChipScoreKeep: { color: c.violetDim },

    // Regenerate modal
    modalOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
    modalSheet: { backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36, gap: 14 },
    modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: 'center', marginBottom: 4 },
    modalTitle: { fontSize: 17, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    modalSubtitle: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary, marginTop: -8 },
    presetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    presetChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh },
    presetChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    presetChipText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    presetChipTextActive: { color: c.violetLight },
    regenInput: { backgroundColor: c.surfaceHigh, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, padding: 12, fontSize: 14, fontFamily: Typography.body, color: c.textPrimary, minHeight: 72, textAlignVertical: 'top' },
    modalActions: { flexDirection: 'row', gap: 10 },
    modalCancelBtn: { flex: 1, borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center', borderWidth: 0.5, borderColor: c.border },
    modalCancelText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    modalRegenBtn: { flex: 2, backgroundColor: c.violet, borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center' },
    modalRegenBtnDisabled: { opacity: 0.5 },
    modalRegenText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },
  });
}
