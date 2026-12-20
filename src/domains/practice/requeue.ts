import type { HintLevel } from "./types";

export interface RequeueEntry {
  readonly id: string;
  /** Monotonic turn index at which this item becomes eligible to reappear */
  readonly dueAtTurn: number;
  /** Number of consecutive turns this item has been missed in the current cycle */
  readonly missStreak: number;
  /** Monotonic insertion order for deterministic FIFO tie-breaking */
  readonly enqueuedOrder: number;
}

export interface RequeueState {
  readonly turn: number;
  readonly nextOrder: number;
  readonly entries: readonly RequeueEntry[];
}

export const INITIAL_REQUEUE_MIN_GAP = 3;
export const INITIAL_REQUEUE_MAX_GAP = 4;
export const REPEAT_MISS_MIN_GAP = 2;
export const REPEAT_MISS_MAX_GAP = 3;

export function createEmptyRequeueState(): RequeueState {
  return {
    turn: 0,
    nextOrder: 1,
    entries: [],
  };
}

/**
 * Short-term spaced re-queue activates strictly in Fade (`Mờ`) and Hide (`Ẩn`) hint modes,
 * keeping Show (`Hiện`) completely unintrusive.
 */
export function shouldTriggerRequeue(hintLevel: HintLevel): boolean {
  return hintLevel === "fade" || hintLevel === "hide";
}

function pickGap(min: number, max: number, rng: () => number): number {
  if (max <= min) return min;
  const span = max - min + 1;
  const offset = Math.min(span - 1, Math.max(0, Math.floor(rng() * span)));
  return min + offset;
}

/**
 * Schedules (or tightens) a missed item in the short-term review queue:
 * - First miss: returns after 3–4 intervening items.
 * - Repeat miss on a returned item: tightens to 2–3 intervening items until answered cleanly once.
 * - Small pools auto-clamp the gap to `poolSize - 1` so items never stall or repeat back-to-back.
 */
export function scheduleRequeueMiss(
  state: RequeueState,
  id: string,
  poolSize: number,
  rng: () => number = Math.random
): RequeueState {
  if (!id || poolSize <= 1) return state;

  const existing = state.entries.find((e) => e.id === id);
  const nextMissStreak = existing ? existing.missStreak + 1 : 1;
  const desiredIntervening = existing
    ? pickGap(REPEAT_MISS_MIN_GAP, REPEAT_MISS_MAX_GAP, rng)
    : pickGap(INITIAL_REQUEUE_MIN_GAP, INITIAL_REQUEUE_MAX_GAP, rng);

  const clampedIntervening = Math.max(
    1,
    Math.min(desiredIntervening, poolSize - 1)
  );
  // +1 because moving from current turn `t` to the next item advances to `t + 1` (1st intervening item),
  // so `clampedIntervening` other items appear at `t + 1 .. t + clampedIntervening`,
  // and this item becomes due at `t + clampedIntervening + 1`.
  const dueAtTurn = state.turn + clampedIntervening + 1;

  const nextEntry: RequeueEntry = {
    id,
    dueAtTurn,
    missStreak: nextMissStreak,
    enqueuedOrder: state.nextOrder,
  };

  const remaining = existing
    ? state.entries.filter((e) => e.id !== id)
    : state.entries;

  return {
    turn: state.turn,
    nextOrder: state.nextOrder + 1,
    entries: [...remaining, nextEntry],
  };
}

/**
 * Clears an item from the review queue once answered cleanly (or cleanly skipped without attempting).
 */
export function clearRequeueItem(
  state: RequeueState,
  id: string
): RequeueState {
  if (!id || state.entries.length === 0) return state;
  const filtered = state.entries.filter((e) => e.id !== id);
  if (filtered.length === state.entries.length) return state;
  return {
    ...state,
    entries: filtered,
  };
}

/**
 * Advances the monotonic turn counter by 1 when transitioning to the next practice item.
 */
export function advanceRequeueTurn(state: RequeueState): RequeueState {
  return {
    ...state,
    turn: state.turn + 1,
  };
}

/**
 * Prunes any entries whose IDs are no longer in the active pool and returns the earliest due
 * item (`dueAtTurn <= state.turn` and `id !== lastId`), breaking ties by earliest `dueAtTurn`
 * then FIFO `enqueuedOrder`.
 */
export function selectDueRequeueItem<T extends { id: string }>(params: {
  state: RequeueState;
  pool: readonly T[];
  lastId: string | null;
}): {
  item: T | null;
  nextState: RequeueState;
} {
  const { state, pool, lastId } = params;
  if (state.entries.length === 0 || pool.length === 0) {
    return { item: null, nextState: state };
  }

  const poolById = new Map<string, T>();
  for (const candidate of pool) {
    poolById.set(candidate.id, candidate);
  }

  const validEntries = state.entries.filter((e) => poolById.has(e.id));
  const nextState =
    validEntries.length === state.entries.length
      ? state
      : { ...state, entries: validEntries };

  let best: RequeueEntry | null = null;
  for (const entry of validEntries) {
    if (entry.dueAtTurn > nextState.turn) continue;
    if (pool.length > 1 && entry.id === lastId) continue;
    if (
      !best ||
      entry.dueAtTurn < best.dueAtTurn ||
      (entry.dueAtTurn === best.dueAtTurn &&
        entry.enqueuedOrder < best.enqueuedOrder)
    ) {
      best = entry;
    }
  }

  return {
    item: best ? (poolById.get(best.id) ?? null) : null,
    nextState,
  };
}

/**
 * Returns the set of pending IDs currently waiting in the re-queue so random/adaptive normal picks
 * avoid pulling a missed item prematurely before its 3–4 item interval completes.
 */
export function getPendingRequeueIds(state: RequeueState): ReadonlySet<string> {
  if (state.entries.length === 0) return EMPTY_REQUEUE_ID_SET;
  const set = new Set<string>();
  for (const entry of state.entries) {
    set.add(entry.id);
  }
  return set;
}

const EMPTY_REQUEUE_ID_SET: ReadonlySet<string> = new Set();
