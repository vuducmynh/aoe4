import type { StickyModifierState } from "@/domains/practice";
import type { NormalizedKeyCombo } from "@/domains/rkp";
import {
  MAIN_KEYBOARD_ROWS,
  NAV_CLUSTER_ROWS,
  type ValdemarKeyZone,
} from "./keyboard-layout";

export const EMPTY_STRING_SET: ReadonlySet<string> = Object.freeze(new Set<string>());
export const EMPTY_COMBOS: readonly NormalizedKeyCombo[] = Object.freeze([]);
export const EMPTY_BADGES: Readonly<Record<string, readonly number[]>> = Object.freeze({});

export const ZONE_IDLE_STYLES: Record<ValdemarKeyZone, string> = {
  "left-army":
    "border-sky-500/35 bg-sky-500/[0.09] text-sky-900 dark:text-sky-100",
  "center-tc":
    "border-amber-400/65 bg-amber-500/[0.15] text-amber-900 dark:text-amber-100",
  "right-prod":
    "border-orange-500/35 bg-orange-500/[0.09] text-orange-900 dark:text-orange-100",
  "top-fkeys":
    "border-violet-500/35 bg-violet-500/[0.09] text-violet-900 dark:text-violet-100",
  "left-ctrl":
    "border-emerald-500/35 bg-emerald-500/[0.09] text-emerald-900 dark:text-emerald-100",
  "thumb-utility":
    "border-rose-500/35 bg-rose-500/[0.09] text-rose-900 dark:text-rose-100",
  "grid-core": "border-border bg-surface-secondary text-foreground",
  neutral: "border-border/70 bg-surface/90 text-muted",
};

export interface KeycapStateStyleParams {
  zone?: ValdemarKeyZone;
  showZoneColors: boolean;
  isWrong: boolean;
  isMainTarget: boolean;
  isLatched: boolean;
  isModTarget: boolean;
  isCorrect: boolean;
  isPressed: boolean;
  dimTargetHint: boolean;
  isFreeKey?: boolean;
  isDimmedKey?: boolean;
  isSelectedKey?: boolean;
  idleOverrideClass?: string;
}

/**
 * SSOT keycap visual state resolver shared across TKL Desktop, TKL Fluid,
 * Tactical Touch Pad, and Gaming Mouse buttons.
 *
 * Priority order:
 *   isWrong > active isMainTarget > isLatched > isModTarget > past isCorrect > isPressed > freeKeys > baseZone
 * Keeping active `isMainTarget` above past `isCorrect` ensures repeated keys
 * in multi-step combos (e.g. `5 -> Q -> 5`) visibly highlight as the next target.
 */
export function resolveKeycapStateClasses({
  zone = "neutral",
  showZoneColors,
  isWrong,
  isMainTarget,
  isLatched,
  isModTarget,
  isCorrect,
  isPressed,
  dimTargetHint,
  isFreeKey = false,
  isDimmedKey = false,
  isSelectedKey = false,
  idleOverrideClass,
}: KeycapStateStyleParams): string {
  if (isWrong) {
    return "border-rose-400 bg-rose-500 text-white animate-shake shadow-[0_0_16px_rgba(244,63,94,0.55)] z-10";
  }
  if (isMainTarget) {
    return dimTargetHint
      ? "border-amber-400/55 bg-amber-500/20 text-amber-700 dark:text-amber-200 z-10"
      : "border-amber-300 bg-linear-to-b from-amber-400 to-amber-500 text-slate-950 font-bold aoe-keycap-target z-10";
  }
  if (isLatched) {
    return "border-cyan-400 bg-cyan-500/25 text-cyan-950 dark:text-cyan-50 ring-2 ring-cyan-400/85 shadow-[0_0_14px_rgba(34,211,238,0.45)] z-10";
  }
  if (isModTarget) {
    return dimTargetHint
      ? "border-amber-400/40 bg-amber-500/15 text-amber-700 dark:text-amber-200 z-10"
      : "border-amber-300/90 bg-amber-500/30 text-amber-950 dark:text-amber-100 ring-1 ring-amber-400/70 z-10";
  }
  if (isCorrect) {
    return "border-emerald-400 bg-emerald-500 text-white shadow-[0_0_18px_rgba(16,185,129,0.55)] z-10";
  }
  if (isPressed) {
    return "border-sky-400 bg-sky-500/30 text-foreground ring-1 ring-sky-400/60";
  }
  if (isSelectedKey) {
    return isFreeKey
      ? "border-emerald-400 bg-emerald-500/30 text-emerald-950 dark:text-emerald-50 ring-2 ring-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.4)] font-bold z-10"
      : "border-amber-400/85 bg-amber-500/20 text-foreground ring-2 ring-amber-400/80 font-bold z-10";
  }
  if (isFreeKey) {
    return "border-emerald-400/75 bg-emerald-500/18 text-emerald-700 dark:text-emerald-200";
  }
  if (isDimmedKey) {
    return "border-border/55 bg-surface/55 text-muted/70 opacity-75 hover:opacity-100 hover:border-border";
  }
  if (idleOverrideClass) {
    return idleOverrideClass;
  }
  return showZoneColors
    ? ZONE_IDLE_STYLES[zone]
    : "border-border bg-surface-secondary text-foreground";
}

export interface ExpandedTargetSets {
  mainTarget: Set<string>;
  modTarget: Set<string>;
  doubleTapTarget: Set<string>;
}

export function expandTargetSets(
  targetCombos: readonly NormalizedKeyCombo[] | undefined
): ExpandedTargetSets {
  const mainTarget = new Set<string>();
  const modTarget = new Set<string>();
  const doubleTapTarget = new Set<string>();

  for (const combo of targetCombos ?? []) {
    mainTarget.add(combo.code);
    if (combo.ctrl) modTarget.add("ControlLeft");
    if (combo.shift) modTarget.add("ShiftLeft");
    if (combo.alt) modTarget.add("AltLeft");
    if (combo.doubleTap) doubleTapTarget.add(combo.code);
  }
  return { mainTarget, modTarget, doubleTapTarget };
}

export function isModifierLatched(
  code: string,
  latchedModifiers?: StickyModifierState
): boolean {
  if (!latchedModifiers) return false;
  if (code === "ControlLeft" || code === "ControlRight") {
    return latchedModifiers.ctrl;
  }
  if (code === "ShiftLeft" || code === "ShiftRight") {
    return latchedModifiers.shift;
  }
  if (code === "AltLeft" || code === "AltRight") {
    return latchedModifiers.alt;
  }
  return false;
}

/**
 * SSOT helper building `{ [code]: [1, 3] }` step-number badges from an ordered step code list.
 */
export function buildStepBadges(
  stepCodes: ReadonlyArray<string | null | undefined>
): Record<string, number[]> {
  const badges: Record<string, number[]> = {};
  stepCodes.forEach((code, idx) => {
    if (!code) return;
    if (!badges[code]) badges[code] = [];
    badges[code].push(idx + 1);
  });
  return badges;
}

/**
 * SSOT helper expanding a matched combo (main key + any Ctrl/Shift/Alt modifiers)
 * into a Set of physical key codes for keyboard highlight feedback.
 */
export function expandComboCodes(combo: NormalizedKeyCombo | null | undefined): Set<string> {
  const set = new Set<string>();
  if (!combo) return set;
  set.add(combo.code);
  if (combo.ctrl) set.add("ControlLeft");
  if (combo.shift) set.add("ShiftLeft");
  if (combo.alt) set.add("AltLeft");
  return set;
}

export interface KnownKeyMeta {
  label: string;
  zone: ValdemarKeyZone;
  valdemarHint?: string;
  isMouse?: boolean;
  mouseButton?: number;
}

const knownLookup = new Map<string, KnownKeyMeta>();

for (const row of [...MAIN_KEYBOARD_ROWS, ...NAV_CLUSTER_ROWS]) {
  for (const spec of row) {
    if (!spec.isSpacer && !knownLookup.has(spec.code)) {
      knownLookup.set(spec.code, {
        label: spec.label,
        zone: spec.zone ?? "neutral",
        valdemarHint: spec.valdemarHint,
      });
    }
  }
}

knownLookup.set("MouseX2", {
  label: "M5",
  zone: "left-ctrl",
  valdemarHint: "Do thám",
  isMouse: true,
  mouseButton: 4,
});
knownLookup.set("MouseX1", {
  label: "M4",
  zone: "neutral",
  valdemarHint: "Định tâm",
  isMouse: true,
  mouseButton: 3,
});
knownLookup.set("MouseMiddle", {
  label: "M3",
  zone: "neutral",
  valdemarHint: "Chuột giữa",
  isMouse: true,
  mouseButton: 1,
});

export const KEYBOARD_KEY_LOOKUP: ReadonlyMap<string, KnownKeyMeta> = knownLookup;
