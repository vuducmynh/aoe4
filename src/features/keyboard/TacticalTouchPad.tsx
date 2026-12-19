"use client";

import { useMemo } from "react";
import type { StickyModifierState } from "@/domains/practice";
import { formatCodeForFeedback } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { cn } from "@/shared/utils/cn";
import {
  MAIN_KEYBOARD_ROWS,
  NAV_CLUSTER_ROWS,
  type ValdemarKeyZone,
} from "./keyboard-layout";
import {
  expandTargetSets,
  isModifierLatched,
  ZONE_IDLE_STYLES,
  type KeyboardHighlightConfig,
} from "./InteractiveKeyboard";

interface TacticalKeySpec {
  code: string;
  label: string;
  zone: ValdemarKeyZone;
  valdemarHint?: string;
  isMouse?: boolean;
  mouseButton?: number;
}

const TACTICAL_BASE_ROWS: TacticalKeySpec[][] = [
  // Row 1: Sticky Modifier & Quick Mouse/Space bar (6 cols)
  [
    { code: "ControlLeft", label: "Ctrl", zone: "left-ctrl" },
    { code: "ShiftLeft", label: "Shift", zone: "left-ctrl" },
    { code: "AltLeft", label: "Alt", zone: "neutral" },
    {
      code: "MouseX2",
      label: "M5",
      zone: "left-ctrl",
      valdemarHint: "Do thám",
      isMouse: true,
      mouseButton: 4,
    },
    {
      code: "MouseX1",
      label: "M4",
      zone: "neutral",
      valdemarHint: "Định tâm",
      isMouse: true,
      mouseButton: 3,
    },
    {
      code: "Space",
      label: "Space",
      zone: "thumb-utility",
      valdemarHint: "Báo động",
    },
  ],
  // Row 2: Macro F-keys (6 cols)
  [
    { code: "F1", label: "F1", zone: "top-fkeys", valdemarHint: "Nhà quân" },
    { code: "F2", label: "F2", zone: "top-fkeys", valdemarHint: "Kinh tế" },
    { code: "F3", label: "F3", zone: "top-fkeys", valdemarHint: "Công nghệ" },
    { code: "F4", label: "F4", zone: "top-fkeys", valdemarHint: "Cột mốc" },
    { code: "F5", label: "F5", zone: "top-fkeys", valdemarHint: "Tu viện" },
    { code: "F6", label: "F6", zone: "top-fkeys", valdemarHint: "Thành lũy" },
  ],
  // Row 3: Left Army & Center TC (6 cols)
  [
    { code: "Backquote", label: "`", zone: "left-ctrl", valdemarHint: "Dân rỗi" },
    { code: "Digit1", label: "1", zone: "left-army", valdemarHint: "Cận chiến" },
    { code: "Digit2", label: "2", zone: "left-army", valdemarHint: "Tầm xa" },
    { code: "Digit3", label: "3", zone: "left-army", valdemarHint: "Công thành" },
    { code: "Digit4", label: "4", zone: "left-army", valdemarHint: "Kỵ binh" },
    { code: "Digit5", label: "5", zone: "center-tc", valdemarHint: "Nhà chính" },
  ],
  // Row 4: Production & Eco Return (6 cols)
  [
    { code: "Digit6", label: "6", zone: "right-prod", valdemarHint: "Nhà lính" },
    { code: "Digit7", label: "7", zone: "right-prod", valdemarHint: "Trường bắn" },
    { code: "Digit8", label: "8", zone: "right-prod", valdemarHint: "Chuồng ngựa" },
    { code: "Digit9", label: "9", zone: "right-prod", valdemarHint: "Xưởng CT" },
    { code: "Digit0", label: "0", zone: "right-prod", valdemarHint: "Chợ" },
    { code: "PageDown", label: "PgDn", zone: "thumb-utility", valdemarHint: "Trả dân" },
  ],
  // Row 5: Grid & Utility top (6 cols)
  [
    { code: "Tab", label: "Tab", zone: "left-ctrl", valdemarHint: "Đổi tab" },
    { code: "KeyQ", label: "Q", zone: "grid-core", valdemarHint: "^Hải quân" },
    { code: "KeyW", label: "W", zone: "grid-core", valdemarHint: "^Dân gỗ" },
    { code: "KeyE", label: "E", zone: "grid-core" },
    { code: "KeyR", label: "R", zone: "grid-core" },
    { code: "CapsLock", label: "Caps", zone: "left-ctrl", valdemarHint: "Thầy tu" },
  ],
  // Row 6: Grid & Ctrl row (6 cols)
  [
    { code: "KeyA", label: "A", zone: "grid-core", valdemarHint: "^Toàn quân" },
    { code: "KeyS", label: "S", zone: "grid-core", valdemarHint: "^Dân đá" },
    { code: "KeyD", label: "D", zone: "grid-core" },
    { code: "KeyF", label: "F", zone: "grid-core", valdemarHint: "^Dân thực" },
    { code: "KeyG", label: "G", zone: "grid-core", valdemarHint: "^Dân vàng" },
    { code: "KeyZ", label: "Z", zone: "grid-core", valdemarHint: "^Quân rỗi" },
  ],
  // Row 7: Bottom Grid & Thumb (6 cols)
  [
    { code: "KeyX", label: "X", zone: "grid-core" },
    { code: "KeyC", label: "C", zone: "grid-core" },
    { code: "KeyV", label: "V", zone: "grid-core" },
    { code: "KeyB", label: "B", zone: "thumb-utility", valdemarHint: "Hủy 1" },
    { code: "KeyN", label: "N", zone: "thumb-utility", valdemarHint: "Hủy hết" },
    { code: "KeyM", label: "M", zone: "thumb-utility", valdemarHint: "Minimap" },
  ],
];

const BASE_TACTICAL_CODES = new Set<string>(
  TACTICAL_BASE_ROWS.flatMap((row) => row.map((k) => k.code))
);

const DUPLICATE_MODIFIER_CODES = new Set<string>([
  "ControlRight",
  "ShiftRight",
  "AltRight",
]);

const KNOWN_KEY_LOOKUP = new Map<
  string,
  { label: string; zone: ValdemarKeyZone; valdemarHint?: string }
>();

for (const row of [...MAIN_KEYBOARD_ROWS, ...NAV_CLUSTER_ROWS]) {
  for (const spec of row) {
    if (!spec.isSpacer && !KNOWN_KEY_LOOKUP.has(spec.code)) {
      KNOWN_KEY_LOOKUP.set(spec.code, {
        label: spec.label,
        zone: spec.zone ?? "neutral",
        valdemarHint: spec.valdemarHint,
      });
    }
  }
}
KNOWN_KEY_LOOKUP.set("MouseMiddle", {
  label: "M3",
  zone: "neutral",
  valdemarHint: "Chuột giữa",
});

const COMPACT_ZONE_LEGEND: Array<{ label: string; dotClass: string }> = [
  { label: "1–4 Quân", dotClass: "bg-sky-400" },
  { label: "5 TC", dotClass: "bg-amber-400" },
  { label: "6–0 Nhà", dotClass: "bg-orange-400" },
  { label: "F1–F6", dotClass: "bg-violet-400" },
  { label: "Ctrl", dotClass: "bg-emerald-400" },
];

export type TacticalTouchPadProps = KeyboardHighlightConfig & {
  latchedModifiers?: StickyModifierState;
};

export function TacticalTouchPad({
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
  latchedModifiers,
}: TacticalTouchPadProps) {
  const { activeProfile, excludedSet } = useApp();

  const { mainTarget, modTarget, doubleTapTarget } = expandTargetSets(
    hideTargetHint ? undefined : targetCombos
  );

  // Dynamically append any custom .rkp bound key (or active target key) outside the 42 base keys
  const extraKeys = useMemo<TacticalKeySpec[]>(() => {
    const collected = new Map<string, TacticalKeySpec>();

    const registerCode = (
      code: string,
      isMouse?: boolean,
      mouseButton?: number
    ) => {
      if (
        !code ||
        BASE_TACTICAL_CODES.has(code) ||
        DUPLICATE_MODIFIER_CODES.has(code) ||
        collected.has(code)
      ) {
        return;
      }
      const known = KNOWN_KEY_LOOKUP.get(code);
      collected.set(code, {
        code,
        label: known?.label ?? formatCodeForFeedback({ code }),
        zone: known?.zone ?? "neutral",
        valdemarHint: known?.valdemarHint,
        isMouse: Boolean(isMouse),
        mouseButton,
      });
    };

    for (const [commandId, binding] of Object.entries(activeProfile.commandMap)) {
      if (excludedSet.has(commandId)) continue;
      const primary = binding.primary;
      if (primary) {
        registerCode(primary.code, primary.isMouse, primary.mouseButton);
      }
    }

    for (const combo of targetCombos ?? []) {
      registerCode(combo.code, combo.isMouse, combo.mouseButton);
    }

    return Array.from(collected.values());
  }, [activeProfile.commandMap, excludedSet, targetCombos]);

  const activeModLabels: string[] = [];
  if (latchedModifiers?.ctrl) activeModLabels.push("Ctrl");
  if (latchedModifiers?.shift) activeModLabels.push("Shift");
  if (latchedModifiers?.alt) activeModLabels.push("Alt");
  const hasLatched = activeModLabels.length > 0;

  const renderKey = (spec: TacticalKeySpec) => {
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
      ? ZONE_IDLE_STYLES[spec.zone]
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
        onClick={() =>
          onKeyClick?.(spec.code, Boolean(spec.isMouse), spec.mouseButton)
        }
        title={hint ? `${spec.label} — ${hint}` : spec.label}
        className={cn(
          "aoe-keycap touch-key relative flex min-h-[44px] min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-1 select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
          stateClasses
        )}
      >
        {badges && badges.length > 0 && (
          <span className="absolute -top-1.5 -right-1 flex items-center gap-0.5">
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
              "pointer-events-none absolute -top-1.5 inline-flex items-center gap-0.5 rounded-full bg-cyan-400 px-1 py-0.5 font-mono text-[7px] font-extrabold leading-none text-slate-950 shadow ring-1 ring-cyan-100/80",
              badges && badges.length > 0 ? "-left-1" : "right-0.5"
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-slate-950" />
            GIỮ
          </span>
        )}

        <span className="max-w-full truncate font-mono text-xs font-bold leading-none tracking-tight">
          {spec.label}
        </span>

        {showValdemarHints && hint && (
          <span
            className={cn(
              "mt-0.5 max-w-full truncate px-0.5 text-[8px] leading-tight font-medium",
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

  return (
    <div
      data-surface="tactical-pad"
      className="w-full rounded-2xl border border-[var(--border)]/80 bg-[var(--surface)]/85 p-2 backdrop-blur-md"
    >
      {/* Fixed-height top strip so latching Ctrl/Shift/Alt never shifts keycap positions */}
      {hasLatched ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 flex min-h-[28px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/60 bg-cyan-500/15 px-2.5 py-1 text-center text-[11px] font-semibold text-cyan-800 dark:text-cyan-200"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
          <span className="truncate">
            Đang giữ: {activeModLabels.join(" + ")} — chạm phím chính để bấm tổ hợp
          </span>
        </div>
      ) : (
        <div className="mb-2 flex min-h-[28px] items-center justify-center gap-x-2.5 gap-y-1 px-1 text-[10px] text-[var(--muted)]">
          {showZoneColors ? (
            COMPACT_ZONE_LEGEND.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1">
                <span className={cn("h-1.5 w-1.5 rounded-full", item.dotClass)} />
                <span>{item.label}</span>
              </span>
            ))
          ) : (
            <span>Chạm Ctrl / Shift / Alt để giữ tổ hợp</span>
          )}
        </div>
      )}

      {/* 7x6 Thumb-Friendly Tactical Grid */}
      <div className="flex flex-col gap-1.5">
        {TACTICAL_BASE_ROWS.map((row, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-6 gap-1.5">
            {row.map((spec) => renderKey(spec))}
          </div>
        ))}

        {/* Dynamic Extra Row for custom .rkp bindings outside the 42 base keys */}
        {extraKeys.length > 0 && (
          <div className="mt-0.5 border-t border-[var(--border)]/60 pt-1.5">
            <div className="mb-1 flex items-center justify-between px-0.5 text-[10px] font-medium text-[var(--muted)]">
              <span>Phím mở rộng (.rkp)</span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {extraKeys.map((spec) => renderKey(spec))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
