"use client";

import { memo, useCallback, useRef, type PointerEvent } from "react";
import { useIsKeyPressed } from "@/features/practice-shared/pressed-keys-store";
import { cn } from "@/shared/utils/cn";
import type { ValdemarKeyZone } from "./keyboard-layout";
import { resolveKeycapStateClasses } from "./keycap-styles";

const TOUCH_CLICK_GUARD_MS = 450;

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
        <span className="pointer-events-none absolute -top-1.5 -right-1 z-20 flex items-center gap-0.5">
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
        <span className="pointer-events-none absolute -top-1.5 -left-1 z-20 rounded-full bg-sky-500 px-1 py-0.5 font-mono text-[9px] font-extrabold leading-none text-white shadow">
          ×2
        </span>
      )}

      {isLatched && !isWrong && !isCorrect && (
        <span
          className={cn(
            "pointer-events-none absolute -top-1.5 z-20 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-cyan-400 px-1 py-0.5 font-mono text-[7px] font-extrabold leading-none text-slate-950 shadow ring-1 ring-cyan-100/80",
            !compactLatch && "@[680px]:text-[8px]",
            hasBadges ? "-left-1" : "right-0.5"
          )}
        >
          <span className="h-1 w-1 rounded-full bg-slate-950" />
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
  hintRequiresCtrl?: boolean;
  zone?: ValdemarKeyZone;
  widthU?: number;
  variant: "tkl" | "compact";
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
  isFreeKey?: boolean;
  isDimmedKey?: boolean;
  isSelectedKey?: boolean;
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
}

/**
 * Memoized single mechanical keycap shared across Desktop TKL, Tablet ANSI, and Compact Phone ANSI.
 * - Subscribes per-key via `useIsKeyPressed(code)` so keydown/keyup only re-renders 1 key.
 * - Fires instantly on touch `pointerdown` (0ms latency for fast taps & double-taps like `5 ×2`)
 *   while guarding synthetic `click` with a timestamp ref so touch never double-fires and mouse/keyboard
 *   continue to activate identically via `onClick`.
 * - Renders `__fn` as an inert decorative keycap so clicking it never triggers a false wrong input.
 */
export const KeycapButton = memo(function KeycapButton({
  code,
  label,
  hint,
  hintRequiresCtrl = false,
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
  isFreeKey = false,
  isDimmedKey = false,
  isSelectedKey = false,
  onKeyClick,
}: KeycapButtonProps) {
  const isPressed = useIsKeyPressed(code);
  const isInert = code === "__fn";
  const lastTouchDownAtRef = useRef(-Infinity);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (isInert || e.pointerType !== "touch") return;
      lastTouchDownAtRef.current = performance.now();
      onKeyClick?.(code, isMouse, mouseButton);
    },
    [code, isInert, isMouse, mouseButton, onKeyClick]
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (isInert || e.pointerType !== "touch") return;
      lastTouchDownAtRef.current = performance.now();
    },
    [isInert]
  );

  const handleClick = useCallback(() => {
    if (isInert) return;
    if (performance.now() - lastTouchDownAtRef.current < TOUCH_CLICK_GUARD_MS) {
      return;
    }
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
    isFreeKey,
    isDimmedKey,
    isSelectedKey,
  });

  const hintColorClass =
    isMainTarget && !dimTargetHint
      ? "text-slate-900/90"
      : isWrong || (isCorrect && !isLatched && !isModTarget)
        ? "text-white/90"
        : "opacity-75";

  const showCtrlDot =
    variant !== "compact" &&
    showValdemarHints &&
    Boolean(hint) &&
    hintRequiresCtrl &&
    !isDoubleTap;

  const ctrlDotColorClass =
    isMainTarget && !dimTargetHint
      ? "bg-slate-900/55"
      : isWrong || (isCorrect && !isLatched && !isModTarget)
        ? "bg-white/85"
        : "bg-emerald-400";

  const labelClass =
    variant === "compact"
      ? cn(
          "max-w-full truncate font-mono font-semibold leading-none tracking-tight",
          label.length >= 3 ? "text-[9.5px]" : "text-[11px]"
        )
      : cn(
          "max-w-full truncate font-mono font-semibold leading-none tracking-tight",
          isNavKey
            ? "text-[8px] @[680px]:text-[9px] @[860px]:text-[10px] lg:text-[10px]"
            : compact
              ? "text-[9px] @[680px]:text-[10px] @[860px]:text-[11px] lg:text-[11px]"
              : "text-[9px] @[680px]:text-[10px] @[860px]:text-xs lg:text-xs"
        );

  const hintClass = cn(
    "hidden @[520px]:block mt-0.5 max-w-full truncate px-0.5 text-[7px] @[680px]:text-[8px] leading-tight font-medium",
    hintColorClass
  );

  const sharedClass = cn(
    "aoe-keycap relative flex min-w-0 flex-col items-center justify-center border select-none",
    variant === "compact"
      ? cn("min-h-[38px] rounded-md px-0 active:translate-y-[1.5px]", keyHeightClass)
      : cn("rounded-md @[680px]:rounded-lg px-0.5", keyHeightClass),
    isInert
      ? "cursor-default opacity-70"
      : "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    stateClasses
  );

  const flexStyle =
    widthU !== undefined ? { flexGrow: widthU, flexBasis: 0 } : undefined;

  if (isInert) {
    return (
      <div
        aria-disabled="true"
        data-key-code={code}
        data-key-label={label}
        style={flexStyle}
        className={sharedClass}
      >
        <span className={labelClass}>{label}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-key-code={code}
      data-key-label={label}
      data-key-hint={showValdemarHints && hint ? hint : undefined}
      data-pressed={isPressed ? "true" : "false"}
      aria-pressed={isLatched || undefined}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={handleClick}
      style={flexStyle}
      className={sharedClass}
    >
      <KeycapOverlays
        badges={badges}
        isDoubleTap={isDoubleTap}
        isLatched={isLatched}
        isWrong={isWrong}
        isCorrect={isCorrect}
        compactLatch={variant === "compact"}
      />

      {showCtrlDot && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1 left-1 hidden @[680px]:block h-1.5 w-1.5 rounded-full",
            ctrlDotColorClass
          )}
        />
      )}

      <span className={labelClass}>{label}</span>

      {variant !== "compact" && showValdemarHints && hint && (
        <span className={hintClass}>{hint}</span>
      )}
    </button>
  );
});
