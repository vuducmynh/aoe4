"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  FullScreenIcon,
  SquareLock02Icon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import {
  disableArenaKeyboardLock,
  enableArenaKeyboardLock,
  type HintLevel,
} from "@/domains/practice";
import type { BrowserConflictKind } from "@/domains/rkp";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { cn } from "@/shared/utils/cn";

interface ArenaControlsBarProps {
  hintLevel: HintLevel;
  onHintLevelChange: (level: HintLevel) => void;
  adaptiveEnabled?: boolean;
  onAdaptiveChange?: (val: boolean) => void;
  activeConflict?: BrowserConflictKind;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}

export function ArenaControlsBar({
  hintLevel,
  onHintLevelChange,
  adaptiveEnabled,
  onAdaptiveChange,
  activeConflict,
  leftSlot,
  rightSlot,
}: ArenaControlsBarProps) {
  const device = useDeviceProfile();
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsLocked(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleKeyboardLock = async () => {
    if (isLocked) {
      await disableArenaKeyboardLock();
      setIsLocked(false);
    } else {
      const res = await enableArenaKeyboardLock();
      setIsLocked(res.fullscreen);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[var(--border)]/80 bg-[var(--surface)]/85 px-2.5 py-1.5 backdrop-blur-md sm:gap-2 sm:px-3 sm:py-2">
        {/* Left: Mode-specific controls + Hint Segmented Pill */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {leftSlot}

          <AppTooltip content="Mức gợi ý phím trên màn hình (Hiện rõ / Mờ dần / Ẩn tự nhớ)">
            <div className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 p-0.5">
              {(
                [
                  { id: "show", label: "Hiện" },
                  { id: "fade", label: "Mờ" },
                  { id: "hide", label: "Ẩn" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onHintLevelChange(opt.id)}
                  className={cn(
                    "inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer sm:px-2.5",
                    hintLevel === opt.id
                      ? "bg-amber-500 text-slate-950"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </AppTooltip>
        </div>

        {/* Right: Telemetry + Compact Icon Toggles with Tooltips */}
        <div className="flex flex-wrap items-center gap-1.5">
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
                  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                  adaptiveEnabled
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-500"
                    : "border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)]"
                )}
              >
                <HugeiconsIcon icon={Target01Icon} size={15} strokeWidth={2} />
              </button>
            </AppTooltip>
          )}

          {device.canUseKeyboardLock && (
            <AppTooltip
              content={
                isLocked
                  ? "Đang khóa phím trình duyệt (Bấm để thoát Fullscreen)"
                  : "Bật Fullscreen & khóa phím trình duyệt (chặn Ctrl+W đóng tab, F1–F6)"
              }
            >
              <button
                type="button"
                aria-label="Khóa phím trình duyệt"
                aria-pressed={isLocked}
                onClick={() => void toggleKeyboardLock()}
                className={cn(
                  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                  isLocked
                    ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-500"
                    : "border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:border-amber-400/50 hover:text-[var(--foreground)]"
                )}
              >
                <HugeiconsIcon
                  icon={isLocked ? SquareLock02Icon : FullScreenIcon}
                  size={15}
                  strokeWidth={2}
                />
              </button>
            </AppTooltip>
          )}
        </div>
      </div>

      {/* Contextual 1-line micro-alert ONLY when active key is browser-reserved & not locked */}
      {device.canUseKeyboardLock &&
        !isLocked &&
        (activeConflict === "close-tab" ||
          activeConflict === "switch-tab" ||
          activeConflict === "mouse-nav") && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <HugeiconsIcon icon={Alert02Icon} size={14} className="shrink-0 text-amber-500" />
              {activeConflict === "mouse-nav"
                ? "Bấm nút hông chuột hoặc click M4 / M5 ở mô hình chuột."
                : "Phím trùng phím tắt trình duyệt — bật Khóa phím Fullscreen hoặc click trực tiếp phím ảo."}
            </span>
            <button
              type="button"
              onClick={() => void toggleKeyboardLock()}
              className="shrink-0 font-bold text-amber-500 underline cursor-pointer"
            >
              Khóa phím
            </button>
          </div>
        )}
    </div>
  );
}
