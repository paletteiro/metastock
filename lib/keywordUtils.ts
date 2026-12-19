/**
 * Keyword deduplication utilities.
 * Detects structurally similar keywords (plurals, typos, near-duplicates)
 * and groups them so the user can pick which to keep.
 */

const IRREGULAR_PAIRS: [string, string][] = [
  ['woman', 'women'],
  ['man', 'men'],
  ['child', 'children'],
  ['person', 'people'],
  ['leaf', 'leaves'],
  ['knife', 'knives'],
  ['life', 'lives'],
  ['wolf', 'wolves'],
  ['foot', 'feet'],
  ['tooth', 'teeth'],
  ['mouse', 'mice'],
  ['goose', 'geese'],
  ['ox', 'oxen'],
];

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function areSimilar(a: string, b: string): boolean {
  if (a === b) return true;

  // Irregular plural pairs
  for (const [s, p] of IRREGULAR_PAIRS) {
    if ((a === s && b === p) || (a === p && b === s)) return true;
  }

  // Regular plural/suffix rules
  const shorter = a.length <= b.length ? a : b;
  const longer  = a.length <= b.length ? b : a;
  if (
    longer === shorter + 's' ||
    longer === shorter + 'es' ||
    (shorter.endsWith('y') && longer === shorter.slice(0, -1) + 'ies') ||
    longer === shorter + 'ing' ||
    longer === shorter + 'ed' ||
    longer === shorter + 'er' ||
    longer === shorter + 'est'
  ) return true;

  // Edit distance — only flag if both words are long enough to avoid false positives
  const minLen = Math.min(a.length, b.length);
  if (minLen >= 6 && levenshtein(a, b) <= 1) return true;
  if (minLen >= 8 && levenshtein(a, b) <= 2) return true;

  return false;
}

/** Returns groups of similar keywords (only groups with ≥2 members). */
export function findSimilarGroups(keywords: string[]): string[][] {
  const n = keywords.length;
  const parent = Array.from({ length: n }, (_, i) => i);

  function find(x: number): number {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  }
  function union(x: number, y: number) {
    parent[find(x)] = find(y);
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (areSimilar(keywords[i], keywords[j])) union(i, j);
    }
  }

  const map = new Map<number, string[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!map.has(root)) map.set(root, []);
    map.get(root)!.push(keywords[i]);
  }

  return [...map.values()].filter((g) => g.length >= 2);
}

/**
 * Given a group of similar keywords and their scores,
 * returns the best one to keep (highest score, tie-break = shorter word).
 */
export function bestInGroup(group: string[], scores: Record<string, number>): string {
  return group.reduce((best, kw) => {
    const bs = scores[best] ?? 0;
    const ks = scores[kw] ?? 0;
    if (ks > bs) return kw;
    if (ks === bs && kw.length < best.length) return kw;
    return best;
  });
}
