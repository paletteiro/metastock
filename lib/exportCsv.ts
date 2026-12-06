import { MetadataResult } from '../store/appStore';

// ── JSON export ──────────────────────────────────────────────
export function generateJSON(rows: MetadataResult[]): string {
  const data = rows.map((r) => ({
    filename: r.file.name,
    title: r.title,
    description: r.description,
    category: r.category,
    keywords: r.keywords,
    colors: r.colors,
    modelRelease: r.modelRelease,
    propertyRelease: r.propertyRelease,
    score: r.score,
    platforms: r.platforms,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  }));
  return JSON.stringify(data, null, 2);
}

// ── XML export ───────────────────────────────────────────────
function xmlEsc(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateXML(rows: MetadataResult[]): string {
  const items = rows.map((r) => {
    const keywords = r.keywords.map((k) => `      <keyword>${xmlEsc(k)}</keyword>`).join('\n');
    const colors = r.colors.map((c) => `      <color>${xmlEsc(c)}</color>`).join('\n');
    const platforms = r.platforms.map((p) => `      <platform>${xmlEsc(p)}</platform>`).join('\n');
    const createdAt = r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt);
    return [
      '  <asset>',
      `    <filename>${xmlEsc(r.file.name)}</filename>`,
      `    <title>${xmlEsc(r.title)}</title>`,
      `    <description>${xmlEsc(r.description)}</description>`,
      `    <category>${xmlEsc(r.category)}</category>`,
      `    <keywords>\n${keywords}\n    </keywords>`,
      `    <colors>\n${colors}\n    </colors>`,
      `    <modelRelease>${r.modelRelease}</modelRelease>`,
      `    <propertyRelease>${r.propertyRelease}</propertyRelease>`,
      `    <score>${r.score}</score>`,
      `    <platforms>\n${platforms}\n    </platforms>`,
      `    <createdAt>${createdAt}</createdAt>`,
      '  </asset>',
    ].join('\n');
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<assets>\n${items}\n</assets>`;
}

// ── Adobe Stock category number mapping ─────────────────────
const ADOBE_CATEGORY_MAP: Record<string, number> = {
  'Animals & Wildlife':      1,
  'Architecture & Buildings': 2,
  'Business & Finance':       3,
  'Education':                4,
  'Food & Drink':             5,
  'Holidays':                 6,
  'Industrial':               7,
  'Interiors':                8,
  'Abstract & Patterns':      9,
  'Nature & Landscapes':     10,
  'Objects':                 11,
  'Parks/Outdoor':           12,
  'People & Portraits':      13,
  'Religion':                14,
  'Science':                 15,
  'Signs/Symbols':           16,
  'Sports & Fitness':        17,
  'Technology':              18,
  'Transportation':          19,
  'Travel & Tourism':        20,
  'Footage & Video':         21,
  'Fashion & Beauty':        22,
};

// ── Shutterstock category mapping ───────────────────────────
const SHUTTERSTOCK_CATEGORY_MAP: Record<string, string> = {
  'Nature & Landscapes':      'nature',
  'Animals & Wildlife':       'animals/wildlife',
  'Architecture & Buildings': 'architecture/buildings',
  'Business & Finance':       'business/finance',
  'People & Portraits':       'people',
  'Food & Drink':             'food/drink',
  'Travel & Tourism':         'travel',
  'Technology':               'technology',
  'Sports & Fitness':         'sports/recreation',
  'Abstract & Patterns':      'backgrounds/textures',
  'Fashion & Beauty':         'beauty/fashion',
  'Footage & Video':          'arts/entertainment',
};

function esc(val: string): string {
  return `"${val.replace(/"/g, '""')}"`;
}

// ── Depositphotos CSV ────────────────────────────────────────
// Format: Filename,description,Keywords,Nudity,Editorial
export function generateDepositphotosCSV(rows: MetadataResult[]): string {
  const header = 'Filename,description,Keywords,Nudity,Editorial';
  const lines = rows.map((r) => [
    r.file.name,
    esc(r.description),
    esc(r.keywords.join(',')),
    'no',
    'no',
  ].join(','));
  return [header, ...lines].join('\n');
}

// ── Dreamstime CSV ───────────────────────────────────────────
// Format: Filename,Title,Description,Keywords (space-separated)
export function generateDreamstimeCSV(rows: MetadataResult[]): string {
  const header = 'Filename,Title,Description,Keywords';
  const lines = rows.map((r) => [
    r.file.name,
    esc(r.title),
    esc(r.description),
    esc(r.keywords.join(' ')),
  ].join(','));
  return [header, ...lines].join('\n');
}

export function generateCSVForPlatform(rows: MetadataResult[], platform: string): string {
  if (platform === 'Adobe Stock') return generateAdobeCSV(rows);
  if (platform === 'Depositphotos') return generateDepositphotosCSV(rows);
  if (platform === 'Dreamstime') return generateDreamstimeCSV(rows);
  return generateShutterstockCSV(rows);
}

export function platformToSlug(platform: string): string {
  return platform.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

// ── Adobe Stock CSV ──────────────────────────────────────────
// Format: Filename,Title,Keywords,Category,Releases
export function generateAdobeCSV(rows: MetadataResult[]): string {
  const header = 'Filename,Title,Keywords,Category,Releases';
  const lines = rows.map((r) => {
    const categoryNum = ADOBE_CATEGORY_MAP[r.category] ?? 9;
    const keywords = r.keywords.join(', ');
    const releases = r.modelRelease ? 'model-release' : '';
    return [
      r.file.name,
      esc(r.title),
      esc(keywords),
      String(categoryNum),
      releases,
    ].join(',');
  });
  return [header, ...lines].join('\n');
}

// ── Shutterstock CSV ─────────────────────────────────────────
// Format: Filename,Description,Keywords,Categories,Editorial,Mature content,illustration
export function generateShutterstockCSV(rows: MetadataResult[]): string {
  const header = 'Filename,Description,Keywords,Categories,Editorial,Mature content,illustration';
  const lines = rows.map((r) => {
    const category = SHUTTERSTOCK_CATEGORY_MAP[r.category] ?? 'nature';
    const keywords = r.keywords.join(',');
    const isIllustration = r.file.type === 'vector' || r.file.type === 'png';
    return [
      r.file.name,
      esc(r.description),
      esc(keywords),
      category,
      'no',
      'no',
      isIllustration ? 'yes' : 'no',
    ].join(',');
  });
  return [header, ...lines].join('\n');
}
