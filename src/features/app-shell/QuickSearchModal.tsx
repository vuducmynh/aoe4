"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  FlashIcon,
  Grid02Icon,
  KeyboardIcon,
} from "@hugeicons/core-free-icons";
import {
  CIVILIZATIONS,
  COMMANDS_CATALOG,
  getCommandSearchFields,
} from "@/domains/aoe4";
import { resolveCommandCombos } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

interface SearchResultItem {
  id: string;
  kind: "hotkey" | "combo" | "civ";
  title: string;
  subtitle: string;
  icon?: string;
  href: string;
  keyTokens?: string[];
  searchFields: string[];
}

export function QuickSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { activeProfile, resolvedCombos, excludedSet } = useApp();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allEntries = useMemo<SearchResultItem[]>(() => {
    const out: SearchResultItem[] = [];

    // 1. Hotkeys
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      const primary = combos[0];
      out.push({
        id: `hk:${meta.command}`,
        kind: "hotkey",
        title: meta.shortVi,
        subtitle: `${meta.nameVi} · ${meta.nameEn}`,
        icon: meta.icon,
        href: `/learn?cmd=${encodeURIComponent(meta.command)}`,
        keyTokens: primary.tokens,
        searchFields: getCommandSearchFields(meta, primary.displayLabel),
      });
    }

    // 2. Combos
    for (const combo of resolvedCombos) {
      out.push({
        id: `cb:${combo.id}`,
        kind: "combo",
        title: combo.titleVi,
        subtitle: combo.steps.map((s) => s.primary?.shortLabel ?? "?").join(" → "),
        icon: combo.heroIcon,
        href: `/combo?id=${encodeURIComponent(combo.id)}`,
        searchFields: [
          combo.titleVi,
          combo.subtitleVi,
          combo.category,
          ...combo.steps.map((s) => s.labelVi),
          ...combo.steps.map((s) => s.primary?.shortLabel ?? ""),
        ],
      });
    }

    // 3. Civilizations (Grid)
    for (const civ of CIVILIZATIONS) {
      out.push({
        id: `civ:${civ.code}`,
        kind: "civ",
        title: `Lưới Grid — ${civ.nameVi}`,
        subtitle: civ.nameEn,
        icon: civ.flag,
        href: `/grid?civ=${encodeURIComponent(civ.code)}`,
        searchFields: [civ.nameVi, civ.nameEn, civ.code, "grid", "xay nha"],
      });
    }

    return out;
  }, [activeProfile, excludedSet, resolvedCombos]);

  const results = useMemo(() => {
    if (!query.trim()) {
      return allEntries.slice(0, 10);
    }
    return filterAndSortFuzzy(allEntries, query, (i) => i.searchFields).slice(0, 12);
  }, [allEntries, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!open) return null;

  const navigateItem = (item: SearchResultItem) => {
    onClose();
    router.push(item.href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh phím tắt"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && results[selectedIdx]) {
                e.preventDefault();
                navigateItem(results[selectedIdx]);
              }
            }}
            placeholder="Tìm phím, combo, civ (VN không dấu hoặc EN: tc, rax, proxy, nha linh, delhi...)"
            className="w-full bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          <kbd className="rounded-md border border-[var(--border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--muted)]">
              Không tìm thấy kết quả cho &ldquo;{query}&rdquo;
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => navigateItem(item)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer",
                    idx === selectedIdx
                      ? "bg-amber-500/15 text-[var(--foreground)]"
                      : "hover:bg-[var(--surface-secondary)]"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AoeIcon src={item.icon} alt={item.title} size={32} rounded="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">
                          {item.title}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                          <HugeiconsIcon
                            icon={
                              item.kind === "combo"
                                ? FlashIcon
                                : item.kind === "civ"
                                  ? Grid02Icon
                                  : KeyboardIcon
                            }
                            size={11}
                          />
                          {item.kind === "combo"
                            ? "Combo"
                            : item.kind === "civ"
                              ? "Grid"
                              : "Phím"}
                        </span>
                      </div>
                      <div className="truncate text-xs text-[var(--muted)]">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.keyTokens && (
                      <KeycapBadge tokens={item.keyTokens} size="sm" tone="accent" />
                    )}
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      size={14}
                      className="text-[var(--muted)]"
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
