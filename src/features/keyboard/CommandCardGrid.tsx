"use client";

import type { GridSlotItem } from "@/domains/aoe4";
import type { HintLevel } from "@/domains/practice";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { cn } from "@/shared/utils/cn";

const GRID_KEYS: string[][] = [
  ["Q", "W", "E", "R", "T"],
  ["A", "S", "D", "F", "G"],
  ["Z", "X", "C", "V", "Del"],
];

interface CommandCardGridProps {
  slots: GridSlotItem[];
  activeSlotId?: string | null;
  correctSlotId?: string | null;
  wrongKeyLabel?: string | null;
  hintLevel?: HintLevel;
  revealAnswer?: boolean;
  onSlotClick?: (slot: GridSlotItem) => void;
  titleVi?: string;
}

export function CommandCardGrid({
  slots,
  activeSlotId,
  correctSlotId,
  wrongKeyLabel,
  hintLevel = "show",
  revealAnswer = false,
  onSlotClick,
  titleVi = "Thẻ Lệnh AOE4 (3×5 Grid)",
}: CommandCardGridProps) {
  const slotByPos = new Map<string, GridSlotItem>();
  for (const s of slots) {
    slotByPos.set(`${s.row}:${s.col}`, s);
  }

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-2.5 shadow-md sm:p-3.5">
      <div className="mb-2 flex items-center justify-between sm:mb-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
          {titleVi}
        </span>
        <span className="hidden font-mono text-[10px] text-amber-500 sm:inline">
          Q-W-E-R-T / A-S-D-F-G / Z-X-C-V
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {GRID_KEYS.map((rowKeys, r) =>
          rowKeys.map((keyLetter, c) => {
            const slot = slotByPos.get(`${r}:${c}`);
            const isTarget = Boolean(slot && slot.id === activeSlotId);
            const isCorrect = Boolean(slot && slot.id === correctSlotId);
            const isWrongKey = Boolean(
              wrongKeyLabel && wrongKeyLabel.toUpperCase() === keyLetter.toUpperCase()
            );

            const showKeyLabel =
              revealAnswer || isCorrect || hintLevel === "show" || hintLevel === "fade";
            const fadedKeyLabel = !revealAnswer && !isCorrect && hintLevel === "fade";

            if (!slot) {
              return (
                <div
                  key={`${r}-${c}`}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)]/50 bg-[var(--background)]/40 opacity-50 sm:rounded-xl",
                    isWrongKey && "border-rose-500 bg-rose-500/20 opacity-100 animate-shake"
                  )}
                >
                  {showKeyLabel && (
                    <span className="font-mono text-[9px] text-[var(--muted)]/60 sm:text-[10px]">
                      {keyLetter}
                    </span>
                  )}
                </div>
              );
            }

            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => onSlotClick?.(slot)}
                title={`${slot.nameVi} (${slot.nameEn}) — Phím ${slot.defaultKey}`}
                className={cn(
                  "touch-key group relative flex aspect-square flex-col items-center justify-center rounded-lg border p-1 transition-all cursor-pointer sm:rounded-xl sm:p-1.5",
                  isCorrect
                    ? "border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/70 scale-[1.03]"
                    : isWrongKey
                      ? "border-rose-400 bg-rose-500/20 ring-2 ring-rose-400/70 animate-shake"
                      : isTarget && (hintLevel !== "hide" || revealAnswer)
                        ? "border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/75 shadow-[0_0_18px_rgba(245,180,45,0.28)]"
                        : "border-[var(--border)] bg-[var(--surface-secondary)] hover:border-amber-400/50 hover:bg-[var(--surface-tertiary)]"
                )}
              >
                <AoeIcon
                  src={slot.icon}
                  alt={slot.nameVi}
                  size={40}
                  rounded="md"
                  className="h-7! w-7! sm:h-10! sm:w-10!"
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
                          : "bg-slate-950/85 text-amber-200 border border-amber-400/30",
                      fadedKeyLabel && "opacity-35"
                    )}
                  >
                    {slot.defaultKey}
                  </span>
                )}

                <span className="mt-0.5 line-clamp-1 w-full text-center text-[9px] font-medium leading-tight text-[var(--foreground)] sm:mt-1 sm:text-[10px]">
                  {slot.nameVi}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
