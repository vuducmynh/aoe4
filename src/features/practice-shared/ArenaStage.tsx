"use client";

import { memo, type ReactNode } from "react";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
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
  /** Optional inline badge or compact action rendered beside the title. */
  headerAction?: ReactNode;
  children?: ReactNode;
  feedback?: ReactNode;
  /** Optional compact footer slot rendered directly beneath feedback. */
  footer?: ReactNode;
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

const NOTE_TOOLTIP_MIN_LENGTH = 60;

/**
 * Shared compact Horizontal Open Atmospheric Stage used across Solo, Combo, Learn, and Grid views.
 */
export const ArenaStage = memo(function ArenaStage({
  tone,
  iconSrc,
  iconAlt,
  eyebrow,
  title,
  subtitle,
  note,
  headerAction,
  children,
  feedback,
  footer,
  compact = false,
  className,
}: ArenaStageProps) {
  const hasIcon = Boolean(iconSrc);

  const noteElement = note ? (
    <span
      className={cn(
        "line-clamp-2 text-[11px] leading-snug text-muted/90 sm:text-xs",
        !hasIcon && "mx-auto max-w-lg"
      )}
    >
      {note}
    </span>
  ) : null;

  return (
    <section
      className={cn(
        "relative flex w-full flex-col items-center justify-center text-center",
        compact
          ? "gap-1.5 py-1 sm:gap-2 sm:py-2"
          : "gap-2 py-1.5 sm:gap-2.5 sm:py-2.5",
        className
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 -z-10 max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full",
          compact ? "h-40 w-40 sm:h-48 sm:w-48" : "h-44 w-44 sm:h-52 sm:w-52",
          HALO_BY_TONE[tone]
        )}
      />

      <div
        className={cn(
          "flex w-full max-w-2xl items-center justify-center",
          hasIcon ? "gap-3 sm:gap-3.5" : "flex-col"
        )}
      >
        {hasIcon && (
          <AoeIcon
            src={iconSrc}
            alt={iconAlt ?? title}
            size={48}
            sizeClassName="size-11 sm:size-12"
            rounded="lg"
            className={cn(
              "shrink-0 shadow-lg ring-2 transition-transform duration-150",
              ICON_RING_BY_TONE[tone]
            )}
          />
        )}

        <header
          className={cn(
            "min-w-0 space-y-0.5",
            hasIcon ? "text-left" : "w-full text-center"
          )}
        >
          {eyebrow && (
            <div
              className={cn(
                "flex flex-wrap items-center gap-1.5 text-[11px] font-semibold leading-tight text-muted",
                hasIcon ? "justify-start" : "justify-center"
              )}
            >
              {eyebrow}
            </div>
          )}

          <div
            className={cn(
              "flex flex-wrap items-baseline gap-x-2 gap-y-0.5",
              hasIcon ? "justify-start" : "justify-center"
            )}
          >
            <h1 className="text-lg font-extrabold leading-tight tracking-tight sm:text-xl lg:text-2xl">
              {title}
            </h1>
            {headerAction && (
              <div className="inline-flex shrink-0 items-center self-center">
                {headerAction}
              </div>
            )}
          </div>

          {subtitle && (
            <p className="text-[11px] leading-snug text-muted sm:text-xs">
              {subtitle}
            </p>
          )}

          {noteElement &&
            (note && note.length > NOTE_TOOLTIP_MIN_LENGTH ? (
              <AppTooltip
                content={note}
                placement="bottom"
                triggerClassName={cn(
                  "block max-w-full min-w-0",
                  !hasIcon && "mx-auto max-w-lg"
                )}
                contentClassName="max-w-xs sm:max-w-sm"
              >
                {noteElement}
              </AppTooltip>
            ) : (
              noteElement
            ))}
        </header>
      </div>

      {children}

      {feedback !== undefined && (
        <div
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-center",
            compact ? "min-h-[26px]" : "min-h-[32px]"
          )}
        >
          {feedback}
        </div>
      )}

      {footer}
    </section>
  );
});
