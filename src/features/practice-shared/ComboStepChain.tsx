"use client";

import { memo } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import type { ComboLessonSpec, ResolvedComboStep } from "@/domains/curriculum";
import type { HintLevel } from "@/domains/practice";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { cn } from "@/shared/utils/cn";

export const DIFFICULTY_CHIP_META: Record<
  ComboLessonSpec["difficulty"],
  { labelVi: string; color: "success" | "warning" | "danger" }
> = {
  basic: { labelVi: "Cơ bản", color: "success" },
  intermediate: { labelVi: "Trung cấp", color: "warning" },
  pro: { labelVi: "Pro", color: "danger" },
};

export interface ComboStepChainProps {
  steps: ResolvedComboStep[];
  currentStepIdx: number;
  completed: boolean;
  isWrong: boolean;
  /** Optional active demo step index (used in LearnHubView playback). */
  playingStepIdx?: number | null;
  /** Controls progressive hint visibility (defaults to always visible `"show"`). */
  hintLevel?: HintLevel;
  revealAllSteps?: boolean;
  /** When provided, steps render as interactive buttons (used in LearnHubView). */
  onStepClick?: (stepIdx: number) => void;
}

/**
 * Shared SSOT combo step chain rendered identically across LearnHubView and ComboPracticeView.
 */
export const ComboStepChain = memo(function ComboStepChain({
  steps,
  currentStepIdx,
  completed,
  isWrong,
  playingStepIdx = null,
  hintLevel = "show",
  revealAllSteps = false,
  onStepClick,
}: ComboStepChainProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      {steps.map((step, idx) => {
        const isDemo = playingStepIdx === idx;
        const isDone = completed || idx < currentStepIdx;
        const isActive =
          playingStepIdx === null && !completed && idx === currentStepIdx;
        const highlighted = isDemo || isActive;
        const showKeycap =
          Boolean(onStepClick) ||
          isDone ||
          revealAllSteps ||
          hintLevel !== "hide";
        const isFaded =
          !onStepClick && !isDone && !revealAllSteps && hintLevel === "fade";

        const cardClass = cn(
          "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all sm:px-3 sm:py-2",
          isDone
            ? "border-emerald-400/70 bg-emerald-500/15"
            : highlighted
              ? isWrong && isActive
                ? "border-rose-400 bg-rose-500/15 ring-2 ring-rose-400/45"
                : "border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/55 scale-[1.03]"
              : onStepClick
                ? "border-border bg-surface/75 hover:border-amber-400/50"
                : "border-border bg-surface/70 opacity-60",
          onStepClick &&
            "touch-key cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        );

        const content = (
          <>
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold",
                isDone
                  ? "bg-emerald-500 text-white"
                  : highlighted
                    ? "bg-amber-400 text-slate-950"
                    : "bg-surface-tertiary text-muted"
              )}
            >
              {isDone ? "✓" : idx + 1}
            </span>
            <AoeIcon
              src={step.icon}
              alt={step.labelVi}
              size={onStepClick ? 26 : 28}
              rounded="sm"
            />
            <div className="text-left">
              <div className="text-xs font-bold leading-tight">{step.labelVi}</div>
              <div className="mt-0.5">
                {showKeycap ? (
                  <KeycapBadge
                    combo={step.primary}
                    size="sm"
                    tone={isDone ? "success" : highlighted ? "accent" : "muted"}
                    className={isFaded ? "opacity-35" : undefined}
                  />
                ) : (
                  <span className="font-mono text-[10px] text-muted">?</span>
                )}
              </div>
            </div>
          </>
        );

        return (
          <div key={step.id} className="flex items-center gap-1.5">
            {idx > 0 && (
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                className={isDone ? "text-emerald-500" : "text-muted"}
              />
            )}
            {onStepClick ? (
              <button
                type="button"
                onClick={() => onStepClick(idx)}
                className={cardClass}
              >
                {content}
              </button>
            ) : (
              <div className={cardClass}>{content}</div>
            )}
          </div>
        );
      })}
    </div>
  );
});
