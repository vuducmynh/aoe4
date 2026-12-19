"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  FlashIcon,
  Grid02Icon,
  KeyboardIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import {
  CIVILIZATIONS,
  COMMANDS_CATALOG,
  getCommandSearchFields,
} from "@/domains/aoe4";
import { getComboSearchFields } from "@/domains/curriculum";
import { resolveCommandCombos } from "@/domains/rkp";
import { useProfile } from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

interface SearchResultItem {
  id: string;
  kind: "hotkey" | "combo" | "civ" | "tool";
  title: string;
  subtitle: string;
  icon?: string;
  href: string;
  keyTokens?: string[];
  unbound?: boolean;
  fullDetail?: string;
  searchFields: string[];
}

export function QuickSearchModal({
  open = true,
  onClose,
}: {
  open?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { activeProfile, isCustomProfile, resolvedCombos, excludedSet } =
    useProfile();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  const allEntries = useMemo<SearchResultItem[]>(() => {
    const out: SearchResultItem[] = [];

    // 1. Hotkeys (resolved dynamically against activeProfile; omit Valdy-specific notes on custom profiles)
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
        fullDetail: isCustomProfile ? undefined : meta.valdemarNoteVi,
        searchFields: [
          ...getCommandSearchFields(meta, primary.displayLabel),
          primary.shortLabel,
        ],
      });
    }

    // 2. Combos (unbound combos are badged and routed to Learn hub instead of broken /combo)
    for (const combo of resolvedCombos) {
      out.push({
        id: `cb:${combo.id}`,
        kind: "combo",
        title: combo.titleVi,
        subtitle: combo.steps.map((s) => s.primary?.shortLabel ?? "?").join(" → "),
        icon: combo.heroIcon,
        href: combo.hasUnboundStep
          ? "/learn?tab=combos"
          : `/combo?id=${encodeURIComponent(combo.id)}`,
        unbound: combo.hasUnboundStep,
        fullDetail: isCustomProfile
          ? combo.subtitleVi
          : combo.proTipVi || combo.subtitleVi,
        searchFields: getComboSearchFields(combo),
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

    // 4. Free Keys Explorer shortcut
    out.push({
      id: "tool:free-keys",
      kind: "tool",
      title: "Phím trống",
      subtitle: `Tra cứu phím còn trống (${activeProfile.name})`,
      href: "/inspect?mode=free",
      searchFields: [
        "phim trong",
        "trong",
        "free",
        "free keys",
        "chua gan",
        "unbound",
        "kiem tra phim",
        "inspect",
      ],
    });

    return out;
  }, [activeProfile, excludedSet, isCustomProfile, resolvedCombos]);

  const results = useMemo(() => {
    if (!query.trim()) {
      return allEntries.slice(0, 10);
    }
    return filterAndSortFuzzy(allEntries, query, (i) => i.searchFields).slice(0, 12);
  }, [allEntries, query]);

  const safeSelectedIdx =
    results.length > 0 ? Math.min(selectedIdx, results.length - 1) : 0;

  const navigateItem = useCallback(
    (item: SearchResultItem) => {
      onClose();
      router.push(item.href);
    },
    [onClose, router]
  );

  // Body scroll lock while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Global keyboard navigation + Escape even if focus leaves the input
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowDown" && results.length > 0) {
        e.preventDefault();
        setSelectedIdx((i) => {
          const next = Math.min(results.length - 1, Math.min(i, results.length - 1) + 1);
          const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${next}"]`);
          el?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "ArrowUp" && results.length > 0) {
        e.preventDefault();
        setSelectedIdx((i) => {
          const next = Math.max(0, Math.min(i, results.length - 1) - 1);
          const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${next}"]`);
          el?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "Enter" && results[safeSelectedIdx]) {
        e.preventDefault();
        navigateItem(results[safeSelectedIdx]);
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [navigateItem, onClose, open, results, safeSelectedIdx]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh phím tắt"
      className="fixed inset-0 z-60 flex items-start justify-center bg-black/60 p-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder="Tìm phím, combo, civ (VN không dấu hoặc EN: tc, rax, proxy, nha linh, delhi...)"
            aria-label="Tìm nhanh phím, combo, văn minh"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none"
          />
          <kbd className="rounded-md border border-border bg-surface-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted">
              Không tìm thấy kết quả cho &ldquo;{query}&rdquo;
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item, idx) => (
                <AppTooltip
                  key={item.id}
                  placement="right"
                  delay={180}
                  shouldSkipAnimation
                  triggerClassName="block w-full min-w-0"
                  content={
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold leading-snug text-overlay-foreground">
                          {item.title}
                        </span>
                        {item.keyTokens && (
                          <KeycapBadge
                            tokens={item.keyTokens}
                            size="sm"
                            tone="accent"
                            className="shrink-0"
                          />
                        )}
                      </div>
                      <div className="text-[11px] font-normal leading-snug text-muted">
                        {item.subtitle}
                      </div>
                      {item.fullDetail && (
                        <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
                          {item.fullDetail}
                        </p>
                      )}
                    </div>
                  }
                >
                  <button
                    type="button"
                    data-idx={idx}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => navigateItem(item)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      idx === safeSelectedIdx
                        ? "bg-amber-500/15 text-foreground"
                        : "hover:bg-surface-secondary"
                    )}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      {item.kind === "tool" ? (
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-emerald-400/45 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                          <HugeiconsIcon
                            icon={Search01Icon}
                            size={16}
                            strokeWidth={2.2}
                          />
                        </div>
                      ) : (
                        <AoeIcon
                          src={item.icon}
                          alt={item.title}
                          size={32}
                          rounded="md"
                          className="mt-0.5"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="line-clamp-2 text-sm font-semibold leading-snug">
                            {item.title}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted">
                            <HugeiconsIcon
                              icon={
                                item.kind === "combo"
                                  ? FlashIcon
                                  : item.kind === "civ"
                                    ? Grid02Icon
                                    : item.kind === "tool"
                                      ? Search01Icon
                                      : KeyboardIcon
                              }
                              size={11}
                            />
                            {item.kind === "combo"
                              ? "Combo"
                              : item.kind === "civ"
                                ? "Grid"
                                : item.kind === "tool"
                                  ? "Tra cứu"
                                  : "Phím"}
                          </span>
                          {item.unbound && (
                            <span className="inline-flex shrink-0 items-center rounded border border-dashed border-amber-400/50 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                              Thiếu phím
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">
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
                        className="text-muted"
                      />
                    </div>
                  </button>
                </AppTooltip>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/75 bg-background/50 px-3.5 py-2">
          <span className="truncate font-mono text-[11px] text-muted">
            {activeProfile.name}
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push("/inspect?mode=free");
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 transition-colors hover:border-emerald-400 hover:bg-emerald-500/20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-emerald-300"
          >
            <span>Phím trống</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </div>
  );
}
