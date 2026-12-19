"use client";

import { useEffect, useState } from "react";
import { Button, Switch } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  FullScreenIcon,
  SquareLock02Icon,
} from "@hugeicons/core-free-icons";
import {
  disableArenaKeyboardLock,
  enableArenaKeyboardLock,
  type HintLevel,
} from "@/domains/practice";
import type { BrowserConflictKind } from "@/domains/rkp";

interface ArenaControlsBarProps {
  hintLevel: HintLevel;
  onHintLevelChange: (level: HintLevel) => void;
  adaptiveEnabled?: boolean;
  onAdaptiveChange?: (val: boolean) => void;
  activeConflict?: BrowserConflictKind;
  leftSlot?: React.ReactNode;
}

export function ArenaControlsBar({
  hintLevel,
  onHintLevelChange,
  adaptiveEnabled,
  onAdaptiveChange,
  activeConflict,
  leftSlot,
}: ArenaControlsBarProps) {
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {leftSlot}
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--background)]/75 p-0.5">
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
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  hintLevel === opt.id
                    ? "bg-amber-500 text-slate-950"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {typeof adaptiveEnabled === "boolean" && onAdaptiveChange && (
            <Switch
              size="sm"
              isSelected={adaptiveEnabled}
              onChange={onAdaptiveChange}
            >
              <Switch.Content className="flex items-center gap-1.5 text-xs font-medium text-[var(--foreground)]">
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <span>Ưu tiên phím yếu</span>
              </Switch.Content>
            </Switch>
          )}

          <Button
            size="sm"
            variant={isLocked ? "primary" : "secondary"}
            onPress={() => void toggleKeyboardLock()}
            className="font-semibold"
          >
            <HugeiconsIcon
              icon={isLocked ? SquareLock02Icon : FullScreenIcon}
              size={14}
              strokeWidth={2}
            />
            {isLocked ? "Thoát khóa phím" : "Khóa phím (Fullscreen)"}
          </Button>
        </div>
      </div>

      {!isLocked &&
        (activeConflict === "close-tab" ||
          activeConflict === "switch-tab" ||
          activeConflict === "mouse-nav") && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <HugeiconsIcon icon={Alert02Icon} size={14} className="shrink-0 text-amber-500" />
              {activeConflict === "mouse-nav"
                ? "Bấm nút hông chuột hoặc click M4/M5 trên mô hình chuột."
                : "Phím trùng trình duyệt — bật Khóa phím (Fullscreen) hoặc click phím ảo bên dưới."}
            </span>
            <button
              type="button"
              onClick={() => void toggleKeyboardLock()}
              className="shrink-0 font-bold text-amber-500 underline cursor-pointer"
            >
              Bật ngay
            </button>
          </div>
        )}
    </div>
  );
}
