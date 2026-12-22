"use client";

import {
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { COMMANDS_CATALOG } from "@/domains/aoe4";
import type { KeyboardSurfaceKind } from "@/domains/device";
import type { StickyModifierState } from "@/domains/practice";
import {
  deriveProfileKeyboardOverlay,
  formatCodeForFeedback,
  type KeyOccupancyEntry,
  type NormalizedKeyCombo,
  type ProfileKeyboardOverlay,
} from "@/domains/rkp";
import { useProfile } from "@/features/app-shell/AppProvider";
import { useHasHover } from "@/features/device/useDeviceProfile";
import { useIsKeyPressed } from "@/features/practice-shared/pressed-keys-store";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { cn } from "@/shared/utils/cn";
import {
  COMPACT_ANSI_MAIN_ROWS,
  COMPACT_ANSI_RIGHT_ROWS,
  COMPACT_MAIN_KEY_CODES,
  COMPACT_SECONDARY_KEY_CODES,
  COMPACT_ZONE_LEGEND,
  isKeyOnSecondaryLayer,
  MAIN_KEYBOARD_ROWS,
  NAV_CLUSTER_ROWS,
  ZONE_LEGEND,
  type KeyboardKeySpec,
  type ValdemarKeyZone,
} from "./keyboard-layout";
import { KeycapButton, KeycapOverlays } from "./KeycapButton";
import {
  expandTargetSets,
  isModifierLatched,
  KEYBOARD_KEY_LOOKUP,
  resolveKeycapStateClasses,
  ZONE_IDLE_STYLES,
} from "./keycap-styles";

export { expandTargetSets, isModifierLatched, ZONE_IDLE_STYLES };

const TOUCH_CLICK_GUARD_MS = 450;

/**
 * Maps physical key codes to their Valdemar default COMMANDS_CATALOG entry + display combo
 * so hovering a keycap in Learn / Answer Review mode expands terse hints ("Dân gỗ", "Xưởng CT")
 * into full Vietnamese + English command names with zero per-key React Aria overhead.
 */
const VALDEMAR_KEY_COMMAND_MAP: Readonly<
  Record<string, { commandId: string; comboLabel: string }>
> = {
  F1: { commandId: "pick_all_military_buildings", comboLabel: "F1" },
  F2: { commandId: "pick_all_economy_buildings", comboLabel: "F2" },
  F3: { commandId: "pick_all_research_buildings", comboLabel: "F3" },
  F4: { commandId: "pick_all_special_buildings", comboLabel: "F4" },
  F5: { commandId: "pick_next_monastery", comboLabel: "F5" },
  F6: { commandId: "pick_next_keep", comboLabel: "F6" },
  Backquote: { commandId: "pick_next_idle_worker", comboLabel: "`" },
  Digit1: { commandId: "pick_all_infantry", comboLabel: "1" },
  Digit2: { commandId: "pick_all_archers", comboLabel: "2" },
  Digit3: { commandId: "pick_all_siege", comboLabel: "3" },
  Digit4: { commandId: "pick_all_cavalry", comboLabel: "4" },
  Digit5: { commandId: "select_all_town_centers", comboLabel: "5" },
  Digit6: { commandId: "pick_all_barracks", comboLabel: "6" },
  Digit7: { commandId: "pick_all_archery_range", comboLabel: "7" },
  Digit8: { commandId: "pick_all_stables", comboLabel: "8" },
  Digit9: { commandId: "pick_all_siege_workshop", comboLabel: "9" },
  Digit0: { commandId: "pick_all_market", comboLabel: "0" },
  Tab: { commandId: "subselect_next", comboLabel: "Tab" },
  KeyQ: { commandId: "pick_all_naval_military", comboLabel: "Ctrl+Q" },
  KeyW: { commandId: "pick_next_wood_gatherer", comboLabel: "Ctrl+W" },
  KeyY: { commandId: "access_secondary_ui_panel", comboLabel: "Y" },
  CapsLock: { commandId: "pick_next_monk", comboLabel: "Caps Lock" },
  KeyA: { commandId: "pick_all_military", comboLabel: "Ctrl+A" },
  KeyS: { commandId: "pick_next_stone_gatherer", comboLabel: "Ctrl+S" },
  KeyD: { commandId: "pick_all_idle_villagers_in_radius", comboLabel: "Ctrl+D" },
  KeyF: { commandId: "pick_next_food_gatherer", comboLabel: "Ctrl+F" },
  KeyG: { commandId: "pick_next_gold_gatherer", comboLabel: "Ctrl+G" },
  KeyZ: { commandId: "pick_all_idle_military", comboLabel: "Ctrl+Z" },
  KeyB: { commandId: "cancel_last_production_item", comboLabel: "B" },
  KeyN: { commandId: "cancel_all_production_items", comboLabel: "N" },
  KeyM: { commandId: "minimap_cycle_zoom_level", comboLabel: "M" },
  Comma: { commandId: "pick_next_idle_military", comboLabel: "," },
  Space: { commandId: "focus_event_cue", comboLabel: "Space" },
  Backspace: { commandId: "hkgroup_remove_all", comboLabel: "Ctrl+Bksp" },
  PageUp: { commandId: "toggle_team_colours", comboLabel: "Page Up" },
  End: { commandId: "select_all", comboLabel: "End" },
  PageDown: { commandId: "return_villagers_to_work", comboLabel: "Page Down" },
};

const SPECIAL_KEY_FULL_NAMES: Readonly<Record<string, string>> = {
  __fn: "Phím Fn (phần cứng)",
  Backspace: "Backspace (Xóa lùi)",
  PrintScreen: "Print Screen",
  ScrollLock: "Scroll Lock",
  PageUp: "Page Up",
  PageDown: "Page Down",
  Delete: "Delete",
  Insert: "Insert",
  ContextMenu: "Menu ngữ cảnh",
  MetaLeft: "Phím Windows",
};

const CUSTOM_ZONE_LEGEND: ReadonlyArray<{
  zone: ValdemarKeyZone;
  labelVi: string;
  dotClass: string;
}> = [
  { zone: "left-army", labelVi: "Quân & Nhóm", dotClass: "bg-sky-400" },
  { zone: "center-tc", labelVi: "Nhà chính", dotClass: "bg-amber-400" },
  { zone: "right-prod", labelVi: "Nhà sản xuất", dotClass: "bg-orange-400" },
  { zone: "top-fkeys", labelVi: "Vĩ mô", dotClass: "bg-violet-400" },
  { zone: "left-ctrl", labelVi: "Kinh tế & Ctrl", dotClass: "bg-emerald-400" },
  { zone: "thumb-utility", labelVi: "Tiện ích", dotClass: "bg-rose-400" },
];

const CUSTOM_COMPACT_ZONE_LEGEND: ReadonlyArray<{
  zone: ValdemarKeyZone;
  labelVi: string;
  dotClass: string;
}> = [
  { zone: "left-army", labelVi: "Quân", dotClass: "bg-sky-400" },
  { zone: "center-tc", labelVi: "TC", dotClass: "bg-amber-400" },
  { zone: "right-prod", labelVi: "Nhà SX", dotClass: "bg-orange-400" },
  { zone: "top-fkeys", labelVi: "Vĩ mô", dotClass: "bg-violet-400" },
  { zone: "left-ctrl", labelVi: "Ctrl", dotClass: "bg-emerald-400" },
  { zone: "thumb-utility", labelVi: "Tiện ích", dotClass: "bg-rose-400" },
];

function renderFreeKeyTooltipContent(entry: KeyOccupancyEntry): ReactNode {
  if (entry.status === "free") {
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2.5">
          <span className="min-w-0 font-bold leading-snug text-emerald-600 dark:text-emerald-300">
            {entry.comboLabel} · Phím trống
          </span>
          <span className="shrink-0 whitespace-nowrap rounded border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-emerald-700 dark:text-emerald-300">
            Trống
          </span>
        </div>
        {entry.replayOccupants.length > 0 && (
          <div className="text-[11px] font-normal leading-snug text-muted">
            Chỉ dùng ở Replay:{" "}
            {entry.replayOccupants.map((r) => r.shortVi).join(", ")}
          </div>
        )}
      </div>
    );
  }

  const first = entry.occupants[0];
  const extra = entry.occupants.slice(1);
  const extraReplay = entry.replayOccupants.filter(
    (r) => !entry.occupants.some((o) => o.commandId === r.commandId)
  );

  return (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-2.5">
        <span className="min-w-0 font-bold leading-snug">
          {first
            ? `${first.shortVi}${first.combo.doubleTap ? " (×2)" : ""}`
            : "Đã gán"}
        </span>
        <kbd className="mt-0.5 shrink-0 whitespace-nowrap rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-amber-700 dark:text-amber-300">
          {entry.comboLabel}
        </kbd>
      </div>
      {first && first.nameVi !== first.shortVi && (
        <div className="text-[11px] font-normal leading-snug text-muted">
          {first.nameVi}
        </div>
      )}
      {extra.length > 0 && (
        <div className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
          Cũng dùng:{" "}
          {extra
            .slice(0, 3)
            .map((o) => `${o.shortVi}${o.combo.doubleTap ? " (×2)" : ""}`)
            .join(" · ")}
          {extra.length > 3 ? ` (+${extra.length - 3})` : ""}
        </div>
      )}
      {extraReplay.length > 0 && (
        <div className="text-[10px] font-normal leading-snug text-muted/85">
          Replay: {extraReplay.map((r) => r.shortVi).join(", ")}
        </div>
      )}
    </div>
  );
}

type TooltipHorizontalAlign = "left" | "center" | "right";
type TooltipVerticalPlacement = "top" | "bottom";

interface HoveredKeyPreview {
  code: string;
  label: string;
  hint?: string;
  align: TooltipHorizontalAlign;
  placement: TooltipVerticalPlacement;
  /** px from left edge for left/center align, or px from right edge for right align */
  offsetX: number;
  /** px from top of kbContainerRef */
  y: number;
  maxWidth: number;
}

export interface KeyboardHighlightConfig {
  targetCombos?: readonly NormalizedKeyCombo[];
  correctCodes?: ReadonlySet<string>;
  wrongCodes?: ReadonlySet<string>;
  stepBadges?: Readonly<Record<string, readonly number[]>>;
  showZoneColors?: boolean;
  showValdemarHints?: boolean;
  dimTargetHint?: boolean;
  hideTargetHint?: boolean;
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
  customHints?: Readonly<Record<string, string>>;
  compact?: boolean;
  latchedModifiers?: StickyModifierState;
  surfaceMode?: KeyboardSurfaceKind;
  /** Activates Free Keys visualization & rich free/bound hover tooltips */
  freeKeyOccupancy?: Readonly<Record<string, KeyOccupancyEntry>>;
  /** Keys matching active Free Keys filter (lit emerald) */
  freeKeyHighlightCodes?: ReadonlySet<string>;
  /** Keys dimmed in Free Keys mode (bound or non-matching) */
  freeKeyDimCodes?: ReadonlySet<string>;
  /** Currently inspected/selected physical key code (Free Keys or Learn Inspect mode) */
  selectedKeyCode?: string | null;
}

type MouseCode = "MouseX2" | "MouseX1" | "MouseMiddle";
type KeyboardLayer = "main" | "secondary";

interface MouseKeyButtonProps {
  code: MouseCode;
  mouseButton: number;
  label: string;
  subHint?: string;
  ariaLabel?: string;
  tooltip?: ReactNode;
  idleClass: string;
  layout: "sculpted-side" | "sculpted-wheel" | "compact-strip";
  isCorrect: boolean;
  isWrong: boolean;
  isTarget: boolean;
  isDoubleTap: boolean;
  dimTargetHint: boolean;
  showValdemarHints: boolean;
  isFreeKey?: boolean;
  isDimmedKey?: boolean;
  isSelectedKey?: boolean;
  badges?: readonly number[];
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
}

const MouseKeyButton = memo(function MouseKeyButton({
  code,
  mouseButton,
  label,
  subHint,
  ariaLabel,
  tooltip,
  idleClass,
  layout,
  isCorrect,
  isWrong,
  isTarget,
  isDoubleTap,
  dimTargetHint,
  showValdemarHints,
  isFreeKey = false,
  isDimmedKey = false,
  isSelectedKey = false,
  badges,
  onKeyClick,
}: MouseKeyButtonProps) {
  const isPressed = useIsKeyPressed(code);
  const lastTouchDownAtRef = useRef(-Infinity);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType !== "touch") return;
      lastTouchDownAtRef.current = performance.now();
      onKeyClick?.(code, true, mouseButton);
    },
    [code, mouseButton, onKeyClick]
  );

  const handlePointerUp = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "touch") return;
    lastTouchDownAtRef.current = performance.now();
  }, []);

  const handleClick = useCallback(() => {
    if (performance.now() - lastTouchDownAtRef.current < TOUCH_CLICK_GUARD_MS) {
      return;
    }
    onKeyClick?.(code, true, mouseButton);
  }, [code, mouseButton, onKeyClick]);

  const stateClass = resolveKeycapStateClasses({
    showZoneColors: false,
    isWrong,
    isMainTarget: isTarget,
    isLatched: false,
    isModTarget: false,
    isCorrect,
    isPressed,
    dimTargetHint,
    isFreeKey,
    isDimmedKey,
    isSelectedKey,
    idleOverrideClass: idleClass,
  });

  const button =
    layout === "sculpted-wheel" ? (
      <button
        type="button"
        aria-label={ariaLabel ?? (typeof tooltip === "string" ? tooltip : label)}
        data-key-code={code}
        data-pressed={isPressed ? "true" : "false"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onClick={handleClick}
        className={cn(
          "relative mx-auto my-1 h-8 w-3 rounded-full border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          stateClass
        )}
      >
        <KeycapOverlays
          badges={badges}
          isDoubleTap={isDoubleTap}
          isLatched={false}
          isWrong={isWrong}
          isCorrect={isCorrect}
        />
      </button>
    ) : layout === "sculpted-side" ? (
      <button
        type="button"
        aria-label={ariaLabel}
        data-key-code={code}
        data-pressed={isPressed ? "true" : "false"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onClick={handleClick}
        className={cn(
          "aoe-keycap relative flex w-full flex-col items-center justify-center rounded-md border px-1 py-1.5 font-mono text-[10px] font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          stateClass
        )}
      >
        <KeycapOverlays
          badges={badges}
          isDoubleTap={isDoubleTap}
          isLatched={false}
          isWrong={isWrong}
          isCorrect={isCorrect}
        />
        <span>{label}</span>
        {showValdemarHints && subHint && (
          <span
            className={cn(
              "max-w-full truncate text-[8px] font-medium",
              isTarget && !dimTargetHint
                ? "text-slate-900/90"
                : isWrong || isCorrect
                  ? "text-white/90"
                  : "opacity-80"
            )}
          >
            {subHint}
          </span>
        )}
      </button>
    ) : (
      <button
        type="button"
        aria-label={ariaLabel}
        data-key-code={code}
        data-pressed={isPressed ? "true" : "false"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onClick={handleClick}
        className={cn(
          "aoe-keycap touch-key relative min-h-[36px] rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer active:translate-y-[1.5px] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-3 sm:text-xs",
          stateClass
        )}
      >
        <KeycapOverlays
          badges={badges}
          isDoubleTap={isDoubleTap}
          isLatched={false}
          isWrong={isWrong}
          isCorrect={isCorrect}
        />
        {label}
      </button>
    );

  if (tooltip) {
    return (
      <AppTooltip
        content={tooltip}
        triggerClassName={
          layout === "sculpted-side"
            ? "block w-full"
            : layout === "sculpted-wheel"
              ? "mx-auto flex"
              : "inline-flex"
        }
      >
        {button}
      </AppTooltip>
    );
  }
  return button;
});

interface ExtraKeySpec {
  code: string;
  label: string;
  zone: ValdemarKeyZone;
  valdemarHint?: string;
}

interface CompactExtraKeysProps {
  targetCombos?: readonly NormalizedKeyCombo[];
  correctCodes?: ReadonlySet<string>;
  wrongCodes?: ReadonlySet<string>;
  stepBadges?: Readonly<Record<string, readonly number[]>>;
  mainTarget: ReadonlySet<string>;
  modTarget: ReadonlySet<string>;
  doubleTapTarget: ReadonlySet<string>;
  latchedModifiers?: StickyModifierState;
  customHints?: Readonly<Record<string, string>>;
  profileOverlay: ProfileKeyboardOverlay | null;
  dimTargetHint: boolean;
  showZoneColors: boolean;
  isFreeMode: boolean;
  freeKeyHighlightCodes?: ReadonlySet<string>;
  selectedKeyCode?: string | null;
  onKeyClick?: (code: string, isMouse?: boolean, mouseButton?: number) => void;
}

/**
 * Isolated subcomponent mounted ONLY on `ansi-compact` Layer 2.
 * Surfaces any custom `.rkp` bindings (e.g. Numpad0..9) not present on the 87-key TKL ANSI surface.
 */
const CompactExtraKeys = memo(function CompactExtraKeys({
  targetCombos,
  correctCodes,
  wrongCodes,
  stepBadges,
  mainTarget,
  modTarget,
  doubleTapTarget,
  latchedModifiers,
  customHints,
  profileOverlay,
  dimTargetHint,
  showZoneColors,
  isFreeMode,
  freeKeyHighlightCodes,
  selectedKeyCode,
  onKeyClick,
}: CompactExtraKeysProps) {
  const { activeProfile, excludedSet } = useProfile();

  const extraKeys = useMemo<ExtraKeySpec[]>(() => {
    const collected = new Map<string, ExtraKeySpec>();

    const tryAdd = (code: string | undefined) => {
      if (
        !code ||
        code === "__fn" ||
        code === "__layer_toggle" ||
        code.startsWith("Mouse") ||
        COMPACT_MAIN_KEY_CODES.has(code) ||
        COMPACT_SECONDARY_KEY_CODES.has(code) ||
        collected.has(code)
      ) {
        return;
      }
      const known = KEYBOARD_KEY_LOOKUP.get(code);
      const overlay = profileOverlay?.[code];
      collected.set(code, {
        code,
        label: known?.label ?? formatCodeForFeedback({ code }),
        zone: profileOverlay ? (overlay?.zone ?? "neutral") : (known?.zone ?? "neutral"),
        valdemarHint: profileOverlay
          ? (overlay?.shortHint || undefined)
          : known?.valdemarHint,
      });
    };

    for (const [commandId, binding] of Object.entries(activeProfile.commandMap)) {
      if (!COMMANDS_CATALOG[commandId] || excludedSet.has(commandId)) continue;
      tryAdd(binding.primary?.code);
    }

    for (const combo of targetCombos ?? []) {
      tryAdd(combo.code);
    }

    if (stepBadges) {
      for (const code of Object.keys(stepBadges)) {
        tryAdd(code);
      }
    }

    return Array.from(collected.values());
  }, [activeProfile.commandMap, excludedSet, profileOverlay, stepBadges, targetCombos]);

  if (extraKeys.length === 0) return null;

  return (
    <div className="mt-1 border-t border-border/60 pt-1.5">
      <div className="mb-1 flex items-center justify-between px-0.5 text-[10px] font-medium text-muted">
        <span>Phím mở rộng (.rkp)</span>
      </div>
      <div className="grid grid-cols-6 gap-1">
        {extraKeys.map((spec) => (
          <KeycapButton
            key={spec.code}
            code={spec.code}
            label={spec.label}
            hint={customHints?.[spec.code] ?? spec.valdemarHint}
            zone={spec.zone}
            variant="compact"
            keyHeightClass="h-[38px]"
            isCorrect={Boolean(correctCodes?.has(spec.code))}
            isWrong={Boolean(wrongCodes?.has(spec.code))}
            isLatched={isModifierLatched(spec.code, latchedModifiers)}
            isMainTarget={mainTarget.has(spec.code)}
            isModTarget={modTarget.has(spec.code)}
            isDoubleTap={doubleTapTarget.has(spec.code)}
            badges={stepBadges?.[spec.code]}
            dimTargetHint={dimTargetHint}
            showZoneColors={showZoneColors}
            showValdemarHints={false}
            isFreeKey={Boolean(freeKeyHighlightCodes?.has(spec.code))}
            isDimmedKey={isFreeMode && !freeKeyHighlightCodes?.has(spec.code)}
            isSelectedKey={selectedKeyCode === spec.code}
            onKeyClick={onKeyClick}
          />
        ))}
      </div>
    </div>
  );
});

interface MouseDisplaySpec {
  subHint?: string;
  tooltip?: ReactNode;
  ariaLabel: string;
  idleClassDesktop: string;
  idleClassCompact: string;
  compactTabletLabel: string;
  compactPhoneLabel: string;
}

export const InteractiveKeyboard = memo(function InteractiveKeyboard({
  targetCombos,
  correctCodes,
  wrongCodes,
  stepBadges,
  showZoneColors = true,
  showValdemarHints = false,
  dimTargetHint = false,
  hideTargetHint = false,
  onKeyClick,
  customHints,
  compact = false,
  latchedModifiers,
  surfaceMode = "tkl-desktop",
  freeKeyOccupancy,
  freeKeyHighlightCodes,
  freeKeyDimCodes,
  selectedKeyCode,
}: KeyboardHighlightConfig) {
  const hasHover = useHasHover();
  const { activeProfile, isCustomProfile } = useProfile();
  const kbContainerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<HoveredKeyPreview | null>(null);

  const isFreeMode = Boolean(freeKeyOccupancy);

  const profileOverlay = useMemo(
    () => deriveProfileKeyboardOverlay(activeProfile, isCustomProfile),
    [activeProfile, isCustomProfile]
  );

  const overlayHasCtrl = useMemo(
    () =>
      Boolean(
        profileOverlay &&
          Object.values(profileOverlay).some((entry) => entry.requiresCtrl)
      ),
    [profileOverlay]
  );

  const activeZoneLegend = isCustomProfile ? CUSTOM_ZONE_LEGEND : ZONE_LEGEND;
  const activeCompactZoneLegend = isCustomProfile
    ? CUSTOM_COMPACT_ZONE_LEGEND
    : COMPACT_ZONE_LEGEND;

  const inspectKeyElement = useCallback(
    (el: HTMLElement | null) => {
      if (!hasHover || !el || !kbContainerRef.current) {
        setHoveredKey(null);
        return;
      }
      const code = el.dataset.keyCode;
      if (!code || code.startsWith("Mouse")) {
        setHoveredKey(null);
        return;
      }
      const label = el.dataset.keyLabel ?? code;
      const hint = el.dataset.keyHint;
      const hasFreeEntry = Boolean(freeKeyOccupancy?.[code]);
      const hasRichHint =
        !isFreeMode &&
        showValdemarHints &&
        (Boolean(hint) ||
          (profileOverlay
            ? Boolean(profileOverlay[code])
            : Boolean(
                VALDEMAR_KEY_COMMAND_MAP[code] &&
                  COMMANDS_CATALOG[VALDEMAR_KEY_COMMAND_MAP[code].commandId]
              )));
      const hasSpecialName = Boolean(SPECIAL_KEY_FULL_NAMES[code]);

      // In practice/hide modes (showValdemarHints=false), only show physical names for abbreviated special keys
      // so we never spoil hidden hotkey answers or clutter fast drills.
      if (!hasFreeEntry && !hasRichHint && !hasSpecialName) {
        setHoveredKey(null);
        return;
      }

      const wrapRect = kbContainerRef.current.getBoundingClientRect();
      const keyRect = el.getBoundingClientRect();
      const edgeMargin = 8;
      const maxWidth = Math.min(310, Math.max(200, wrapRect.width - edgeMargin * 2));
      const halfMax = maxWidth / 2;
      const rawCenterX = keyRect.left - wrapRect.left + keyRect.width / 2;

      let align: TooltipHorizontalAlign = "center";
      let offsetX = rawCenterX;
      if (wrapRect.width - rawCenterX < halfMax + edgeMargin) {
        align = "right";
        offsetX = edgeMargin;
      } else if (rawCenterX < halfMax + edgeMargin) {
        align = "left";
        offsetX = edgeMargin;
      }

      // Flip below Row 0 keys when near top of viewport so sticky header never overlaps the tooltip.
      const placement: TooltipVerticalPlacement = keyRect.top < 135 ? "bottom" : "top";
      const y =
        placement === "bottom"
          ? keyRect.bottom - wrapRect.top + 8
          : keyRect.top - wrapRect.top - 8;

      setHoveredKey((prev) =>
        prev &&
        prev.code === code &&
        prev.hint === hint &&
        prev.align === align &&
        prev.placement === placement &&
        Math.abs(prev.offsetX - offsetX) < 1 &&
        Math.abs(prev.y - y) < 1 &&
        Math.abs(prev.maxWidth - maxWidth) < 1
          ? prev
          : {
              code,
              label,
              hint,
              align,
              placement,
              offsetX,
              y,
              maxWidth,
            }
      );
    },
    [freeKeyOccupancy, hasHover, isFreeMode, profileOverlay, showValdemarHints]
  );

  const handleKbPointerOver = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!hasHover || e.pointerType === "touch") return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-key-code]"
      );
      inspectKeyElement(target ?? null);
    },
    [hasHover, inspectKeyElement]
  );

  const handleKbPointerLeave = useCallback(() => {
    setHoveredKey(null);
  }, []);

  const handleKbFocus = useCallback(
    (e: FocusEvent<HTMLDivElement>) => {
      if (!hasHover) return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-key-code]"
      );
      inspectKeyElement(target ?? null);
    },
    [hasHover, inspectKeyElement]
  );

  const handleKbBlur = useCallback((e: FocusEvent<HTMLDivElement>) => {
    if (
      kbContainerRef.current &&
      e.relatedTarget instanceof Node &&
      kbContainerRef.current.contains(e.relatedTarget)
    ) {
      return;
    }
    setHoveredKey(null);
  }, []);

  const hoveredTooltipNode = useMemo(() => {
    if (!hasHover || !hoveredKey) return null;

    const positionStyle =
      hoveredKey.align === "right"
        ? {
            right: hoveredKey.offsetX,
            top: hoveredKey.y,
            maxWidth: hoveredKey.maxWidth,
          }
        : {
            left: hoveredKey.offsetX,
            top: hoveredKey.y,
            maxWidth: hoveredKey.maxWidth,
          };

    const freeEntry = freeKeyOccupancy?.[hoveredKey.code];
    if (freeEntry) {
      return (
        <div
          role="tooltip"
          style={positionStyle}
          className={cn(
            "pointer-events-none absolute z-50 w-max rounded-xl border border-border bg-overlay px-3 py-2 text-left text-xs text-overlay-foreground shadow-xl",
            hoveredKey.align === "center" && "-translate-x-1/2",
            hoveredKey.placement === "top" && "-translate-y-full"
          )}
        >
          {renderFreeKeyTooltipContent(freeEntry)}
        </div>
      );
    }

    const customHint = showValdemarHints ? customHints?.[hoveredKey.code] : undefined;
    const overlayEntry =
      showValdemarHints && profileOverlay
        ? profileOverlay[hoveredKey.code]
        : undefined;
    const valdyMapping =
      showValdemarHints && !profileOverlay
        ? VALDEMAR_KEY_COMMAND_MAP[hoveredKey.code]
        : undefined;
    const valdyMeta = valdyMapping
      ? COMMANDS_CATALOG[valdyMapping.commandId]
      : undefined;

    let badgeLabel = hoveredKey.label;
    let titleText: string | null = null;
    let subText: string | null = null;

    if (showValdemarHints && customHint) {
      titleText = customHint;
    } else if (showValdemarHints && overlayEntry) {
      badgeLabel = overlayEntry.comboLabel;
      titleText = overlayEntry.shortHint || overlayEntry.nameVi;
      subText =
        overlayEntry.shortHint && overlayEntry.nameVi !== overlayEntry.shortHint
          ? `${overlayEntry.nameVi} · ${overlayEntry.nameEn}`
          : overlayEntry.nameEn;
    } else if (showValdemarHints && valdyMeta && valdyMapping) {
      badgeLabel = valdyMapping.comboLabel;
      titleText = valdyMeta.shortVi;
      subText =
        valdyMeta.nameVi !== valdyMeta.shortVi
          ? `${valdyMeta.nameVi} · ${valdyMeta.nameEn}`
          : valdyMeta.nameEn;
    } else if (showValdemarHints && hoveredKey.hint) {
      titleText = hoveredKey.hint;
    } else if (SPECIAL_KEY_FULL_NAMES[hoveredKey.code]) {
      titleText = SPECIAL_KEY_FULL_NAMES[hoveredKey.code];
    }

    if (!titleText) return null;

    return (
      <div
        role="tooltip"
        style={positionStyle}
        className={cn(
          "pointer-events-none absolute z-50 w-max rounded-xl border border-border bg-overlay px-3 py-2 text-left text-xs text-overlay-foreground shadow-xl",
          hoveredKey.align === "center" && "-translate-x-1/2",
          hoveredKey.placement === "top" && "-translate-y-full"
        )}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="min-w-0 font-bold leading-snug">{titleText}</span>
          <kbd className="mt-0.5 shrink-0 whitespace-nowrap rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-amber-700 dark:text-amber-300">
            {badgeLabel}
          </kbd>
        </div>
        {subText && (
          <div className="mt-1 text-[11px] font-normal leading-snug text-muted">
            {subText}
          </div>
        )}
      </div>
    );
  }, [
    customHints,
    freeKeyOccupancy,
    hasHover,
    hoveredKey,
    profileOverlay,
    showValdemarHints,
  ]);

  const mouseDisplay = useMemo<Record<MouseCode, MouseDisplaySpec>>(() => {
    const buildForCode = (
      code: MouseCode,
      shortCode: string,
      physicalName: string,
      defaultDesktopIdle: string,
      defaultCompactIdle: string
    ): MouseDisplaySpec => {
      if (freeKeyOccupancy) {
        const entry = freeKeyOccupancy[code];
        return {
          subHint: undefined,
          tooltip: entry ? renderFreeKeyTooltipContent(entry) : physicalName,
          ariaLabel: entry
            ? `${entry.comboLabel} — ${
                entry.status === "free"
                  ? "Phím trống"
                  : (entry.occupants[0]?.shortVi ?? "Đã gán")
              }`
            : physicalName,
          idleClassDesktop: defaultDesktopIdle,
          idleClassCompact: defaultCompactIdle,
          compactTabletLabel: shortCode,
          compactPhoneLabel: shortCode,
        };
      }

      if (profileOverlay) {
        const entry = profileOverlay[code];
        const hint = entry?.shortHint || undefined;
        const tooltipStr =
          showValdemarHints && entry
            ? `${physicalName} — ${entry.nameVi}${
                entry.requiresCtrl ? ` (${entry.comboLabel})` : ""
              }`
            : physicalName;
        const zoneIdle =
          showZoneColors &&
          entry &&
          entry.zone !== "neutral" &&
          entry.zone !== "grid-core"
            ? ZONE_IDLE_STYLES[entry.zone]
            : undefined;
        return {
          subHint: hint,
          tooltip: tooltipStr,
          ariaLabel: tooltipStr,
          idleClassDesktop: zoneIdle ?? defaultDesktopIdle,
          idleClassCompact: zoneIdle ?? defaultCompactIdle,
          compactTabletLabel:
            showValdemarHints && hint ? `${shortCode} (${hint})` : shortCode,
          compactPhoneLabel:
            showValdemarHints && hint ? `${shortCode} ${hint}` : shortCode,
        };
      }

      // Default Valdy profile — 100% preserved layout, colors, labels & tooltips
      if (code === "MouseX2") {
        const tip = showValdemarHints
          ? "Mouse 5 (Nút hông trên — Chọn Lính do thám)"
          : "Mouse 5 (Nút hông trên)";
        return {
          subHint: "Do thám",
          tooltip: tip,
          ariaLabel: tip,
          idleClassDesktop: showZoneColors
            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
            : "border-border bg-surface text-muted",
          idleClassCompact: showZoneColors
            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            : "border-border bg-surface text-muted",
          compactTabletLabel: showValdemarHints ? "M5 (Do thám)" : "M5",
          compactPhoneLabel: showValdemarHints ? "M5 Do thám" : "M5",
        };
      }
      if (code === "MouseX1") {
        const tip = showValdemarHints
          ? "Mouse 4 (Nút hông dưới — Căn giữa đơn vị đang chọn)"
          : "Mouse 4 (Nút hông dưới)";
        return {
          subHint: "Định tâm",
          tooltip: tip,
          ariaLabel: tip,
          idleClassDesktop: showZoneColors
            ? "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-200"
            : "border-border bg-surface text-muted",
          idleClassCompact: showZoneColors
            ? "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300"
            : "border-border bg-surface text-muted",
          compactTabletLabel: showValdemarHints ? "M4 (Định tâm)" : "M4",
          compactPhoneLabel: showValdemarHints ? "M4 Định tâm" : "M4",
        };
      }
      return {
        subHint: undefined,
        tooltip: "Chuột giữa (Lia góc máy)",
        ariaLabel: "Chuột giữa (Lia góc máy)",
        idleClassDesktop: "border-border bg-surface-tertiary",
        idleClassCompact: "border-border bg-surface text-muted",
        compactTabletLabel: "M3",
        compactPhoneLabel: "M3",
      };
    };

    return {
      MouseX2: buildForCode(
        "MouseX2",
        "M5",
        "Mouse 5 (Nút hông trên)",
        "border-border bg-surface text-muted",
        "border-border bg-surface text-muted"
      ),
      MouseX1: buildForCode(
        "MouseX1",
        "M4",
        "Mouse 4 (Nút hông dưới)",
        "border-border bg-surface text-muted",
        "border-border bg-surface text-muted"
      ),
      MouseMiddle: buildForCode(
        "MouseMiddle",
        "M3",
        "Chuột giữa",
        "border-border bg-surface-tertiary",
        "border-border bg-surface text-muted"
      ),
    };
  }, [freeKeyOccupancy, profileOverlay, showValdemarHints, showZoneColors]);

  const { mainTarget, modTarget, doubleTapTarget } = useMemo(
    () => expandTargetSets(hideTargetHint ? undefined : targetCombos),
    [hideTargetHint, targetCombos]
  );

  // Derived signature of current target combo(s) so layer automatically returns to "main"
  // when the next question/step loads — with zero useEffect and zero extra render.
  const targetSignature = useMemo(() => {
    if (!targetCombos || targetCombos.length === 0) return "";
    return targetCombos
      .map(
        (c) =>
          `${c.code}:${c.ctrl ? 1 : 0}${c.shift ? 1 : 0}${c.alt ? 1 : 0}${c.doubleTap ? 1 : 0}`
      )
      .join("|");
  }, [targetCombos]);

  const [layerOverride, setLayerOverride] = useState<{
    forSig: string;
    layer: KeyboardLayer;
  } | null>(null);

  const effectiveLayer: KeyboardLayer =
    surfaceMode === "tkl-desktop"
      ? "main"
      : layerOverride && layerOverride.forSig === targetSignature
        ? layerOverride.layer
        : "main";

  const toggleLayer = useCallback(() => {
    setLayerOverride((prev) => {
      const current: KeyboardLayer =
        prev && prev.forSig === targetSignature ? prev.layer : "main";
      return {
        forSig: targetSignature,
        layer: current === "main" ? "secondary" : "main",
      };
    });
  }, [targetSignature]);

  const setMainLayer = useCallback(() => {
    setLayerOverride({ forSig: targetSignature, layer: "main" });
  }, [targetSignature]);

  const secondaryHasVisibleHint = useMemo(() => {
    if (surfaceMode === "tkl-desktop" || hideTargetHint) return false;
    for (const code of mainTarget) {
      if (isKeyOnSecondaryLayer(surfaceMode, code)) return true;
    }
    for (const code of modTarget) {
      if (isKeyOnSecondaryLayer(surfaceMode, code)) return true;
    }
    if (stepBadges) {
      for (const code of Object.keys(stepBadges)) {
        if (isKeyOnSecondaryLayer(surfaceMode, code)) return true;
      }
    }
    if (wrongCodes) {
      for (const code of wrongCodes) {
        if (isKeyOnSecondaryLayer(surfaceMode, code)) return true;
      }
    }
    return false;
  }, [hideTargetHint, mainTarget, modTarget, stepBadges, surfaceMode, wrongCodes]);

  const { secondaryFreeCount, secondaryHasSelected, secondarySelectedIsFree } =
    useMemo(() => {
      if (surfaceMode === "tkl-desktop") {
        return {
          secondaryFreeCount: 0,
          secondaryHasSelected: false,
          secondarySelectedIsFree: false,
        };
      }
      let freeCount = 0;
      if (freeKeyOccupancy && freeKeyHighlightCodes) {
        for (const code of freeKeyHighlightCodes) {
          if (isKeyOnSecondaryLayer(surfaceMode, code)) {
            freeCount++;
          }
        }
      }
      const hasSelected = Boolean(
        selectedKeyCode && isKeyOnSecondaryLayer(surfaceMode, selectedKeyCode)
      );
      const selectedIsFree = Boolean(
        hasSelected &&
          selectedKeyCode &&
          freeKeyHighlightCodes?.has(selectedKeyCode)
      );
      return {
        secondaryFreeCount: freeCount,
        secondaryHasSelected: hasSelected,
        secondarySelectedIsFree: selectedIsFree,
      };
    }, [freeKeyHighlightCodes, freeKeyOccupancy, selectedKeyCode, surfaceMode]);

  const mouseHasSelectedKey =
    selectedKeyCode === "MouseX1" ||
    selectedKeyCode === "MouseX2" ||
    selectedKeyCode === "MouseMiddle";

  const mouseNeedsHighlight =
    mainTarget.has("MouseX1") ||
    mainTarget.has("MouseX2") ||
    mainTarget.has("MouseMiddle") ||
    Boolean(
      correctCodes?.has("MouseX1") ||
        correctCodes?.has("MouseX2") ||
        correctCodes?.has("MouseMiddle")
    ) ||
    Boolean(
      wrongCodes?.has("MouseX1") ||
        wrongCodes?.has("MouseX2") ||
        wrongCodes?.has("MouseMiddle")
    ) ||
    Boolean(stepBadges?.MouseX1 || stepBadges?.MouseX2 || stepBadges?.MouseMiddle) ||
    (!isFreeMode && mouseHasSelectedKey);

  const mouseHasSelectedFree = isFreeMode && mouseHasSelectedKey;

  const showCompactMiddle =
    isFreeMode ||
    selectedKeyCode === "MouseMiddle" ||
    mainTarget.has("MouseMiddle") ||
    Boolean(correctCodes?.has("MouseMiddle")) ||
    Boolean(wrongCodes?.has("MouseMiddle")) ||
    Boolean(stepBadges?.MouseMiddle) ||
    Boolean(profileOverlay?.MouseMiddle && profileOverlay.MouseMiddle.commandId !== "pan");

  const activeModLabels: string[] = [];
  if (latchedModifiers?.ctrl) activeModLabels.push("Ctrl");
  if (latchedModifiers?.shift) activeModLabels.push("Shift");
  if (latchedModifiers?.alt) activeModLabels.push("Alt");
  const hasLatched = activeModLabels.length > 0;

  const keyHeightClass = compact
    ? "h-8 @[680px]:h-9 @[860px]:h-10 lg:h-10"
    : "h-9 @[680px]:h-10 @[860px]:h-11 lg:h-12";

  const resolveSpecDisplay = (spec: KeyboardKeySpec) => {
    const customHint = customHints?.[spec.code];
    if (profileOverlay) {
      const entry = profileOverlay[spec.code];
      const hint = customHint ?? (entry?.shortHint || undefined);
      const hintRequiresCtrl = customHint
        ? false
        : Boolean(entry?.requiresCtrl && entry.shortHint);
      const zone: ValdemarKeyZone =
        entry?.zone ??
        (spec.code === "ControlLeft" && overlayHasCtrl ? "left-ctrl" : "neutral");
      return { hint, hintRequiresCtrl, zone };
    }
    return {
      hint: customHint ?? spec.valdemarHint,
      hintRequiresCtrl: Boolean(spec.valdemarCtrl && !customHint),
      zone: spec.zone ?? "neutral",
    };
  };

  const renderTklSpec = (spec: KeyboardKeySpec, isNavKey: boolean) => {
    const widthU = spec.width ?? 1;
    if (spec.isSpacer) {
      return (
        <div
          key={spec.code}
          aria-hidden
          style={{ flexGrow: widthU, flexBasis: 0 }}
          className={keyHeightClass}
        />
      );
    }

    const { hint, hintRequiresCtrl, zone } = resolveSpecDisplay(spec);
    const isFreeKey = Boolean(freeKeyHighlightCodes?.has(spec.code));
    const isDimmedKey =
      Boolean(freeKeyDimCodes?.has(spec.code)) ||
      (isFreeMode &&
        (spec.code === "MetaLeft" ||
          spec.code === "ContextMenu" ||
          spec.code === "__fn"));

    return (
      <KeycapButton
        key={spec.code}
        code={spec.code}
        label={spec.label}
        hint={hint}
        hintRequiresCtrl={hintRequiresCtrl}
        zone={zone}
        widthU={widthU}
        variant="tkl"
        isNavKey={isNavKey}
        compact={compact}
        keyHeightClass={keyHeightClass}
        isCorrect={Boolean(correctCodes?.has(spec.code))}
        isWrong={Boolean(wrongCodes?.has(spec.code))}
        isLatched={isModifierLatched(spec.code, latchedModifiers)}
        isMainTarget={mainTarget.has(spec.code)}
        isModTarget={modTarget.has(spec.code)}
        isDoubleTap={doubleTapTarget.has(spec.code)}
        badges={stepBadges?.[spec.code]}
        dimTargetHint={dimTargetHint}
        showZoneColors={showZoneColors}
        showValdemarHints={showValdemarHints}
        isFreeKey={isFreeKey}
        isDimmedKey={isDimmedKey}
        isSelectedKey={selectedKeyCode === spec.code}
        onKeyClick={onKeyClick}
      />
    );
  };

  const renderCompactSpec = (spec: KeyboardKeySpec, isNavKey: boolean) => {
    const widthU = spec.width ?? 1;
    if (spec.isSpacer) {
      return (
        <div
          key={spec.code}
          aria-hidden
          style={{ flexGrow: widthU, flexBasis: 0 }}
          className="h-[38px]"
        />
      );
    }

    if (spec.code === "__layer_toggle") {
      const highlightSecondary =
        effectiveLayer === "main" && secondaryHasVisibleHint;
      const highlightSecondaryFreeSelected =
        effectiveLayer === "main" && !highlightSecondary && secondaryHasSelected;
      const highlightSecondaryFree =
        effectiveLayer === "main" &&
        !highlightSecondary &&
        !highlightSecondaryFreeSelected &&
        secondaryFreeCount > 0;
      return (
        <button
          key={spec.code}
          type="button"
          data-layer-toggle="true"
          aria-label="Chuyển sang cụm phím phải và điều hướng"
          aria-pressed={effectiveLayer === "secondary"}
          onClick={toggleLayer}
          style={{ flexGrow: widthU, flexBasis: 0 }}
          className={cn(
            "aoe-keycap touch-key relative flex h-[38px] min-h-[38px] min-w-0 items-center justify-center gap-1 rounded-md border px-0.5 font-mono text-[10px] font-bold select-none cursor-pointer active:translate-y-[1.5px] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
            highlightSecondary
              ? dimTargetHint
                ? "border-amber-400/55 bg-amber-500/20 text-amber-700 dark:text-amber-200 z-10"
                : "border-amber-300 bg-linear-to-b from-amber-400 to-amber-500 text-slate-950 font-bold aoe-keycap-target z-10"
              : highlightSecondaryFreeSelected
                ? secondarySelectedIsFree
                  ? "border-emerald-400 bg-emerald-500/25 text-emerald-950 dark:text-emerald-50 ring-1 ring-emerald-400/80 z-10"
                  : "border-amber-400/80 bg-amber-500/20 text-amber-800 dark:text-amber-200 ring-1 ring-amber-400/70 z-10"
                : highlightSecondaryFree
                  ? "border-emerald-400/55 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200 hover:border-emerald-400"
                  : "border-border bg-surface-secondary text-foreground hover:border-amber-400/50"
          )}
        >
          {highlightSecondary && (
            <span
              aria-hidden
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                dimTargetHint ? "bg-amber-400" : "bg-slate-950"
              )}
            />
          )}
          {(highlightSecondaryFreeSelected || highlightSecondaryFree) && (
            <span
              aria-hidden
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                highlightSecondaryFreeSelected && !secondarySelectedIsFree
                  ? "bg-amber-400"
                  : "bg-emerald-400"
              )}
            />
          )}
          <span className="truncate">Nav ⇄</span>
        </button>
      );
    }

    const { hint, hintRequiresCtrl, zone } = resolveSpecDisplay(spec);
    const isFreeKey = Boolean(freeKeyHighlightCodes?.has(spec.code));
    const isDimmedKey =
      Boolean(freeKeyDimCodes?.has(spec.code)) ||
      (isFreeMode &&
        (spec.code === "MetaLeft" ||
          spec.code === "ContextMenu" ||
          spec.code === "__fn"));

    return (
      <KeycapButton
        key={spec.code}
        code={spec.code}
        label={spec.label}
        hint={hint}
        hintRequiresCtrl={hintRequiresCtrl}
        zone={zone}
        widthU={widthU}
        variant="compact"
        isNavKey={isNavKey}
        keyHeightClass="h-[38px]"
        isCorrect={Boolean(correctCodes?.has(spec.code))}
        isWrong={Boolean(wrongCodes?.has(spec.code))}
        isLatched={isModifierLatched(spec.code, latchedModifiers)}
        isMainTarget={mainTarget.has(spec.code)}
        isModTarget={modTarget.has(spec.code)}
        isDoubleTap={doubleTapTarget.has(spec.code)}
        badges={stepBadges?.[spec.code]}
        dimTargetHint={dimTargetHint}
        showZoneColors={showZoneColors}
        showValdemarHints={false}
        isFreeKey={isFreeKey}
        isDimmedKey={isDimmedKey}
        isSelectedKey={selectedKeyCode === spec.code}
        onKeyClick={onKeyClick}
      />
    );
  };

  // =========================================================================
  // MODE A: Desktop TKL (>= 1024px) — 100% IDENTICAL to desktop reference
  // =========================================================================
  if (surfaceMode === "tkl-desktop") {
    return (
      <div
        data-surface="tkl-desktop"
        className="kb-contain w-full rounded-2xl border border-border/80 bg-surface/95 p-2.5 sm:p-3.5 md:bg-surface/80 md:backdrop-blur-md"
      >
        {showZoneColors && (
          <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            {activeZoneLegend.map((item) => (
              <span key={item.zone} className="inline-flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", item.dotClass)} />
                <span>{item.labelVi}</span>
              </span>
            ))}
          </div>
        )}

        {/* Full TKL Layout (Main 15u + Horizontal 3.1u Nav Block) + Sculpted Gaming Mouse */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-stretch">
          <div
            ref={kbContainerRef}
            onPointerOver={handleKbPointerOver}
            onPointerLeave={handleKbPointerLeave}
            onFocus={handleKbFocus}
            onBlur={handleKbBlur}
            className="@container relative flex w-full min-w-0 items-stretch gap-1.5 rounded-xl border border-border/70 bg-background/65 p-1.5 sm:gap-2 sm:p-2 lg:flex-1 lg:gap-3 lg:p-2.5"
          >
            {hoveredTooltipNode}
            {/* Main ANSI Alpha + Function Block (15u) */}
            <div className="flex min-w-0 flex-[15] flex-col gap-1 @[680px]:gap-1.5">
              {MAIN_KEYBOARD_ROWS.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className={cn(
                    "flex w-full items-center gap-0.5 @[680px]:gap-1",
                    rowIdx === 0 && "mb-1 @[680px]:mb-1.5"
                  )}
                >
                  {row.map((k) => renderTklSpec(k, false))}
                </div>
              ))}
            </div>

            {/* Horizontal 3-Column Navigation & Inverted-T Arrow Cluster (3.1u) */}
            <div className="flex min-w-0 flex-[3.1] flex-col gap-1 @[680px]:gap-1.5">
              {NAV_CLUSTER_ROWS.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className={cn(
                    "flex w-full items-center gap-0.5 @[680px]:gap-1",
                    rowIdx === 0 && "mb-1 @[680px]:mb-1.5"
                  )}
                >
                  {row.map((k) => renderTklSpec(k, true))}
                </div>
              ))}
            </div>
          </div>

          {/* Sculpted Tactical Gaming Mouse */}
          <div
            className={cn(
              "flex shrink-0 items-center justify-center gap-2 rounded-xl border p-2 transition-colors lg:w-[94px] lg:flex-col",
              mouseNeedsHighlight
                ? "border-amber-400/70 bg-amber-500/[0.08]"
                : mouseHasSelectedFree
                  ? "border-emerald-400/60 bg-emerald-500/[0.06]"
                  : "border-border/70 bg-background/65"
            )}
          >
            <div className="relative flex h-44 w-[74px] flex-col rounded-[32px] border-2 border-border bg-surface-secondary p-1.5 shadow-inner">
              <div className="grid h-12 grid-cols-3 gap-1">
                <div className="rounded-tl-[24px] rounded-bl-sm border border-border bg-surface/80" />
                <MouseKeyButton
                  code="MouseMiddle"
                  mouseButton={1}
                  label="M3"
                  ariaLabel={mouseDisplay.MouseMiddle.ariaLabel}
                  tooltip={mouseDisplay.MouseMiddle.tooltip}
                  idleClass={mouseDisplay.MouseMiddle.idleClassDesktop}
                  layout="sculpted-wheel"
                  isCorrect={Boolean(correctCodes?.has("MouseMiddle"))}
                  isWrong={Boolean(wrongCodes?.has("MouseMiddle"))}
                  isTarget={mainTarget.has("MouseMiddle")}
                  isDoubleTap={doubleTapTarget.has("MouseMiddle")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseMiddle"))}
                  isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseMiddle"))}
                  isSelectedKey={selectedKeyCode === "MouseMiddle"}
                  badges={stepBadges?.MouseMiddle}
                  onKeyClick={onKeyClick}
                />
                <div className="rounded-tr-[24px] rounded-br-sm border border-border bg-surface/80" />
              </div>

              <div className="mt-3 -ml-2.5 flex w-[60px] flex-col gap-1.5">
                <MouseKeyButton
                  code="MouseX2"
                  mouseButton={4}
                  label="M5"
                  subHint={mouseDisplay.MouseX2.subHint}
                  ariaLabel={mouseDisplay.MouseX2.ariaLabel}
                  tooltip={mouseDisplay.MouseX2.tooltip}
                  idleClass={mouseDisplay.MouseX2.idleClassDesktop}
                  layout="sculpted-side"
                  isCorrect={Boolean(correctCodes?.has("MouseX2"))}
                  isWrong={Boolean(wrongCodes?.has("MouseX2"))}
                  isTarget={mainTarget.has("MouseX2")}
                  isDoubleTap={doubleTapTarget.has("MouseX2")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseX2"))}
                  isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseX2"))}
                  isSelectedKey={selectedKeyCode === "MouseX2"}
                  badges={stepBadges?.MouseX2}
                  onKeyClick={onKeyClick}
                />

                <MouseKeyButton
                  code="MouseX1"
                  mouseButton={3}
                  label="M4"
                  subHint={mouseDisplay.MouseX1.subHint}
                  ariaLabel={mouseDisplay.MouseX1.ariaLabel}
                  tooltip={mouseDisplay.MouseX1.tooltip}
                  idleClass={mouseDisplay.MouseX1.idleClassDesktop}
                  layout="sculpted-side"
                  isCorrect={Boolean(correctCodes?.has("MouseX1"))}
                  isWrong={Boolean(wrongCodes?.has("MouseX1"))}
                  isTarget={mainTarget.has("MouseX1")}
                  isDoubleTap={doubleTapTarget.has("MouseX1")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseX1"))}
                  isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseX1"))}
                  isSelectedKey={selectedKeyCode === "MouseX1"}
                  badges={stepBadges?.MouseX1}
                  onKeyClick={onKeyClick}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MODE B: Tablet & Phone Landscape (640px–1023px) — Full 15u ANSI + Nav Layer
  // =========================================================================
  if (surfaceMode === "ansi-tablet") {
    const highlightNavToggle =
      effectiveLayer === "main" && secondaryHasVisibleHint;
    const highlightNavFreeSelected =
      effectiveLayer === "main" && !highlightNavToggle && secondaryHasSelected;
    const highlightNavFree =
      effectiveLayer === "main" &&
      !highlightNavToggle &&
      !highlightNavFreeSelected &&
      secondaryFreeCount > 0;

    return (
      <div
        data-surface="ansi-tablet"
        data-layer={effectiveLayer}
        className="kb-contain w-full rounded-2xl border border-border/80 bg-surface/95 p-2.5 sm:p-3.5 md:bg-surface/80 md:backdrop-blur-md"
      >
        {showZoneColors && (
          <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            {activeZoneLegend.map((item) => (
              <span key={item.zone} className="inline-flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", item.dotClass)} />
                <span>{item.labelVi}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {effectiveLayer === "main" ? (
            <div
              ref={kbContainerRef}
              onPointerOver={handleKbPointerOver}
              onPointerLeave={handleKbPointerLeave}
              onFocus={handleKbFocus}
              onBlur={handleKbBlur}
              className="@container relative flex w-full min-w-0 items-stretch rounded-xl border border-border/70 bg-background/65 p-1.5 sm:p-2"
            >
              {hoveredTooltipNode}
              {/* Full 15u ANSI Main Block (roomy 46px+ keys on 768px iPad Portrait) */}
              <div className="flex min-w-0 flex-1 flex-col gap-1 @[680px]:gap-1.5">
                {MAIN_KEYBOARD_ROWS.map((row, rowIdx) => (
                  <div
                    key={rowIdx}
                    className={cn(
                      "flex w-full items-center gap-0.5 @[680px]:gap-1",
                      rowIdx === 0 && "mb-1 @[680px]:mb-1.5"
                    )}
                  >
                    {row.map((k) => renderTklSpec(k, false))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div
              ref={kbContainerRef}
              onPointerOver={handleKbPointerOver}
              onPointerLeave={handleKbPointerLeave}
              onFocus={handleKbFocus}
              onBlur={handleKbBlur}
              className="@container relative flex w-full min-w-0 flex-col gap-2 rounded-xl border border-border/70 bg-background/65 p-2 sm:p-2.5"
            >
              {hoveredTooltipNode}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">
                  Cụm Điều hướng (Nav &amp; Mũi tên)
                </span>
                <button
                  type="button"
                  onClick={setMainLayer}
                  className="touch-key inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-border bg-surface-secondary px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-amber-400/50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  ← Bàn phím chính
                </button>
              </div>

              {/* Authentic Horizontal 3-Column Navigation & Inverted-T Arrow Cluster */}
              <div className="mx-auto flex w-full max-w-[280px] flex-col gap-1 @[680px]:gap-1.5">
                {NAV_CLUSTER_ROWS.map((row, rowIdx) => (
                  <div
                    key={rowIdx}
                    className={cn(
                      "flex w-full items-center gap-1",
                      rowIdx === 0 && "mb-1 @[680px]:mb-1.5"
                    )}
                  >
                    {row.map((k) => renderTklSpec(k, true))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Compact Strip: Gaming Mouse buttons + Nav Cluster Toggle */}
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2 transition-colors",
              mouseNeedsHighlight
                ? "border-amber-400/70 bg-amber-500/[0.08]"
                : mouseHasSelectedFree
                  ? "border-emerald-400/60 bg-emerald-500/[0.06]"
                  : "border-border/70 bg-background/65"
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-muted">Chuột:</span>
              <MouseKeyButton
                code="MouseX2"
                mouseButton={4}
                label={mouseDisplay.MouseX2.compactTabletLabel}
                ariaLabel={mouseDisplay.MouseX2.ariaLabel}
                tooltip={isFreeMode ? mouseDisplay.MouseX2.tooltip : undefined}
                idleClass={mouseDisplay.MouseX2.idleClassCompact}
                layout="compact-strip"
                isCorrect={Boolean(correctCodes?.has("MouseX2"))}
                isWrong={Boolean(wrongCodes?.has("MouseX2"))}
                isTarget={mainTarget.has("MouseX2")}
                isDoubleTap={doubleTapTarget.has("MouseX2")}
                dimTargetHint={dimTargetHint}
                showValdemarHints={showValdemarHints}
                isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseX2"))}
                isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseX2"))}
                isSelectedKey={selectedKeyCode === "MouseX2"}
                badges={stepBadges?.MouseX2}
                onKeyClick={onKeyClick}
              />
              <MouseKeyButton
                code="MouseX1"
                mouseButton={3}
                label={mouseDisplay.MouseX1.compactTabletLabel}
                ariaLabel={mouseDisplay.MouseX1.ariaLabel}
                tooltip={isFreeMode ? mouseDisplay.MouseX1.tooltip : undefined}
                idleClass={mouseDisplay.MouseX1.idleClassCompact}
                layout="compact-strip"
                isCorrect={Boolean(correctCodes?.has("MouseX1"))}
                isWrong={Boolean(wrongCodes?.has("MouseX1"))}
                isTarget={mainTarget.has("MouseX1")}
                isDoubleTap={doubleTapTarget.has("MouseX1")}
                dimTargetHint={dimTargetHint}
                showValdemarHints={showValdemarHints}
                isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseX1"))}
                isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseX1"))}
                isSelectedKey={selectedKeyCode === "MouseX1"}
                badges={stepBadges?.MouseX1}
                onKeyClick={onKeyClick}
              />
              {showCompactMiddle && (
                <MouseKeyButton
                  code="MouseMiddle"
                  mouseButton={1}
                  label={mouseDisplay.MouseMiddle.compactTabletLabel}
                  ariaLabel={mouseDisplay.MouseMiddle.ariaLabel}
                  tooltip={isFreeMode ? mouseDisplay.MouseMiddle.tooltip : undefined}
                  idleClass={mouseDisplay.MouseMiddle.idleClassCompact}
                  layout="compact-strip"
                  isCorrect={Boolean(correctCodes?.has("MouseMiddle"))}
                  isWrong={Boolean(wrongCodes?.has("MouseMiddle"))}
                  isTarget={mainTarget.has("MouseMiddle")}
                  isDoubleTap={doubleTapTarget.has("MouseMiddle")}
                  dimTargetHint={dimTargetHint}
                  showValdemarHints={showValdemarHints}
                  isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseMiddle"))}
                  isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseMiddle"))}
                  isSelectedKey={selectedKeyCode === "MouseMiddle"}
                  badges={stepBadges?.MouseMiddle}
                  onKeyClick={onKeyClick}
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              {hasLatched && (
                <span
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-2 py-1 font-mono text-[11px] font-bold text-cyan-800 dark:text-cyan-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Đang giữ: {activeModLabels.join(" + ")}
                </span>
              )}
              <button
                type="button"
                data-layer-toggle="true"
                aria-pressed={effectiveLayer === "secondary"}
                onClick={toggleLayer}
                className={cn(
                  "aoe-keycap touch-key inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-xs font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  highlightNavToggle
                    ? dimTargetHint
                      ? "border-amber-400/55 bg-amber-500/20 text-amber-700 dark:text-amber-200 z-10"
                      : "border-amber-300 bg-linear-to-b from-amber-400 to-amber-500 text-slate-950 aoe-keycap-target z-10"
                    : highlightNavFreeSelected
                      ? secondarySelectedIsFree
                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-950 dark:text-emerald-50 ring-1 ring-emerald-400/80 z-10"
                        : "border-amber-400/80 bg-amber-500/20 text-amber-800 dark:text-amber-200 ring-1 ring-amber-400/70 z-10"
                      : highlightNavFree
                        ? "border-emerald-400/55 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200 hover:border-emerald-400"
                        : effectiveLayer === "secondary"
                          ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200"
                          : "border-border bg-surface-secondary text-foreground hover:border-amber-400/50"
                )}
              >
                {highlightNavToggle && (
                  <span
                    aria-hidden
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      dimTargetHint ? "bg-amber-400" : "bg-slate-950"
                    )}
                  />
                )}
                {(highlightNavFreeSelected || highlightNavFree) && (
                  <span
                    aria-hidden
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      highlightNavFreeSelected && !secondarySelectedIsFree
                        ? "bg-amber-400"
                        : "bg-emerald-400"
                    )}
                  />
                )}
                {effectiveLayer === "main"
                  ? isFreeMode && secondaryFreeCount > 0
                    ? `⇄ Cụm Nav (${secondaryFreeCount})`
                    : "⇄ Cụm Nav"
                  : "← Bàn phím chính"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MODE C: Compact Phone Portrait (< 640px) — Authentic 11.0u ANSI + Layer 2
  // =========================================================================
  return (
    <div
      data-surface="ansi-compact"
      data-layer={effectiveLayer}
      className="kb-contain w-full rounded-2xl border border-border/80 bg-surface/95 p-1.5"
    >
      {/* Fixed-height compact top strip: zone legend or latched modifier pill (zero vertical layout jump) */}
      {hasLatched && !isFreeMode ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-1.5 flex min-h-[22px] items-center justify-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold leading-tight text-cyan-800 dark:text-cyan-200"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
          <span className="text-center">
            Giữ: {activeModLabels.join(" + ")} — chạm phím chính để bấm tổ hợp
          </span>
        </div>
      ) : (
        <div className="mb-1.5 flex min-h-[22px] flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-1 text-[10px] text-muted">
          {isFreeMode ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Phím trống</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-muted/50" />
                <span>Đã gán</span>
              </span>
            </>
          ) : showZoneColors ? (
            activeCompactZoneLegend.map((item) => (
              <span key={item.zone} className="inline-flex items-center gap-1">
                <span className={cn("h-1.5 w-1.5 rounded-full", item.dotClass)} />
                <span>{item.labelVi}</span>
              </span>
            ))
          ) : (
            <span>Chạm Ctrl / Shift / Alt để giữ tổ hợp</span>
          )}
        </div>
      )}

      {/* Main 11.0u Authentic Staggered ANSI Layer vs Layer 2 (Right Edge + Nav Cluster) */}
      {effectiveLayer === "main" ? (
        <div
          ref={kbContainerRef}
          onPointerOver={handleKbPointerOver}
          onPointerLeave={handleKbPointerLeave}
          onFocus={handleKbFocus}
          onBlur={handleKbBlur}
          className="relative flex w-full min-w-0 flex-col gap-1 rounded-xl border border-border/70 bg-background/65 p-1"
        >
          {hoveredTooltipNode}
          {COMPACT_ANSI_MAIN_ROWS.map((row, rowIdx) => (
            <div
              key={rowIdx}
              className={cn(
                "flex w-full items-center gap-[2px]",
                rowIdx === 0 && "mb-0.5"
              )}
            >
              {row.map((k) => renderCompactSpec(k, false))}
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={kbContainerRef}
          onPointerOver={handleKbPointerOver}
          onPointerLeave={handleKbPointerLeave}
          onFocus={handleKbFocus}
          onBlur={handleKbBlur}
          className="relative flex w-full min-w-0 flex-col gap-1.5 rounded-xl border border-border/70 bg-background/65 p-1.5"
        >
          {hoveredTooltipNode}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-muted">
              Cụm Phải &amp; Điều hướng
            </span>
            <button
              type="button"
              data-layer-toggle="true"
              onClick={setMainLayer}
              className="touch-key inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-border bg-surface-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground transition-colors hover:border-amber-400/50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              ← Phím chính (Chính)
            </button>
          </div>

          <div className="flex w-full min-w-0 items-stretch gap-2">
            {/* Right-edge ANSI block (4.0u) */}
            <div className="flex min-w-0 flex-[4] flex-col gap-1">
              {COMPACT_ANSI_RIGHT_ROWS.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className={cn(
                    "flex w-full items-center gap-[2px]",
                    rowIdx === 0 && "mb-0.5"
                  )}
                >
                  {row.map((k) => renderCompactSpec(k, false))}
                </div>
              ))}
            </div>

            {/* Authentic Horizontal 3-Column Nav & Inverted-T Arrow Cluster (3.1u) */}
            <div className="flex min-w-0 flex-[3.1] flex-col gap-1">
              {NAV_CLUSTER_ROWS.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className={cn(
                    "flex w-full items-center gap-[2px]",
                    rowIdx === 0 && "mb-0.5"
                  )}
                >
                  {row.map((k) => renderCompactSpec(k, true))}
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic custom .rkp keys (e.g. Numpad) */}
          <CompactExtraKeys
            targetCombos={targetCombos}
            correctCodes={correctCodes}
            wrongCodes={wrongCodes}
            stepBadges={stepBadges}
            mainTarget={mainTarget}
            modTarget={modTarget}
            doubleTapTarget={doubleTapTarget}
            latchedModifiers={latchedModifiers}
            customHints={customHints}
            profileOverlay={profileOverlay}
            dimTargetHint={dimTargetHint}
            showZoneColors={showZoneColors}
            isFreeMode={isFreeMode}
            freeKeyHighlightCodes={freeKeyHighlightCodes}
            selectedKeyCode={selectedKeyCode}
            onKeyClick={onKeyClick}
          />
        </div>
      )}

      {/* Bottom Compact Strip: Mouse M5/M4 (+ M3 if active) & Latched Modifier Badge */}
      <div
        className={cn(
          "mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition-colors",
          mouseNeedsHighlight
            ? "border-amber-400/70 bg-amber-500/[0.08]"
            : mouseHasSelectedFree
              ? "border-emerald-400/60 bg-emerald-500/[0.06]"
              : "border-border/70 bg-background/65"
        )}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <MouseKeyButton
            code="MouseX2"
            mouseButton={4}
            label={mouseDisplay.MouseX2.compactPhoneLabel}
            ariaLabel={mouseDisplay.MouseX2.ariaLabel}
            tooltip={isFreeMode ? mouseDisplay.MouseX2.tooltip : undefined}
            idleClass={mouseDisplay.MouseX2.idleClassCompact}
            layout="compact-strip"
            isCorrect={Boolean(correctCodes?.has("MouseX2"))}
            isWrong={Boolean(wrongCodes?.has("MouseX2"))}
            isTarget={mainTarget.has("MouseX2")}
            isDoubleTap={doubleTapTarget.has("MouseX2")}
            dimTargetHint={dimTargetHint}
            showValdemarHints={false}
            isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseX2"))}
            isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseX2"))}
            isSelectedKey={selectedKeyCode === "MouseX2"}
            badges={stepBadges?.MouseX2}
            onKeyClick={onKeyClick}
          />
          <MouseKeyButton
            code="MouseX1"
            mouseButton={3}
            label={mouseDisplay.MouseX1.compactPhoneLabel}
            ariaLabel={mouseDisplay.MouseX1.ariaLabel}
            tooltip={isFreeMode ? mouseDisplay.MouseX1.tooltip : undefined}
            idleClass={mouseDisplay.MouseX1.idleClassCompact}
            layout="compact-strip"
            isCorrect={Boolean(correctCodes?.has("MouseX1"))}
            isWrong={Boolean(wrongCodes?.has("MouseX1"))}
            isTarget={mainTarget.has("MouseX1")}
            isDoubleTap={doubleTapTarget.has("MouseX1")}
            dimTargetHint={dimTargetHint}
            showValdemarHints={false}
            isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseX1"))}
            isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseX1"))}
            isSelectedKey={selectedKeyCode === "MouseX1"}
            badges={stepBadges?.MouseX1}
            onKeyClick={onKeyClick}
          />
          {showCompactMiddle && (
            <MouseKeyButton
              code="MouseMiddle"
              mouseButton={1}
              label={mouseDisplay.MouseMiddle.compactPhoneLabel}
              ariaLabel={mouseDisplay.MouseMiddle.ariaLabel}
              tooltip={isFreeMode ? mouseDisplay.MouseMiddle.tooltip : undefined}
              idleClass={mouseDisplay.MouseMiddle.idleClassCompact}
              layout="compact-strip"
              isCorrect={Boolean(correctCodes?.has("MouseMiddle"))}
              isWrong={Boolean(wrongCodes?.has("MouseMiddle"))}
              isTarget={mainTarget.has("MouseMiddle")}
              isDoubleTap={doubleTapTarget.has("MouseMiddle")}
              dimTargetHint={dimTargetHint}
              showValdemarHints={false}
              isFreeKey={Boolean(freeKeyHighlightCodes?.has("MouseMiddle"))}
              isDimmedKey={Boolean(freeKeyDimCodes?.has("MouseMiddle"))}
              isSelectedKey={selectedKeyCode === "MouseMiddle"}
              badges={stepBadges?.MouseMiddle}
              onKeyClick={onKeyClick}
            />
          )}
        </div>

        {hasLatched && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] font-bold text-cyan-800 dark:text-cyan-200">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            Đang giữ: {activeModLabels.join(" + ")}
          </span>
        )}
      </div>
    </div>
  );
});
