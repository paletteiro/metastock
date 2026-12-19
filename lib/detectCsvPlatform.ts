/**
 * Detects which stock platform a CSV file belongs to by inspecting its headers.
 * Returns the platform name string, or null if unrecognised.
 */
export function detectCsvPlatform(csvText: string): string | null {
  const firstLine = csvText.split('\n')[0].toLowerCase();
  if (firstLine.includes('releases') && firstLine.includes('title')) return 'Adobe Stock';
  if (firstLine.includes('illustration') && firstLine.includes('mature')) return 'Shutterstock';
  if (firstLine.includes('nudity') && firstLine.includes('editorial')) return 'Depositphotos';
  if (firstLine.includes('dreamstime') || firstLine.includes('image name')) return 'Dreamstime';
  return null;
}

/**
 * Detects platform from filename alone — used for XLS/non-CSV files
 * that can't be parsed as text.
 */
export function detectPlatformFromFilename(filename: string): string | null {
  const lower = filename.toLowerCase();
  if (lower.includes('dreamstime')) return 'Dreamstime';
  if (lower.includes('shutterstock')) return 'Shutterstock';
  if (lower.includes('adobe')) return 'Adobe Stock';
  if (lower.includes('depositphotos')) return 'Depositphotos';
  if (lower.includes('getty')) return 'Getty Images';
  if (lower.includes('pond5')) return 'Pond5';
  if (lower.includes('alamy')) return 'Alamy';
  return null;
}
