"use client";

import type { ReactNode } from "react";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { cn } from "@/shared/utils/cn";

export type ArenaStageTone = "idle" | "correct" | "wrong" | "double-tap";

export interface ArenaStageProps {
  tone: ArenaStageTone;
  iconSrc?: string;
  iconAlt?: string;
  eyebrow?: ReactNode;
  title: string;
  subtitle?: string;
  note?: string;
  children?: ReactNode;
  feedback?: ReactNode;
  compact?: boolean;
  className?: string;
}

const HALO_BY_TONE: Record<ArenaStageTone, string> = {
  idle: "bg-amber-500/12",
  correct: "bg-emerald-500/25",
  wrong: "bg-rose-500/25",
  "double-tap": "bg-sky-500/25",
};

const ICON_RING_BY_TONE: Record<ArenaStageTone, string> = {
  idle: "ring-amber-400/45",
  correct: "scale-105 ring-emerald-400",
  wrong: "animate-shake ring-rose-400",
  "double-tap": "ring-sky-400/70",
};

/**
 * Shared flat Open Atmospheric Stage used across Solo, Combo, Learn, and Grid views.
 */
export function ArenaStage({
  tone,
  iconSrc,
  iconAlt,
  eyebrow,
  title,
  subtitle,
  note,
  children,
  feedback,
  compact = false,
  className,
}: ArenaStageProps) {
  return (
    <section
      className={cn(
        "relative flex flex-1 flex-col items-center justify-center text-center",
        compact ? "gap-2.5 py-2 sm:py-3" : "gap-3.5 py-3 sm:py-5",
        className
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-colors duration-200",
          compact ? "h-44 w-44" : "h-56 w-56",
          HALO_BY_TONE[tone]
        )}
      />

      {eyebrow && (
        <div className="text-xs font-semibold text-[var(--muted)]">
          {eyebrow}
        </div>
      )}

      {iconSrc && (
        <AoeIcon
          src={iconSrc}
          alt={iconAlt ?? title}
          size={compact ? 52 : 68}
          rounded="lg"
          className={cn(
            "shadow-xl ring-2 transition-transform duration-150",
            ICON_RING_BY_TONE[tone]
          )}
        />
      )}

      <header className="space-y-0.5">
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl lg:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-[var(--muted)]">{subtitle}</p>
        )}
        {note && (
          <p className="mx-auto max-w-lg text-xs text-[var(--muted)]/90">
            {note}
          </p>
        )}
      </header>

      {children}

      {feedback !== undefined && (
        <div
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-center",
            compact ? "min-h-[28px]" : "min-h-[36px]"
          )}
        >
          {feedback}
        </div>
      )}
    </section>
  );
}
