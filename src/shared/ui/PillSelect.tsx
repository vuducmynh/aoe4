"use client";

import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Popover } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { SearchInput } from "@/shared/ui/SearchInput";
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
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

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

  const safeHighlightedIdx =
    filtered.length > 0 ? Math.min(highlightedIdx, filtered.length - 1) : 0;

  const scrollOptionIntoView = useCallback((idx: number) => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-opt-idx="${idx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, []);

  const commitSelection = useCallback(
    (id: string) => {
      onChange(id);
      setOpen(false);
      setQuery("");
      setHighlightedIdx(0);
    },
    [onChange]
  );

  const handleListKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (filtered.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = (safeHighlightedIdx + 1) % filtered.length;
        setHighlightedIdx(next);
        scrollOptionIntoView(next);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const next = (safeHighlightedIdx - 1 + filtered.length) % filtered.length;
        setHighlightedIdx(next);
        scrollOptionIntoView(next);
      } else if (e.key === "Enter") {
        const picked = filtered[safeHighlightedIdx];
        if (picked) {
          e.preventDefault();
          commitSelection(picked.id);
        }
      }
    },
    [commitSelection, filtered, safeHighlightedIdx, scrollOptionIntoView]
  );

  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (next) {
        const currentIdx = Math.max(
          0,
          options.findIndex((o) => o.id === value)
        );
        setHighlightedIdx(currentIdx);
      } else {
        setQuery("");
        setHighlightedIdx(0);
      }
    },
    [options, value]
  );

  return (
    <Popover isOpen={open} onOpenChange={handleOpenChange}>
      <AppTooltip
        disabled={open || !active}
        placement="bottom"
        delay={160}
        triggerClassName={cn("inline-flex max-w-full", className)}
        content={
          active ? (
            <div className="space-y-0.5">
              <div className="font-bold leading-snug">{active.label}</div>
              {active.subLabel && (
                <div className="text-[11px] font-normal leading-snug text-muted">
                  {active.subLabel}
                </div>
              )}
            </div>
          ) : null
        }
      >
        <Popover.Trigger<"button">
          render={(domProps) => {
            const { role: _role, className: triggerClass, ...btnProps } = domProps;
            void _role;
            return (
              <button
                {...btnProps}
                type="button"
                aria-label={ariaLabel}
                aria-expanded={open}
                aria-haspopup="listbox"
                className={cn(
                  triggerClass,
                  "touch-key inline-flex h-8 max-w-full items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold leading-none transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  highlight
                    ? "border-amber-400/50 bg-amber-500/10 text-foreground hover:bg-amber-500/15"
                    : "border-border bg-surface-secondary/80 text-foreground hover:border-amber-400/50",
                  className
                )}
              />
            );
          }}
        >
          {active?.icon && (
            <AoeIcon src={active.icon} alt={active.label} size={16} rounded="sm" />
          )}
          <span className="truncate">{active?.label}</span>
          {active?.badge && (
            <span className="shrink-0 font-mono text-[10px] text-muted">{active.badge}</span>
          )}
          <svg
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden
            className={cn(
              "shrink-0 text-muted transition-transform",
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
        </Popover.Trigger>
      </AppTooltip>

      <Popover.Content
        placement="bottom start"
        offset={6}
        className="z-70 w-80 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-border bg-overlay p-1.5 shadow-2xl sm:w-96"
      >
        <Popover.Dialog className="outline-none">
          <div onKeyDown={handleListKeyDown}>
            {searchable && (
            <div className="mb-1.5 px-1 pt-0.5">
              <SearchInput
                autoFocus
                surface="background"
                value={query}
                onValueChange={(next) => {
                  setQuery(next);
                  setHighlightedIdx(0);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="px-2.5 py-1.5"
              />
            </div>
          )}

          <div
            ref={listRef}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-64 space-y-0.5 overflow-y-auto"
          >
            {filtered.length === 0 ? (
              <div className="py-5 text-center text-xs text-muted">
                Không tìm thấy
              </div>
            ) : (
              filtered.map((opt, idx) => {
                const selected = opt.id === value;
                const highlighted = idx === safeHighlightedIdx;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-opt-idx={idx}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => commitSelection(opt.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      selected
                        ? "bg-amber-500/15 font-bold text-amber-700 dark:text-amber-300"
                        : highlighted
                          ? "bg-surface-secondary text-foreground"
                          : "text-foreground hover:bg-surface-secondary"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {opt.icon && (
                        <AoeIcon src={opt.icon} alt={opt.label} size={20} rounded="sm" />
                      )}
                      <div className="min-w-0">
                        <div className="line-clamp-2 leading-snug">{opt.label}</div>
                        {opt.subLabel && (
                          <div className="mt-0.5 line-clamp-1 text-[10px] font-normal text-muted">
                            {opt.subLabel}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {opt.badge && (
                        <span className="font-mono text-[10px] text-muted">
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
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
