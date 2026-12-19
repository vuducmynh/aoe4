"use client";

import { memo, useCallback, useMemo, useRef, type PointerEvent } from "react";
import type { GridSlotItem } from "@/domains/aoe4";
import type { HintLevel } from "@/domains/practice";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { cn } from "@/shared/utils/cn";

const TOUCH_CLICK_GUARD_MS = 450;

const GRID_KEYS: readonly (readonly { label: string; code: string }[])[] = [
  [
    { label: "Q", code: "KeyQ" },
    { label: "W", code: "KeyW" },
    { label: "E", code: "KeyE" },
    { label: "R", code: "KeyR" },
    { label: "T", code: "KeyT" },
  ],
  [
    { label: "A", code: "KeyA" },
    { label: "S", code: "KeyS" },
    { label: "D", code: "KeyD" },
    { label: "F", code: "KeyF" },
    { label: "G", code: "KeyG" },
  ],
  [
    { label: "Z", code: "KeyZ" },
    { label: "X", code: "KeyX" },
    { label: "C", code: "KeyC" },
    { label: "V", code: "KeyV" },
    { label: "Del", code: "Delete" },
  ],
];

interface CommandCardSlotButtonProps {
  slot: GridSlotItem;
  displayKey: string;
  isTarget: boolean;
  isCorrect: boolean;
  isWrongKey: boolean;
  showKeyLabel: boolean;
  fadedKeyLabel: boolean;
  stepDisabled: boolean;
  hintLevel: HintLevel;
  revealAnswer: boolean;
  onSlotClick?: (slot: GridSlotItem) => void;
}

const CommandCardSlotButton = memo(function CommandCardSlotButton({
  slot,
  displayKey,
  isTarget,
  isCorrect,
  isWrongKey,
  showKeyLabel,
  fadedKeyLabel,
  stepDisabled,
  hintLevel,
  revealAnswer,
  onSlotClick,
}: CommandCardSlotButtonProps) {
  const lastTouchDownAtRef = useRef(-Infinity);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (stepDisabled || e.pointerType !== "touch") return;
      lastTouchDownAtRef.current = performance.now();
      onSlotClick?.(slot);
    },
    [onSlotClick, slot, stepDisabled]
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (stepDisabled || e.pointerType !== "touch") return;
      lastTouchDownAtRef.current = performance.now();
    },
    [stepDisabled]
  );

  const handleClick = useCallback(() => {
    if (stepDisabled) return;
    if (performance.now() - lastTouchDownAtRef.current < TOUCH_CLICK_GUARD_MS) {
      return;
    }
    onSlotClick?.(slot);
  }, [onSlotClick, slot, stepDisabled]);

  return (
    <button
      type="button"
      disabled={stepDisabled}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={handleClick}
      title={`${slot.nameVi} (${slot.nameEn}) — Phím ${displayKey}`}
      className={cn(
        "touch-key group relative flex aspect-square flex-col items-center justify-center rounded-lg border p-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:rounded-xl sm:p-1.5",
        stepDisabled
          ? "cursor-not-allowed"
          : "cursor-pointer active:scale-[0.96]",
        isCorrect
          ? "border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/70 scale-[1.03]"
          : isWrongKey
            ? "border-rose-400 bg-rose-500/20 ring-2 ring-rose-400/70 animate-shake"
            : isTarget && (hintLevel !== "hide" || revealAnswer)
              ? "border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/75 shadow-[0_0_18px_rgba(245,180,45,0.28)]"
              : "border-border bg-surface-secondary hover:border-amber-400/50 hover:bg-surface-tertiary"
      )}
    >
      <AoeIcon
        src={slot.icon}
        alt={slot.nameVi}
        size={40}
        sizeClassName="size-7 sm:size-10"
        rounded="md"
      />

      {/* Key corner badge */}
      {showKeyLabel && (
        <span
          className={cn(
            "absolute top-0.5 left-0.5 flex h-4 min-w-4 items-center justify-center rounded px-0.5 font-mono text-[9px] font-bold shadow sm:top-1 sm:left-1 sm:h-5 sm:min-w-5 sm:rounded-md sm:px-1 sm:text-[10px]",
            isCorrect
              ? "bg-emerald-500 text-white"
              : isTarget
                ? "bg-amber-400 text-slate-950"
                : "border border-amber-400/30 bg-slate-950/85 text-amber-200",
            fadedKeyLabel && "opacity-35"
          )}
        >
          {displayKey}
        </span>
      )}

      <span className="mt-0.5 line-clamp-1 w-full text-center text-[9px] font-medium leading-tight text-foreground sm:mt-1 sm:text-[10px]">
        {slot.nameVi}
      </span>
    </button>
  );
});

export interface CommandCardGridProps {
  slots: GridSlotItem[];
  activeSlotId?: string | null;
  correctSlotId?: string | null;
  wrongKeyLabel?: string | null;
  wrongKeyCode?: string | null;
  resolvedKeyBySlotId?: Readonly<Record<string, string>>;
  stepDisabled?: boolean;
  hintLevel?: HintLevel;
  revealAnswer?: boolean;
  onSlotClick?: (slot: GridSlotItem) => void;
  titleVi?: string;
}

export const CommandCardGrid = memo(function CommandCardGrid({
  slots,
  activeSlotId,
  correctSlotId,
  wrongKeyLabel,
  wrongKeyCode,
  resolvedKeyBySlotId,
  stepDisabled = false,
  hintLevel = "show",
  revealAnswer = false,
  onSlotClick,
  titleVi = "Thẻ Lệnh AOE4 (3×5 Grid)",
}: CommandCardGridProps) {
  const slotByPos = useMemo(() => {
    const map = new Map<string, GridSlotItem>();
    for (const s of slots) {
      map.set(`${s.row}:${s.col}`, s);
    }
    return map;
  }, [slots]);

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-surface/95 p-2.5 shadow-md transition-opacity sm:p-3.5",
        stepDisabled && "opacity-65"
      )}
    >
      <div className="mb-2 flex items-center justify-between sm:mb-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          {titleVi}
        </span>
        <span className="hidden font-mono text-[10px] text-amber-500 sm:inline">
          Q-W-E-R-T / A-S-D-F-G / Z-X-C-V
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {GRID_KEYS.map((rowCells, r) =>
          rowCells.map((cell, c) => {
            const slot = slotByPos.get(`${r}:${c}`);
            const isTarget = Boolean(slot && slot.id === activeSlotId);
            const isCorrect = Boolean(slot && slot.id === correctSlotId);
            const displayKey = slot
              ? (resolvedKeyBySlotId?.[slot.id] ?? slot.defaultKey)
              : cell.label;
            const isWrongKey = Boolean(
              (wrongKeyCode && wrongKeyCode === cell.code) ||
                (wrongKeyLabel &&
                  (wrongKeyLabel.toUpperCase() === cell.label.toUpperCase() ||
                    wrongKeyLabel.toUpperCase() === displayKey.toUpperCase()))
            );

            const showKeyLabel =
              revealAnswer || isCorrect || hintLevel === "show" || hintLevel === "fade";
            const fadedKeyLabel = !revealAnswer && !isCorrect && hintLevel === "fade";

            if (!slot) {
              return (
                <div
                  key={`${r}-${c}`}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center rounded-lg border border-dashed border-border/50 bg-background/40 opacity-50 sm:rounded-xl",
                    isWrongKey && "border-rose-500 bg-rose-500/20 opacity-100 animate-shake"
                  )}
                >
                  {showKeyLabel && (
                    <span className="font-mono text-[9px] text-muted/60 sm:text-[10px]">
                      {cell.label}
                    </span>
                  )}
                </div>
              );
            }

            return (
              <CommandCardSlotButton
                key={slot.id}
                slot={slot}
                displayKey={displayKey}
                isTarget={isTarget}
                isCorrect={isCorrect}
                isWrongKey={isWrongKey}
                showKeyLabel={showKeyLabel}
                fadedKeyLabel={fadedKeyLabel}
                stepDisabled={stepDisabled}
                hintLevel={hintLevel}
                revealAnswer={revealAnswer}
                onSlotClick={onSlotClick}
              />
            );
          })
        )}
      </div>
    </div>
  );
});
