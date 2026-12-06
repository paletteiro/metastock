import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  Image,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import { Radius, Typography, ColorPalette } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore, MetadataResult } from '../../store/appStore';
import { useSettingsStore } from '../../store/settingsStore';
import { MediaTypeBadge, ScorePill, StatusBadge } from '../../components/MediaTypeBadge';
import { generateJSON, generateXML, generateCSVForPlatform, platformToSlug } from '../../lib/exportCsv';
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

async function downloadExport(rows: MetadataResult[], prefix = 'metastock-export') {
  const { exportFormat } = useSettingsStore.getState();
  if (exportFormat === 'json') {
    triggerDownload(generateJSON(rows), `${prefix}.json`, 'application/json');
    return;
  }
  if (exportFormat === 'xml') {
    triggerDownload(generateXML(rows), `${prefix}.xml`, 'application/xml');
    return;
  }
  // CSV: generate one file per platform tagged on the rows
  const allPlatforms = [...new Set(rows.flatMap((r) => r.platforms))];
  const platforms = allPlatforms.length > 0 ? allPlatforms : ['Shutterstock'];
  for (const p of platforms) {
    const subset = rows.filter((r) => r.platforms.includes(p) || allPlatforms.length === 0);
    await triggerDownload(generateCSVForPlatform(subset, p), `${prefix}-${platformToSlug(p)}.csv`, 'text/csv');
  }
}

async function downloadZipExport(rows: MetadataResult[], prefix = 'metastock-export') {
  if (rows.length === 0) return;

  // Collect all unique platforms tagged across all rows
  const allPlatforms = [...new Set(rows.flatMap((r) => r.platforms))];
  const platforms = allPlatforms.length > 0 ? allPlatforms : ['Shutterstock'];

  if (Platform.OS === 'web') {
    const zipFiles: Record<string, Uint8Array> = {};
    for (const p of platforms) {
      const subset = rows.filter((r) => r.platforms.includes(p) || allPlatforms.length === 0);
      zipFiles[`${platformToSlug(p)}.csv`] = strToU8(generateCSVForPlatform(subset, p));
    }
    zipFiles['metadata.json'] = strToU8(generateJSON(rows));
    const zipped = zipSync(zipFiles);
    const blob = new (window as any).Blob([zipped], { type: 'application/zip' });
    const url = (window as any).URL.createObjectURL(blob);
    const a = (window as any).document.createElement('a');
    a.href = url;
    a.download = `${prefix}.zip`;
    (window as any).document.body.appendChild(a);
    a.click();
    (window as any).document.body.removeChild(a);
    (window as any).URL.revokeObjectURL(url);
  } else {
    const saved: string[] = [];
    for (const p of platforms) {
      const subset = rows.filter((r) => r.platforms.includes(p) || allPlatforms.length === 0);
      const csv = generateCSVForPlatform(subset, p);
      const filename = `${prefix}-${platformToSlug(p)}.csv`;
      const path = (FileSystem.documentDirectory ?? '') + filename;
      await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
      saved.push(filename);
    }
    Alert.alert('ZIP Export saved', `${saved.length} CSV file${saved.length > 1 ? 's' : ''} saved to documents:\n\n${saved.join('\n')}`);
  }
}

type Filter = 'all' | 'photo' | 'video' | 'vector' | 'png';

type ListItem =
  | { kind: 'single'; result: MetadataResult }
  | { kind: 'batch'; batchId: string; items: MetadataResult[] };

function formatDate(d: Date) {
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 86400000) return 'Today';
  if (diff < 172800000) return 'Yesterday';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function formatBytes(bytes: number) {
  if (bytes === 0) return '—';
  if (bytes < 1000000) return (bytes / 1000).toFixed(0) + ' KB';
  return (bytes / 1000000).toFixed(1) + ' MB';
}

function buildListItems(results: MetadataResult[], filter: Filter, search: string): ListItem[] {
  const q = search.toLowerCase();

  function matchesFilter(r: MetadataResult) {
    const matchType = filter === 'all' || r.file.type === filter;
    const matchSearch =
      !q ||
      r.file.name.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.keywords.some((k) => k.includes(q)) ||
      r.category.toLowerCase().includes(q);
    return matchType && matchSearch;
  }

  // Group by batchId first (preserving order of first occurrence)
  const batchMap = new Map<string, MetadataResult[]>();
  const orderedKeys: string[] = [];

  for (const r of results) {
    if (r.batchId) {
      if (!batchMap.has(r.batchId)) {
        batchMap.set(r.batchId, []);
        orderedKeys.push(r.batchId);
      }
      batchMap.get(r.batchId)!.push(r);
    }
  }

  const items: ListItem[] = [];
  const addedBatches = new Set<string>();

  for (const r of results) {
    if (!r.batchId) {
      if (matchesFilter(r)) items.push({ kind: 'single', result: r });
    } else if (!addedBatches.has(r.batchId)) {
      addedBatches.add(r.batchId);
      const batchItems = batchMap.get(r.batchId) ?? [];
      // Show batch group if any item matches
      const matching = batchItems.filter(matchesFilter);
      if (matching.length > 0) {
        items.push({ kind: 'batch', batchId: r.batchId, items: batchItems });
      }
    }
  }

  return items;
}

function Thumbnail({ item, size, styles }: { item: MetadataResult; size: number; styles: ReturnType<typeof createStyles> }) {
  const { colors } = useTheme();
  const [imgError, setImgError] = useState(false);
  // Videos get a thumb uploaded to storage (https URL) — treat as image
  const isStorageThumb = item.file.type === 'video' && !!item.file.uri && item.file.uri.startsWith('https://');
  const hasDisplayableUri = !!item.file.uri && (item.file.uri.startsWith('https://') || item.file.uri.startsWith('data:') || item.file.uri.startsWith('blob:'));
  const isImage = (item.file.type === 'photo' || item.file.type === 'png' || isStorageThumb) && hasDisplayableUri && !imgError;

  if (isImage) {
    const isDataUri = item.file.uri!.startsWith('data:');
    return (
      <View style={{ width: size, height: size, backgroundColor: isDataUri ? '#111' : undefined }}>
        <Image
          source={{ uri: item.file.uri }}
          style={[styles.thumbImg, { width: size, height: size }]}
          resizeMode={isDataUri ? 'contain' : 'cover'}
          onError={() => setImgError(true)}
        />
        {isStorageThumb && (
          <View style={{ position: 'absolute', bottom: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 8, color: '#fff' }}>▶</Text>
          </View>
        )}
      </View>
    );
  }

  const emoji = item.file.type === 'video' ? '▶' : item.file.type === 'vector' ? '◈' : '◉';
  return (
    <View style={[styles.thumbBox, { width: size, height: size, backgroundColor: colors.surfaceHigh }]}>
      <Text style={styles.thumbEmoji}>{emoji}</Text>
    </View>
  );
}

function ResultCard({ item, styles, selectMode, isSelected, onToggle, onDelete }: {
  item: MetadataResult;
  styles: ReturnType<typeof createStyles>;
  selectMode: boolean;
  isSelected: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.card, isSelected && styles.cardSelected]}
      onPress={() => selectMode ? onToggle() : router.push(`/result/${item.id}`)}
      activeOpacity={0.75}
    >
      <View style={styles.cardLeft}>
        {selectMode
          ? <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
              {isSelected && <Text style={styles.checkmark}>✓</Text>}
            </View>
          : <Thumbnail item={item} size={48} styles={styles} />
        }
      </View>
      <View style={styles.cardMid}>
        <Text style={styles.cardName} numberOfLines={1}>{item.file.name}</Text>
        <View style={styles.cardMeta}>
          <MediaTypeBadge type={item.file.type} />
          {item.status === 'done' && (
            <Text style={styles.cardKeywords}>{item.keywords.length} keywords</Text>
          )}
          <Text style={styles.cardSize}>{formatBytes(item.file.size)}</Text>
        </View>
        {item.status === 'done' && item.category ? (
          <Text style={styles.cardCategory} numberOfLines={1}>{item.category}</Text>
        ) : null}
      </View>
      <View style={styles.cardRight}>
        <StatusBadge status={item.status} />
        {item.status === 'done' && <ScorePill score={item.score} />}
        <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
        {!selectMode && (
          <TouchableOpacity style={styles.cardDeleteBtn} onPress={onDelete} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.cardDeleteBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

function BatchGroupCard({ batchId, items, onExport, onDelete, styles, selectMode, selectedIds, onToggleBatch }: {
  batchId: string;
  items: MetadataResult[];
  onExport: () => void;
  onDelete: () => void;
  styles: ReturnType<typeof createStyles>;
  selectMode: boolean;
  selectedIds: Set<string>;
  onToggleBatch: (ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const avgScore = items.filter((r) => r.score > 0).reduce((a, r, _, arr) => a + r.score / arr.length, 0);
  const date = items[0] ? formatDate(items[0].createdAt) : '';
  const totalSize = items.reduce((s, r) => s + r.file.size, 0);
  const allSelected = items.every((r) => selectedIds.has(r.id));

  return (
    <View style={[styles.batchCard, allSelected && selectMode && styles.cardSelected]}>
      {/* Batch header */}
      <TouchableOpacity
        style={styles.batchHeader}
        onPress={() => selectMode && onToggleBatch(items.map((r) => r.id))}
        activeOpacity={selectMode ? 0.75 : 1}
      >
        <View style={styles.batchHeaderLeft}>
          {selectMode && (
            <View style={[styles.checkbox, allSelected && styles.checkboxActive]}>
              {allSelected && <Text style={styles.checkmark}>✓</Text>}
            </View>
          )}
          <View style={styles.batchBadge}>
            <Text style={styles.batchBadgeText}>⊞ Batch</Text>
          </View>
          <Text style={styles.batchCount}>{items.length} files</Text>
          {totalSize > 0 && <Text style={styles.batchSize}>{formatBytes(totalSize)}</Text>}
        </View>
        <View style={styles.batchHeaderRight}>
          {avgScore > 0 && <ScorePill score={Math.round(avgScore)} />}
          <Text style={styles.cardDate}>{date}</Text>
          {!selectMode && (
            <>
              <TouchableOpacity style={styles.batchExportBtn} onPress={onExport} activeOpacity={0.75}>
                <Text style={styles.batchExportBtnText}>Export</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.batchExportBtn, styles.batchDeleteBtn]} onPress={onDelete} activeOpacity={0.75}>
                <Text style={styles.batchDeleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </TouchableOpacity>

      {/* Thumbnail strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.batchThumbRow} contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}>
        {items.map((item) => (
          <TouchableOpacity key={item.id} onPress={() => router.push(`/result/${item.id}`)} activeOpacity={0.75}>
            <Thumbnail item={item} size={52} styles={styles} />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* File rows */}
      <View style={styles.batchRows}>
        {items.map((item, idx) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.batchRow, idx < items.length - 1 && styles.batchRowBorder]}
            onPress={() => router.push(`/result/${item.id}`)}
            activeOpacity={0.7}
          >
            <Text style={styles.batchRowName} numberOfLines={1}>{item.file.name}</Text>
            <View style={styles.batchRowRight}>
              <MediaTypeBadge type={item.file.type} />
              {item.status === 'done' && <ScorePill score={item.score} />}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export default function HistoryScreen() {
  const { results, updateResult, deleteResult } = useAppStore();
  const exportFormat = useSettingsStore((s) => s.exportFormat);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [viewMode, setViewMode] = useState<'single' | 'batch'>('single');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkVisible, setBulkVisible] = useState(false);
  const [bulkAction, setBulkAction] = useState<'add' | 'remove'>('add');
  const [bulkKeyword, setBulkKeyword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ message: string; onConfirm: () => void } | null>(null);

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  const toggleSelectBatch = (ids: string[]) =>
    setSelectedIds((prev) => {
      const s = new Set(prev);
      const allSelected = ids.every((id) => s.has(id));
      ids.forEach((id) => allSelected ? s.delete(id) : s.add(id));
      return s;
    });

  const exitSelectMode = () => { setSelectMode(false); setSelectedIds(new Set()); };

  const handleDeleteSelected = () => {
    const count = selectedIds.size;
    if (count === 0) return;
    setDeleteConfirm({
      message: `Delete ${count} file${count !== 1 ? 's' : ''}? This cannot be undone.`,
      onConfirm: () => { selectedIds.forEach((id) => deleteResult(id)); exitSelectMode(); },
    });
  };

  const handleDeleteBatch = (items: MetadataResult[]) => {
    setDeleteConfirm({
      message: `Delete all ${items.length} file${items.length !== 1 ? 's' : ''} in this batch? This cannot be undone.`,
      onConfirm: () => items.forEach((r) => deleteResult(r.id)),
    });
  };

  const applyBulkKeyword = () => {
    const kw = bulkKeyword.trim().toLowerCase();
    if (!kw) return;
    selectedIds.forEach((id) => {
      const r = results.find((x) => x.id === id);
      if (!r) return;
      if (bulkAction === 'add' && !r.keywords.includes(kw)) {
        updateResult(id, { keywords: [...r.keywords, kw] });
      } else if (bulkAction === 'remove') {
        updateResult(id, { keywords: r.keywords.filter((k) => k !== kw) });
      }
    });
    setBulkVisible(false);
    setBulkKeyword('');
    exitSelectMode();
  };
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const allItems = useMemo(() => buildListItems(results, filter, search), [results, filter, search]);
  const listItems = useMemo(
    () => allItems.filter((item) => item.kind === viewMode),
    [allItems, viewMode]
  );

  const singleCount = useMemo(() => allItems.filter((i) => i.kind === 'single').length, [allItems]);
  const batchCount = useMemo(() => allItems.filter((i) => i.kind === 'batch').length, [allItems]);

  const stats = useMemo(() => ({
    total: results.length,
    keywords: results.reduce((a, r) => a + r.keywords.length, 0),
    avgScore: results.filter((r) => r.score > 0).reduce((a, r, _, arr) => a + r.score / arr.length, 0),
  }), [results]);

  // Collect all visible results for export
  const visibleResults = useMemo(() =>
    listItems.flatMap((item) => item.kind === 'single' ? [item.result] : item.items),
    [listItems]
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{selectMode ? `${selectedIds.size} selected` : 'History'}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {selectMode ? (
            <TouchableOpacity style={styles.exportBtn} activeOpacity={0.8} onPress={exitSelectMode}>
              <Text style={styles.exportBtnText}>Done</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity style={styles.exportBtn} activeOpacity={0.8} onPress={() => setSelectMode(true)}>
                <Text style={styles.exportBtnText}>Select</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.exportBtn} activeOpacity={0.8} onPress={() => downloadExport(visibleResults)}>
                <Text style={styles.exportBtnText}>Export</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.exportBtn, styles.exportBtnZip]} activeOpacity={0.8} onPress={() => downloadZipExport(visibleResults)}>
                <Text style={[styles.exportBtnText, styles.exportBtnZipText]}>ZIP ↓</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{stats.total}</Text>
          <Text style={styles.statLabel}>Files</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{stats.keywords.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Keywords</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{Math.round(stats.avgScore)}%</Text>
          <Text style={styles.statLabel}>Avg score</Text>
        </View>
      </View>

      {/* Mode toggle */}
      <View style={styles.modeToggle}>
        <TouchableOpacity
          style={[styles.modeBtn, viewMode === 'single' && styles.modeBtnActive]}
          onPress={() => setViewMode('single')}
          activeOpacity={0.8}
        >
          <Text style={[styles.modeBtnIcon, viewMode === 'single' && styles.modeBtnIconActive]}>◉</Text>
          <View>
            <Text style={[styles.modeBtnLabel, viewMode === 'single' && styles.modeBtnLabelActive]}>Single</Text>
            <Text style={styles.modeBtnSub}>{singleCount} file{singleCount !== 1 ? 's' : ''}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.modeDivider} />

        <TouchableOpacity
          style={[styles.modeBtn, viewMode === 'batch' && styles.modeBtnActive]}
          onPress={() => setViewMode('batch')}
          activeOpacity={0.8}
        >
          <Text style={[styles.modeBtnIcon, viewMode === 'batch' && styles.modeBtnIconActive]}>⊞</Text>
          <View>
            <Text style={[styles.modeBtnLabel, viewMode === 'batch' && styles.modeBtnLabelActive]}>Batch</Text>
            <Text style={styles.modeBtnSub}>{batchCount} session{batchCount !== 1 ? 's' : ''}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search files, keywords, category…"
          placeholderTextColor={colors.textTertiary}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {/* Filters */}
      <View style={styles.filterRow}>
        {(['all', 'photo', 'video', 'vector', 'png'] as Filter[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, filter === f && styles.filterChipActive]}
            onPress={() => setFilter(f)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, filter === f && styles.filterChipTextActive]}>
              {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* List */}
      <FlatList
        data={listItems}
        keyExtractor={(item) => item.kind === 'single' ? item.result.id : `batch-${item.batchId}`}
        renderItem={({ item }) =>
          item.kind === 'single'
            ? <ResultCard
                item={item.result}
                styles={styles}
                selectMode={selectMode}
                isSelected={selectedIds.has(item.result.id)}
                onToggle={() => toggleSelect(item.result.id)}
                onDelete={() => setDeleteConfirm({
                  message: `Delete "${item.result.file.name}"? This cannot be undone.`,
                  onConfirm: () => deleteResult(item.result.id),
                })}
              />
            : <BatchGroupCard
                batchId={item.batchId}
                items={item.items}
                onExport={() => downloadExport(item.items, `batch-${item.batchId.slice(0, 8)}`)}
                onDelete={() => handleDeleteBatch(item.items)}
                styles={styles}
                selectMode={selectMode}
                selectedIds={selectedIds}
                onToggleBatch={toggleSelectBatch}
              />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>{search || filter !== 'all' ? '⌕' : '✦'}</Text>
            <Text style={styles.emptyText}>
              {search || filter !== 'all' ? 'No results found' : 'No history yet'}
            </Text>
            <Text style={styles.emptySubtext}>
              {search || filter !== 'all'
                ? 'Try a different search term or filter'
                : 'Generate metadata for your first file to see it here'}
            </Text>
            {!search && filter === 'all' && (
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => router.push('/(tabs)')}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyBtnText}>✦ Generate metadata</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
      {/* Floating bulk action bar */}
      {selectMode && selectedIds.size > 0 && (
        <View style={styles.selectionBar}>
          <Text style={styles.selectionCount}>{selectedIds.size} file{selectedIds.size !== 1 ? 's' : ''}</Text>
          <TouchableOpacity style={styles.selectionAction} onPress={() => { setBulkAction('add'); setBulkVisible(true); }} activeOpacity={0.8}>
            <Text style={styles.selectionActionText}>+ Keyword</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.selectionAction, styles.selectionActionRemove]} onPress={() => { setBulkAction('remove'); setBulkVisible(true); }} activeOpacity={0.8}>
            <Text style={[styles.selectionActionText, { color: '#ff6b6b' }]}>− Keyword</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.selectionAction, styles.selectionActionDelete]} onPress={handleDeleteSelected} activeOpacity={0.8}>
            <Text style={[styles.selectionActionText, { color: '#ff6b6b' }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Delete confirm modal */}
      <Modal visible={!!deleteConfirm} transparent animationType="fade" onRequestClose={() => setDeleteConfirm(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setDeleteConfirm(null)} />
        <View style={styles.deleteSheet}>
          <Text style={styles.modalTitle}>Confirm delete</Text>
          <Text style={styles.modalSubtitle}>{deleteConfirm?.message}</Text>
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setDeleteConfirm(null)} activeOpacity={0.8}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteConfirmBtn}
              onPress={() => { deleteConfirm?.onConfirm(); setDeleteConfirm(null); }}
              activeOpacity={0.85}
            >
              <Text style={styles.deleteConfirmText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Bulk keyword modal */}
      <Modal visible={bulkVisible} transparent animationType="slide" onRequestClose={() => setBulkVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setBulkVisible(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>
            {bulkAction === 'add' ? 'Add keyword' : 'Remove keyword'}
          </Text>
          <Text style={styles.modalSubtitle}>
            {bulkAction === 'add'
              ? `Will be added to ${selectedIds.size} file${selectedIds.size !== 1 ? 's' : ''}`
              : `Will be removed from ${selectedIds.size} file${selectedIds.size !== 1 ? 's' : ''} (skips files that don't have it)`}
          </Text>
          <TextInput
            style={styles.modalInput}
            value={bulkKeyword}
            onChangeText={setBulkKeyword}
            placeholder="e.g. stock photo"
            placeholderTextColor={styles.modalSubtitle.color as string}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onSubmitEditing={applyBulkKeyword}
            returnKeyType="done"
          />
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setBulkVisible(false)} activeOpacity={0.8}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalConfirmBtn, !bulkKeyword.trim() && { opacity: 0.4 }]}
              onPress={applyBulkKeyword}
              activeOpacity={0.85}
              disabled={!bulkKeyword.trim()}
            >
              <Text style={styles.modalConfirmText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
    title: { fontSize: 28, fontFamily: Typography.displayItalic, color: c.textPrimary },
    exportBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surface },
    exportBtnZip: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    exportBtnZipText: { color: c.violetLight },
    exportBtnText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textSecondary },

    statsRow: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 16, backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 16 },
    statItem: { flex: 1, alignItems: 'center', gap: 2 },
    statNum: { fontSize: 22, fontFamily: Typography.display, color: c.textPrimary },
    statLabel: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    statDivider: { width: 0.5, backgroundColor: c.border, marginVertical: 4 },

    searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 10, height: 42, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: 12 },
    searchIcon: { fontSize: 18, color: c.textTertiary },
    searchInput: { flex: 1, fontSize: 13, fontFamily: Typography.body, color: c.textPrimary },

    filterRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, marginBottom: 12 },
    filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border },
    filterChipActive: { backgroundColor: c.violetBg, borderColor: c.violetDim },
    filterChipText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    filterChipTextActive: { color: c.violetLight },

    // Mode toggle (same as generate page)
    modeToggle: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, marginHorizontal: 20, marginBottom: 16, overflow: 'hidden' },
    modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
    modeBtnActive: { backgroundColor: c.violetBg },
    modeBtnIcon: { fontSize: 20, color: c.textTertiary },
    modeBtnIconActive: { color: c.violet },
    modeBtnLabel: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textTertiary },
    modeBtnLabelActive: { color: c.violetLight },
    modeBtnSub: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary, marginTop: 1 },
    modeDivider: { width: 0.5, backgroundColor: c.border },

    listContent: { paddingHorizontal: 20, paddingBottom: 40 },
    separator: { height: 8 },

    // Single result card
    card: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 12, flexDirection: 'row', gap: 12, alignItems: 'center' },
    cardLeft: {},
    thumbBox: { borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
    thumbImg: { borderRadius: Radius.md },
    thumbEmoji: { fontSize: 18, color: c.textSecondary },
    cardMid: { flex: 1, gap: 4 },
    cardName: { fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    cardKeywords: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    cardSize: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    cardCategory: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    cardRight: { alignItems: 'flex-end', gap: 5 },
    cardDate: { fontSize: 10, fontFamily: Typography.body, color: c.textTertiary },
    cardDeleteBtn: { marginTop: 2, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(255,100,100,0.12)', alignItems: 'center', justifyContent: 'center' },
    cardDeleteBtnText: { fontSize: 10, color: '#ff6b6b', fontFamily: Typography.bodyMedium },

    // Batch group card
    batchCard: { backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, overflow: 'hidden' },
    batchHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10 },
    batchHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    batchHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    batchBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full, backgroundColor: c.violetBg, borderWidth: 0.5, borderColor: c.violetDim },
    batchBadgeText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.violetLight },
    batchExportBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh },
    batchExportBtnText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    batchDeleteBtn: { backgroundColor: 'rgba(255,100,100,0.1)', borderColor: 'rgba(255,100,100,0.3)' },
    batchDeleteBtnText: { fontSize: 10, fontFamily: Typography.bodyMedium, color: '#ff6b6b' },
    batchCount: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    batchSize: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary },
    batchThumbRow: { marginBottom: 8 },
    batchRows: { borderTopWidth: 0.5, borderTopColor: c.border },
    batchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 },
    batchRowBorder: { borderBottomWidth: 0.5, borderBottomColor: c.border },
    batchRowName: { flex: 1, fontSize: 12, fontFamily: Typography.body, color: c.textPrimary, marginRight: 8 },
    batchRowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },

    // Select mode
    cardSelected: { borderColor: c.violetDim, backgroundColor: c.violetBg },
    checkbox: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: c.border, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceHigh },
    checkboxActive: { backgroundColor: c.violet, borderColor: c.violet },
    checkmark: { fontSize: 12, color: '#fff', fontFamily: Typography.bodyMedium },
    selectionBar: { position: 'absolute', bottom: 24, left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surface, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, padding: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 },
    selectionCount: { flex: 1, fontSize: 13, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    selectionAction: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.full, backgroundColor: c.violetBg, borderWidth: 0.5, borderColor: c.violetDim },
    selectionActionRemove: { backgroundColor: 'rgba(255,100,100,0.08)', borderColor: 'rgba(255,100,100,0.25)' },
    selectionActionDelete: { backgroundColor: 'rgba(255,100,100,0.08)', borderColor: 'rgba(255,100,100,0.25)' },
    selectionActionText: { fontSize: 12, fontFamily: Typography.bodyMedium, color: c.violetLight },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
    deleteSheet: { backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36, gap: 14 },
    deleteConfirmBtn: { flex: 2, backgroundColor: '#c0392b', borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center' },
    deleteConfirmText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },
    modalSheet: { backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36, gap: 14 },
    modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: 'center', marginBottom: 4 },
    modalTitle: { fontSize: 17, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    modalSubtitle: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary, marginTop: -8 },
    modalInput: { backgroundColor: c.surfaceHigh, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.border, padding: 12, fontSize: 14, fontFamily: Typography.body, color: c.textPrimary },
    modalActions: { flexDirection: 'row', gap: 10 },
    modalCancelBtn: { flex: 1, borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center', borderWidth: 0.5, borderColor: c.border },
    modalCancelText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    modalConfirmBtn: { flex: 2, backgroundColor: c.violet, borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center' },
    modalConfirmText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },

    empty: { paddingVertical: 60, alignItems: 'center', gap: 10, paddingHorizontal: 32 },
    emptyIcon: { fontSize: 36, color: c.textTertiary, marginBottom: 4 },
    emptyText: { fontSize: 16, fontFamily: Typography.bodyMedium, color: c.textSecondary },
    emptySubtext: { fontSize: 13, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center', lineHeight: 20 },
    emptyBtn: { marginTop: 8, paddingHorizontal: 24, paddingVertical: 12, borderRadius: Radius.full, backgroundColor: c.violet },
    emptyBtnText: { fontSize: 14, fontFamily: Typography.bodyMedium, color: '#fff' },
  });
}
