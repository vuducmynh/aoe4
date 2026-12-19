"use client";

import type { NormalizedKeyCombo } from "@/domains/rkp";
import { cn } from "@/shared/utils/cn";
import { KEYBOARD_ROWS, ZONE_LEGEND, type KeyboardKeySpec, type ValdemarKeyZone } from "./keyboard-layout";

export interface KeyboardHighlightConfig {
  /** Target combo(s) to illuminate (gold pulsing guide or answer reveal) */
  targetCombos?: NormalizedKeyCombo[];
  /** Currently physically held codes (live depression) */
  pressedCodes?: Set<string>;
  /** Codes that just matched correctly (bright emerald glow) */
  correctCodes?: Set<string>;
  /** Codes that were pressed incorrectly (bright rose shake) */
  wrongCodes?: Set<string>;
  /** Optional ordered combo step badges: code -> step numbers (e.g. [1, 3]) */
  stepBadges?: Record<string, number[]>;
  /** Show subtle Valdemar keyboard-zone tints & micro-hints */
  showZoneColors?: boolean;
  /** Show compact Vietnamese hints under keys (Learn / Review mode) */
  showValdemarHints?: boolean;
  /** Dim target hint (for "Mờ dần" fade hint mode) */
  dimTargetHint?: boolean;
  /** Hide target highlight completely (for "Ẩn hoàn toàn" blind mode before answer) */
  hideTargetHint?: boolean;
  /** Optional click callback for interactive inspection or browser-safe fallback */
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
  /** Optional custom micro-labels overriding default hints (from active .rkp) */
  customHints?: Record<string, string>;
  /** Compact size for tighter arenas */
  compact?: boolean;
}

const ZONE_IDLE_STYLES: Record<ValdemarKeyZone, string> = {
  "left-army":
    "border-sky-500/35 bg-sky-500/[0.08] text-sky-900 dark:text-sky-100",
  "center-tc":
    "border-amber-400/60 bg-amber-500/[0.14] text-amber-900 dark:text-amber-100",
  "right-prod":
    "border-orange-500/35 bg-orange-500/[0.08] text-orange-900 dark:text-orange-100",
  "top-fkeys":
    "border-violet-500/35 bg-violet-500/[0.08] text-violet-900 dark:text-violet-100",
  "left-ctrl":
    "border-emerald-500/35 bg-emerald-500/[0.08] text-emerald-900 dark:text-emerald-100",
  "thumb-utility":
    "border-rose-500/35 bg-rose-500/[0.08] text-rose-900 dark:text-rose-100",
  "grid-core":
    "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)]",
  neutral:
    "border-[var(--border)]/75 bg-[var(--surface)]/90 text-[var(--muted)]",
};

function expandTargetSets(targetCombos: NormalizedKeyCombo[] | undefined) {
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
}: KeyboardHighlightConfig) {
  const { mainTarget, modTarget, doubleTapTarget } = expandTargetSets(
    hideTargetHint ? undefined : targetCombos
  );

  const mouseNeedsHighlight =
    mainTarget.has("MouseX1") ||
    mainTarget.has("MouseX2") ||
    mainTarget.has("MouseMiddle") ||
    Boolean(correctCodes?.has("MouseX1") || correctCodes?.has("MouseX2")) ||
    Boolean(wrongCodes?.has("MouseX1") || wrongCodes?.has("MouseX2")) ||
    Boolean(stepBadges?.MouseX1 || stepBadges?.MouseX2);

  const renderKey = (spec: KeyboardKeySpec) => {
    const isPressed = Boolean(pressedCodes?.has(spec.code));
    const isCorrect = Boolean(correctCodes?.has(spec.code));
    const isWrong = Boolean(wrongCodes?.has(spec.code));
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

    const widthU = spec.width ?? 1;

    return (
      <button
        key={spec.code}
        type="button"
        data-pressed={isPressed ? "true" : "false"}
        onClick={() => onKeyClick?.(spec.code, false)}
        style={{
          flexGrow: widthU,
          flexBasis: 0,
          marginLeft: spec.gapBefore ? `${spec.gapBefore * 1.4}rem` : undefined,
        }}
        title={hint ? `${spec.label} — ${hint}` : spec.label}
        className={cn(
          "aoe-keycap relative flex flex-col items-center justify-center rounded-lg border select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
          compact ? "h-10 px-0.5" : "h-12 sm:h-[3.35rem] px-1",
          stateClasses
        )}
      >
        {/* Top-right combo step badges */}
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

        {/* Double-tap indicator */}
        {isDoubleTap && !isWrong && (
          <span className="absolute -top-1.5 -left-1 rounded-full bg-sky-500 px-1 py-0.5 font-mono text-[9px] font-extrabold leading-none text-white shadow">
            ×2
          </span>
        )}

        {/* Keycap Primary Label */}
        <span
          className={cn(
            "font-mono font-semibold leading-none tracking-tight",
            compact ? "text-[11px]" : "text-xs sm:text-[13px]"
          )}
        >
          {spec.label}
        </span>

        {/* Optional Valdemar Role Hint */}
        {showValdemarHints && hint && (
          <span
            className={cn(
              "mt-0.5 max-w-full truncate px-0.5 text-[8.5px] leading-tight font-medium",
              isMainTarget && !dimTargetHint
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

  return (
    <div className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 sm:p-4 shadow-lg backdrop-blur-md">
      {/* Header Legend Row */}
      {showZoneColors && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {ZONE_LEGEND.map((item) => (
              <span key={item.zone} className="inline-flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", item.dotClass)} />
                <span>{item.labelVi}</span>
              </span>
            ))}
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-300">
            Bố cục 75% Valdemar (Chia đôi tại phím 5)
          </span>
        </div>
      )}

      {/* Main Keyboard + Tactical Mouse Side Module */}
      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-[660px] items-stretch gap-3">
          {/* 75% Mechanical Keyboard Body */}
          <div className="flex flex-1 flex-col gap-1.5 rounded-xl border border-[var(--border)]/80 bg-[var(--background)]/70 p-2.5">
            {KEYBOARD_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex w-full items-center gap-1.5">
                {row.map(renderKey)}
              </div>
            ))}
          </div>

          {/* Tactical Gaming Mouse Module (for Mouse 4 / Mouse 5 / Middle) */}
          <div
            className={cn(
              "flex w-[112px] shrink-0 flex-col items-center justify-between rounded-xl border p-2.5 transition-colors",
              mouseNeedsHighlight
                ? "border-amber-400/70 bg-amber-500/[0.08]"
                : "border-[var(--border)]/80 bg-[var(--background)]/70"
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Chuột Gaming
            </span>

            {/* Stylized Mouse Shell */}
            <div className="relative flex h-44 w-[82px] flex-col rounded-[36px] border-2 border-[var(--border)] bg-[var(--surface-secondary)] p-1.5 shadow-inner">
              {/* Top Left / Scroll / Right buttons */}
              <div className="grid h-14 grid-cols-3 gap-1">
                <div className="rounded-tl-[26px] rounded-bl-sm border border-[var(--border)] bg-[var(--surface)]/80" />
                <button
                  type="button"
                  onClick={() => onKeyClick?.("MouseMiddle", true, 1)}
                  title="Chuột giữa (Kéo camera)"
                  className={cn(
                    "mx-auto my-1 w-3.5 rounded-full border transition-all cursor-pointer",
                    mainTarget.has("MouseMiddle")
                      ? "border-amber-300 bg-amber-400 aoe-keycap-target"
                      : "border-[var(--border)] bg-[var(--surface-tertiary)]"
                  )}
                />
                <div className="rounded-tr-[26px] rounded-br-sm border border-[var(--border)] bg-[var(--surface)]/80" />
              </div>

              {/* Left Side Buttons: Mouse 5 (Top / X2) & Mouse 4 (Bottom / X1) */}
              <div className="mt-3 flex flex-col gap-1.5 -ml-3 w-[68px]">
                <button
                  type="button"
                  onClick={() => onKeyClick?.("MouseX2", true, 4)}
                  title="Mouse 5 (Nút hông trên — Lính do thám)"
                  className={cn(
                    "aoe-keycap relative flex flex-col items-center justify-center rounded-md border px-1.5 py-1.5 font-mono text-[10px] font-bold cursor-pointer",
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

                <button
                  type="button"
                  onClick={() => onKeyClick?.("MouseX1", true, 3)}
                  title="Mouse 4 (Nút hông dưới — Tập trung đơn vị)"
                  className={cn(
                    "aoe-keycap relative flex flex-col items-center justify-center rounded-md border px-1.5 py-1.5 font-mono text-[10px] font-bold cursor-pointer",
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
              </div>
            </div>

            <span className="text-center text-[9.5px] leading-tight text-[var(--muted)]">
              Nhấn trực tiếp nút hông hoặc click
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
