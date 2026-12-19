/**
 * Vietnamese diacritic-insensitive + English + AOE4 slang fuzzy search engine.
 * Supports:
 * - Unaccented Vietnamese ("nha linh" -> "Nhà lính", "dong la ma" -> "Đông La Mã")
 * - English & AOE4 abbreviations ("tc", "rax", "idle", "proxy", "ram", "treb", "hre", "ctrl+f")
 * - Subsequence & typo-tolerant matching ("barak" -> "Barracks", "tiendon" -> "Tiền đồn")
 */

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9+` ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactText(norm: string): string {
  return norm.replace(/\s+/g, "");
}

function subsequenceScore(query: string, target: string): number {
  if (!query || !target || query.length > target.length) return 0;
  let qi = 0;
  let consecutive = 0;
  let maxConsecutive = 0;
  for (let ti = 0; ti < target.length && qi < query.length; ti++) {
    if (target[ti] === query[qi]) {
      qi++;
      consecutive++;
      if (consecutive > maxConsecutive) maxConsecutive = consecutive;
    } else {
      consecutive = 0;
    }
  }
  if (qi < query.length) return 0;
  // Require reasonable density so short typos don't match unrelated long strings
  const ratio = maxConsecutive / query.length;
  return ratio >= 0.45 ? 18 + ratio * 15 : 0;
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let diffs = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      diffs++;
      if (diffs > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  return diffs + (a.length - i) + (b.length - j) <= 1;
}

export function scoreFuzzyMatch(query: string, fields: Array<string | undefined | null>): number {
  const trimmed = query.trim();
  if (!trimmed) return 1;

  const qNorm = normalizeSearchText(trimmed);
  if (!qNorm) {
    // Pure punctuation query (e.g. ",", "/", "-", ".") — never match everything!
    const rawLower = trimmed.toLowerCase();
    let best = 0;
    for (let idx = 0; idx < fields.length; idx++) {
      const raw = fields[idx];
      if (!raw) continue;
      const lower = raw.toLowerCase();
      const fieldWeight = idx === 0 ? 1.15 : idx === 1 ? 1.05 : 1;
      if (lower === rawLower) {
        best = Math.max(best, 120 * fieldWeight);
      } else if (lower.includes(rawLower)) {
        best = Math.max(best, 80 * fieldWeight);
      }
    }
    return best;
  }

  const qTokens = qNorm.split(" ").filter(Boolean);
  const qCompact = compactText(qNorm);

  let best = 0;

  for (let idx = 0; idx < fields.length; idx++) {
    const raw = fields[idx];
    if (!raw) continue;
    const fNorm = normalizeSearchText(raw);
    if (!fNorm) continue;
    const fCompact = compactText(fNorm);
    const fWords = fNorm.split(" ");

    // Primary fields (first two) get slight priority boost
    const fieldWeight = idx === 0 ? 1.15 : idx === 1 ? 1.05 : 1;

    // 1. Exact equality
    if (fNorm === qNorm || fCompact === qCompact) {
      best = Math.max(best, 120 * fieldWeight);
      continue;
    }
    // 2. Starts with query
    if (fNorm.startsWith(qNorm) || fCompact.startsWith(qCompact)) {
      best = Math.max(best, 95 * fieldWeight);
      continue;
    }
    // 3. Direct substring (spaced or compact, e.g. "tiendon" -> "tien don")
    if (fNorm.includes(qNorm) || (qCompact.length >= 2 && fCompact.includes(qCompact))) {
      best = Math.max(best, 80 * fieldWeight);
      continue;
    }
    // 4. All query tokens match some word (prefix or 1-typo tolerance for tokens >= 4 chars)
    let matchedTokens = 0;
    for (const qt of qTokens) {
      const hit = fWords.some(
        (fw) =>
          fw.startsWith(qt) ||
          fw.includes(qt) ||
          (qt.length >= 4 && editDistanceAtMostOne(qt, fw.slice(0, qt.length + 1)))
      );
      if (hit) matchedTokens++;
    }
    if (matchedTokens === qTokens.length && qTokens.length > 0) {
      best = Math.max(best, 68 * fieldWeight);
      continue;
    }
    // 5. Compact subsequence match (handles "nhalinh", "barak", "ctrlf")
    if (qCompact.length >= 3) {
      const sub = subsequenceScore(qCompact, fCompact);
      if (sub > 0) {
        best = Math.max(best, sub * fieldWeight);
      }
    }
  }

  return best;
}

export function filterAndSortFuzzy<T>(
  items: T[],
  query: string,
  getFields: (item: T) => Array<string | undefined | null>
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return items;
  return items
    .map((item) => ({ item, score: scoreFuzzyMatch(trimmed, getFields(item)) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}
