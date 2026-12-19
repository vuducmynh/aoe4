"use client";

import type { StickyModifierState } from "@/domains/practice";
import type { NormalizedKeyCombo } from "@/domains/rkp";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { cn } from "@/shared/utils/cn";
import {
  MAIN_KEYBOARD_ROWS,
  NAV_CLUSTER_ROWS,
  ZONE_LEGEND,
  type KeyboardKeySpec,
  type ValdemarKeyZone,
} from "./keyboard-layout";

export interface KeyboardHighlightConfig {
  targetCombos?: NormalizedKeyCombo[];
  pressedCodes?: Set<string>;
  correctCodes?: Set<string>;
  wrongCodes?: Set<string>;
  stepBadges?: Record<string, number[]>;
  showZoneColors?: boolean;
  showValdemarHints?: boolean;
  dimTargetHint?: boolean;
  hideTargetHint?: boolean;
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
  customHints?: Record<string, string>;
  compact?: boolean;
  latchedModifiers?: StickyModifierState;
  surfaceMode?: "tkl-desktop" | "tkl-fluid";
}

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
  "grid-core":
    "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)]",
  neutral:
    "border-[var(--border)]/70 bg-[var(--surface)]/90 text-[var(--muted)]",
};

export function expandTargetSets(
  targetCombos: NormalizedKeyCombo[] | undefined
) {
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

export function InteractiveKeyboard({
  targetCombos,
  pressedCodes,
  correctCodes,
  wrongCodes,
  stepBadges,
  showZoneColors = true,
  showValdemarHints = false,
  dimTargetHint = false,
  hideTargetHint = false,
  onKeyClick,
  customHints,
  compact = false,
  latchedModifiers,
  surfaceMode = "tkl-desktop",
}: KeyboardHighlightConfig) {
  const { mainTarget, modTarget, doubleTapTarget } = expandTargetSets(
    hideTargetHint ? undefined : targetCombos
  );

  const mouseNeedsHighlight =
    mainTarget.has("MouseX1") ||
    mainTarget.has("MouseX2") ||
    mainTarget.has("MouseMiddle") ||
    Boolean(
      correctCodes?.has("MouseX1") ||
        correctCodes?.has("MouseX2") ||
        correctCodes?.has("MouseMiddle")
    ) ||
    Boolean(
      wrongCodes?.has("MouseX1") ||
        wrongCodes?.has("MouseX2") ||
        wrongCodes?.has("MouseMiddle")
    ) ||
    Boolean(stepBadges?.MouseX1 || stepBadges?.MouseX2 || stepBadges?.MouseMiddle);

  const keyHeightClass = compact
    ? "h-8 @[680px]:h-9 @[860px]:h-10 lg:h-10"
    : "h-9 @[680px]:h-10 @[860px]:h-11 lg:h-12";

  const renderKey = (spec: KeyboardKeySpec, isNavKey = false) => {
    const widthU = spec.width ?? 1;

    if (spec.isSpacer) {
      return (
        <div
          key={spec.code}
          aria-hidden
          style={{ flexGrow: widthU, flexBasis: 0 }}
          className={keyHeightClass}
        />
      );
    }

    const isPressed = Boolean(pressedCodes?.has(spec.code));
    const isCorrect = Boolean(correctCodes?.has(spec.code));
    const isWrong = Boolean(wrongCodes?.has(spec.code));
    const isLatched = isModifierLatched(spec.code, latchedModifiers);
    const isMainTarget = mainTarget.has(spec.code);
    const isModTarget = modTarget.has(spec.code);
    const isDoubleTap = doubleTapTarget.has(spec.code);
    const badges = stepBadges?.[spec.code];
    const hint = customHints?.[spec.code] ?? spec.valdemarHint;

    const baseZone = showZoneColors
      ? ZONE_IDLE_STYLES[spec.zone ?? "neutral"]
      : "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)]";

    let stateClasses = baseZone;
    if (isCorrect) {
      stateClasses =
        "border-emerald-400 bg-emerald-500 text-white shadow-[0_0_18px_rgba(16,185,129,0.55)] z-10";
    } else if (isWrong) {
      stateClasses =
        "border-rose-400 bg-rose-500 text-white animate-shake shadow-[0_0_16px_rgba(244,63,94,0.55)] z-10";
    } else if (isLatched) {
      stateClasses =
        "border-cyan-400 bg-cyan-500/25 text-cyan-950 dark:text-cyan-50 ring-2 ring-cyan-400/85 shadow-[0_0_14px_rgba(34,211,238,0.45)] z-10";
    } else if (isMainTarget) {
      stateClasses = dimTargetHint
        ? "border-amber-400/55 bg-amber-500/20 text-amber-700 dark:text-amber-200 z-10"
        : "border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 font-bold aoe-keycap-target z-10";
    } else if (isModTarget) {
      stateClasses = dimTargetHint
        ? "border-amber-400/40 bg-amber-500/15 text-amber-700 dark:text-amber-200 z-10"
        : "border-amber-300/90 bg-amber-500/30 text-amber-950 dark:text-amber-100 ring-1 ring-amber-400/70 z-10";
    } else if (isPressed) {
      stateClasses =
        "border-sky-400 bg-sky-500/30 text-[var(--foreground)] ring-1 ring-sky-400/60";
    }

    return (
      <button
        key={spec.code}
        type="button"
        data-pressed={isPressed ? "true" : "false"}
        aria-pressed={isLatched || undefined}
        onClick={() => onKeyClick?.(spec.code, false)}
        style={{ flexGrow: widthU, flexBasis: 0 }}
        title={hint ? `${spec.label} — ${hint}` : spec.label}
        className={cn(
          "aoe-keycap relative flex min-w-0 flex-col items-center justify-center rounded-md @[680px]:rounded-lg border px-0.5 select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
          keyHeightClass,
          stateClasses
        )}
      >
        {badges && badges.length > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex items-center gap-0.5">
            {badges.map((stepNum) => (
              <span
                key={stepNum}
                className="flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-950 px-1 font-mono text-[9px] font-bold text-amber-300 ring-1 ring-amber-400 shadow"
              >
                {stepNum}
              </span>
            ))}
          </span>
        )}

        {isDoubleTap && !isWrong && (
          <span className="absolute -top-1.5 -left-1 rounded-full bg-sky-500 px-1 py-0.5 font-mono text-[9px] font-extrabold leading-none text-white shadow">
            ×2
          </span>
        )}

        {isLatched && !isWrong && !isCorrect && (
          <span
            className={cn(
              "pointer-events-none absolute -top-1.5 inline-flex items-center gap-0.5 rounded-full bg-cyan-400 px-1 py-0.5 font-mono text-[7px] @[680px]:text-[8px] font-extrabold leading-none text-slate-950 shadow ring-1 ring-cyan-100/80",
              badges && badges.length > 0 ? "-left-1" : "right-0.5"
            )}
          >
            <span className="h-1 w-1 rounded-full bg-slate-950" />
            GIỮ
          </span>
        )}

        <span
          className={cn(
            "max-w-full truncate font-mono font-semibold leading-none tracking-tight",
            isNavKey
              ? "text-[8px] @[680px]:text-[9px] @[860px]:text-[10px] lg:text-[10px]"
              : compact
                ? "text-[9px] @[680px]:text-[10px] @[860px]:text-[11px] lg:text-[11px]"
                : "text-[9px] @[680px]:text-[10px] @[860px]:text-xs lg:text-xs"
          )}
        >
          {spec.label}
        </span>

        {showValdemarHints && hint && (
          <span
            className={cn(
              "hidden @[520px]:block mt-0.5 max-w-full truncate px-0.5 text-[7px] @[680px]:text-[8px] leading-tight font-medium",
              isMainTarget && !dimTargetHint && !isLatched
                ? "text-slate-900/90"
                : isCorrect || isWrong
                  ? "text-white/90"
                  : "opacity-75"
            )}
          >
            {hint}
          </span>
        )}
      </button>
    );
  };

  const renderCompactMouseButton = (
    code: "MouseX2" | "MouseX1" | "MouseMiddle",
    mouseButton: number,
    label: string,
    idleClass: string
  ) => {
    const isCorrect = Boolean(correctCodes?.has(code));
    const isWrong = Boolean(wrongCodes?.has(code));
    const isTarget = mainTarget.has(code);
    const isDoubleTap = doubleTapTarget.has(code);
    const badges = stepBadges?.[code];

    return (
      <button
        key={code}
        type="button"
        onClick={() => onKeyClick?.(code, true, mouseButton)}
        className={cn(
          "aoe-keycap relative min-h-[36px] rounded-lg border px-3 py-1 font-mono text-xs font-bold cursor-pointer",
          isCorrect
            ? "border-emerald-400 bg-emerald-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.5)]"
            : isWrong
              ? "border-rose-400 bg-rose-500 text-white animate-shake"
              : isTarget
                ? dimTargetHint
                  ? "border-amber-400/60 bg-amber-500/20 text-amber-700 dark:text-amber-200"
                  : "border-amber-300 bg-amber-400 text-slate-950 aoe-keycap-target"
                : idleClass
        )}
      >
        {badges && badges.length > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex items-center gap-0.5">
            {badges.map((stepNum) => (
              <span
                key={stepNum}
                className="flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-950 px-1 font-mono text-[9px] font-bold text-amber-300 ring-1 ring-amber-400 shadow"
              >
                {stepNum}
              </span>
            ))}
          </span>
        )}
        {isDoubleTap && !isWrong && (
          <span className="absolute -top-1.5 -left-1 rounded-full bg-sky-500 px-1 py-0.5 font-mono text-[9px] font-extrabold leading-none text-white shadow">
            ×2
          </span>
        )}
        {label}
      </button>
    );
  };

  return (
    <div
      data-surface={surfaceMode}
      className="w-full rounded-2xl border border-[var(--border)]/80 bg-[var(--surface)]/80 p-2.5 sm:p-3.5 backdrop-blur-md"
    >
      {showZoneColors && (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted)]">
          {ZONE_LEGEND.map((item) => (
            <span key={item.zone} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full", item.dotClass)} />
              <span>{item.labelVi}</span>
            </span>
          ))}
        </div>
      )}

      {/* Responsive Fluid TKL Layout (Main 15u + Horizontal 3.1u Nav Block) + Gaming Mouse */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-stretch">
        <div className="@container flex w-full min-w-0 items-stretch gap-1.5 rounded-xl border border-[var(--border)]/70 bg-[var(--background)]/65 p-1.5 sm:gap-2 sm:p-2 lg:flex-1 lg:gap-3 lg:p-2.5">
          {/* Main ANSI Alpha + Function Block (15u) */}
          <div className="flex min-w-0 flex-[15] flex-col gap-1 @[680px]:gap-1.5">
            {MAIN_KEYBOARD_ROWS.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className={cn(
                  "flex w-full items-center gap-0.5 @[680px]:gap-1",
                  rowIdx === 0 && "mb-1 @[680px]:mb-1.5"
                )}
              >
                {row.map((k) => renderKey(k, false))}
              </div>
            ))}
          </div>

          {/* Horizontal 3-Column Navigation & Inverted-T Arrow Cluster (3.1u) */}
          <div className="flex min-w-0 flex-[3.1] flex-col gap-1 @[680px]:gap-1.5">
            {NAV_CLUSTER_ROWS.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className={cn(
                  "flex w-full items-center gap-0.5 @[680px]:gap-1",
                  rowIdx === 0 && "mb-1 @[680px]:mb-1.5"
                )}
              >
                {row.map((k) => renderKey(k, true))}
              </div>
            ))}
          </div>
        </div>

        {/* Sculpted Tactical Gaming Mouse */}
        <div
          className={cn(
            "flex shrink-0 items-center justify-center gap-2 rounded-xl border p-2 transition-colors lg:w-[94px] lg:flex-col",
            mouseNeedsHighlight
              ? "border-amber-400/70 bg-amber-500/[0.08]"
              : "border-[var(--border)]/70 bg-[var(--background)]/65"
          )}
        >
          {/* Desktop sculpted mouse */}
          <div className="hidden lg:flex relative h-44 w-[74px] flex-col rounded-[32px] border-2 border-[var(--border)] bg-[var(--surface-secondary)] p-1.5 shadow-inner">
            <div className="grid h-12 grid-cols-3 gap-1">
              <div className="rounded-tl-[24px] rounded-bl-sm border border-[var(--border)] bg-[var(--surface)]/80" />
              <AppTooltip content="Chuột giữa (Lia góc máy)">
                <button
                  type="button"
                  onClick={() => onKeyClick?.("MouseMiddle", true, 1)}
                  className={cn(
                    "mx-auto my-1 h-8 w-3 rounded-full border transition-all cursor-pointer",
                    mainTarget.has("MouseMiddle")
                      ? "border-amber-300 bg-amber-400 aoe-keycap-target"
                      : "border-[var(--border)] bg-[var(--surface-tertiary)]"
                  )}
                />
              </AppTooltip>
              <div className="rounded-tr-[24px] rounded-br-sm border border-[var(--border)] bg-[var(--surface)]/80" />
            </div>

            <div className="mt-3 -ml-2.5 flex w-[60px] flex-col gap-1.5">
              <AppTooltip content="Mouse 5 (Nút hông trên — Chọn Lính do thám)">
                <button
                  type="button"
                  onClick={() => onKeyClick?.("MouseX2", true, 4)}
                  className={cn(
                    "aoe-keycap flex w-full flex-col items-center justify-center rounded-md border px-1 py-1.5 font-mono text-[10px] font-bold cursor-pointer",
                    correctCodes?.has("MouseX2")
                      ? "border-emerald-400 bg-emerald-500 text-white"
                      : wrongCodes?.has("MouseX2")
                        ? "border-rose-400 bg-rose-500 text-white animate-shake"
                        : mainTarget.has("MouseX2")
                          ? dimTargetHint
                            ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                            : "border-amber-300 bg-amber-400 text-slate-950 aoe-keycap-target"
                          : "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                  )}
                >
                  <span>M5</span>
                  {showValdemarHints && (
                    <span className="text-[8px] font-medium opacity-85">Do thám</span>
                  )}
                </button>
              </AppTooltip>

              <AppTooltip content="Mouse 4 (Nút hông dưới — Định tâm đơn vị)">
                <button
                  type="button"
                  onClick={() => onKeyClick?.("MouseX1", true, 3)}
                  className={cn(
                    "aoe-keycap flex w-full flex-col items-center justify-center rounded-md border px-1 py-1.5 font-mono text-[10px] font-bold cursor-pointer",
                    correctCodes?.has("MouseX1")
                      ? "border-emerald-400 bg-emerald-500 text-white"
                      : wrongCodes?.has("MouseX1")
                        ? "border-rose-400 bg-rose-500 text-white animate-shake"
                        : mainTarget.has("MouseX1")
                          ? dimTargetHint
                            ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                            : "border-amber-300 bg-amber-400 text-slate-950 aoe-keycap-target"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                  )}
                >
                  <span>M4</span>
                  {showValdemarHints && (
                    <span className="text-[8px] font-medium opacity-75">Định tâm</span>
                  )}
                </button>
              </AppTooltip>
            </div>
          </div>

          {/* Mobile / Tablet compact mouse strip */}
          <div className="flex w-full flex-wrap items-center justify-center gap-2 lg:hidden">
            <span className="text-[11px] font-semibold text-[var(--muted)]">Chuột:</span>
            {renderCompactMouseButton(
              "MouseX2",
              4,
              "M5 (Do thám)",
              "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            )}
            {renderCompactMouseButton(
              "MouseX1",
              3,
              "M4",
              "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            )}
            {(mainTarget.has("MouseMiddle") ||
              correctCodes?.has("MouseMiddle") ||
              wrongCodes?.has("MouseMiddle")) &&
              renderCompactMouseButton(
                "MouseMiddle",
                1,
                "M3",
                "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
