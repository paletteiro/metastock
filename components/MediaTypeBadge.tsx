import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { MediaFile } from '../store/appStore';

// ── MediaTypeBadge ───────────────────────────────────────────
function getTypeConfig(c: ColorPalette) {
  return {
    photo:  { label: 'Photo',  bg: c.violetBg,  text: c.violetLight, border: c.violetDim },
    video:  { label: 'Video',  bg: c.greenBg,   text: c.green,       border: c.greenDim  },
    vector: { label: 'Vector', bg: c.amberBg,   text: c.amber,       border: c.amberDim  },
    png:    { label: 'PNG',    bg: c.amberBg,   text: c.png,         border: c.amberDim  },
  };
}

export function MediaTypeBadge({ type }: { type: 'photo' | 'video' | 'vector' | 'png' }) {
  const { colors } = useTheme();
  const cfg = getTypeConfig(colors)[type] ?? getTypeConfig(colors).photo;
  return (
    <View style={[{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: Radius.full, borderWidth: 0.5, backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <Text style={[{ fontSize: 10, fontFamily: Typography.bodyMedium, color: cfg.text }]}>{cfg.label}</Text>
    </View>
  );
}

// ── ScorePill ────────────────────────────────────────────────
export function ScorePill({ score }: { score: number }) {
  const { colors } = useTheme();
  const color = score >= 85 ? colors.green : score >= 65 ? colors.amber : colors.red;
  const bg    = score >= 85 ? colors.greenBg : score >= 65 ? colors.amberBg : colors.redBg;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full, backgroundColor: bg }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ fontSize: 11, fontFamily: Typography.bodyMedium, color }}>{score}%</Text>
    </View>
  );
}

// ── StatusBadge ───────────────────────────────────────────────
function getStatusConfig(c: ColorPalette) {
  return {
    idle:       { label: 'Idle',       color: c.textTertiary, bg: c.surfaceHigh },
    processing: { label: 'Processing', color: c.amber,        bg: c.amberBg    },
    done:       { label: 'Done',       color: c.green,        bg: c.greenBg    },
    error:      { label: 'Error',      color: c.red,          bg: c.redBg      },
  };
}

export function StatusBadge({ status }: { status: 'idle' | 'processing' | 'done' | 'error' }) {
  const { colors } = useTheme();
  const cfg = getStatusConfig(colors)[status] ?? getStatusConfig(colors).idle;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full, backgroundColor: cfg.bg }}>
      <Text style={{ fontSize: 10, fontFamily: Typography.bodyMedium, color: cfg.color }}>{cfg.label}</Text>
    </View>
  );
}

// ── FileThumb ─────────────────────────────────────────────────
export function FileThumb({ file, onRemove }: { file: MediaFile; onRemove: () => void }) {
  const { colors } = useTheme();
  const [imgError, setImgError] = useState(false);
  const [videoThumb, setVideoThumb] = useState<string | null>(null);
  const typeIcons: Record<string, string> = { photo: '◉', video: '▶', vector: '◈', png: '◻' };

  const isImageType = file.type === 'photo' || file.type === 'png';
  const isVideoType = file.type === 'video';

  useEffect(() => {
    if (!isVideoType || !file.uri) return;
    setVideoThumb(null);
    import('../lib/extractVideoThumb').then(({ extractVideoThumb }) => {
      extractVideoThumb(file.uri).then(setVideoThumb);
    });
  }, [file.uri, isVideoType]);

  const previewUri = isImageType ? file.uri : isVideoType ? videoThumb : null;
  const showPreview = !!previewUri && !imgError;

  return (
    <View style={{ width: 72, marginRight: 10, alignItems: 'center', gap: 5 }}>
      <View style={{ width: 72, height: 72, borderRadius: Radius.md, backgroundColor: colors.surfaceHigh, borderWidth: 0.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {showPreview ? (
          <>
            <Image
              source={{ uri: previewUri! }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="cover"
              onError={() => setImgError(true)}
            />
            {isVideoType && (
              <View style={{ position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 10, color: '#fff' }}>▶</Text>
              </View>
            )}
          </>
        ) : (
          <Text style={{ fontSize: 22, color: colors.textSecondary }}>{typeIcons[file.type] ?? '◉'}</Text>
        )}
        <TouchableOpacity
          style={{ position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' }}
          onPress={onRemove}
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 12, color: '#fff', lineHeight: 16 }}>×</Text>
        </TouchableOpacity>
      </View>
      <Text style={{ fontSize: 10, fontFamily: Typography.body, color: colors.textTertiary, textAlign: 'center' }} numberOfLines={1}>
        {file.name.replace(/\.[^.]+$/, '')}
      </Text>
    </View>
  );
}
