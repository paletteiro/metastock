import { Platform } from 'react-native';
import { unzipSync } from 'fflate';
import * as FileSystem from 'expo-file-system';
import { MediaFile } from '../store/appStore';

function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const SKIP_PATTERN = /^(__MACOSX|\.|_)/;

function getMediaType(name: string): MediaFile['type'] | null {
  const lower = name.toLowerCase();
  if (/\.(mp4|mov|avi|mkv|webm)$/.test(lower)) return 'video';
  if (/\.(eps|ai)$/.test(lower)) return 'vector';
  if (/\.svg$/.test(lower)) return 'vector';
  if (/\.png$/.test(lower)) return 'png';
  if (/\.(jpe?g|gif|webp|tiff?|bmp)$/.test(lower)) return 'photo';
  return null;
}

function getMimeType(name: string): string {
  const lower = name.toLowerCase();
  if (/\.png$/.test(lower)) return 'image/png';
  if (/\.gif$/.test(lower)) return 'image/gif';
  if (/\.webp$/.test(lower)) return 'image/webp';
  if (/\.svg$/.test(lower)) return 'image/svg+xml';
  if (/\.(eps|ai)$/.test(lower)) return 'application/postscript';
  if (/\.(mp4)$/.test(lower)) return 'video/mp4';
  if (/\.(mov)$/.test(lower)) return 'video/quicktime';
  return 'image/jpeg';
}

// Efficiently convert Uint8Array → base64 (chunked to avoid call-stack overflow)
function uint8ToBase64(arr: Uint8Array): string {
  const CHUNK = 8192;
  let binary = '';
  for (let i = 0; i < arr.length; i += CHUNK) {
    binary += String.fromCharCode(...arr.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export async function extractZip(
  zipUri: string,
  onProgress?: (pct: number) => void
): Promise<MediaFile[]> {
  // ── 1. Read the zip into a Uint8Array ────────────────────────
  let buffer: Uint8Array;

  if (Platform.OS === 'web') {
    const res = await fetch(zipUri);
    const ab = await res.arrayBuffer();
    buffer = new Uint8Array(ab);
  } else {
    const b64 = await FileSystem.readAsStringAsync(zipUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const binary = atob(b64);
    buffer = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) buffer[i] = binary.charCodeAt(i);
  }

  // ── 2. Unzip ─────────────────────────────────────────────────
  const unzipped = unzipSync(buffer);

  // ── 3. Filter to media files only ────────────────────────────
  const entries = Object.entries(unzipped).filter(([path]) => {
    const base = path.split('/').pop() ?? '';
    if (!base || SKIP_PATTERN.test(base)) return false;
    // skip directories (empty data)
    if (unzipped[path].length === 0) return false;
    return getMediaType(path) !== null;
  });

  if (entries.length === 0) return [];

  const files: MediaFile[] = [];

  if (Platform.OS === 'web') {
    // Web: create Blob URLs
    for (let i = 0; i < entries.length; i++) {
      const [path, data] = entries[i];
      const baseName = path.split('/').pop() ?? path;
      const type = getMediaType(path)!;
      const mime = getMimeType(path);
      const blob = new Blob([data], { type: mime });
      const uri = URL.createObjectURL(blob);
      files.push({ id: uuid(), uri, name: baseName, size: data.length, type, mimeType: mime });
      onProgress?.(Math.round(((i + 1) / entries.length) * 100));
    }
  } else {
    // Native: write extracted files to cache directory
    const cacheDir = (FileSystem.cacheDirectory ?? '') + 'zip_extract/';
    await FileSystem.makeDirectoryAsync(cacheDir, { intermediates: true }).catch(() => {});

    for (let i = 0; i < entries.length; i++) {
      const [path, data] = entries[i];
      const baseName = path.split('/').pop() ?? path;
      const type = getMediaType(path)!;
      const mime = getMimeType(path);
      const destPath = cacheDir + uuid() + '_' + baseName;
      await FileSystem.writeAsStringAsync(destPath, uint8ToBase64(data), {
        encoding: FileSystem.EncodingType.Base64,
      });
      files.push({ id: uuid(), uri: destPath, name: baseName, size: data.length, type, mimeType: mime });
      onProgress?.(Math.round(((i + 1) / entries.length) * 100));
    }
  }

  return files;
}
