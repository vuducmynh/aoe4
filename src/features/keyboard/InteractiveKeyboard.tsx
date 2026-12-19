"use client";

import { memo, useCallback, useMemo } from "react";
import type { StickyModifierState } from "@/domains/practice";
import type { NormalizedKeyCombo } from "@/domains/rkp";
import { useIsKeyPressed } from "@/features/practice-shared/pressed-keys-store";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { cn } from "@/shared/utils/cn";
import {
  MAIN_KEYBOARD_ROWS,
  NAV_CLUSTER_ROWS,
  ZONE_LEGEND,
  type KeyboardKeySpec,
} from "./keyboard-layout";
import { KeycapButton, KeycapOverlays } from "./KeycapButton";
import {
  expandTargetSets,
  isModifierLatched,
  resolveKeycapStateClasses,
  ZONE_IDLE_STYLES,
} from "./keycap-styles";

export { expandTargetSets, isModifierLatched, ZONE_IDLE_STYLES };

export interface KeyboardHighlightConfig {
  targetCombos?: readonly NormalizedKeyCombo[];
  correctCodes?: ReadonlySet<string>;
  wrongCodes?: ReadonlySet<string>;
  stepBadges?: Readonly<Record<string, readonly number[]>>;
  showZoneColors?: boolean;
  showValdemarHints?: boolean;
  dimTargetHint?: boolean;
  hideTargetHint?: boolean;
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
  customHints?: Readonly<Record<string, string>>;
  compact?: boolean;
  latchedModifiers?: StickyModifierState;
  surfaceMode?: "tkl-desktop" | "tkl-fluid";
}

type MouseCode = "MouseX2" | "MouseX1" | "MouseMiddle";

interface MouseKeyButtonProps {
  code: MouseCode;
  mouseButton: number;
  label: string;
  subHint?: string;
  tooltip?: string;
  idleClass: string;
  layout: "sculpted-side" | "sculpted-wheel" | "compact-strip";
  isCorrect: boolean;
  isWrong: boolean;
  isTarget: boolean;
  isDoubleTap: boolean;
  dimTargetHint: boolean;
  showValdemarHints: boolean;
  badges?: readonly number[];
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
}

const MouseKeyButton = memo(function MouseKeyButton({
  code,
  mouseButton,
  label,
  subHint,
  tooltip,
  idleClass,
  layout,
  isCorrect,
  isWrong,
  isTarget,
  isDoubleTap,
  dimTargetHint,
  showValdemarHints,
  badges,
  onKeyClick,
}: MouseKeyButtonProps) {
  const isPressed = useIsKeyPressed(code);
  const handleClick = useCallback(() => {
    onKeyClick?.(code, true, mouseButton);
  }, [code, mouseButton, onKeyClick]);

  const stateClass = resolveKeycapStateClasses({
    showZoneColors: false,
    isWrong,
    isMainTarget: isTarget,
    isLatched: false,
    isModTarget: false,
    isCorrect,
    isPressed,
    dimTargetHint,
    idleOverrideClass: idleClass,
  });

  const button =
    layout === "sculpted-wheel" ? (
      <button
        type="button"
        aria-label={tooltip ?? label}
        data-pressed={isPressed ? "true" : "false"}
        onClick={handleClick}
        className={cn(
          "relative mx-auto my-1 h-8 w-3 rounded-full border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          stateClass
        )}
      >
        <KeycapOverlays
          badges={badges}
          isDoubleTap={isDoubleTap}
          isLatched={false}
          isWrong={isWrong}
          isCorrect={isCorrect}
        />
      </button>
    ) : layout === "sculpted-side" ? (
      <button
        type="button"
        data-pressed={isPressed ? "true" : "false"}
        onClick={handleClick}
        className={cn(
          "aoe-keycap relative flex w-full flex-col items-center justify-center rounded-md border px-1 py-1.5 font-mono text-[10px] font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          stateClass
        )}
      >
        <KeycapOverlays
          badges={badges}
          isDoubleTap={isDoubleTap}
          isLatched={false}
          isWrong={isWrong}
          isCorrect={isCorrect}
        />
        <span>{label}</span>
        {showValdemarHints && subHint && (
          <span
            className={cn(
              "text-[8px] font-medium",
              isTarget && !dimTargetHint
                ? "text-slate-900/90"
                : isWrong || isCorrect
                  ? "text-white/90"
                  : "opacity-80"
            )}
          >
            {subHint}
          </span>
        )}
      </button>
    ) : (
      <button
        type="button"
        data-pressed={isPressed ? "true" : "false"}
        onClick={handleClick}
        className={cn(
          "aoe-keycap touch-key relative min-h-[36px] rounded-lg border px-3 py-1 font-mono text-xs font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          stateClass
        )}
      >
        <KeycapOverlays
          badges={badges}
          isDoubleTap={isDoubleTap}
          isLatched={false}
          isWrong={isWrong}
          isCorrect={isCorrect}
        />
        {label}
      </button>
    );

  if (tooltip && layout !== "compact-strip") {
    return <AppTooltip content={tooltip}>{button}</AppTooltip>;
  }
  return button;
});

export const InteractiveKeyboard = memo(function InteractiveKeyboard({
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
  compact = false,
  latchedModifiers,
  surfaceMode = "tkl-desktop",
}: KeyboardHighlightConfig) {
  const { mainTarget, modTarget, doubleTapTarget } = useMemo(
    () => expandTargetSets(hideTargetHint ? undefined : targetCombos),
    [hideTargetHint, targetCombos]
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

  const renderSpec = (spec: KeyboardKeySpec, isNavKey: boolean) => {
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

    return (
      <KeycapButton
        key={spec.code}
        code={spec.code}
        label={spec.label}
        hint={customHints?.[spec.code] ?? spec.valdemarHint}
        zone={spec.zone}
        widthU={widthU}
        variant="tkl"
        isNavKey={isNavKey}
        compact={compact}
        keyHeightClass={keyHeightClass}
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
  };

  const isDesktopSurface = surfaceMode === "tkl-desktop";
  const showCompactMiddle =
    mainTarget.has("MouseMiddle") ||
    Boolean(correctCodes?.has("MouseMiddle")) ||
    Boolean(wrongCodes?.has("MouseMiddle")) ||
    Boolean(stepBadges?.MouseMiddle);

  return (
    <div
      data-surface={surfaceMode}
      className="w-full rounded-2xl border border-border/80 bg-surface/80 p-2.5 backdrop-blur-md sm:p-3.5"
    >
      {showZoneColors && (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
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
        <div className="@container flex w-full min-w-0 items-stretch gap-1.5 rounded-xl border border-border/70 bg-background/65 p-1.5 sm:gap-2 sm:p-2 lg:flex-1 lg:gap-3 lg:p-2.5">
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
                {row.map((k) => renderSpec(k, false))}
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
                {row.map((k) => renderSpec(k, true))}
              </div>
            ))}
          </div>
        </div>

        {/* Sculpted Tactical Gaming Mouse (conditionally mounted by surfaceMode) */}
        <div
          className={cn(
            "flex shrink-0 items-center justify-center gap-2 rounded-xl border p-2 transition-colors lg:w-[94px] lg:flex-col",
            mouseNeedsHighlight
              ? "border-amber-400/70 bg-amber-500/[0.08]"
              : "border-border/70 bg-background/65"
          )}
        >
          {isDesktopSurface ? (
            <div className="relative flex h-44 w-[74px] flex-col rounded-[32px] border-2 border-border bg-surface-secondary p-1.5 shadow-inner">
              <div className="grid h-12 grid-cols-3 gap-1">
                <div className="rounded-tl-[24px] rounded-bl-sm border border-border bg-surface/80" />
                <MouseKeyButton
                  code="MouseMiddle"
                  mouseButton={1}
                  label="M3"
                  tooltip="Chuột giữa (Lia góc máy)"
                  idleClass="border-border bg-surface-tertiary"
                  layout="sculpted-wheel"
                  isCorrect={Boolean(correctCodes?.has("MouseMiddle"))}
                  isWrong={Boolean(wrongCodes?.has("MouseMiddle"))}
                  isTarget={mainTarget.has("MouseMiddle")}
                  isDoubleTap={doubleTapTarget.has("MouseMiddle")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  badges={stepBadges?.MouseMiddle}
                  onKeyClick={onKeyClick}
                />
                <div className="rounded-tr-[24px] rounded-br-sm border border-border bg-surface/80" />
              </div>

              <div className="mt-3 -ml-2.5 flex w-[60px] flex-col gap-1.5">
                <MouseKeyButton
                  code="MouseX2"
                  mouseButton={4}
                  label="M5"
                  subHint="Do thám"
                  tooltip="Mouse 5 (Nút hông trên — Chọn Lính do thám)"
                  idleClass="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                  layout="sculpted-side"
                  isCorrect={Boolean(correctCodes?.has("MouseX2"))}
                  isWrong={Boolean(wrongCodes?.has("MouseX2"))}
                  isTarget={mainTarget.has("MouseX2")}
                  isDoubleTap={doubleTapTarget.has("MouseX2")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  badges={stepBadges?.MouseX2}
                  onKeyClick={onKeyClick}
                />

                <MouseKeyButton
                  code="MouseX1"
                  mouseButton={3}
                  label="M4"
                  subHint="Định tâm"
                  tooltip="Mouse 4 (Nút hông dưới — Định tâm đơn vị)"
                  idleClass="border-border bg-surface text-muted"
                  layout="sculpted-side"
                  isCorrect={Boolean(correctCodes?.has("MouseX1"))}
                  isWrong={Boolean(wrongCodes?.has("MouseX1"))}
                  isTarget={mainTarget.has("MouseX1")}
                  isDoubleTap={doubleTapTarget.has("MouseX1")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  badges={stepBadges?.MouseX1}
                  onKeyClick={onKeyClick}
                />
              </div>
            </div>
          ) : (
            <div className="flex w-full flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-semibold text-muted">Chuột:</span>
              <MouseKeyButton
                code="MouseX2"
                mouseButton={4}
                label="M5 (Do thám)"
                idleClass="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                layout="compact-strip"
                isCorrect={Boolean(correctCodes?.has("MouseX2"))}
                isWrong={Boolean(wrongCodes?.has("MouseX2"))}
                isTarget={mainTarget.has("MouseX2")}
                isDoubleTap={doubleTapTarget.has("MouseX2")}
                dimTargetHint={dimTargetHint}
                showValdemarHints={showValdemarHints}
                badges={stepBadges?.MouseX2}
                onKeyClick={onKeyClick}
              />
              <MouseKeyButton
                code="MouseX1"
                mouseButton={3}
                label="M4"
                idleClass="border-border bg-surface text-muted"
                layout="compact-strip"
                isCorrect={Boolean(correctCodes?.has("MouseX1"))}
                isWrong={Boolean(wrongCodes?.has("MouseX1"))}
                isTarget={mainTarget.has("MouseX1")}
                isDoubleTap={doubleTapTarget.has("MouseX1")}
                dimTargetHint={dimTargetHint}
                showValdemarHints={showValdemarHints}
                badges={stepBadges?.MouseX1}
                onKeyClick={onKeyClick}
              />
              {showCompactMiddle && (
                <MouseKeyButton
                  code="MouseMiddle"
                  mouseButton={1}
                  label="M3"
                  idleClass="border-border bg-surface text-muted"
                  layout="compact-strip"
                  isCorrect={Boolean(correctCodes?.has("MouseMiddle"))}
                  isWrong={Boolean(wrongCodes?.has("MouseMiddle"))}
                  isTarget={mainTarget.has("MouseMiddle")}
                  isDoubleTap={doubleTapTarget.has("MouseMiddle")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  badges={stepBadges?.MouseMiddle}
                  onKeyClick={onKeyClick}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
