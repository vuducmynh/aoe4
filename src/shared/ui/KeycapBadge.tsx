"use client";

import type { NormalizedKeyCombo } from "@/domains/rkp";
import { cn } from "@/shared/utils/cn";

interface KeycapBadgeProps {
  combo?: NormalizedKeyCombo | null;
  tokens?: string[];
  size?: "sm" | "md" | "lg";
  tone?: "default" | "accent" | "success" | "danger" | "muted";
  className?: string;
}

export function KeycapBadge({
  combo,
  tokens,
  size = "md",
  tone = "default",
  className,
}: KeycapBadgeProps) {
  const displayTokens = tokens ?? combo?.tokens ?? ["Chưa gán"];
  const isUnbound = !tokens && !combo;

  const sizeClass =
    size === "sm"
      ? "px-1.5 py-0.5 text-[11px] min-w-[1.5rem]"
      : size === "lg"
        ? "px-3 py-1.5 text-sm min-w-[2.4rem]"
        : "px-2 py-1 text-xs min-w-[1.85rem]";

  const toneClass = isUnbound
    ? "border-dashed border-zinc-500/40 bg-zinc-500/10 text-zinc-400"
    : tone === "accent"
      ? "border-amber-400/60 bg-amber-500/15 text-amber-600 dark:text-amber-300 shadow-[0_2px_0_rgba(180,120,20,0.45)]"
      : tone === "success"
        ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 shadow-[0_2px_0_rgba(16,185,129,0.4)]"
        : tone === "danger"
          ? "border-rose-400/60 bg-rose-500/15 text-rose-600 dark:text-rose-300 shadow-[0_2px_0_rgba(244,63,94,0.4)]"
          : tone === "muted"
            ? "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--muted)]"
            : "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)] shadow-[0_2px_0_rgba(0,0,0,0.28)]";

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {displayTokens.map((tok, idx) => (
        <span key={`${tok}-${idx}`} className="inline-flex items-center gap-1">
          {idx > 0 && tok !== "×2" && (
            <span className="text-[10px] font-semibold text-[var(--muted)]">+</span>
          )}
          <kbd
            className={cn(
              "inline-flex items-center justify-center rounded-md border font-mono font-semibold leading-none tracking-tight select-none",
              sizeClass,
              tok === "×2"
                ? "border-sky-400/60 bg-sky-500/15 text-sky-600 dark:text-sky-300"
                : toneClass
            )}
          >
            {tok}
          </kbd>
        </span>
      ))}
    </span>
  );
}
