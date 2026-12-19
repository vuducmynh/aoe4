"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Button, Chip } from "@heroui/react";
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
  WifiConnected01Icon,
  WifiOff01Icon,
} from "@hugeicons/core-free-icons";
import { useApp } from "./AppProvider";
import { PwaUpdateBanner } from "@/features/pwa-updater/PwaUpdateBanner";
import { cn } from "@/shared/utils/cn";
import { BUILD_INFO } from "@/shared/generated/build-info";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", shortLabel: "Trang chủ", icon: DashboardSquare01Icon },
  { href: "/learn", label: "Học phím tắt", shortLabel: "Học", icon: BookOpen01Icon },
  { href: "/solo", label: "Luyện đơn lẻ", shortLabel: "Đơn lẻ", icon: Target01Icon },
  { href: "/combo", label: "Luyện Combo", shortLabel: "Combo", icon: FlashIcon },
  { href: "/grid", label: "Lưới Grid Civ", shortLabel: "Grid", icon: Grid02Icon },
  { href: "/profiles", label: "Hồ sơ .rkp & PWA", shortLabel: "Hồ sơ", icon: SlidersHorizontalIcon },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { activeProfile, isCustomProfile, preferences, updatePreferences, pwa } =
    useApp();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = !mounted || resolvedTheme === "dark";

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      {/* Subtle Ambient Top Gold Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(ellipse_at_top,oklch(0.77_0.14_80/0.14),transparent_68%)]"
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)]/80 bg-[var(--surface)]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand Emblem */}
          <Link href="/" className="group flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-500/25 via-amber-600/15 to-slate-900 shadow-sm transition-transform group-hover:scale-105">
              <HugeiconsIcon
                icon={Crown02Icon}
                size={20}
                strokeWidth={1.9}
                className="text-amber-400"
              />
            </div>
            <div className="leading-tight whitespace-nowrap">
              <div className="font-display text-sm font-bold tracking-wide text-[var(--foreground)] sm:text-base">
                AOE IV <span className="text-amber-500">HOTKEY MASTER</span>
              </div>
              <div className="hidden text-[11px] text-[var(--muted)] 2xl:block">
                Phím tắt & Combo Valdemar · Tiếng Việt chuẩn game
              </div>
            </div>
          </Link>

          {/* Desktop Center Navigation */}
          <nav className="hidden items-center gap-1 xl:flex" aria-label="Điều hướng chính">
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
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-semibold transition-all",
                    active
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/45 shadow-sm"
                      : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
                  )}
                >
                  <HugeiconsIcon icon={item.icon} size={15} strokeWidth={1.9} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Status & Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Active Profile Chip */}
            <Link href="/profiles" className="hidden sm:inline-flex shrink-0">
              <Chip
                size="sm"
                variant="soft"
                color={isCustomProfile ? "accent" : "default"}
                className="cursor-pointer whitespace-nowrap font-mono text-[11px]"
              >
                <Chip.Label className="whitespace-nowrap">
                  {activeProfile.fileName}
                </Chip.Label>
              </Chip>
            </Link>

            {/* Offline/Online Indicator */}
            <span
              title={
                pwa.isOnline
                  ? `Trực tuyến · Build ${BUILD_INFO.buildHash}`
                  : "Đang chạy hoàn toàn Offline từ bộ nhớ đệm PWA"
              }
              className={cn(
                "hidden h-8 items-center gap-1 rounded-xl border px-2 text-[11px] font-medium md:inline-flex",
                pwa.isOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300"
              )}
            >
              <HugeiconsIcon
                icon={pwa.isOnline ? WifiConnected01Icon : WifiOff01Icon}
                size={14}
                strokeWidth={2}
              />
              <span>{pwa.isOnline ? "PWA" : "Offline"}</span>
            </span>

            {/* Install PWA Button (when prompt available) */}
            {pwa.canInstall && (
              <Button
                size="sm"
                variant="primary"
                onPress={() => void pwa.installPwa()}
                className="hidden sm:inline-flex font-semibold"
              >
                <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2} />
                Cài App
              </Button>
            )}

            {/* Sound Feedback Toggle */}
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
                size={18}
                strokeWidth={1.8}
              />
            </Button>

            {/* Dark / Light Theme Toggle */}
            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label="Đổi giao diện Sáng / Tối"
              onPress={() => setTheme(isDark ? "light" : "dark")}
            >
              <HugeiconsIcon
                icon={isDark ? Sun03Icon : Moon02Icon}
                size={18}
                strokeWidth={1.8}
              />
            </Button>
          </div>
        </div>

        {/* Mobile / Tablet Scrollable Navigation Bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[var(--border)]/60 px-3 py-1.5 xl:hidden">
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
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                  active
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/45"
                    : "text-[var(--muted)] hover:bg-[var(--surface-secondary)]"
                )}
              >
                <HugeiconsIcon icon={item.icon} size={15} strokeWidth={1.9} />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-5 sm:px-6 sm:py-7">
        <PwaUpdateBanner pwa={pwa} />
        {children}
      </main>

      {/* Compact Footer with Build Version Stamp */}
      <footer className="border-t border-[var(--border)]/60 bg-[var(--surface)]/60 py-3.5 text-xs text-[var(--muted)]">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            Chuẩn hóa từ giao diện Tiếng Việt chính thức AOE4 & cấu hình{" "}
            <strong className="text-[var(--foreground)]">{activeProfile.fileName}</strong>
          </span>
          <span className="font-mono text-[11px]">
            Build {BUILD_INFO.buildId}
          </span>
        </div>
      </footer>
    </div>
  );
}
