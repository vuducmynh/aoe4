"use client";

import type { ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowShrinkIcon,
  FullScreenIcon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import type { HintLevel } from "@/domains/practice";
import type { BrowserConflictKind } from "@/domains/rkp";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import { useKeyboardLock } from "@/features/practice-shared/useKeyboardLock";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { cn } from "@/shared/utils/cn";

export interface ArenaControlsBarProps {
  hintLevel?: HintLevel;
  onHintLevelChange?: (level: HintLevel) => void;
  adaptiveEnabled?: boolean;
  onAdaptiveChange?: (val: boolean) => void;
  activeConflict?: BrowserConflictKind;
  showKeyboardLock?: boolean;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}

const HINT_OPTIONS: ReadonlyArray<{ id: HintLevel; label: string }> = [
  { id: "show", label: "Hiện" },
  { id: "fade", label: "Mờ" },
  { id: "hide", label: "Ẩn" },
];

export function ArenaControlsBar({
  hintLevel,
  onHintLevelChange,
  adaptiveEnabled,
  onAdaptiveChange,
  activeConflict,
  showKeyboardLock = true,
  leftSlot,
  rightSlot,
}: ArenaControlsBarProps) {
  const device = useDeviceProfile();
  const { isFullscreen, isLocked, lockNotice, toggleKeyboardLock, exitFullscreen } =
    useKeyboardLock();

  const canLock = showKeyboardLock && device.canUseKeyboardLock;
  const showFullscreenControl = canLock || isFullscreen;
  const showConflictAlert =
    canLock &&
    !isLocked &&
    (activeConflict === "close-tab" ||
      activeConflict === "switch-tab" ||
      activeConflict === "mouse-nav");

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-border/80 bg-surface/95 px-2.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2 md:bg-surface/85 md:backdrop-blur-md">
        {/* Left: Mode-specific controls + Optional Hint Segmented Pill */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:gap-2">
          {leftSlot}

          {hintLevel && onHintLevelChange && (
            <AppTooltip content="Mức gợi ý phím trên màn hình (Hiện rõ / Mờ dần / Ẩn tự nhớ)">
              <div className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-background/75 p-0.5">
                {HINT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={hintLevel === opt.id}
                    onClick={() => onHintLevelChange(opt.id)}
                    className={cn(
                      "touch-key inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-2.5",
                      hintLevel === opt.id
                        ? "bg-amber-500 text-slate-950"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </AppTooltip>
          )}
        </div>

        {/* Right: Telemetry + Compact Icon Toggles with Tooltips */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
          {rightSlot}

          {typeof adaptiveEnabled === "boolean" && onAdaptiveChange && (
            <AppTooltip
              content={
                adaptiveEnabled
                  ? "Đang ưu tiên lặp lại phím hay sai / chậm (Bấm để tắt)"
                  : "Bật ưu tiên lặp lại phím hay sai / phản xạ chậm"
              }
            >
              <button
                type="button"
                aria-label="Ưu tiên phím yếu"
                aria-pressed={adaptiveEnabled}
                onClick={() => onAdaptiveChange(!adaptiveEnabled)}
                className={cn(
                  "touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  adaptiveEnabled
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "border-border bg-background/70 text-muted hover:text-foreground"
                )}
              >
                <HugeiconsIcon icon={Target01Icon} size={15} strokeWidth={2} />
              </button>
            </AppTooltip>
          )}

          {showFullscreenControl && (
            <AppTooltip
              content={
                isFullscreen
                  ? isLocked
                    ? "Đang toàn màn hình & khóa phím trình duyệt — bấm để thoát hoặc nhấn giữ Esc"
                    : "Đang toàn màn hình — bấm hoặc nhấn Esc để thoát"
                  : "Bật Toàn màn hình & khóa phím trình duyệt (chặn Ctrl+W đóng tab, F1–F12)"
              }
            >
              <button
                type="button"
                aria-label={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình & khóa phím"}
                aria-pressed={isFullscreen}
                onClick={() => void toggleKeyboardLock()}
                className={cn(
                  "touch-key inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  isFullscreen
                    ? isLocked
                      ? "border-emerald-400/70 bg-emerald-500/20 px-2.5 text-emerald-700 hover:bg-emerald-500/30 dark:text-emerald-300"
                      : "border-amber-400/70 bg-amber-500/20 px-2.5 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300"
                    : "w-8 border-border bg-background/70 text-muted hover:border-amber-400/50 hover:text-foreground"
                )}
              >
                <HugeiconsIcon
                  icon={isFullscreen ? ArrowShrinkIcon : FullScreenIcon}
                  size={15}
                  strokeWidth={2}
                />
                {isFullscreen && <span>Thoát</span>}
              </button>
            </AppTooltip>
          )}
        </div>
      </div>

      {/* Keyboard lock failure notice when browser rejects navigator.keyboard.lock() */}
      {(canLock || isFullscreen) && lockNotice && !isLocked && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200"
        >
          <span className="inline-flex items-center gap-2">
            <HugeiconsIcon icon={Alert02Icon} size={14} className="shrink-0 text-amber-500" />
            <span>{lockNotice}</span>
          </span>
          {isFullscreen && (
            <button
              type="button"
              onClick={() => void exitFullscreen()}
              className="shrink-0 whitespace-nowrap font-bold text-amber-700 underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-300"
            >
              Thoát toàn màn hình
            </button>
          )}
        </div>
      )}

      {/* Contextual 1-line micro-alert ONLY when active key is browser-reserved & not locked */}
      {showConflictAlert && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <HugeiconsIcon icon={Alert02Icon} size={14} className="shrink-0 text-amber-500" />
            {activeConflict === "mouse-nav"
              ? "Bấm nút hông chuột hoặc click M4 / M5 ở mô hình chuột."
              : "Phím trùng phím tắt trình duyệt — bật Khóa phím Fullscreen hoặc click trực tiếp phím ảo."}
          </span>
          <button
            type="button"
            onClick={() => void toggleKeyboardLock()}
            className="shrink-0 whitespace-nowrap font-bold text-amber-600 underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-400"
          >
            Khóa phím
          </button>
        </div>
      )}
    </div>
  );
}
