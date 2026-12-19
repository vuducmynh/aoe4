"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Button } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  ArrowLeft01Icon,
  ArrowShrinkIcon,
  BookOpen01Icon,
  Download01Icon,
  FlashIcon,
  Grid02Icon,
  Moon02Icon,
  Search01Icon,
  SlidersHorizontalIcon,
  Sun03Icon,
  Target01Icon,
  VolumeHighIcon,
  VolumeMute01Icon,
  WifiOff01Icon,
} from "@hugeicons/core-free-icons";
import {
  usePreferences,
  useProfile,
  usePwa,
} from "./AppProvider";
import { QuickSearchModal } from "./QuickSearchModal";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import { useKeyboardLock } from "@/features/practice-shared/useKeyboardLock";
import { ProfileDrawer } from "@/features/profile-manager/ProfileDrawer";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { BrandEmblem } from "@/shared/ui/BrandEmblem";
import { cn } from "@/shared/utils/cn";

const GAME_MODES = [
  {
    id: "learn",
    href: "/learn",
    label: "Học phím",
    shortLabel: "Học",
    tip: "Xem bản đồ phím, bấm thử 21 Combo & cài đặt game Valdemar",
    icon: BookOpen01Icon,
    match: (p: string) => p.startsWith("/learn"),
  },
  {
    id: "solo",
    href: "/",
    label: "Luyện phím đơn",
    shortLabel: "Phím đơn",
    tip: "Cấp 1 · Luyện phản xạ từng phím tắt đơn lẻ",
    icon: Target01Icon,
    match: (p: string) => p === "/" || p.startsWith("/solo"),
  },
  {
    id: "combo",
    href: "/combo",
    label: "Luyện Combo",
    shortLabel: "Combo",
    tip: "Cấp 2 · Luyện 21 chuỗi combo thực chiến từ video Valdemar",
    icon: FlashIcon,
    match: (p: string) => p.startsWith("/combo"),
  },
  {
    id: "grid",
    href: "/grid",
    label: "Lưới 3×5",
    shortLabel: "Lưới 3×5",
    tip: "Luyện xây nhà & xin quân theo Đời I–IV của 25 nền văn minh",
    icon: Grid02Icon,
    match: (p: string) => p.startsWith("/grid"),
  },
];

const URL_SYNC_EVENT = "aoe4:url-sync";

const emptySubscribe = () => () => {};
const getTrueSnapshot = () => true;
const getFalseSnapshot = () => false;

function subscribeUrlDrawer(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", callback);
  window.addEventListener(URL_SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(URL_SYNC_EVENT, callback);
  };
}

function getUrlDrawerSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("drawer") === "profile";
}

function stripDrawerQueryParam(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("drawer")) return;
  url.searchParams.delete("drawer");
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(null, "", next);
  window.dispatchEvent(new Event(URL_SYNC_EVENT));
}

/**
 * Isolated leaf theme toggle so mount detection never re-renders the entire AppShell.
 */
function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    getTrueSnapshot,
    getFalseSnapshot
  );
  const isDark = !isClient || resolvedTheme === "dark";

  return (
    <AppTooltip content={isDark ? "Chuyển sang nền Sáng" : "Chuyển sang nền Tối"}>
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
    </AppTooltip>
  );
}

function FullscreenExitButton() {
  const { isFullscreen, isLocked, exitFullscreen } = useKeyboardLock();
  if (!isFullscreen) return null;

  return (
    <AppTooltip
      content={
        isLocked
          ? "Đang Toàn màn hình & khóa phím — bấm để thoát hoặc nhấn giữ Esc"
          : "Thoát chế độ Toàn màn hình (Esc)"
      }
    >
      <button
        type="button"
        onClick={() => void exitFullscreen()}
        aria-label="Thoát toàn màn hình"
        className={cn(
          "touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-bold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          isLocked
            ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-700 hover:bg-emerald-500/30 dark:text-emerald-300"
            : "border-amber-400/70 bg-amber-500/20 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300"
        )}
      >
        <HugeiconsIcon icon={ArrowShrinkIcon} size={14} strokeWidth={2.2} />
        <span className="hidden sm:inline">Thoát toàn màn hình</span>
        <span className="sm:hidden">Thoát</span>
      </button>
    </AppTooltip>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const lastNonInspectPathRef = useRef<string>("/");

  const isInspectPage = pathname.startsWith("/inspect");

  useEffect(() => {
    if (!pathname.startsWith("/inspect")) {
      lastNonInspectPathRef.current = pathname;
    }
  }, [pathname]);

  const handleExitInspect = useCallback(() => {
    const target = lastNonInspectPathRef.current;
    router.push(target && !target.startsWith("/inspect") ? target : "/");
  }, [router]);

  const { activeProfile, isCustomProfile, savedProfiles } = useProfile();
  const { preferences, updatePreferences } = usePreferences();
  const pwa = usePwa();
  const device = useDeviceProfile();

  const urlRequestsDrawer = useSyncExternalStore(
    subscribeUrlDrawer,
    getUrlDrawerSnapshot,
    getFalseSnapshot
  );

  const isDrawerOpen = drawerOpen || urlRequestsDrawer;

  const openSearch = useCallback(() => {
    setDrawerOpen(false);
    stripDrawerQueryParam();
    setSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
  }, []);

  const openDrawer = useCallback(() => {
    setSearchOpen(false);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    stripDrawerQueryParam();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.code === "KeyK"
      ) {
        e.preventDefault();
        setSearchOpen((prev) => {
          const next = !prev;
          if (next) {
            setDrawerOpen(false);
            stripDrawerQueryParam();
          }
          return next;
        });
      } else if (e.key === "Escape" && isDrawerOpen && !searchOpen) {
        e.preventDefault();
        closeDrawer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeDrawer, isDrawerOpen, searchOpen]);

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground">
      {/* Atmospheric subtle gold ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_at_top,oklch(0.77_0.14_80/0.12),transparent_70%)]"
      />

      {/* Top Game HUD Bar */}
      <header className="sticky top-0 z-40 border-b border-border/65 bg-surface/98 md:bg-surface/85 md:backdrop-blur-xl">
        <div className="mx-auto flex h-12 max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-4 md:h-14 lg:gap-3 lg:px-6">
          {/* Left: Unified Brand Emblem matching Favicon & PWA App Icon */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <BrandEmblem
              size={32}
              className="rounded-lg ring-1 ring-amber-400/25 shadow-sm"
            />
            <span className="text-sm font-extrabold tracking-tight">
              AOE IV <span className="text-amber-500">Dojo</span>
            </span>
          </Link>

          {/* Center: Bold 4-Mode Segmented Switcher (Tablet md: shortLabel, Desktop >= lg: full label) */}
          <nav
            aria-label="Chế độ luyện tập"
            className="hidden items-center gap-0.5 rounded-xl border border-border/90 bg-background/80 p-1 md:flex lg:gap-1"
          >
            {GAME_MODES.map((mode) => {
              const active = mode.match(pathname);
              return (
                <AppTooltip key={mode.id} content={mode.tip}>
                  <Link
                    href={mode.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:px-3",
                      active
                        ? "bg-amber-500 text-slate-950 shadow-sm"
                        : "text-muted hover:bg-surface-secondary hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={mode.icon} size={15} strokeWidth={2.1} />
                    <span className="lg:hidden">{mode.shortLabel}</span>
                    <span className="hidden lg:inline">{mode.label}</span>
                  </Link>
                </AppTooltip>
              );
            })}
          </nav>

          {/* Right: Compact Utility Icons with Tooltips */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <FullscreenExitButton />

            {!pwa.isOnline && (
              <AppTooltip content="Đang hoạt động ngoại tuyến (Offline)">
                <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  <HugeiconsIcon icon={WifiOff01Icon} size={13} />
                  <span className="hidden lg:inline">Offline</span>
                </span>
              </AppTooltip>
            )}

            {isInspectPage ? (
              <AppTooltip content="Thoát chế độ Kiểm tra phím và quay lại luyện tập">
                <button
                  type="button"
                  onClick={handleExitInspect}
                  aria-label="Thoát kiểm tra phím"
                  className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/70 bg-amber-500/15 text-xs font-bold leading-none text-amber-700 transition-colors hover:bg-amber-500/25 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-300 sm:w-auto sm:px-2.5"
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2.3} />
                  <span className="hidden sm:inline">Thoát kiểm tra</span>
                </button>
              </AppTooltip>
            ) : (
              <AppTooltip content="Bấm bất kỳ phím hoặc combo nào để xem chức năng ngay">
                <Link
                  href="/inspect"
                  aria-label="Kiểm tra phím trực tiếp"
                  className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background/75 text-xs font-semibold text-muted transition-colors hover:border-amber-400/60 hover:bg-amber-500/10 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent md:w-auto md:px-2 xl:px-2.5"
                >
                  <HugeiconsIcon
                    icon={Activity01Icon}
                    size={15}
                    strokeWidth={2.1}
                    className="text-amber-500"
                  />
                  <span className="hidden md:inline xl:hidden">Kiểm tra</span>
                  <span className="hidden xl:inline">Kiểm tra phím</span>
                </Link>
              </AppTooltip>
            )}

            <AppTooltip
              content={
                device.showDesktopShortcuts
                  ? "Tìm nhanh phím, combo, nền văn minh (Ctrl+K)"
                  : "Tìm nhanh phím, combo, nền văn minh"
              }
            >
              {device.showDesktopShortcuts ? (
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label="Tìm nhanh phím tắt"
                  className="touch-key inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background/75 px-2.5 text-xs text-muted transition-colors hover:border-amber-400/50 hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="hidden sm:inline">Tìm...</span>
                  <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px] leading-none">
                    Ctrl K
                  </kbd>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label="Tìm nhanh phím tắt"
                  className="touch-key inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background/75 text-muted transition-colors hover:border-amber-400/50 hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={2} />
                </button>
              )}
            </AppTooltip>

            <AppTooltip
              content={
                <div className="space-y-0.5">
                  <div className="font-bold">
                    Hồ sơ: {activeProfile.name}
                    {savedProfiles.length > 1 ? ` (${savedProfiles.length})` : ""}
                  </div>
                  <div className="font-mono text-[10px] text-muted">
                    {activeProfile.fileName}
                  </div>
                  <div className="text-[11px] text-muted">
                    Quản lý file .rkp &amp; bật/tắt phím luyện tập
                  </div>
                </div>
              }
            >
              <button
                type="button"
                aria-label={`Hồ sơ ${activeProfile.name} — cài đặt .rkp & phím`}
                aria-expanded={isDrawerOpen}
                onClick={openDrawer}
                className={cn(
                  "touch-key relative inline-flex h-8 w-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:w-auto lg:px-2.5",
                  isDrawerOpen
                    ? "border-amber-400 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : isCustomProfile
                      ? "border-amber-400/55 bg-amber-500/10 text-foreground hover:border-amber-400"
                      : "border-border bg-surface-secondary/80 text-foreground hover:border-amber-400/50"
                )}
              >
                <HugeiconsIcon icon={SlidersHorizontalIcon} size={14} strokeWidth={2} />
                <span className="hidden max-w-[110px] truncate font-mono text-[11px] lg:inline">
                  {activeProfile.name}
                </span>
              </button>
            </AppTooltip>

            {pwa.canInstall && (
              <AppTooltip content="Cài ứng dụng lên máy để luyện tập Offline">
                <Button
                  size="sm"
                  variant="primary"
                  isIconOnly
                  aria-label="Cài ứng dụng Offline"
                  onPress={() => void pwa.installPwa()}
                >
                  <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2.2} />
                </Button>
              </AppTooltip>
            )}

            <AppTooltip content={preferences.soundEnabled ? "Tắt âm thanh" : "Bật âm thanh"}>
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
            </AppTooltip>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Open Game Canvas */}
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-2 pt-2.5 pb-20 sm:px-6 sm:pt-5 md:pb-5">
        {children}
      </main>

      {/* Phone Native-PWA Bottom Tab Bar (< md) */}
      <nav
        aria-label="Chế độ luyện tập di động"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-surface/98 pb-safe"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-1 pt-1">
          {GAME_MODES.map((mode) => {
            const active = mode.match(pathname);
            return (
              <Link
                key={mode.id}
                href={mode.href}
                prefetch
                aria-current={active ? "page" : undefined}
                className={cn(
                  "touch-key relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition duration-100 select-none active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  active
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "text-muted active:bg-surface-secondary"
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute top-0.5 h-0.5 w-8 rounded-full bg-amber-500"
                  />
                )}
                <HugeiconsIcon
                  icon={mode.icon}
                  size={19}
                  strokeWidth={active ? 2.3 : 1.9}
                />
                <span className="truncate leading-none">{mode.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {searchOpen && <QuickSearchModal onClose={closeSearch} />}
      <ProfileDrawer open={isDrawerOpen} onClose={closeDrawer} />
    </div>
  );
}
