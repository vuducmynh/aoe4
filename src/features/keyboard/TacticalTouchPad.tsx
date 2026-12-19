"use client";

import { memo, useMemo } from "react";
import { COMMANDS_CATALOG } from "@/domains/aoe4";
import type { StickyModifierState } from "@/domains/practice";
import { formatCodeForFeedback } from "@/domains/rkp";
import { useProfile } from "@/features/app-shell/AppProvider";
import { cn } from "@/shared/utils/cn";
import type { ValdemarKeyZone } from "./keyboard-layout";
import type { KeyboardHighlightConfig } from "./InteractiveKeyboard";
import { KeycapButton } from "./KeycapButton";
import {
  expandTargetSets,
  isModifierLatched,
  KEYBOARD_KEY_LOOKUP,
} from "./keycap-styles";

interface TacticalKeySpec {
  code: string;
  label: string;
  zone: ValdemarKeyZone;
  valdemarHint?: string;
  isMouse?: boolean;
  mouseButton?: number;
}

const TACTICAL_BASE_CODES_GRID: readonly (readonly string[])[] = [
  // Row 1: Sticky Modifier & Quick Mouse/Space bar (6 cols)
  ["ControlLeft", "ShiftLeft", "AltLeft", "MouseX2", "MouseX1", "Space"],
  // Row 2: Macro F-keys (6 cols)
  ["F1", "F2", "F3", "F4", "F5", "F6"],
  // Row 3: Left Army & Center TC (6 cols)
  ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5"],
  // Row 4: Production & Eco Return (6 cols)
  ["Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "PageDown"],
  // Row 5: Grid & Utility top (6 cols)
  ["Tab", "KeyQ", "KeyW", "KeyE", "KeyR", "CapsLock"],
  // Row 6: Grid & Ctrl row (6 cols)
  ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyZ"],
  // Row 7: Bottom Grid & Thumb (6 cols)
  ["KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM"],
];

const COMPACT_HINT_OVERRIDES: Readonly<Record<string, string>> = {
  Space: "Báo động",
};

/**
 * Derive all 42 base tactical touch keys directly from SSOT `KEYBOARD_KEY_LOOKUP`
 * (zero duplicated labels/zones/hints).
 */
const TACTICAL_BASE_ROWS: TacticalKeySpec[][] = TACTICAL_BASE_CODES_GRID.map((row) =>
  row.map((code) => {
    const meta = KEYBOARD_KEY_LOOKUP.get(code);
    return {
      code,
      label: meta?.label ?? code,
      zone: meta?.zone ?? "neutral",
      valdemarHint: COMPACT_HINT_OVERRIDES[code] ?? meta?.valdemarHint,
      isMouse: meta?.isMouse,
      mouseButton: meta?.mouseButton,
    };
  })
);

const BASE_TACTICAL_CODES = new Set<string>(
  TACTICAL_BASE_CODES_GRID.flat()
);

const DUPLICATE_MODIFIER_CODES = new Set<string>([
  "ControlRight",
  "ShiftRight",
  "AltRight",
]);

const COMPACT_ZONE_LEGEND: ReadonlyArray<{ label: string; dotClass: string }> = [
  { label: "1–4 Quân", dotClass: "bg-sky-400" },
  { label: "5 TC", dotClass: "bg-amber-400" },
  { label: "6–0 Nhà", dotClass: "bg-orange-400" },
  { label: "F1–F6", dotClass: "bg-violet-400" },
  { label: "Ctrl", dotClass: "bg-emerald-400" },
];

function createExtraSpec(
  code: string,
  isMouse?: boolean,
  mouseButton?: number
): TacticalKeySpec {
  const known = KEYBOARD_KEY_LOOKUP.get(code);
  return {
    code,
    label: known?.label ?? formatCodeForFeedback({ code }),
    zone: known?.zone ?? "neutral",
    valdemarHint: known?.valdemarHint,
    isMouse: Boolean(isMouse ?? known?.isMouse),
    mouseButton: mouseButton ?? known?.mouseButton,
  };
}

export type TacticalTouchPadProps = KeyboardHighlightConfig & {
  latchedModifiers?: StickyModifierState;
};

export const TacticalTouchPad = memo(function TacticalTouchPad({
  targetCombos,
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
  const { activeProfile, excludedSet } = useProfile();

  const { mainTarget, modTarget, doubleTapTarget } = useMemo(
    () => expandTargetSets(hideTargetHint ? undefined : targetCombos),
    [hideTargetHint, targetCombos]
  );

  // Layer 1: active catalog bindings from profile (scoped to COMMANDS_CATALOG so fullyRemappable never floods phone pad)
  const profileExtraKeys = useMemo<TacticalKeySpec[]>(() => {
    const collected = new Map<string, TacticalKeySpec>();
    for (const [commandId, binding] of Object.entries(activeProfile.commandMap)) {
      if (!COMMANDS_CATALOG[commandId] || excludedSet.has(commandId)) continue;
      const primary = binding.primary;
      if (!primary?.code) continue;
      if (
        BASE_TACTICAL_CODES.has(primary.code) ||
        DUPLICATE_MODIFIER_CODES.has(primary.code) ||
        collected.has(primary.code)
      ) {
        continue;
      }
      collected.set(
        primary.code,
        createExtraSpec(primary.code, primary.isMouse, primary.mouseButton)
      );
    }
    return Array.from(collected.values());
  }, [activeProfile.commandMap, excludedSet]);

  // Layer 2: append active targetCombos + all stepBadges codes so future combo steps mount immediately with zero mid-combo layout jump
  const extraKeys = useMemo<TacticalKeySpec[]>(() => {
    const seen = new Set<string>(profileExtraKeys.map((k) => k.code));
    const extras: TacticalKeySpec[] = [...profileExtraKeys];

    const addCode = (code: string, isMouse?: boolean, mouseButton?: number) => {
      if (
        !code ||
        BASE_TACTICAL_CODES.has(code) ||
        DUPLICATE_MODIFIER_CODES.has(code) ||
        seen.has(code)
      ) {
        return;
      }
      seen.add(code);
      extras.push(createExtraSpec(code, isMouse, mouseButton));
    };

    for (const combo of targetCombos ?? []) {
      addCode(combo.code, combo.isMouse, combo.mouseButton);
    }

    if (stepBadges) {
      for (const code of Object.keys(stepBadges)) {
        addCode(code);
      }
    }

    return extras;
  }, [profileExtraKeys, stepBadges, targetCombos]);

  const activeModLabels: string[] = [];
  if (latchedModifiers?.ctrl) activeModLabels.push("Ctrl");
  if (latchedModifiers?.shift) activeModLabels.push("Shift");
  if (latchedModifiers?.alt) activeModLabels.push("Alt");
  const hasLatched = activeModLabels.length > 0;

  const renderSpec = (spec: TacticalKeySpec) => (
    <KeycapButton
      key={spec.code}
      code={spec.code}
      label={spec.label}
      hint={customHints?.[spec.code] ?? spec.valdemarHint}
      zone={spec.zone}
      variant="tactical"
      isMouse={spec.isMouse}
      mouseButton={spec.mouseButton}
      isCorrect={Boolean(correctCodes?.has(spec.code))}
      isWrong={Boolean(wrongCodes?.has(spec.code))}
      isLatched={isModifierLatched(spec.code, latchedModifiers)}
      isMainTarget={mainTarget.has(spec.code)}
      isModTarget={modTarget.has(spec.code)}
      isDoubleTap={doubleTapTarget.has(spec.code)}
      badges={stepBadges?.[spec.code]}
      dimTargetHint={dimTargetHint}
      showZoneColors={showZoneColors}
      showValdemarHints={showValdemarHints}
      onKeyClick={onKeyClick}
    />
  );

  return (
    <div
      data-surface="tactical-pad"
      className="w-full rounded-2xl border border-border/80 bg-surface/85 p-2 backdrop-blur-md"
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
        <div className="mb-2 flex min-h-[28px] items-center justify-center gap-x-2.5 gap-y-1 px-1 text-[10px] text-muted">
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
            {row.map((spec) => renderSpec(spec))}
          </div>
        ))}

        {/* Dynamic Extra Row for custom .rkp bindings outside the 42 base keys */}
        {extraKeys.length > 0 && (
          <div className="mt-0.5 border-t border-border/60 pt-1.5">
            <div className="mb-1 flex items-center justify-between px-0.5 text-[10px] font-medium text-muted">
              <span>Phím mở rộng (.rkp)</span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {extraKeys.map((spec) => renderSpec(spec))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
