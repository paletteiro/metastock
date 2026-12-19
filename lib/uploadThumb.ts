import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Creates a small JPEG data URI thumbnail from a local URI (web only).
 * Returns null on failure. Result can be stored directly in state/localStorage.
 */
export async function createDataThumb(uri: string, maxPx = 800): Promise<string | null> {
  if (Platform.OS !== 'web') return null;
  try {
    const img: HTMLImageElement = await new Promise((resolve, reject) => {
      const el = (window as any).document.createElement('img');
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = uri;
    });

    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;
    const scale = Math.min(1, maxPx / Math.max(srcW, srcH, 1));
    const targetW = Math.round(srcW * scale) || 1;
    const targetH = Math.round(srcH * scale) || 1;

    // Multi-step downscale: halve repeatedly until close to target, then final step.
    // Prevents the blurriness of a single large-ratio downscale.
    let curW = srcW;
    let curH = srcH;
    let curCanvas = (window as any).document.createElement('canvas');
    curCanvas.width = curW;
    curCanvas.height = curH;
    const initCtx = curCanvas.getContext('2d');
    if (!initCtx) return null;
    initCtx.drawImage(img, 0, 0, curW, curH);

    while (curW > targetW * 2 || curH > targetH * 2) {
      const nextW = Math.max(Math.round(curW / 2), targetW);
      const nextH = Math.max(Math.round(curH / 2), targetH);
      const stepCanvas = (window as any).document.createElement('canvas');
      stepCanvas.width = nextW;
      stepCanvas.height = nextH;
      const stepCtx = stepCanvas.getContext('2d');
      if (!stepCtx) break;
      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = 'high';
      stepCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
      curCanvas = stepCanvas;
      curW = nextW;
      curH = nextH;
    }

    // Final step to exact target size
    const finalCanvas = (window as any).document.createElement('canvas');
    finalCanvas.width = targetW;
    finalCanvas.height = targetH;
    const ctx = finalCanvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(curCanvas, 0, 0, targetW, targetH);

    return finalCanvas.toDataURL('image/jpeg', 0.88);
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
