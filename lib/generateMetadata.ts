import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { MediaFile, MetadataResult } from '../store/appStore';
import { useSettingsStore } from '../store/settingsStore';
import { supabase } from './supabase';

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

function buildPrompt(file: MediaFile, keywordCount: string): string {
  return `You are a professional stock media metadata specialist. Generate optimized metadata for this stock asset to maximize its discoverability on Shutterstock, Adobe Stock, and Getty Images.

Filename: ${file.name}
Type: ${file.type}
${file.size > 0 ? `Size: ${(file.size / 1_000_000).toFixed(1)} MB` : ''}

Return ONLY valid JSON (no markdown, no explanation):
{
  "title": "...",
  "description": "...",
  "category": "...",
  "keywords": ["..."],
  "colors": ["#hex"],
  "modelRelease": false,
  "propertyRelease": false,
  "score": 85
}

Rules:
- title: Max 100 chars, descriptive, no brand names
- description: 2-3 sentences, natural language, emphasise commercial use
- category: Exactly one of: ${CATEGORIES.join(', ')}
- keywords: Exactly ${keywordCount} lowercase tags, most searchable first
- colors: 4-6 dominant hex color codes
- modelRelease: true only if recognisable people are clearly visible
- propertyRelease: true only if recognisable private property/buildings visible
- score: 0-100 (90+ excellent, 70-89 good, <70 needs work)`;
}

async function callClaude(
  prompt: string,
  image: { data: string; mediaType: string } | null
): Promise<string> {
  console.log('[generateMetadata] calling edge function...');
  const { data, error } = await supabase.functions.invoke('generate-metadata', {
    body: { prompt, image },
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
  onProgress: (n: number) => void
): Promise<MetadataResult[]> {
  const { keywordCount, selectedPlatforms } = useSettingsStore.getState();
  const results: MetadataResult[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    // Only send image to vision for photo/png with a local URI
    let image: { data: string; mediaType: string } | null = null;
    const isImage = file.type === 'photo' || file.type === 'png';
    const hasLocalUri =
      file.uri && (file.uri.startsWith('blob:') || file.uri.startsWith('file://') || file.uri.startsWith('data:'));

    if (isImage && hasLocalUri) {
      image = await readImageAsBase64(file.uri);
    }

    const prompt = buildPrompt(file, keywordCount);
    const raw = await callClaude(prompt, image);
    const parsed = parseResponse(raw);

    results.push({
      id: uuid(),
      fileId: file.id,
      file,
      title: parsed.title ?? file.name.replace(/\.[^.]+$/, ''),
      description: parsed.description ?? '',
      category: CATEGORIES.includes(parsed.category) ? parsed.category : 'Nature & Landscapes',
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String) : [],
      colors: Array.isArray(parsed.colors) ? parsed.colors.map(String) : [],
      modelRelease: parsed.modelRelease === true,
      propertyRelease: parsed.propertyRelease === true,
      score: typeof parsed.score === 'number' ? Math.min(100, Math.max(0, parsed.score)) : 75,
      platforms: selectedPlatforms,
      createdAt: new Date(),
      status: 'done',
    });

    onProgress(Math.round(((i + 1) / files.length) * 100));
  }

  return results;
}
