"use client";

import { useMemo, useState } from "react";
import { Popover } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

export interface PillSelectOption {
  id: string;
  label: string;
  subLabel?: string;
  icon?: string;
  badge?: string;
  searchTerms?: string[];
}

interface PillSelectProps {
  value: string;
  options: PillSelectOption[];
  onChange: (id: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  ariaLabel: string;
  className?: string;
  highlight?: boolean;
}

export function PillSelect({
  value,
  options,
  onChange,
  searchable = false,
  searchPlaceholder = "Tìm nhanh (không dấu / EN)...",
  ariaLabel,
  className,
  highlight = false,
}: PillSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const active = useMemo(
    () => options.find((o) => o.id === value) ?? options[0],
    [options, value]
  );

  const filtered = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    return filterAndSortFuzzy(options, query, (o) => [
      o.label,
      o.subLabel,
      ...(o.searchTerms ?? []),
    ]);
  }, [options, query, searchable]);

  return (
    <Popover isOpen={open} onOpenChange={(next) => {
      setOpen(next);
      if (!next) setQuery("");
    }}>
      <Popover.Trigger>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "inline-flex h-8 max-w-full items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold leading-none transition-colors cursor-pointer select-none",
            highlight
              ? "border-amber-400/50 bg-amber-500/10 text-[var(--foreground)] hover:bg-amber-500/15"
              : "border-[var(--border)] bg-[var(--surface-secondary)]/80 text-[var(--foreground)] hover:border-amber-400/50",
            className
          )}
        >
          {active?.icon && (
            <AoeIcon src={active.icon} alt={active.label} size={16} rounded="sm" />
          )}
          <span className="truncate">{active?.label}</span>
          {active?.badge && (
            <span className="font-mono text-[10px] text-[var(--muted)]">
              {active.badge}
            </span>
          )}
          <svg
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden
            className={cn(
              "shrink-0 text-[var(--muted)] transition-transform",
              open && "rotate-180"
            )}
          >
            <path
              d="M2.5 4.5L6 8L9.5 4.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </Popover.Trigger>

      <Popover.Content
        placement="bottom start"
        offset={6}
        className="z-50 w-72 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--overlay)] p-1.5 shadow-2xl"
      >
        <Popover.Dialog className="outline-none">
          {searchable && (
            <div className="mb-1.5 px-1 pt-0.5">
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}

          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="py-5 text-center text-xs text-[var(--muted)]">
                Không tìm thấy
              </div>
            ) : (
              filtered.map((opt) => {
                const selected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                      selected
                        ? "bg-amber-500/15 font-bold text-amber-600 dark:text-amber-300"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-secondary)]"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {opt.icon && (
                        <AoeIcon src={opt.icon} alt={opt.label} size={20} rounded="sm" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.subLabel && (
                          <div className="truncate text-[10px] font-normal text-[var(--muted)]">
                            {opt.subLabel}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {opt.badge && (
                        <span className="font-mono text-[10px] text-[var(--muted)]">
                          {opt.badge}
                        </span>
                      )}
                      {selected && (
                        <HugeiconsIcon
                          icon={CheckmarkCircle02Icon}
                          size={14}
                          className="text-amber-500"
                        />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
