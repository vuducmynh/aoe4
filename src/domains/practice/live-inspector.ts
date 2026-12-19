import {
  createComboFromSpec,
  formatCodeForFeedback,
  type NormalizedKeyCombo,
  type ParsedRkpProfile,
} from "@/domains/rkp";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import type { ResolvedComboLesson, ResolvedComboStep } from "@/domains/curriculum";
import { DOUBLE_TAP_WINDOW_MS } from "./matcher";
import type { InputSnapshot } from "./types";

export interface LiveResolvedCommand {
  commandId: string;
  nameVi: string;
  shortVi: string;
  nameEn: string;
  valdemarNoteVi: string;
  icon?: string;
  category: string;
  isSystem: boolean;
  isExcluded: boolean;
  matchedCombo: NormalizedKeyCombo;
  /** True when this match specifically requires double-tap (e.g. 5 x2) */
  isDoubleTapMatch: boolean;
}

export interface LiveComboMatch {
  combo: ResolvedComboLesson;
  matchedStepCount: number;
}

export interface LiveComboPrefixHint {
  combo: ResolvedComboLesson;
  completedSteps: number;
  nextStep: ResolvedComboStep;
}

export interface LiveInputEventEntry {
  /** Monotonic 1-based sequence number (#1, #2, #3...) */
  seq: number;
  timestamp: number;
  deltaMs: number | null;
  snapshot: InputSnapshot;
  keyLabel: string;
  keyTokens: string[];
  isDoubleTap: boolean;
  /** Primary matched command (highest priority catalog match first, then system, then grid) */
  primaryMatch: LiveResolvedCommand | null;
  /** Additional commands sharing the same hotkey in the .rkp (e.g. control group + army select) */
  secondaryMatches: LiveResolvedCommand[];
  /** If this keypress completed one or more Valdemar combos! */
  completedCombos: LiveComboMatch[];
  /** Combos currently in progress (prefix matched) so user sees what can follow */
  nextComboHints: LiveComboPrefixHint[];
}

export interface LiveDoubleTapTracker {
  code: string;
  isMouse: boolean;
  mouseButton?: number;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  timestamp: number;
  lastEntrySeq: number;
}

export interface LiveSequenceStep {
  snapshot: InputSnapshot;
  isDoubleTap: boolean;
  timestamp: number;
}

export interface LiveInspectorEvaluation {
  entry: LiveInputEventEntry;
  nextDoubleTap: LiveDoubleTapTracker | null;
  nextSequence: LiveSequenceStep[];
  coalescedPrevSeq: number | null;
}

const PURE_MODIFIER_CODES = new Set([
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
]);

const DEFAULT_COMBO_WINDOW_MS = 4000;
const MAX_STEP_GAP_MS = 2500;
const MAX_SEQUENCE_STEPS = 8;
const MAX_PREFIX_HINTS = 3;

const COMMAND_CARD_SLOT_RE = /^command_card_row0([1-3])_column0([1-5])$/;
const MODAL_CARD_SLOT_RE = /^modal_card_row\d+_column\d+$/;

interface StandardGridSlotMeta {
  row: 1 | 2 | 3;
  col: 1 | 2 | 3 | 4 | 5;
  rkpCommand: string;
  defaultCode: string;
  rawSpec: string;
  examplesVi: string;
}

const STANDARD_GRID_SLOTS: readonly StandardGridSlotMeta[] = [
  {
    row: 1,
    col: 1,
    rkpCommand: "command_card_row01_column01",
    defaultCode: "KeyQ",
    rawSpec: "Q",
    examplesVi:
      "Menu Xây dựng Đời I / Nhà ở / Dân làng / Lính giáo / Cung thủ / Kỵ sĩ",
  },
  {
    row: 1,
    col: 2,
    rkpCommand: "command_card_row01_column02",
    defaultCode: "KeyW",
    rawSpec: "W",
    examplesVi:
      "Menu Xây dựng Đời II / Nhà xay lương / Lò rèn / Lính do thám / Xe đẩy tay / Nỏ binh",
  },
  {
    row: 1,
    col: 3,
    rkpCommand: "command_card_row01_column03",
    defaultCode: "KeyE",
    rawSpec: "E",
    examplesVi:
      "Menu Xây dựng Đời III / Trại đốn gỗ / Nhà chính thứ 2 / Quân binh / Kỹ thuật công thành",
  },
  {
    row: 1,
    col: 4,
    rkpCommand: "command_card_row01_column04",
    defaultCode: "KeyR",
    rawSpec: "R",
    examplesVi:
      "Menu Xây dựng Đời IV / Trại khai thác / Pháo thủ / Đại học / Kỳ quan",
  },
  {
    row: 1,
    col: 5,
    rkpCommand: "command_card_row01_column05",
    defaultCode: "KeyT",
    rawSpec: "T",
    examplesVi: "Lên đời (Cột mốc) / Đóng gói công trình / Lệnh mở rộng hàng 1",
  },
  {
    row: 2,
    col: 1,
    rkpCommand: "command_card_row02_column01",
    defaultCode: "KeyA",
    rawSpec: "A",
    examplesVi:
      "Di chuyển tấn công (Attack Move) / Trang trại / Giáp cận chiến / Máy phóng lao",
  },
  {
    row: 2,
    col: 2,
    rkpCommand: "command_card_row02_column02",
    defaultCode: "KeyS",
    rawSpec: "S",
    examplesVi:
      "Dừng (Stop) / Trường bắn / Chuồng ngựa / Giáp tầm xa / Máy bắn đá",
  },
  {
    row: 2,
    col: 3,
    rkpCommand: "command_card_row02_column03",
    defaultCode: "KeyD",
    rawSpec: "D",
    examplesVi:
      "Đứng giữ vị trí / Trở lại làm việc / Bến tàu / Học viện quân sự",
  },
  {
    row: 2,
    col: 4,
    rkpCommand: "command_card_row02_column04",
    defaultCode: "KeyF",
    rawSpec: "F",
    examplesVi: "Tìm chỗ trú ẩn / Bỏ trú ẩn / Kỹ năng đặc trưng ô (2,4)",
  },
  {
    row: 2,
    col: 5,
    rkpCommand: "command_card_row02_column05",
    defaultCode: "KeyG",
    rawSpec: "G",
    examplesVi: "Trú ẩn / Rung Chuông thành / Kỹ năng đặc trưng ô (2,5)",
  },
  {
    row: 3,
    col: 1,
    rkpCommand: "command_card_row03_column01",
    defaultCode: "KeyZ",
    rawSpec: "Z",
    examplesVi: "Sửa chữa / Tiền đồn / Thành lũy / Đội hình Hàng ngang",
  },
  {
    row: 3,
    col: 2,
    rkpCommand: "command_card_row03_column02",
    defaultCode: "KeyX",
    rawSpec: "X",
    examplesVi: "Thả tài nguyên / Hàng rào / Đội hình Tản ra (Spread)",
  },
  {
    row: 3,
    col: 3,
    rkpCommand: "command_card_row03_column03",
    defaultCode: "KeyC",
    rawSpec: "C",
    examplesVi: "Cổng gỗ / Tường đá / Đội hình Nêm / Rải quân",
  },
  {
    row: 3,
    col: 4,
    rkpCommand: "command_card_row03_column04",
    defaultCode: "KeyV",
    rawSpec: "V",
    examplesVi: "Tháp tường đá / Đứng giữ vị trí / Đội hình ô (3,4)",
  },
  {
    row: 3,
    col: 5,
    rkpCommand: "command_card_row03_column05",
    defaultCode: "Delete",
    rawSpec: "Delete",
    examplesVi: "Xóa đơn vị hoặc công trình đang chọn (Delete Unit)",
  },
];

const GRID_SLOT_BY_POS = new Map<string, StandardGridSlotMeta>(
  STANDARD_GRID_SLOTS.map((slot) => [`${slot.row}:${slot.col}`, slot])
);

const GRID_SLOT_BY_CODE = new Map<string, StandardGridSlotMeta>(
  STANDARD_GRID_SLOTS.map((slot) => [slot.defaultCode, slot])
);

function matchesInputCombo(
  snapshot: InputSnapshot,
  isDoubleTap: boolean,
  combo: NormalizedKeyCombo
): boolean {
  if (combo.doubleTap !== isDoubleTap) return false;
  if (combo.isMouse !== snapshot.isMouse) return false;
  if (combo.isMouse) {
    const buttonMatches =
      combo.mouseButton !== undefined && snapshot.mouseButton !== undefined
        ? combo.mouseButton === snapshot.mouseButton
        : combo.code === snapshot.code;
    return (
      combo.code === snapshot.code &&
      buttonMatches &&
      combo.ctrl === snapshot.ctrl &&
      combo.shift === snapshot.shift &&
      combo.alt === snapshot.alt
    );
  }
  return (
    combo.code === snapshot.code &&
    combo.ctrl === snapshot.ctrl &&
    combo.shift === snapshot.shift &&
    combo.alt === snapshot.alt
  );
}

function buildGridSlotCommand(
  slot: StandardGridSlotMeta,
  matchedCombo: NormalizedKeyCombo,
  isDoubleTap: boolean
): LiveResolvedCommand {
  const keyTag = matchedCombo.shortLabel;
  return {
    commandId: `grid_slot:${keyTag}`,
    nameVi: `Phím lưới vị trí ${keyTag} — Hàng ${slot.row}, Cột ${slot.col}`,
    shortVi: `Phím Lưới 3×5 (Ô ${keyTag})`,
    nameEn: `Grid Command Card (${slot.row},${slot.col}) — ${keyTag}`,
    valdemarNoteVi: `Kích hoạt ô (${slot.row},${slot.col}) trên thẻ lệnh 3×5 (VD: ${slot.examplesVi}).`,
    category: "grid-card",
    isSystem: false,
    isExcluded: false,
    matchedCombo,
    isDoubleTapMatch: isDoubleTap,
  };
}

interface RankedResolvedCommand {
  tier: number;
  priority: number;
  item: LiveResolvedCommand;
}

/**
 * Resolves a single input snapshot (+ double-tap flag) against the active `.rkp` profile,
 * returning the highest-priority primary match and any additional secondary matches sharing
 * the same hotkey (e.g. Control Group + Army Select).
 */
export function resolveInputAgainstProfile(params: {
  snapshot: InputSnapshot;
  isDoubleTap: boolean;
  profile: ParsedRkpProfile;
  excludedSet: ReadonlySet<string>;
}): {
  primaryMatch: LiveResolvedCommand | null;
  secondaryMatches: LiveResolvedCommand[];
} {
  const { snapshot, isDoubleTap, profile, excludedSet } = params;
  const ranked: RankedResolvedCommand[] = [];
  let matchedGridFromProfile: {
    slot: StandardGridSlotMeta;
    combo: NormalizedKeyCombo;
  } | null = null;

  for (const [cmdId, binding] of Object.entries(profile.commandMap)) {
    if (binding.combos.length === 0) continue;

    const matchedCombo = binding.combos.find((combo) =>
      matchesInputCombo(snapshot, isDoubleTap, combo)
    );
    if (!matchedCombo) continue;

    if (binding.group === "hud_dynamic_modern") {
      const cardMatch = COMMAND_CARD_SLOT_RE.exec(cmdId);
      if (cardMatch) {
        const slot = GRID_SLOT_BY_POS.get(`${cardMatch[1]}:${cardMatch[2]}`);
        if (slot && !matchedGridFromProfile) {
          matchedGridFromProfile = { slot, combo: matchedCombo };
        }
        continue;
      }
      if (MODAL_CARD_SLOT_RE.test(cmdId)) {
        // Redundant HUD modal overlay mirror of command_card_row* / access_secondary_ui_panel
        continue;
      }
    }

    const inCatalog = Boolean(COMMANDS_CATALOG[cmdId]);
    const meta = getCommandMeta(cmdId, binding.group);
    const isSystem = isSystemNoiseCommand(cmdId, binding.group);
    const isExcluded = excludedSet.has(cmdId);

    // Tier ordering:
    // 0: non-excluded COMMANDS_CATALOG entries (by priority asc)
    // 1: excluded COMMANDS_CATALOG entries (by priority asc)
    // 2: non-noise .rkp commands
    // 3: 3x5 Grid command card slot
    // 4: system noise commands
    let tier: number;
    if (inCatalog && !isExcluded) {
      tier = 0;
    } else if (inCatalog) {
      tier = 1;
    } else if (!isSystem) {
      tier = 2;
    } else {
      tier = 4;
    }

    ranked.push({
      tier,
      priority: meta.priority,
      item: {
        commandId: cmdId,
        nameVi: meta.nameVi,
        shortVi: meta.shortVi,
        nameEn: meta.nameEn,
        valdemarNoteVi: meta.valdemarNoteVi,
        ...(meta.icon ? { icon: meta.icon } : {}),
        category: meta.category,
        isSystem,
        isExcluded,
        matchedCombo,
        isDoubleTapMatch: matchedCombo.doubleTap,
      },
    });
  }

  if (matchedGridFromProfile) {
    ranked.push({
      tier: 3,
      priority: 2,
      item: buildGridSlotCommand(
        matchedGridFromProfile.slot,
        matchedGridFromProfile.combo,
        isDoubleTap
      ),
    });
  } else if (
    !isDoubleTap &&
    !snapshot.isMouse &&
    !snapshot.ctrl &&
    !snapshot.shift &&
    !snapshot.alt
  ) {
    // Fallback for minimal custom .rkp profiles that omit `hud_dynamic_modern`
    const standardSlot = GRID_SLOT_BY_CODE.get(snapshot.code);
    if (standardSlot && !(standardSlot.rkpCommand in profile.commandMap)) {
      const syntheticCombo = createComboFromSpec(standardSlot.rawSpec, false);
      ranked.push({
        tier: 3,
        priority: 2,
        item: buildGridSlotCommand(standardSlot, syntheticCombo, false),
      });
    }
  }

  ranked.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.item.isSystem !== b.item.isSystem) {
      return a.item.isSystem ? 1 : -1;
    }
    return a.item.commandId.localeCompare(b.item.commandId);
  });

  if (ranked.length === 0) {
    return { primaryMatch: null, secondaryMatches: [] };
  }

  const [first, ...rest] = ranked;
  return {
    primaryMatch: first.item,
    secondaryMatches: rest.map((r) => r.item),
  };
}

function sequenceStepMatchesComboStep(
  seqStep: LiveSequenceStep,
  comboStep: ResolvedComboStep
): boolean {
  if (comboStep.isUnbound || comboStep.combos.length === 0) return false;
  return comboStep.combos.some((combo) =>
    matchesInputCombo(seqStep.snapshot, seqStep.isDoubleTap, combo)
  );
}

function extractActiveSequenceWindow(
  sequence: readonly LiveSequenceStep[],
  now: number | undefined,
  windowMs: number
): LiveSequenceStep[] {
  if (sequence.length === 0) return [];

  const latest = sequence[sequence.length - 1];
  const refTime = now ?? latest.timestamp;
  if (refTime - latest.timestamp > windowMs) {
    return [];
  }

  const active: LiveSequenceStep[] = [latest];
  for (let i = sequence.length - 2; i >= 0; i--) {
    const step = sequence[i];
    const nextStep = active[active.length - 1];
    const gap = nextStep.timestamp - step.timestamp;
    if (gap < 0 || gap > MAX_STEP_GAP_MS) break;
    if (refTime - step.timestamp > windowMs) break;
    active.push(step);
  }

  active.reverse();
  return active;
}

/**
 * Pure suffix matcher over the trailing keypress sequence to detect completed
 * Valdemar combos and active prefix continuations (up to 3 longest-prefix hints).
 */
export function detectCombosFromSequence(params: {
  sequence: readonly LiveSequenceStep[];
  resolvedCombos: readonly ResolvedComboLesson[];
  now?: number;
  windowMs?: number;
}): {
  completedCombos: LiveComboMatch[];
  nextComboHints: LiveComboPrefixHint[];
} {
  const { sequence, resolvedCombos, now, windowMs = DEFAULT_COMBO_WINDOW_MS } =
    params;

  const recent = extractActiveSequenceWindow(sequence, now, windowMs);
  if (recent.length === 0) {
    return { completedCombos: [], nextComboHints: [] };
  }

  const completedCombos: LiveComboMatch[] = [];
  const completedIds = new Set<string>();

  for (const combo of resolvedCombos) {
    if (combo.hasUnboundStep || combo.steps.length === 0) continue;
    const stepCount = combo.steps.length;
    if (recent.length < stepCount) continue;

    const offset = recent.length - stepCount;
    let allMatched = true;
    for (let i = 0; i < stepCount; i++) {
      if (!sequenceStepMatchesComboStep(recent[offset + i], combo.steps[i])) {
        allMatched = false;
        break;
      }
    }

    if (allMatched) {
      completedCombos.push({ combo, matchedStepCount: stepCount });
      completedIds.add(combo.id);
    }
  }

  completedCombos.sort((a, b) => b.matchedStepCount - a.matchedStepCount);

  const hintCandidates: Array<{
    hint: LiveComboPrefixHint;
    ratio: number;
    order: number;
  }> = [];

  for (let idx = 0; idx < resolvedCombos.length; idx++) {
    const combo = resolvedCombos[idx];
    if (
      combo.hasUnboundStep ||
      combo.steps.length < 2 ||
      completedIds.has(combo.id)
    ) {
      continue;
    }

    const maxPrefixLen = Math.min(recent.length, combo.steps.length - 1);
    for (let k = maxPrefixLen; k >= 1; k--) {
      const offset = recent.length - k;
      let prefixMatches = true;
      for (let i = 0; i < k; i++) {
        if (!sequenceStepMatchesComboStep(recent[offset + i], combo.steps[i])) {
          prefixMatches = false;
          break;
        }
      }

      if (prefixMatches) {
        hintCandidates.push({
          hint: {
            combo,
            completedSteps: k,
            nextStep: combo.steps[k],
          },
          ratio: k / combo.steps.length,
          order: idx,
        });
        break;
      }
    }
  }

  hintCandidates.sort((a, b) => {
    if (b.hint.completedSteps !== a.hint.completedSteps) {
      return b.hint.completedSteps - a.hint.completedSteps;
    }
    if (b.ratio !== a.ratio) {
      return b.ratio - a.ratio;
    }
    return a.order - b.order;
  });

  return {
    completedCombos,
    nextComboHints: hintCandidates
      .slice(0, MAX_PREFIX_HINTS)
      .map((c) => c.hint),
  };
}

function hasDoubleTapBindingInProfile(
  profile: ParsedRkpProfile,
  snapshot: InputSnapshot
): boolean {
  for (const binding of Object.values(profile.commandMap)) {
    for (const combo of binding.combos) {
      if (combo.doubleTap && matchesInputCombo(snapshot, true, combo)) {
        return true;
      }
    }
  }
  return false;
}

function isSameBaseInput(
  tracker: LiveDoubleTapTracker,
  snapshot: InputSnapshot
): boolean {
  if (tracker.isMouse !== snapshot.isMouse) return false;
  if (tracker.code !== snapshot.code) return false;
  if (tracker.isMouse && tracker.mouseButton !== snapshot.mouseButton) {
    return false;
  }
  return (
    tracker.ctrl === snapshot.ctrl &&
    tracker.shift === snapshot.shift &&
    tracker.alt === snapshot.alt
  );
}

function buildKeyTokensAndLabel(
  snapshot: InputSnapshot,
  isDoubleTap: boolean
): { keyLabel: string; keyTokens: string[] } {
  const mainKeyLabel = formatCodeForFeedback({ code: snapshot.code });
  const keyTokens: string[] = [];
  if (snapshot.ctrl) keyTokens.push("Ctrl");
  if (snapshot.shift) keyTokens.push("Shift");
  if (snapshot.alt) keyTokens.push("Alt");
  keyTokens.push(mainKeyLabel);
  if (isDoubleTap) keyTokens.push("×2");

  const keyLabel = formatCodeForFeedback({
    code: snapshot.code,
    ctrl: snapshot.ctrl,
    shift: snapshot.shift,
    alt: snapshot.alt,
    doubleTap: isDoubleTap,
  });

  return { keyLabel, keyTokens };
}

/**
 * Pure, deterministic Live Hotkey Inspector step evaluator.
 * - Ignores empty/Unidentified codes and standalone modifier holds (returns `null`).
 * - Coalesces valid double-taps within `DOUBLE_TAP_WINDOW_MS` (650ms) when the profile
 *   actually binds a double-tap for that key/modifiers, upgrading the trailing sequence step.
 * - Resolves primary/secondary `.rkp` commands (including 3×5 Grid slot context) and
 *   detects completed Valdemar combos + active prefix hints in a single pure call.
 */
export function evaluateLiveInspectorKey(params: {
  snapshot: InputSnapshot;
  profile: ParsedRkpProfile;
  excludedSet: ReadonlySet<string>;
  resolvedCombos: readonly ResolvedComboLesson[];
  prevDoubleTap: LiveDoubleTapTracker | null;
  prevSequence: readonly LiveSequenceStep[];
  nextSeq: number;
}): LiveInspectorEvaluation | null {
  const {
    snapshot,
    profile,
    excludedSet,
    resolvedCombos,
    prevDoubleTap,
    prevSequence,
    nextSeq,
  } = params;

  if (!snapshot.isMouse && (!snapshot.code || snapshot.code === "Unidentified")) {
    return null;
  }

  if (!snapshot.isMouse && PURE_MODIFIER_CODES.has(snapshot.code)) {
    return null;
  }

  const prevStep =
    prevSequence.length > 0 ? prevSequence[prevSequence.length - 1] : null;
  const deltaMs = prevStep
    ? Math.max(0, Math.round(snapshot.timestamp - prevStep.timestamp))
    : null;

  const canDoubleTap = hasDoubleTapBindingInProfile(profile, snapshot);
  const elapsedFromPrevTap = prevDoubleTap
    ? snapshot.timestamp - prevDoubleTap.timestamp
    : Number.POSITIVE_INFINITY;

  const isSecondTap =
    canDoubleTap &&
    prevDoubleTap !== null &&
    isSameBaseInput(prevDoubleTap, snapshot) &&
    elapsedFromPrevTap >= 0 &&
    elapsedFromPrevTap <= DOUBLE_TAP_WINDOW_MS;

  const isDoubleTap = isSecondTap;
  const coalescedPrevSeq = isSecondTap ? prevDoubleTap.lastEntrySeq : null;

  let nextDoubleTap: LiveDoubleTapTracker | null = null;
  let nextSequence: LiveSequenceStep[];

  if (isSecondTap) {
    const coalescedStep: LiveSequenceStep = {
      snapshot,
      isDoubleTap: true,
      timestamp: snapshot.timestamp,
    };
    const canReplaceLast =
      prevStep !== null &&
      !prevStep.isDoubleTap &&
      prevStep.timestamp === prevDoubleTap.timestamp &&
      prevStep.snapshot.code === snapshot.code &&
      prevStep.snapshot.isMouse === snapshot.isMouse &&
      (!snapshot.isMouse ||
        prevStep.snapshot.mouseButton === snapshot.mouseButton) &&
      prevStep.snapshot.ctrl === snapshot.ctrl &&
      prevStep.snapshot.shift === snapshot.shift &&
      prevStep.snapshot.alt === snapshot.alt;

    nextSequence = canReplaceLast
      ? [...prevSequence.slice(0, -1), coalescedStep]
      : [...prevSequence, coalescedStep];
  } else {
    if (canDoubleTap) {
      nextDoubleTap = {
        code: snapshot.code,
        isMouse: snapshot.isMouse,
        ...(snapshot.mouseButton !== undefined
          ? { mouseButton: snapshot.mouseButton }
          : {}),
        ctrl: snapshot.ctrl,
        shift: snapshot.shift,
        alt: snapshot.alt,
        timestamp: snapshot.timestamp,
        lastEntrySeq: nextSeq,
      };
    }

    nextSequence = [
      ...prevSequence,
      {
        snapshot,
        isDoubleTap: false,
        timestamp: snapshot.timestamp,
      },
    ];
  }

  if (nextSequence.length > MAX_SEQUENCE_STEPS) {
    nextSequence = nextSequence.slice(nextSequence.length - MAX_SEQUENCE_STEPS);
  }

  const { primaryMatch, secondaryMatches } = resolveInputAgainstProfile({
    snapshot,
    isDoubleTap,
    profile,
    excludedSet,
  });

  const { completedCombos, nextComboHints } = detectCombosFromSequence({
    sequence: nextSequence,
    resolvedCombos,
    now: snapshot.timestamp,
  });

  const { keyLabel, keyTokens } = buildKeyTokensAndLabel(snapshot, isDoubleTap);

  const entry: LiveInputEventEntry = {
    seq: nextSeq,
    timestamp: snapshot.timestamp,
    deltaMs,
    snapshot,
    keyLabel,
    keyTokens,
    isDoubleTap,
    primaryMatch,
    secondaryMatches,
    completedCombos,
    nextComboHints,
  };

  return {
    entry,
    nextDoubleTap,
    nextSequence,
    coalescedPrevSeq,
  };
}
