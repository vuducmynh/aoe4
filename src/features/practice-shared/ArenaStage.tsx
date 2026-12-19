"use client";

import { memo, type ReactNode } from "react";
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
  idle: "bg-[radial-gradient(circle,oklch(0.769_0.188_70.08/0.14),transparent_70%)]",
  correct: "bg-[radial-gradient(circle,oklch(0.696_0.17_162.48/0.24),transparent_70%)]",
  wrong: "bg-[radial-gradient(circle,oklch(0.645_0.246_16.439/0.24),transparent_70%)]",
  "double-tap": "bg-[radial-gradient(circle,oklch(0.685_0.169_237.323/0.24),transparent_70%)]",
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
export const ArenaStage = memo(function ArenaStage({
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
        compact
          ? "gap-2 py-1.5 sm:gap-2.5 sm:py-3"
          : "gap-2.5 py-2 sm:gap-3.5 sm:py-5",
        className
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 -z-10 max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full",
          compact ? "h-56 w-56 sm:h-64 sm:w-64" : "h-64 w-64 sm:h-80 sm:w-80",
          HALO_BY_TONE[tone]
        )}
      />

      {eyebrow && (
        <div className="text-xs font-semibold text-muted">{eyebrow}</div>
      )}

      {iconSrc && (
        <AoeIcon
          src={iconSrc}
          alt={iconAlt ?? title}
          size={compact ? 52 : 68}
          sizeClassName={
            compact ? "size-12 sm:size-[52px]" : "size-14 sm:size-[68px]"
          }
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
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        {note && (
          <p className="mx-auto max-w-lg text-xs text-muted/90">{note}</p>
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
});
