"use client";

import { memo } from "react";
import { getMainKeyToken, type NormalizedKeyCombo } from "@/domains/rkp";
import { cn } from "@/shared/utils/cn";

export interface MissingModifierHintProps {
  missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
  targetCombo?: NormalizedKeyCombo | null;
  isTouch: boolean;
  className?: string;
}

/**
 * Shared SSOT missing-modifier coaching pill across Solo, Combo, Grid, and Learn views.
 */
export const MissingModifierHint = memo(function MissingModifierHint({
  missingModifiers,
  targetCombo,
  isTouch,
  className,
}: MissingModifierHintProps) {
  if (!missingModifiers || missingModifiers.length === 0) {
    return null;
  }

  const modsLabel = missingModifiers.join(" + ");
  const mainKey = getMainKeyToken(targetCombo);
  const actionHint = mainKey
    ? isTouch
      ? `Chạm giữ ${modsLabel} trước rồi bấm ${mainKey}`
      : `Giữ ${modsLabel} rồi bấm ${mainKey}`
    : isTouch
      ? `Chạm giữ ${modsLabel} trước`
      : `Giữ ${modsLabel}`;

  return (
    <p
      className={cn(
        "rounded-full border border-sky-400/50 bg-sky-500/12 px-3 py-0.5 text-xs font-bold text-sky-700 dark:text-sky-300",
        className
      )}
    >
      Thiếu {modsLabel}! {actionHint}
    </p>
  );
});
