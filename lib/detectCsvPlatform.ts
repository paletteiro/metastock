/**
 * Detects which stock platform a CSV file belongs to by inspecting its headers.
 * Returns the platform name string, or null if unrecognised.
 */
export function detectCsvPlatform(csvText: string): string | null {
  const firstLine = csvText.split('\n')[0].toLowerCase();
  if (firstLine.includes('releases') && firstLine.includes('title')) return 'Adobe Stock';
  if (firstLine.includes('illustration') && firstLine.includes('mature')) return 'Shutterstock';
  if (firstLine.includes('nudity') && firstLine.includes('editorial')) return 'Depositphotos';
  return null;
}
