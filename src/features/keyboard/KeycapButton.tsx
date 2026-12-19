"use client";

import { memo, useCallback } from "react";
import { useIsKeyPressed } from "@/features/practice-shared/pressed-keys-store";
import { cn } from "@/shared/utils/cn";
import type { ValdemarKeyZone } from "./keyboard-layout";
import { resolveKeycapStateClasses } from "./keycap-styles";

export interface KeycapOverlaysProps {
  badges?: readonly number[];
  isDoubleTap: boolean;
  isLatched: boolean;
  isWrong: boolean;
  isCorrect: boolean;
  compactLatch?: boolean;
}

/**
 * Shared overlay pills (step numbers, ×2 double-tap, GIỮ sticky modifier).
 * Collapses >2 step badges into a single compact `1·2·4·5` pill so they never overflow.
 */
export const KeycapOverlays = memo(function KeycapOverlays({
  badges,
  isDoubleTap,
  isLatched,
  isWrong,
  isCorrect,
  compactLatch = false,
}: KeycapOverlaysProps) {
  const hasBadges = Boolean(badges && badges.length > 0);
  const collapseBadges = Boolean(badges && badges.length > 2);

  return (
    <>
      {hasBadges && badges && (
        <span className="pointer-events-none absolute -top-1.5 -right-1 flex items-center gap-0.5">
          {collapseBadges ? (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-950 px-1 font-mono text-[8px] font-bold text-amber-300 ring-1 ring-amber-400 shadow">
              {badges.join("·")}
            </span>
          ) : (
            badges.map((stepNum) => (
              <span
                key={stepNum}
                className="flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-950 px-1 font-mono text-[9px] font-bold text-amber-300 ring-1 ring-amber-400 shadow"
              >
                {stepNum}
              </span>
            ))
          )}
        </span>
      )}

      {isDoubleTap && !isWrong && (
        <span className="pointer-events-none absolute -top-1.5 -left-1 rounded-full bg-sky-500 px-1 py-0.5 font-mono text-[9px] font-extrabold leading-none text-white shadow">
          ×2
        </span>
      )}

      {isLatched && !isWrong && !isCorrect && (
        <span
          className={cn(
            "pointer-events-none absolute -top-1.5 inline-flex items-center gap-0.5 rounded-full bg-cyan-400 px-1 py-0.5 font-mono text-[7px] font-extrabold leading-none text-slate-950 shadow ring-1 ring-cyan-100/80",
            !compactLatch && "@[680px]:text-[8px]",
            hasBadges ? "-left-1" : "right-0.5"
          )}
        >
          <span
            className={cn(
              "rounded-full bg-slate-950",
              compactLatch ? "h-1.5 w-1.5" : "h-1 w-1"
            )}
          />
          GIỮ
        </span>
      )}
    </>
  );
});

export interface KeycapButtonProps {
  code: string;
  label: string;
  hint?: string;
  zone?: ValdemarKeyZone;
  widthU?: number;
  variant: "tkl" | "tactical";
  isNavKey?: boolean;
  compact?: boolean;
  keyHeightClass?: string;
  isMouse?: boolean;
  mouseButton?: number;
  isCorrect: boolean;
  isWrong: boolean;
  isLatched: boolean;
  isMainTarget: boolean;
  isModTarget: boolean;
  isDoubleTap: boolean;
  badges?: readonly number[];
  dimTargetHint: boolean;
  showZoneColors: boolean;
  showValdemarHints: boolean;
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
}

/**
 * Memoized single mechanical keycap shared by InteractiveKeyboard and TacticalTouchPad.
 * Subscribes per-key via `useIsKeyPressed(code)` so keydown/keyup only re-renders 1 key.
 * Renders `__fn` as an inert decorative keycap so clicking it never triggers a false wrong input.
 */
export const KeycapButton = memo(function KeycapButton({
  code,
  label,
  hint,
  zone = "neutral",
  widthU,
  variant,
  isNavKey = false,
  compact = false,
  keyHeightClass,
  isMouse = false,
  mouseButton,
  isCorrect,
  isWrong,
  isLatched,
  isMainTarget,
  isModTarget,
  isDoubleTap,
  badges,
  dimTargetHint,
  showZoneColors,
  showValdemarHints,
  onKeyClick,
}: KeycapButtonProps) {
  const isPressed = useIsKeyPressed(code);
  const isInert = code === "__fn";

  const handleClick = useCallback(() => {
    if (isInert) return;
    onKeyClick?.(code, isMouse, mouseButton);
  }, [code, isInert, isMouse, mouseButton, onKeyClick]);

  const stateClasses = resolveKeycapStateClasses({
    zone,
    showZoneColors,
    isWrong,
    isMainTarget,
    isLatched,
    isModTarget,
    isCorrect,
    isPressed,
    dimTargetHint,
  });

  const hintColorClass =
    isMainTarget && !dimTargetHint
      ? "text-slate-900/90"
      : isWrong || (isCorrect && !isLatched && !isModTarget)
        ? "text-white/90"
        : "opacity-75";

  const labelClass =
    variant === "tactical"
      ? "max-w-full truncate font-mono text-xs font-bold leading-none tracking-tight"
      : cn(
          "max-w-full truncate font-mono font-semibold leading-none tracking-tight",
          isNavKey
            ? "text-[8px] @[680px]:text-[9px] @[860px]:text-[10px] lg:text-[10px]"
            : compact
              ? "text-[9px] @[680px]:text-[10px] @[860px]:text-[11px] lg:text-[11px]"
              : "text-[9px] @[680px]:text-[10px] @[860px]:text-xs lg:text-xs"
        );

  const hintClass =
    variant === "tactical"
      ? cn(
          "mt-0.5 max-w-full truncate px-0.5 text-[8px] leading-tight font-medium",
          hintColorClass
        )
      : cn(
          "hidden @[520px]:block mt-0.5 max-w-full truncate px-0.5 text-[7px] @[680px]:text-[8px] leading-tight font-medium",
          hintColorClass
        );

  const sharedClass = cn(
    "aoe-keycap relative flex min-w-0 flex-col items-center justify-center border select-none",
    variant === "tactical"
      ? "touch-key min-h-[44px] rounded-xl px-1 py-1"
      : cn("rounded-md @[680px]:rounded-lg px-0.5", keyHeightClass),
    isInert
      ? "cursor-default opacity-70"
      : "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    stateClasses
  );

  const flexStyle =
    variant === "tkl" && widthU !== undefined
      ? { flexGrow: widthU, flexBasis: 0 }
      : undefined;

  if (isInert) {
    return (
      <div
        aria-disabled="true"
        style={flexStyle}
        title="Phím Fn (phần cứng)"
        className={sharedClass}
      >
        <span className={labelClass}>{label}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-pressed={isPressed ? "true" : "false"}
      aria-pressed={isLatched || undefined}
      onClick={handleClick}
      style={flexStyle}
      title={hint ? `${label} — ${hint}` : label}
      className={sharedClass}
    >
      <KeycapOverlays
        badges={badges}
        isDoubleTap={isDoubleTap}
        isLatched={isLatched}
        isWrong={isWrong}
        isCorrect={isCorrect}
        compactLatch={variant === "tactical"}
      />

      <span className={labelClass}>{label}</span>

      {showValdemarHints && hint && <span className={hintClass}>{hint}</span>}
    </button>
  );
});
