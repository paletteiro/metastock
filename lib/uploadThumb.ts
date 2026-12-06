import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Creates a small JPEG data URI thumbnail from a local URI (web only).
 * Returns null on failure. Result can be stored directly in state/localStorage.
 */
export async function createDataThumb(uri: string, maxPx = 300): Promise<string | null> {
  if (Platform.OS !== 'web') return null;
  try {
    const img: HTMLImageElement = await new Promise((resolve, reject) => {
      const el = (window as any).document.createElement('img');
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = uri;
    });
    const scale = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const w = Math.round(img.naturalWidth * scale) || 1;
    const h = Math.round(img.naturalHeight * scale) || 1;
    const canvas = (window as any).document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.75);
  } catch {
    return null;
  }
}

async function resizeToBlob(uri: string, maxPx = 600): Promise<Blob | null> {
  if (Platform.OS !== 'web') return null;
  try {
    const img: HTMLImageElement = await new Promise((resolve, reject) => {
      const el = (window as any).document.createElement('img');
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = uri;
    });
    const scale = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const w = Math.round(img.naturalWidth * scale) || 1;
    const h = Math.round(img.naturalHeight * scale) || 1;
    const canvas = (window as any).document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return new Promise((resolve) => canvas.toBlob((b: Blob | null) => resolve(b), 'image/jpeg', 0.92));
  } catch {
    return null;
  }
}

/**
 * Uploads a local image URI to Supabase Storage and returns the public URL.
 * On web, resizes to a 600px thumbnail before uploading.
 * Returns null if the upload fails (caller should keep the original URI).
 */
export async function uploadThumb(
  uri: string,
  userId: string,
  resultId: string,
  mimeType: string
): Promise<string | null> {
  try {
    const path = `${userId}/${resultId}.jpg`;

    // On web: resize to 1500px — sharp on any screen, manageable file size
    let blob: Blob | null = await resizeToBlob(uri, 1500);

    // Fallback: fetch the blob directly (native or if resize failed)
    if (!blob) {
      const response = await fetch(uri);
      blob = await response.blob();
    }

    const { error } = await supabase.storage
      .from('media-thumbs')
      .upload(path, blob, { contentType: 'image/jpeg', upsert: true });

    if (error) {
      console.error('[uploadThumb] storage error:', error.message);
      return null;
    }

    const { data } = supabase.storage.from('media-thumbs').getPublicUrl(path);
    return data.publicUrl;
  } catch (err: any) {
    console.error('[uploadThumb] error:', err?.message ?? err);
    return null;
  }
}

/**
 * Deletes a stored thumb for a given result.
 */
export async function deleteThumb(userId: string, resultId: string): Promise<void> {
  await supabase.storage.from('media-thumbs').remove([`${userId}/${resultId}.jpg`]);
}
