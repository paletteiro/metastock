import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { MediaFile, MetadataResult } from '../store/appStore';
import { useSettingsStore } from '../store/settingsStore';
import { supabase } from './supabase';
import { createDataThumb, uploadThumb } from './uploadThumb';
import { extractVideoThumb, extractVideoFrames } from './extractVideoThumb';

const CATEGORIES = [
  'Nature & Landscapes', 'Business & Finance', 'People & Portraits',
  'Food & Drink', 'Architecture & Buildings', 'Travel & Tourism',
  'Technology', 'Animals & Wildlife', 'Sports & Fitness',
  'Footage & Video', 'Abstract & Patterns', 'Fashion & Beauty',
];

function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Read image as base64 — web uses FileReader, native uses expo-file-system
async function readImageAsBase64(
  uri: string
): Promise<{ data: string; mediaType: string } | null> {
  try {
    if (Platform.OS === 'web') {
      const res = await fetch(uri);
      const blob = await res.blob();
      return new Promise((resolve) => {
        const reader = new (window as any).FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          const [header, data] = result.split(',');
          const mediaType = header.match(/:(.*?);/)?.[1] ?? 'image/jpeg';
          resolve({ data, mediaType });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } else {
      const data = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const ext = uri.split('.').pop()?.toLowerCase();
      const mediaType =
        ext === 'png' ? 'image/png'
        : ext === 'webp' ? 'image/webp'
        : ext === 'gif' ? 'image/gif'
        : 'image/jpeg';
      return { data, mediaType };
    }
  } catch {
    return null;
  }
}

function buildPrompt(
  file: MediaFile,
  keywordCount: string,
  autoKeywords: boolean,
  releaseDetect: boolean,
  colorPalette: boolean,
  frameCount = 0,
  customInstruction?: string,
): string {
  const jsonFields = [
    '  "title": "..."',
    '  "description": "..."',
    '  "category": "..."',
    autoKeywords ? `  "keywords": ["word", "word", "two words", "word"]` : '  "keywords": []',
    autoKeywords ? '  "keywordScores": {"keyword": 85}' : '  "keywordScores": {}',
    colorPalette ? '  "colors": ["#hex"]' : '  "colors": []',
    releaseDetect ? '  "modelRelease": false' : null,
    releaseDetect ? '  "propertyRelease": false' : null,
    '  "score": 85',
  ].filter(Boolean).join(',\n');

  const rules = [
    '- title: Max 100 chars, descriptive, no brand names',
    '- description: 2-3 sentences, natural language, emphasise commercial use',
    `- category: Exactly one of: ${CATEGORIES.join(', ')}`,
    autoKeywords ? `- keywords: Exactly ${keywordCount} tags. EACH TAG = 1 SINGLE WORD (e.g. "sunset", "woman", "business"). Only use 2 words when concept requires it (e.g. "golden hour", "aerial view", "close up"). NEVER more than 2 words per tag. Lowercase only. Most searchable first. For microstock Shutterstock/Adobe Stock.` : '- keywords: Return empty array []',
    autoKeywords ? '- keywordScores: Commercial demand score 0-100 for every keyword in the keywords array. 90-100=trending/very high demand, 70-89=good commercial potential, 50-69=moderate, 0-49=niche/low. Base on stock photography market knowledge.' : '- keywordScores: Return empty object {}',
    colorPalette ? '- colors: 4-6 dominant hex color codes' : '- colors: Return empty array []',
    releaseDetect ? '- modelRelease: true only if recognisable people are clearly visible' : null,
    releaseDetect ? '- propertyRelease: true only if recognisable private property/buildings visible' : null,
    '- score: 0-100 (90+ excellent, 70-89 good, <70 needs work)',
  ].filter(Boolean).join('\n');

  const videoContext = file.type === 'video' && frameCount > 0
    ? `${frameCount} frames extracted at spread-out timestamps so you can analyse the full clip content, motion, and subject matter.`
    : file.type === 'video'
    ? 'No frames available — analyse based on filename only.'
    : '';

  return `You are a professional stock media metadata specialist. Generate optimized metadata for this stock asset to maximize its discoverability on Shutterstock, Adobe Stock, and Getty Images.

Filename: ${file.name}
Type: ${file.type}${file.type === 'video' ? ' clip' : ''}
${file.size > 0 ? `Size: ${(file.size / 1_000_000).toFixed(1)} MB` : ''}
${videoContext ? `Frames: ${videoContext}` : ''}
${customInstruction ? `\nAdditional instruction: ${customInstruction}` : ''}
Return ONLY valid JSON (no markdown, no explanation):
{
${jsonFields}
}

Rules:
${rules}`;
}

async function callClaude(
  prompt: string,
  images: { data: string; mediaType: string }[],
  model: 'haiku' | 'sonnet',
  fileType: string,
): Promise<string> {
  console.log('[generateMetadata] calling edge function with model:', model, `images: ${images.length}`);
  const { data, error } = await supabase.functions.invoke('generate-metadata', {
    body: { prompt, images, model, fileType },
  });

  console.log('[generateMetadata] response:', { data, error });

  if (error) throw new Error(`Edge function error: ${error.message}`);
  if (data?.error) throw new Error(`Generation error: ${data.error}`);

  return data.text as string;
}

function parseResponse(raw: string): Record<string, any> {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
  } catch {}
  return {};
}

export async function generateMetadata(
  files: MediaFile[],
  onProgress: (n: number) => void,
  batchId?: string,
  customInstruction?: string,
): Promise<MetadataResult[]> {
  const { keywordCount, selectedPlatforms, plan, autoKeywords, releaseDetect, colorPalette } = useSettingsStore.getState();
  const model: 'haiku' | 'sonnet' = plan === 'pro' ? 'sonnet' : 'haiku';
  const results: MetadataResult[] = [];

  // Fetch user once for storage uploads
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    const isImage = file.type === 'photo' || file.type === 'png';
    const isVideo = file.type === 'video';
    const hasLocalUri =
      file.uri && (file.uri.startsWith('blob:') || file.uri.startsWith('file://') || file.uri.startsWith('data:'));

    let images: { data: string; mediaType: string }[] = [];

    if (isImage && hasLocalUri) {
      // Single image analysis
      const img = await readImageAsBase64(file.uri);
      if (img) images = [img];
    } else if (isVideo && hasLocalUri) {
      // Multi-frame video analysis (native only; web returns [])
      const frameUris = await extractVideoFrames(file.uri);
      const frameImages = await Promise.all(frameUris.map((u) => readImageAsBase64(u)));
      images = frameImages.filter(Boolean) as { data: string; mediaType: string }[];
    }

    const prompt = buildPrompt(file, keywordCount, autoKeywords, releaseDetect, colorPalette, images.length, customInstruction);
    const raw = await callClaude(prompt, images, model, file.type);
    const parsed = parseResponse(raw);

    const resultId = uuid();

    // Persist the preview URI so it survives page reload
    let persistedFile = file;
    if (hasLocalUri) {
      if (isImage) {
        const mediaType = images[0]?.mediaType ?? 'image/jpeg';
        // Try Supabase storage first (logged-in users only)
        const storageUrl = user
          ? await uploadThumb(file.uri, user.id, resultId, mediaType)
          : null;
        if (storageUrl) {
          persistedFile = { ...file, uri: storageUrl };
        } else if (Platform.OS === 'web') {
                    // Fallback: data URI (800px, multi-step sharp) — safe to persist in localStorage
          const dataUri = await createDataThumb(file.uri, 800);
          if (dataUri) persistedFile = { ...file, uri: dataUri };
        }
      } else if (file.type === 'video') {
        const thumbUri = await extractVideoThumb(file.uri);
        if (thumbUri) {
          const storageUrl = user
            ? await uploadThumb(thumbUri, user.id, resultId, 'image/jpeg')
            : null;
          if (storageUrl) {
            persistedFile = { ...file, uri: storageUrl };
          } else if (Platform.OS === 'web') {
            const dataUri = await createDataThumb(thumbUri, 800);
            if (dataUri) persistedFile = { ...file, uri: dataUri };
          }
        }
      }
    }

    results.push({
      id: resultId,
      fileId: file.id,
      file: persistedFile,
      title: parsed.title ?? file.name.replace(/\.[^.]+$/, ''),
      description: parsed.description ?? '',
      category: CATEGORIES.includes(parsed.category) ? parsed.category : 'Nature & Landscapes',
      keywords: autoKeywords && Array.isArray(parsed.keywords) ? parsed.keywords.map((k) => String(k).toLowerCase().trim()) : [],
      keywordScores: autoKeywords && parsed.keywordScores && typeof parsed.keywordScores === 'object' ? parsed.keywordScores : {},
      colors: colorPalette && Array.isArray(parsed.colors) ? parsed.colors.map(String) : [],
      modelRelease: releaseDetect ? parsed.modelRelease === true : false,
      propertyRelease: releaseDetect ? parsed.propertyRelease === true : false,
      score: typeof parsed.score === 'number' ? Math.min(100, Math.max(0, parsed.score)) : 75,
      platforms: selectedPlatforms,
      createdAt: new Date(),
      status: 'done',
      batchId,
    });

    onProgress(Math.round(((i + 1) / files.length) * 100));
  }

  return results;
}

export async function generateTitleVariations(
  file: MediaFile,
  currentTitle: string,
  description: string,
  keywords: string[],
): Promise<string[]> {
  const { plan } = useSettingsStore.getState();
  const model: 'haiku' | 'sonnet' = plan === 'pro' ? 'sonnet' : 'haiku';

  const prompt = `Generate 3 alternative titles for a stock media asset.

Filename: ${file.name}
Current title: "${currentTitle}"
Description: "${description}"
Top keywords: ${keywords.slice(0, 10).join(', ')}

Return ONLY valid JSON (no markdown): {"variations": ["title1", "title2", "title3"]}
Rules:
- Each title max 100 chars, no brand names
- Each variation should have a different angle or emphasis
- Optimize for stock media discoverability on Shutterstock and Adobe Stock
- Do not repeat the current title`;

  const raw = await callClaude(prompt, [], model);
  const parsed = parseResponse(raw);
  if (Array.isArray(parsed.variations)) return parsed.variations.map(String).slice(0, 3);
  return [];
}
