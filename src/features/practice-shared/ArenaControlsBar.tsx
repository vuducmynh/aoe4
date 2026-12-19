"use client";

import { useEffect, useState } from "react";
import { Button, Chip, Switch } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  EyeIcon,
  FullScreenIcon,
  SquareLock02Icon,
  SquareUnlock02Icon,
  ViewOffIcon,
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
}

export function ArenaControlsBar({
  hintLevel,
  onHintLevelChange,
  adaptiveEnabled,
  onAdaptiveChange,
  activeConflict,
}: ArenaControlsBarProps) {
  const [isLocked, setIsLocked] = useState(false);
  const [lockNote, setLockNote] = useState<string | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsLocked(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleKeyboardLock = async () => {
    if (isLocked) {
      await disableArenaKeyboardLock();
      setIsLocked(false);
      setLockNote(null);
    } else {
      const res = await enableArenaKeyboardLock();
      setIsLocked(res.fullscreen);
      setLockNote(res.reason ?? null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        {/* Hint Level Selector (Aegis style) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">
            Gợi ý bàn phím:
          </span>
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--background)]/70 p-0.5">
            {(
              [
                { id: "show", label: "Hiện rõ", icon: EyeIcon },
                { id: "fade", label: "Mờ dần", icon: EyeIcon },
                { id: "hide", label: "Ẩn (Tự nhớ)", icon: ViewOffIcon },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onHintLevelChange(opt.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  hintLevel === opt.id
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <HugeiconsIcon icon={opt.icon} size={13} strokeWidth={2} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls: Adaptive + Fullscreen Keyboard Lock */}
        <div className="flex flex-wrap items-center gap-3">
          {typeof adaptiveEnabled === "boolean" && onAdaptiveChange && (
            <Switch
              size="sm"
              isSelected={adaptiveEnabled}
              onChange={onAdaptiveChange}
            >
              <Switch.Content className="flex items-center gap-2 text-xs font-medium text-[var(--foreground)]">
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <span>Ưu tiên phím hay sai</span>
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
              size={15}
              strokeWidth={2}
            />
            {isLocked
              ? "Đang khóa phím trình duyệt (Thoát)"
              : "Khóa phím trình duyệt (Fullscreen)"}
          </Button>
        </div>
      </div>

      {/* Contextual warning when current hotkey can be intercepted by normal browser tab */}
      {!isLocked &&
        (activeConflict === "close-tab" ||
          activeConflict === "switch-tab" ||
          activeConflict === "mouse-nav") && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <HugeiconsIcon icon={Alert02Icon} size={16} className="shrink-0 text-amber-500" />
              <span>
                {activeConflict === "close-tab" && (
                  <>
                    Tổ hợp này (<strong>Ctrl+W / Ctrl+T</strong>) sẽ bị trình duyệt đóng tab nếu chưa bật Fullscreen! Hãy bấm <strong>Khóa phím trình duyệt</strong> hoặc bấm trực tiếp phím trên bàn phím ảo bên dưới.
                  </>
                )}
                {activeConflict === "switch-tab" && (
                  <>
                    Tổ hợp <strong>Ctrl+Tab</strong> bị trình duyệt giữ để chuyển tab — hãy bật <strong>Khóa phím trình duyệt</strong> hoặc click phím ảo bên dưới.
                  </>
                )}
                {activeConflict === "mouse-nav" && (
                  <>
                    Nút hông chuột <strong>Mouse 4 / Mouse 5</strong> đôi khi kích hoạt nút Back/Forward của trình duyệt — bạn có thể bấm trực tiếp trên mô hình <strong>Chuột Gaming</strong> bên phải bàn phím.
                  </>
                )}
              </span>
            </div>
            <Chip size="sm" color="warning" variant="soft">
              <Chip.Label className="inline-flex items-center gap-1">
                <HugeiconsIcon icon={SquareUnlock02Icon} size={12} />
                Hỗ trợ click phím ảo
              </Chip.Label>
            </Chip>
          </div>
        )}

      {lockNote && (
        <div className="text-xs text-[var(--muted)]">{lockNote}</div>
      )}
    </div>
  );
}
