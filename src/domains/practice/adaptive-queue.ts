import type { CommandMastery } from "./types";

/**
 * Selects the next practice item using lightweight adaptive spaced repetition:
 * - Never picks the exact same item twice in a row (if pool > 1)
 * - Unpracticed items & items with high error rate or slow reaction get higher weight
 */
export function pickNextAdaptiveItem<T extends { id: string }>(params: {
  pool: T[];
  masteryMap: Record<string, CommandMastery>;
  lastId: string | null;
  adaptiveEnabled: boolean;
  /** Optional IDs currently waiting in the short-term spaced re-queue to avoid premature repeats */
  excludeIds?: ReadonlySet<string>;
}): T | null {
  const { pool, masteryMap, lastId, adaptiveEnabled, excludeIds } = params;
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];

  const nonLast = pool.filter((item) => item.id !== lastId);
  const withoutExcluded =
    excludeIds && excludeIds.size > 0
      ? nonLast.filter((item) => !excludeIds.has(item.id))
      : nonLast;
  const candidates = withoutExcluded.length > 0 ? withoutExcluded : nonLast;

  if (!adaptiveEnabled) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  const weights = candidates.map((item) => {
    const m = masteryMap[item.id];
    if (!m || m.attempts === 0) return 3.2; // prioritize unseen keys
    const errorRate = m.wrong / Math.max(1, m.attempts);
    const slowFactor = Math.min(2, m.avgReactionMs / 1800);
    const streakDecay = Math.max(0.4, 1 - m.streak * 0.12);
    return Math.max(0.5, (1 + errorRate * 4.5 + slowFactor) * streakDecay);
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function updateMasteryStats(
  prev: CommandMastery | undefined,
  id: string,
  correct: boolean,
  reactionMs: number
): CommandMastery {
  const clampedMs = Math.max(80, Math.min(20000, Math.round(reactionMs)));
  if (!prev) {
    return {
      id,
      attempts: 1,
      correct: correct ? 1 : 0,
      wrong: correct ? 0 : 1,
      streak: correct ? 1 : 0,
      avgReactionMs: clampedMs,
      bestMs: correct ? clampedMs : undefined,
      lastPracticedAt: new Date().toISOString(),
    };
  }
  const attempts = prev.attempts + 1;
  const avgReactionMs = Math.round(
    (prev.avgReactionMs * prev.attempts + clampedMs) / attempts
  );
  const bestMs = correct
    ? prev.bestMs
      ? Math.min(prev.bestMs, clampedMs)
      : clampedMs
    : prev.bestMs;
  return {
    id,
    attempts,
    correct: prev.correct + (correct ? 1 : 0),
    wrong: prev.wrong + (correct ? 0 : 1),
    streak: correct ? prev.streak + 1 : 0,
    avgReactionMs,
    bestMs,
    lastPracticedAt: new Date().toISOString(),
  };
}
