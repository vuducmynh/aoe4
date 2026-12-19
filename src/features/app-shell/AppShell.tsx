"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BookOpen01Icon,
  Crown02Icon,
  DashboardSquare01Icon,
  Download01Icon,
  FlashIcon,
  Grid02Icon,
  Moon02Icon,
  SlidersHorizontalIcon,
  Sun03Icon,
  Target01Icon,
  VolumeHighIcon,
  VolumeMute01Icon,
  WifiOff01Icon,
} from "@hugeicons/core-free-icons";
import { useApp } from "./AppProvider";
import { QuickSearchModal } from "./QuickSearchModal";
import { PwaUpdateBanner } from "@/features/pwa-updater/PwaUpdateBanner";
import { cn } from "@/shared/utils/cn";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", icon: DashboardSquare01Icon },
  { href: "/learn", label: "Học", icon: BookOpen01Icon },
  { href: "/solo", label: "Phím đơn", icon: Target01Icon },
  { href: "/combo", label: "Combo", icon: FlashIcon },
  { href: "/grid", label: "Lưới Grid", icon: Grid02Icon },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { activeProfile, preferences, updatePreferences, pwa } = useApp();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Global Ctrl+K shortcut for instant fuzzy search (when not inside a practice drill capturing keys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isDark = !mounted || resolvedTheme === "dark";
  const isProfilesActive = pathname.startsWith("/profiles");

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      {/* Subtle Ambient Top Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-60 bg-[radial-gradient(ellipse_at_top,oklch(0.77_0.14_80/0.11),transparent_70%)]"
      />

      {/* Razor-Clean Single-Line Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)]/75 bg-[var(--surface)]/88 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Compact Brand */}
          <Link href="/" className="group flex shrink-0 items-center gap-2 whitespace-nowrap">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/50 bg-gradient-to-br from-amber-500/25 to-slate-900">
              <HugeiconsIcon
                icon={Crown02Icon}
                size={18}
                strokeWidth={2}
                className="text-amber-400"
              />
            </div>
            <span className="text-sm font-extrabold tracking-tight sm:text-base">
              AOE IV <span className="text-amber-500">Hotkeys</span>
            </span>
          </Link>

          {/* Desktop Primary Navigation (5 items — always 1 clean line) */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/45"
                      : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
                  )}
                >
                  <HugeiconsIcon icon={item.icon} size={15} strokeWidth={2} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Utility Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            {/* Instant Fuzzy Search Trigger (Ctrl+K) */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)]/75 px-2.5 text-xs text-[var(--muted)] transition-colors hover:border-amber-400/50 hover:text-[var(--foreground)] cursor-pointer"
              title="Tìm nhanh phím, combo, nền văn minh (Ctrl+K)"
            >
              <span className="hidden sm:inline">Tìm nhanh...</span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>

            {/* Offline badge ONLY when genuinely offline */}
            {!pwa.isOnline && (
              <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 text-[11px] font-semibold text-amber-500">
                <HugeiconsIcon icon={WifiOff01Icon} size={13} />
                Offline
              </span>
            )}

            {/* Install PWA button ONLY when installable */}
            {pwa.canInstall && (
              <Button
                size="sm"
                variant="primary"
                onPress={() => void pwa.installPwa()}
                className="hidden sm:inline-flex font-semibold"
              >
                <HugeiconsIcon icon={Download01Icon} size={14} strokeWidth={2} />
                Cài App
              </Button>
            )}

            {/* Active .rkp Profile & Settings Link */}
            <Link
              href="/profiles"
              title="Đổi file .rkp & cài đặt bộ lọc"
              className={cn(
                "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-all",
                isProfilesActive
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                  : "border-[var(--border)] bg-[var(--surface-secondary)]/70 text-[var(--foreground)] hover:border-amber-400/45"
              )}
            >
              <HugeiconsIcon icon={SlidersHorizontalIcon} size={14} strokeWidth={2} />
              <span className="hidden font-mono text-[11px] sm:inline">
                {activeProfile.name}
              </span>
            </Link>

            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label={preferences.soundEnabled ? "Tắt âm thanh" : "Bật âm thanh"}
              onPress={() =>
                void updatePreferences({ soundEnabled: !preferences.soundEnabled })
              }
            >
              <HugeiconsIcon
                icon={preferences.soundEnabled ? VolumeHighIcon : VolumeMute01Icon}
                size={17}
                strokeWidth={1.8}
              />
            </Button>

            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label="Đổi Sáng / Tối"
              onPress={() => setTheme(isDark ? "light" : "dark")}
            >
              <HugeiconsIcon
                icon={isDark ? Sun03Icon : Moon02Icon}
                size={17}
                strokeWidth={1.8}
              />
            </Button>
          </div>
        </div>

        {/* Mobile Bottom-Strip Navigation */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[var(--border)]/60 px-3 py-1.5 md:hidden">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold",
                  active
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                    : "text-[var(--muted)]"
                )}
              >
                <HugeiconsIcon icon={item.icon} size={14} strokeWidth={2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 sm:px-6">
        <PwaUpdateBanner pwa={pwa} />
        {children}
      </main>

      <QuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
