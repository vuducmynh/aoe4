"use client";

import { memo } from "react";
import type { NormalizedKeyCombo } from "@/domains/rkp";
import { cn } from "@/shared/utils/cn";

export interface KeycapBadgeProps {
  combo?: NormalizedKeyCombo | null;
  tokens?: string[];
  size?: "sm" | "md" | "lg";
  tone?: "default" | "accent" | "success" | "danger" | "muted";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<KeycapBadgeProps["size"]>, string> = {
  sm: "px-1.5 py-0.5 text-[11px] min-w-[1.5rem]",
  md: "px-2 py-1 text-xs min-w-[1.85rem]",
  lg: "px-3 py-1.5 text-sm min-w-[2.4rem]",
};

const TONE_CLASSES: Record<NonNullable<KeycapBadgeProps["tone"]>, string> = {
  accent:
    "border-amber-400/60 bg-amber-500/15 text-amber-700 dark:text-amber-300 shadow-[0_2px_0_rgba(180,120,20,0.45)]",
  success:
    "border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-[0_2px_0_rgba(16,185,129,0.4)]",
  danger:
    "border-rose-400/60 bg-rose-500/15 text-rose-700 dark:text-rose-300 shadow-[0_2px_0_rgba(244,63,94,0.4)]",
  muted: "border-border bg-surface-secondary text-muted",
  default:
    "border-border bg-surface-secondary text-foreground shadow-[0_2px_0_rgba(0,0,0,0.28)]",
};

const UNBOUND_CLASS = "border-dashed border-zinc-500/40 bg-zinc-500/10 text-muted";

const DOUBLE_TAP_PILL_CLASSES: Record<
  NonNullable<KeycapBadgeProps["size"]>,
  { badge: string; trailingSpace: string }
> = {
  sm: {
    badge: "-top-1.5 -right-2 px-1 py-[1px] text-[8px]",
    trailingSpace: "mr-1.5",
  },
  md: {
    badge: "-top-2 -right-2.5 px-1 py-0.5 text-[9px]",
    trailingSpace: "mr-2",
  },
  lg: {
    badge: "-top-2 -right-2.5 px-1.5 py-0.5 text-[10px]",
    trailingSpace: "mr-2",
  },
};

export const KeycapBadge = memo(function KeycapBadge({
  combo,
  tokens,
  size = "md",
  tone = "default",
  className,
}: KeycapBadgeProps) {
  const rawTokens = tokens ?? combo?.tokens ?? ["Chưa gán"];
  const isUnbound = !tokens && !combo;
  const hasDoubleTap = !isUnbound && rawTokens.includes("×2");
  const displayTokens = hasDoubleTap
    ? rawTokens.filter((tok) => tok !== "×2")
    : rawTokens;
  const sizeClass = SIZE_CLASSES[size];
  const toneClass = isUnbound ? UNBOUND_CLASS : TONE_CLASSES[tone];
  const doubleTapStyle = DOUBLE_TAP_PILL_CLASSES[size];

  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center gap-1",
        hasDoubleTap && doubleTapStyle.trailingSpace,
        className
      )}
    >
      {displayTokens.map((tok, idx) => {
        const attachDoubleTap = hasDoubleTap && idx === displayTokens.length - 1;
        return (
          <span key={`${tok}-${idx}`} className="inline-flex items-center gap-1">
            {idx > 0 && (
              <span className="text-[10px] font-semibold text-muted">+</span>
            )}
            <kbd
              className={cn(
                "relative inline-flex items-center justify-center rounded-md border font-mono font-semibold leading-none tracking-tight select-none",
                sizeClass,
                toneClass
              )}
            >
              {tok}
              {attachDoubleTap && (
                <span
                  aria-label="bấm đúp 2 lần"
                  title="Bấm đúp 2 lần"
                  className={cn(
                    "pointer-events-none absolute z-10 rounded-full bg-sky-500 font-mono font-extrabold leading-none text-white shadow-sm ring-2 ring-surface",
                    doubleTapStyle.badge
                  )}
                >
                  ×2
                </span>
              )}
            </kbd>
          </span>
        );
      })}
    </span>
  );
});
