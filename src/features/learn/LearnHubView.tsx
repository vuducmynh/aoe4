"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Checkbox, Chip, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Download01Icon,
  FlashIcon,
  KeyboardIcon,
  PlayIcon,
  Search01Icon,
  Settings02Icon,
  SlidersHorizontalIcon,
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  getCommandSearchFields,
  type HotkeyCommandMeta,
  type TacticalCategoryId,
} from "@/domains/aoe4";
import {
  getComboSearchFields,
  HOTKEY_CATEGORY_GROUPS,
  VALDEMAR_SETTINGS_GUIDE,
  type ResolvedComboLesson,
} from "@/domains/curriculum";
import {
  DOUBLE_TAP_WINDOW_MS,
  evaluatePracticeInput,
  getModifierFromCode,
  hasAnyStickyModifier,
  type DoubleTapState,
  type InputSnapshot,
} from "@/domains/practice";
import {
  getRelatedBindingsForPhysicalKey,
  resolveCommandCombos,
  type NormalizedKeyCombo,
  type RelatedKeyBinding,
  type RelatedKeyReport,
} from "@/domains/rkp";
import {
  useMastery,
  usePreferences,
  useProfile,
} from "@/features/app-shell/AppProvider";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import {
  buildStepBadges,
  EMPTY_BADGES,
  EMPTY_COMBOS,
  EMPTY_STRING_SET,
  expandComboCodes,
  ResponsiveKeyboardSurface,
} from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { ArenaStage } from "@/features/practice-shared/ArenaStage";
import {
  ComboStepChain,
  DIFFICULTY_CHIP_META,
} from "@/features/practice-shared/ComboStepChain";
import { MissingModifierHint } from "@/features/practice-shared/MissingModifierHint";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { SearchInput } from "@/shared/ui/SearchInput";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { ViewSuspense } from "@/shared/ui/ViewSuspense";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

type LearnSubMode = "atlas" | "combos" | "settings";
type AtlasInteractionMode = "practice" | "inspect";

const NON_INSPECTABLE_KEY_CODES = new Set([
  "__fn",
  "__layer_toggle",
  "ContextMenu",
  "MetaLeft",
  "MetaRight",
]);

function getBindingKey(binding: RelatedKeyBinding): string {
  return `${binding.commandId}::${binding.combo.signature}`;
}

interface RelatedKeysStripProps {
  report: RelatedKeyReport;
  mode: AtlasInteractionMode;
  activeCommandId: string;
  activePreviewKey: string | null;
  expanded: boolean;
  showSystem: boolean;
  onToggleExpanded: () => void;
  onToggleSystem: () => void;
  onSelectBinding: (binding: RelatedKeyBinding) => void;
  onDismissInlinePreview: () => void;
}

const RelatedKeysStrip = memo(function RelatedKeysStrip({
  report,
  mode,
  activeCommandId,
  activePreviewKey,
  expanded,
  showSystem,
  onToggleExpanded,
  onToggleSystem,
  onSelectBinding,
  onDismissInlinePreview,
}: RelatedKeysStripProps) {
  const scrollRowRef = useRef<HTMLDivElement | null>(null);
  const [overflowState, setOverflowState] = useState<{
    measureKey: string;
    overflow: boolean;
  }>({ measureKey: "", overflow: false });

  const hasPrimary = report.primaryBindings.length > 0;
  const hasSystem = report.systemBindings.length > 0;
  const autoShowSystemOnly = !hasPrimary && hasSystem;
  const visibleBindings = useMemo(() => {
    if (autoShowSystemOnly) return report.systemBindings;
    return showSystem
      ? [...report.primaryBindings, ...report.systemBindings]
      : report.primaryBindings;
  }, [autoShowSystemOnly, report.primaryBindings, report.systemBindings, showSystem]);

  const measureKey = `${report.code}|${visibleBindings.length}`;
  const hasHorizontalOverflow =
    overflowState.measureKey === measureKey ? overflowState.overflow : false;

  useEffect(() => {
    const el = scrollRowRef.current;
    if (!el || expanded) return;
    const check = () => {
      const nextOverflow = el.scrollWidth > el.clientWidth + 2;
      setOverflowState((prev) =>
        prev.measureKey === measureKey && prev.overflow === nextOverflow
          ? prev
          : { measureKey, overflow: nextOverflow }
      );
    };
    const rafId = window.requestAnimationFrame(check);
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [expanded, measureKey]);

  const inlinePreviewBinding = useMemo(() => {
    if (mode !== "practice" || !activePreviewKey) return null;
    return (
      visibleBindings.find((b) => getBindingKey(b) === activePreviewKey) ??
      report.systemBindings.find((b) => getBindingKey(b) === activePreviewKey) ??
      null
    );
  }, [activePreviewKey, mode, report.systemBindings, visibleBindings]);

  // Empty physical key state (Tra phím mode)
  if (!hasPrimary && !hasSystem) {
    return (
      <div
        data-testid="related-keys-strip"
        className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.07] px-2.5 py-1.5"
      >
        <div className="flex min-w-0 items-center gap-2">
          <kbd className="inline-flex h-6 min-w-[1.5rem] shrink-0 items-center justify-center rounded-md border border-emerald-400/60 bg-emerald-500/15 px-1.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            {report.keyLabel}
          </kbd>
          <span className="inline-flex shrink-0 items-center rounded-md border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            Phím trống
          </span>
          <span className="truncate text-xs text-muted">
            Chưa gán phím tắt nào trong hồ sơ hiện tại — có thể gán thêm lệnh.
          </span>
        </div>
        <Link
          href="/inspect"
          className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-emerald-700 transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-emerald-300"
        >
          Kiểm tra phím →
        </Link>
      </div>
    );
  }

  const canExpand =
    expanded || visibleBindings.length >= 3 || hasHorizontalOverflow;

  const isBindingActive = (binding: RelatedKeyBinding) => {
    const key = getBindingKey(binding);
    if (activePreviewKey !== null) {
      return activePreviewKey === key;
    }
    return binding.inLearnPool && binding.commandId === activeCommandId;
  };

  const renderTooltipContent = (binding: RelatedKeyBinding) => (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-2">
        <span className="font-bold leading-snug text-overlay-foreground">
          {binding.nameVi}
        </span>
        <KeycapBadge
          combo={binding.combo}
          size="sm"
          tone={binding.isSystem ? "muted" : "accent"}
          className="shrink-0"
        />
      </div>
      <div className="text-[11px] font-normal text-muted">{binding.nameEn}</div>
      {binding.valdemarNoteVi && (
        <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
          {binding.valdemarNoteVi}
        </p>
      )}
    </div>
  );

  const headerCluster = (
    <div className="flex shrink-0 items-center gap-1.5">
      <kbd className="inline-flex h-6 min-w-[1.5rem] shrink-0 items-center justify-center rounded-md border border-amber-400/60 bg-amber-500/15 px-1.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
        {report.keyLabel}
      </kbd>
      <span className="whitespace-nowrap text-[11px] font-semibold text-muted">
        {hasPrimary
          ? `${report.primaryBindings.length} lệnh`
          : `${report.systemBindings.length} hệ thống`}
      </span>
      {hasPrimary && hasSystem && (
        <AppTooltip
          placement="top"
          content={
            showSystem
              ? "Ẩn các phím hệ thống / nhóm điều khiển phụ"
              : `Hiện thêm ${report.systemBindings.length} phím hệ thống / nhóm phụ (camera, nhóm điều khiển...)`
          }
        >
          <button
            type="button"
            aria-pressed={showSystem}
            onClick={onToggleSystem}
            className={cn(
              "touch-key inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-md border px-1.5 text-[10px] font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              showSystem
                ? "border-sky-400/60 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "border-border bg-background/70 text-muted hover:border-amber-400/50 hover:text-foreground"
            )}
          >
            {showSystem
              ? `Ẩn ${report.systemBindings.length} khác`
              : `+${report.systemBindings.length} khác`}
          </button>
        </AppTooltip>
      )}
    </div>
  );

  const expandButton = canExpand ? (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggleExpanded}
      className="touch-key inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-background/70 px-2 text-[11px] font-semibold text-muted transition-colors hover:border-amber-400/50 hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <HugeiconsIcon
        icon={expanded ? ArrowUp01Icon : ArrowDown01Icon}
        size={13}
        strokeWidth={2.2}
      />
      <span>{expanded ? "Thu gọn" : "Mở rộng"}</span>
    </button>
  ) : null;

  return (
    <div
      data-testid="related-keys-strip"
      className="w-full min-w-0 max-w-full rounded-xl border border-border/75 bg-surface/85 px-2.5 py-1.5"
    >
      {expanded ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            {headerCluster}
            {expandButton}
          </div>
          <div className="grid max-h-[180px] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleBindings.map((binding) => {
              const key = getBindingKey(binding);
              const active = isBindingActive(binding);
              return (
                <AppTooltip
                  key={key}
                  placement="top"
                  delay={140}
                  triggerClassName="block w-full min-w-0"
                  content={renderTooltipContent(binding)}
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectBinding(binding)}
                    className={cn(
                      "touch-key flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      active
                        ? "border-amber-400 bg-amber-500/14 ring-1 ring-amber-400/60"
                        : binding.isSystem || binding.isExcluded
                          ? "border-border/70 bg-background/55 text-muted hover:border-amber-400/40 hover:text-foreground"
                          : "border-border bg-background/75 text-foreground hover:border-amber-400/50"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <KeycapBadge
                        combo={binding.combo}
                        size="sm"
                        tone={
                          active
                            ? "accent"
                            : binding.isSystem
                              ? "muted"
                              : "default"
                        }
                        className="shrink-0"
                      />
                      <span className="truncate font-semibold">
                        {binding.shortVi}
                      </span>
                    </div>
                    {binding.isGrid ? (
                      <span className="shrink-0 rounded bg-sky-500/15 px-1 py-0.5 text-[9px] font-bold text-sky-700 dark:text-sky-300">
                        Lưới
                      </span>
                    ) : !binding.inLearnPool ? (
                      <span className="shrink-0 rounded bg-surface-secondary px-1 py-0.5 text-[9px] font-semibold text-muted">
                        Hệ thống
                      </span>
                    ) : null}
                  </button>
                </AppTooltip>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 sm:flex-nowrap">
          <div className="order-1 shrink-0">{headerCluster}</div>

          {expandButton && (
            <div className="order-2 ml-auto shrink-0 sm:order-3 sm:ml-0">
              {expandButton}
            </div>
          )}

          <div
            ref={scrollRowRef}
            className="order-3 flex w-full min-w-0 items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:thin] sm:order-2 sm:w-auto sm:flex-1"
          >
            {visibleBindings.map((binding) => {
              const key = getBindingKey(binding);
              const active = isBindingActive(binding);
              return (
                <AppTooltip
                  key={key}
                  placement="top"
                  delay={140}
                  triggerClassName="inline-flex shrink-0"
                  content={renderTooltipContent(binding)}
                >
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectBinding(binding)}
                    className={cn(
                      "touch-key inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      active
                        ? "border-amber-400 bg-amber-500/14 font-semibold text-foreground ring-1 ring-amber-400/60"
                        : binding.isSystem || binding.isExcluded
                          ? "border-border/70 bg-background/55 text-muted hover:border-amber-400/40 hover:text-foreground"
                          : "border-border bg-background/75 text-foreground hover:border-amber-400/50"
                    )}
                  >
                    <KeycapBadge
                      combo={binding.combo}
                      size="sm"
                      tone={
                        active
                          ? "accent"
                          : binding.isSystem
                            ? "muted"
                            : "default"
                      }
                      className="shrink-0"
                    />
                    <span className="max-w-[175px] truncate font-medium sm:max-w-[210px]">
                      {binding.shortVi}
                    </span>
                    {!binding.inLearnPool && !binding.isGrid && (
                      <span className="shrink-0 rounded bg-surface-secondary px-1 py-0.5 text-[9px] font-semibold text-muted">
                        Hệ thống
                      </span>
                    )}
                  </button>
                </AppTooltip>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact inline readout when inspecting a non-pool chip (Grid / System) in Tập gõ mode */}
      {inlinePreviewBinding && (
        <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-border/60 pt-1.5 text-[11px]">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <KeycapBadge
              combo={inlinePreviewBinding.combo}
              size="sm"
              tone={inlinePreviewBinding.isGrid ? "accent" : "muted"}
              className="shrink-0"
            />
            <span className="font-bold text-foreground">
              {inlinePreviewBinding.nameVi}
            </span>
            <span className="text-muted">({inlinePreviewBinding.nameEn})</span>
            {inlinePreviewBinding.valdemarNoteVi && (
              <span className="text-muted/90">
                — {inlinePreviewBinding.valdemarNoteVi}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {inlinePreviewBinding.isGrid && (
              <Link
                href="/grid"
                className="whitespace-nowrap font-bold text-amber-600 hover:underline dark:text-amber-400"
              >
                Lưới 3×5 →
              </Link>
            )}
            <button
              type="button"
              onClick={onDismissInlinePreview}
              aria-label="Đóng xem nhanh"
              className="touch-key inline-flex h-5 w-5 items-center justify-center rounded text-muted transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

type AtlasFeedback =
  | { kind: "idle" }
  | { kind: "awaiting-double-tap"; commandId: string }
  | { kind: "correct"; commandId: string; matched: NormalizedKeyCombo }
  | {
      kind: "wrong";
      commandId: string;
      pressedLabel: string;
      pressedCode: string;
      missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
    };

type ComboLearnStatus = "ready" | "awaiting-double-tap" | "wrong" | "completed";

const IDLE_ATLAS_FEEDBACK: AtlasFeedback = { kind: "idle" };

function LearnHubInner({
  initialTab,
  initialCmd,
}: {
  initialTab: LearnSubMode;
  initialCmd: string | null;
}) {
  const { activeProfile, activeProfileId, resolvedCombos, excludedSet } =
    useProfile();
  const { preferences, toggleSettingChecked } = usePreferences();
  const masteryMap = useMastery();

  const device = useDeviceProfile();
  const isTouch = device.inputModality === "touch";
  const profileKey = `${activeProfileId}|${activeProfile.parsedAt}`;

  const [activeTab, setActiveTab] = useState<LearnSubMode>(initialTab);
  const [atlasMode, setAtlasMode] = useState<AtlasInteractionMode>("practice");
  const [inspectedKeyCode, setInspectedKeyCode] = useState<string | null>(null);
  const [stripState, setStripState] = useState<{
    scopeKey: string;
    expanded: boolean;
    showSystem: boolean;
    previewKey: string | null;
  }>({
    scopeKey: "",
    expanded: false,
    showSystem: false,
    previewKey: null,
  });
  const [selectedCategory, setSelectedCategory] = useState<
    TacticalCategoryId | "all"
  >("all");
  const [atlasQuery, setAtlasQuery] = useState("");
  const [comboQuery, setComboQuery] = useState("");
  const [selectedCommandId, setSelectedCommandId] = useState<string>(
    initialCmd || "select_all_town_centers"
  );
  const [selectedComboId, setSelectedComboId] = useState<string>(
    resolvedCombos[0]?.id ?? "macro-no-look-villager"
  );

  // Active muscle-memory state for Tab 1 (Single Keys), scoped by profileKey
  const [atlasRun, setAtlasRun] = useState<{
    profileKey: string;
    feedback: AtlasFeedback;
    missCount: number;
  }>({
    profileKey,
    feedback: IDLE_ATLAS_FEEDBACK,
    missCount: 0,
  });
  const [practicedKeys, setPracticedKeys] = useState<Set<string>>(
    () => new Set()
  );

  // Active muscle-memory state for Tab 2 (Combos), scoped by profileKey + comboId
  const [demoState, setDemoState] = useState<{
    profileKey: string;
    comboId: string;
    stepIdx: number | null;
  }>({
    profileKey,
    comboId: "",
    stepIdx: null,
  });
  const [comboRun, setComboRun] = useState<{
    profileKey: string;
    comboId: string;
    stepIdx: number;
    status: ComboLearnStatus;
    wrongInfo: {
      label: string;
      code: string;
      missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
    } | null;
    missCount: number;
  }>({
    profileKey,
    comboId: "",
    stepIdx: 0,
    status: "ready",
    wrongInfo: null,
    missCount: 0,
  });
  const [practicedCombos, setPracticedCombos] = useState<Set<string>>(
    () => new Set()
  );

  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const doubleTapResetRef = useRef<number | null>(null);
  const atlasTimerRef = useRef<number | null>(null);
  const atlasTransitioningRef = useRef(false);
  const comboTimerRef = useRef<number | null>(null);
  const comboTransitioningRef = useRef(false);
  const soundEnabledRef = useRef<boolean>(preferences.soundEnabled);
  const clearStickyRef = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    soundEnabledRef.current = preferences.soundEnabled;
  });

  const clearTimersAndRefs = useCallback(() => {
    if (atlasTimerRef.current !== null) {
      window.clearTimeout(atlasTimerRef.current);
      atlasTimerRef.current = null;
    }
    if (comboTimerRef.current !== null) {
      window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    if (doubleTapResetRef.current !== null) {
      window.clearTimeout(doubleTapResetRef.current);
      doubleTapResetRef.current = null;
    }
    atlasTransitioningRef.current = false;
    comboTransitioningRef.current = false;
    doubleTapRef.current = null;
  }, []);

  const cancelTransitions = useCallback(() => {
    clearTimersAndRefs();
    setDemoState((prev) =>
      prev.stepIdx === null ? prev : { ...prev, stepIdx: null }
    );
    clearStickyRef.current();
  }, [clearTimersAndRefs]);

  // Cancel any in-flight timers & sticky modifiers whenever profile changes or component unmounts
  useEffect(() => {
    clearTimersAndRefs();
    clearStickyRef.current();
    return () => {
      clearTimersAndRefs();
    };
  }, [profileKey, clearTimersAndRefs]);

  const learnItems = useMemo(() => {
    const items: Array<{
      meta: HotkeyCommandMeta;
      combos: NormalizedKeyCombo[];
      primary: NormalizedKeyCombo | null;
    }> = [];
    const seen = new Set<string>();
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      seen.add(meta.command);
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      items.push({ meta, combos, primary: combos[0] ?? null });
    }
    for (const [cmdId, binding] of Object.entries(activeProfile.commandMap)) {
      if (seen.has(cmdId)) continue;
      if (excludedSet.has(cmdId)) continue;
      if (binding.combos.length === 0) continue;
      items.push({
        meta: getCommandMeta(cmdId, binding.group),
        combos: binding.combos,
        primary: binding.combos[0] ?? null,
      });
    }
    return items.sort((a, b) => {
      if (a.meta.priority !== b.meta.priority) {
        return a.meta.priority - b.meta.priority;
      }
      return a.meta.nameVi.localeCompare(b.meta.nameVi, "vi");
    });
  }, [activeProfile, excludedSet]);

  const categoryOptions = useMemo<PillSelectOption[]>(() => {
    const opts: PillSelectOption[] = [
      { id: "all", label: "Tất cả phím", badge: `${learnItems.length}` },
    ];
    for (const g of HOTKEY_CATEGORY_GROUPS) {
      const count = learnItems.filter(
        (item) => item.meta.category === g.id
      ).length;
      if (count > 0) {
        opts.push({
          id: g.id,
          label: g.titleVi,
          icon: g.iconPath,
          badge: `${count}`,
          searchTerms: [g.subtitleVi],
        });
      }
    }
    const extraCount = learnItems.filter(
      (item) => item.meta.category === "utility-excluded"
    ).length;
    if (extraCount > 0) {
      opts.push({
        id: "utility-excluded",
        label: "Phím bổ sung (.rkp)",
        badge: `${extraCount}`,
        searchTerms: ["bo sung", "extra", "rkp", "custom"],
      });
    }
    return opts;
  }, [learnItems]);

  // Fall back to "all" gracefully if chosen category has 0 bound commands in the active profile
  const effectiveCategory: TacticalCategoryId | "all" =
    selectedCategory === "all" ||
    learnItems.some((item) => item.meta.category === selectedCategory)
      ? selectedCategory
      : "all";

  const comboOptions = useMemo<PillSelectOption[]>(
    () =>
      resolvedCombos.map((c) => ({
        id: c.id,
        label: c.titleVi,
        subLabel: c.hasUnboundStep
          ? "Thiếu phím trong .rkp"
          : c.steps.map((s) => s.primary?.shortLabel ?? "?").join(" → "),
        icon: c.heroIcon,
        badge: c.hasUnboundStep ? "Thiếu" : `${c.steps.length}b`,
        searchTerms: getComboSearchFields(c),
      })),
    [resolvedCombos]
  );

  const filteredItems = useMemo(() => {
    const byCat =
      effectiveCategory === "all"
        ? learnItems
        : learnItems.filter((item) => item.meta.category === effectiveCategory);
    return filterAndSortFuzzy(byCat, atlasQuery, (item) =>
      getCommandSearchFields(item.meta, item.primary?.displayLabel)
    );
  }, [learnItems, effectiveCategory, atlasQuery]);

  const unboundComboCount = useMemo(
    () => resolvedCombos.filter((c) => c.hasUnboundStep).length,
    [resolvedCombos]
  );

  const filteredCombos = useMemo(
    () => filterAndSortFuzzy(resolvedCombos, comboQuery, getComboSearchFields),
    [resolvedCombos, comboQuery]
  );

  const inspectedItem = useMemo(() => {
    const found = learnItems.find((i) => i.meta.command === selectedCommandId);
    if (found) return { ...found, isUnavailable: false };

    // Explicitly requested via Ctrl+K / ?cmd= even if excluded or unbound: show clear notice
    if (initialCmd && selectedCommandId === initialCmd) {
      const fallbackMeta = getCommandMeta(selectedCommandId);
      const combos = resolveCommandCombos(activeProfile, selectedCommandId);
      return {
        meta: fallbackMeta,
        combos,
        primary: combos[0] ?? null,
        isUnavailable: combos.length === 0 || excludedSet.has(selectedCommandId),
      };
    }

    // Otherwise fall back cleanly to first available active item
    if (learnItems.length > 0) {
      return { ...learnItems[0], isUnavailable: false };
    }

    const fallbackMeta = getCommandMeta(selectedCommandId);
    const combos = resolveCommandCombos(activeProfile, selectedCommandId);
    return {
      meta: fallbackMeta,
      combos,
      primary: combos[0] ?? null,
      isUnavailable: true,
    };
  }, [activeProfile, excludedSet, initialCmd, learnItems, selectedCommandId]);

  const activePhysicalCode =
    atlasMode === "inspect"
      ? (inspectedKeyCode ?? inspectedItem.primary?.code ?? "Digit5")
      : (inspectedItem.primary?.code ?? "");

  const relatedKeyReport = useMemo<RelatedKeyReport>(
    () =>
      getRelatedBindingsForPhysicalKey({
        profile: activeProfile,
        code: activePhysicalCode,
        excludedSet,
      }),
    [activePhysicalCode, activeProfile, excludedSet]
  );

  const relatedScopeKey = `${profileKey}|${atlasMode}|${activePhysicalCode}`;
  const effectiveStripExpanded =
    stripState.scopeKey === relatedScopeKey ? stripState.expanded : false;
  const effectiveShowSystem =
    stripState.scopeKey === relatedScopeKey ? stripState.showSystem : false;
  const effectivePreviewKey =
    stripState.scopeKey === relatedScopeKey ? stripState.previewKey : null;

  const inspectStageBinding = useMemo<RelatedKeyBinding | null>(() => {
    if (atlasMode !== "inspect") return null;
    const all = [
      ...relatedKeyReport.primaryBindings,
      ...relatedKeyReport.systemBindings,
    ];
    if (effectivePreviewKey) {
      const explicit = all.find((b) => getBindingKey(b) === effectivePreviewKey);
      if (explicit) return explicit;
    }
    const hasPool = relatedKeyReport.primaryBindings.some((b) => b.inLearnPool);
    if (hasPool) return null;
    return (
      relatedKeyReport.primaryBindings[0] ??
      relatedKeyReport.systemBindings[0] ??
      null
    );
  }, [atlasMode, effectivePreviewKey, relatedKeyReport]);

  const isInspectEmptyKey =
    atlasMode === "inspect" &&
    relatedKeyReport.primaryBindings.length === 0 &&
    relatedKeyReport.systemBindings.length === 0;

  const showRelatedStrip =
    atlasMode === "inspect" || relatedKeyReport.primaryBindings.length >= 2;

  const activeAtlasFeedback = useMemo<AtlasFeedback>(() => {
    if (atlasRun.profileKey !== profileKey) return IDLE_ATLAS_FEEDBACK;
    if (atlasRun.feedback.kind === "idle") return IDLE_ATLAS_FEEDBACK;
    if (atlasRun.feedback.commandId !== inspectedItem.meta.command) {
      return IDLE_ATLAS_FEEDBACK;
    }
    return atlasRun.feedback;
  }, [atlasRun, inspectedItem.meta.command, profileKey]);

  const atlasMissCount =
    atlasRun.profileKey === profileKey &&
    atlasRun.feedback.kind === "wrong" &&
    atlasRun.feedback.commandId === inspectedItem.meta.command
      ? atlasRun.missCount
      : 0;

  const selectedCombo: ResolvedComboLesson | undefined = useMemo(
    () =>
      resolvedCombos.find((c) => c.id === selectedComboId) ?? resolvedCombos[0],
    [resolvedCombos, selectedComboId]
  );

  const selectedComboKeyId = selectedCombo?.id ?? "";
  const effectiveComboRun =
    comboRun.profileKey === profileKey &&
    comboRun.comboId === selectedComboKeyId &&
    selectedCombo &&
    comboRun.stepIdx < selectedCombo.steps.length
      ? comboRun
      : {
          profileKey,
          comboId: selectedComboKeyId,
          stepIdx: 0,
          status: "ready" as ComboLearnStatus,
          wrongInfo: null,
          missCount: 0,
        };

  const safeComboStepIdx = effectiveComboRun.stepIdx;
  const comboStatus = effectiveComboRun.status;
  const comboWrongInfo = effectiveComboRun.wrongInfo;
  const comboMissCount = effectiveComboRun.missCount;
  const playingStepIdx =
    demoState.profileKey === profileKey &&
    demoState.comboId === selectedComboKeyId &&
    !selectedCombo?.hasUnboundStep
      ? demoState.stepIdx
      : null;

  const activeComboStep = selectedCombo?.steps[safeComboStepIdx];

  const selectAtlasCommand = useCallback(
    (cmdId: string, scrollTop = false) => {
      cancelTransitions();
      setSelectedCommandId(cmdId);
      setAtlasRun({ profileKey, feedback: IDLE_ATLAS_FEEDBACK, missCount: 0 });
      setStripState((prev) =>
        prev.previewKey === null ? prev : { ...prev, previewKey: null }
      );
      if (atlasMode === "inspect") {
        const nextCombos = resolveCommandCombos(activeProfile, cmdId);
        if (nextCombos[0]?.code) {
          setInspectedKeyCode(nextCombos[0].code);
        }
      }
      if (scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [activeProfile, atlasMode, cancelTransitions, profileKey]
  );

  const inspectPhysicalKey = useCallback(
    (code: string) => {
      if (!code || NON_INSPECTABLE_KEY_CODES.has(code)) return;
      if (getModifierFromCode(code) !== null) return;

      cancelTransitions();
      playPracticeSound("tap", soundEnabledRef.current);
      setInspectedKeyCode(code);
      setAtlasRun({ profileKey, feedback: IDLE_ATLAS_FEEDBACK, missCount: 0 });

      const report = getRelatedBindingsForPhysicalKey({
        profile: activeProfile,
        code,
        excludedSet,
      });
      const firstPool = report.primaryBindings.find((b) => b.inLearnPool);
      if (firstPool) {
        const alreadyOnKey = report.primaryBindings.some(
          (b) => b.inLearnPool && b.commandId === inspectedItem.meta.command
        );
        if (!alreadyOnKey) {
          setSelectedCommandId(firstPool.commandId);
        }
      }
    },
    [
      activeProfile,
      cancelTransitions,
      excludedSet,
      inspectedItem.meta.command,
      profileKey,
    ]
  );

  const switchAtlasMode = useCallback(
    (nextMode: AtlasInteractionMode) => {
      if (nextMode === atlasMode) return;
      cancelTransitions();
      setAtlasMode(nextMode);
      setAtlasRun({ profileKey, feedback: IDLE_ATLAS_FEEDBACK, missCount: 0 });
      if (nextMode === "inspect") {
        setInspectedKeyCode(inspectedItem.primary?.code ?? "Digit5");
      } else {
        setInspectedKeyCode(null);
      }
    },
    [atlasMode, cancelTransitions, inspectedItem.primary?.code, profileKey]
  );

  const toggleStripExpanded = useCallback(() => {
    setStripState((prev) => {
      const same = prev.scopeKey === relatedScopeKey;
      return {
        scopeKey: relatedScopeKey,
        expanded: same ? !prev.expanded : true,
        showSystem: same ? prev.showSystem : false,
        previewKey: same ? prev.previewKey : null,
      };
    });
  }, [relatedScopeKey]);

  const toggleStripSystem = useCallback(() => {
    setStripState((prev) => {
      const same = prev.scopeKey === relatedScopeKey;
      const nextShow = same ? !prev.showSystem : true;
      return {
        scopeKey: relatedScopeKey,
        expanded: same ? prev.expanded : false,
        showSystem: nextShow,
        previewKey: same && nextShow ? prev.previewKey : null,
      };
    });
  }, [relatedScopeKey]);

  const dismissInlinePreview = useCallback(() => {
    setStripState((prev) =>
      prev.previewKey === null ? prev : { ...prev, previewKey: null }
    );
  }, []);

  const handleSelectRelatedBinding = useCallback(
    (binding: RelatedKeyBinding) => {
      if (binding.inLearnPool) {
        selectAtlasCommand(binding.commandId);
        return;
      }
      const key = getBindingKey(binding);
      setStripState((prev) => {
        const same = prev.scopeKey === relatedScopeKey;
        const nextPreview =
          same && prev.previewKey === key && atlasMode === "practice"
            ? null
            : key;
        return {
          scopeKey: relatedScopeKey,
          expanded: same ? prev.expanded : false,
          showSystem: same ? prev.showSystem : binding.isSystem || binding.isExcluded,
          previewKey: nextPreview,
        };
      });
    },
    [atlasMode, relatedScopeKey, selectAtlasCommand]
  );

  const handleCategoryChange = useCallback(
    (nextCat: TacticalCategoryId | "all") => {
      cancelTransitions();
      setSelectedCategory(nextCat);
      setAtlasRun({ profileKey, feedback: IDLE_ATLAS_FEEDBACK, missCount: 0 });
      const nextList =
        nextCat === "all"
          ? learnItems
          : learnItems.filter((item) => item.meta.category === nextCat);
      if (
        nextList.length > 0 &&
        !nextList.some((item) => item.meta.command === inspectedItem.meta.command)
      ) {
        setSelectedCommandId(nextList[0].meta.command);
      }
    },
    [cancelTransitions, inspectedItem.meta.command, learnItems, profileKey]
  );

  const stepAtlasBy = useCallback(
    (delta: number, playSkipSound = false) => {
      const list = filteredItems.length > 0 ? filteredItems : learnItems;
      if (list.length === 0) return;
      const idx = list.findIndex(
        (i) => i.meta.command === inspectedItem.meta.command
      );
      const nextIdx =
        idx === -1 ? 0 : (idx + delta + list.length) % list.length;
      if (playSkipSound) {
        playPracticeSound("skip", soundEnabledRef.current);
      }
      selectAtlasCommand(list[nextIdx].meta.command);
    },
    [filteredItems, inspectedItem.meta.command, learnItems, selectAtlasCommand]
  );

  const selectLearnCombo = useCallback(
    (comboId: string, scrollTop = false) => {
      cancelTransitions();
      setSelectedComboId(comboId);
      setComboRun({
        profileKey,
        comboId,
        stepIdx: 0,
        status: "ready",
        wrongInfo: null,
        missCount: 0,
      });
      if (scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [cancelTransitions, profileKey]
  );

  const stepComboBy = useCallback(
    (delta: number, playSkipSound = false) => {
      const list = filteredCombos.length > 0 ? filteredCombos : resolvedCombos;
      if (list.length === 0) return;
      const idx = list.findIndex((c) => c.id === selectedCombo?.id);
      const nextIdx =
        idx === -1 ? 0 : (idx + delta + list.length) % list.length;
      if (playSkipSound) {
        playPracticeSound("skip", soundEnabledRef.current);
      }
      selectLearnCombo(list[nextIdx].id);
    },
    [filteredCombos, resolvedCombos, selectLearnCombo, selectedCombo?.id]
  );

  const startDemoPlayback = useCallback(
    (fromStep = 0) => {
      if (!selectedCombo || selectedCombo.hasUnboundStep) return;
      cancelTransitions();
      setComboRun({
        profileKey,
        comboId: selectedCombo.id,
        stepIdx: 0,
        status: "ready",
        wrongInfo: null,
        missCount: 0,
      });
      setDemoState({
        profileKey,
        comboId: selectedCombo.id,
        stepIdx: fromStep,
      });
    },
    [cancelTransitions, profileKey, selectedCombo]
  );

  // Active typing handler for Single Keys (muscle-memory in Tập gõ, zero-error inspect in Tra phím)
  const handleAtlasInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (atlasMode === "inspect") {
        inspectPhysicalKey(snapshot.code);
        return;
      }
      if (atlasTransitioningRef.current || inspectedItem.combos.length === 0) {
        return;
      }

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: inspectedItem.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (doubleTapResetRef.current !== null) {
        window.clearTimeout(doubleTapResetRef.current);
        doubleTapResetRef.current = null;
      }

      const cmdId = inspectedItem.meta.command;

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", soundEnabledRef.current);
        setAtlasRun({
          profileKey,
          feedback: { kind: "awaiting-double-tap", commandId: cmdId },
          missCount: 0,
        });
        doubleTapResetRef.current = window.setTimeout(() => {
          doubleTapResetRef.current = null;
          doubleTapRef.current = null;
          setAtlasRun((prev) =>
            prev.profileKey === profileKey &&
            prev.feedback.kind === "awaiting-double-tap" &&
            prev.feedback.commandId === cmdId
              ? { ...prev, feedback: IDLE_ATLAS_FEEDBACK }
              : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      if (result.status === "correct") {
        playPracticeSound("correct", soundEnabledRef.current);
        setAtlasRun({
          profileKey,
          feedback: {
            kind: "correct",
            commandId: cmdId,
            matched: result.matchedCombo,
          },
          missCount: 0,
        });
        setPracticedKeys((prev) => new Set(prev).add(cmdId));
        atlasTransitioningRef.current = true;
        atlasTimerRef.current = window.setTimeout(() => {
          atlasTimerRef.current = null;
          atlasTransitioningRef.current = false;
          stepAtlasBy(1, false);
        }, 460);
      } else {
        playPracticeSound("wrong", soundEnabledRef.current);
        setAtlasRun((prev) => {
          const prevMisses =
            prev.profileKey === profileKey &&
            prev.feedback.kind === "wrong" &&
            prev.feedback.commandId === cmdId
              ? prev.missCount
              : 0;
          return {
            profileKey,
            feedback: {
              kind: "wrong",
              commandId: cmdId,
              pressedLabel: result.pressedLabel,
              pressedCode: result.pressedCode,
              missingModifiers: result.missingModifiers,
            },
            missCount: prevMisses + 1,
          };
        });
      }
    },
    [atlasMode, inspectPhysicalKey, inspectedItem, profileKey, stepAtlasBy]
  );

  // Active typing handler for Combos
  const handleComboInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (
        !selectedCombo ||
        selectedCombo.hasUnboundStep ||
        !activeComboStep ||
        comboTransitioningRef.current ||
        activeComboStep.combos.length === 0
      ) {
        return;
      }

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: activeComboStep.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      // Check ignore BEFORE cancelling demo playback so holding standalone Ctrl doesn't kill "Minh họa"
      if (result.status === "ignore") return;

      if (playingStepIdx !== null) {
        setDemoState({
          profileKey,
          comboId: selectedCombo.id,
          stepIdx: null,
        });
      }

      if (doubleTapResetRef.current !== null) {
        window.clearTimeout(doubleTapResetRef.current);
        doubleTapResetRef.current = null;
      }

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", soundEnabledRef.current);
        setComboRun({
          profileKey,
          comboId: selectedCombo.id,
          stepIdx: safeComboStepIdx,
          status: "awaiting-double-tap",
          wrongInfo: null,
          missCount: comboMissCount,
        });
        doubleTapResetRef.current = window.setTimeout(() => {
          doubleTapResetRef.current = null;
          doubleTapRef.current = null;
          setComboRun((prev) =>
            prev.profileKey === profileKey &&
            prev.comboId === selectedCombo.id &&
            prev.status === "awaiting-double-tap"
              ? { ...prev, status: "ready" }
              : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      if (result.status === "correct") {
        const isLast = safeComboStepIdx >= selectedCombo.steps.length - 1;
        if (isLast) {
          playPracticeSound("combo-complete", soundEnabledRef.current);
          setComboRun({
            profileKey,
            comboId: selectedCombo.id,
            stepIdx: safeComboStepIdx,
            status: "completed",
            wrongInfo: null,
            missCount: 0,
          });
          setPracticedCombos((prev) => new Set(prev).add(selectedCombo.id));
          comboTransitioningRef.current = true;
          comboTimerRef.current = window.setTimeout(() => {
            comboTimerRef.current = null;
            comboTransitioningRef.current = false;
            clearStickyRef.current();
            setComboRun({
              profileKey,
              comboId: selectedCombo.id,
              stepIdx: 0,
              status: "ready",
              wrongInfo: null,
              missCount: 0,
            });
            doubleTapRef.current = null;
          }, 850);
        } else {
          playPracticeSound("step", soundEnabledRef.current, safeComboStepIdx);
          clearStickyRef.current();
          setComboRun({
            profileKey,
            comboId: selectedCombo.id,
            stepIdx: safeComboStepIdx + 1,
            status: "ready",
            wrongInfo: null,
            missCount: 0,
          });
        }
      } else {
        playPracticeSound("wrong", soundEnabledRef.current);
        setComboRun({
          profileKey,
          comboId: selectedCombo.id,
          stepIdx: safeComboStepIdx,
          status: "wrong",
          wrongInfo: {
            label: result.pressedLabel,
            code: result.pressedCode,
            missingModifiers: result.missingModifiers,
          },
          missCount: comboMissCount + 1,
        });
      }
    },
    [
      activeComboStep,
      comboMissCount,
      playingStepIdx,
      profileKey,
      safeComboStepIdx,
      selectedCombo,
    ]
  );

  const expectedCombos = useMemo(() => {
    if (activeTab === "atlas") {
      return atlasMode === "inspect" ? [] : inspectedItem.combos;
    }
    if (activeTab === "combos" && !selectedCombo?.hasUnboundStep) {
      return activeComboStep?.combos ?? [];
    }
    return [];
  }, [
    activeComboStep,
    activeTab,
    atlasMode,
    inspectedItem.combos,
    selectedCombo?.hasUnboundStep,
  ]);

  const handleActiveInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (activeTab === "atlas") {
        handleAtlasInput(snapshot);
      } else if (activeTab === "combos") {
        handleComboInput(snapshot);
      }
    },
    [activeTab, handleAtlasInput, handleComboInput]
  );

  const handleNavRight = useCallback(() => {
    if (activeTab === "atlas") stepAtlasBy(1, true);
    else if (activeTab === "combos") stepComboBy(1, true);
  }, [activeTab, stepAtlasBy, stepComboBy]);

  const handleNavLeft = useCallback(() => {
    if (activeTab === "atlas") stepAtlasBy(-1, true);
    else if (activeTab === "combos") stepComboBy(-1, true);
  }, [activeTab, stepAtlasBy, stepComboBy]);

  const isAtlasInspect = activeTab === "atlas" && atlasMode === "inspect";

  const { stickyModifiers, clearStickyModifiers, handleVirtualKeyClick } =
    usePracticeInput({
      enabled: activeTab === "atlas" || activeTab === "combos",
      expectedCombos,
      onInput: handleActiveInput,
      onArrowRight: isAtlasInspect ? undefined : handleNavRight,
      onArrowLeft: isAtlasInspect ? undefined : handleNavLeft,
    });

  useLayoutEffect(() => {
    clearStickyRef.current = clearStickyModifiers;
  }, [clearStickyModifiers]);

  // Step-by-step animated playback for Combos (strictly scoped to activeTab === "combos")
  useEffect(() => {
    if (
      activeTab !== "combos" ||
      playingStepIdx === null ||
      !selectedCombo ||
      selectedCombo.hasUnboundStep
    ) {
      return;
    }
    const activeComboId = selectedCombo.id;
    if (playingStepIdx >= selectedCombo.steps.length) {
      const resetTimer = window.setTimeout(
        () =>
          setDemoState((prev) =>
            prev.profileKey === profileKey && prev.comboId === activeComboId
              ? { ...prev, stepIdx: null }
              : prev
          ),
        650
      );
      return () => window.clearTimeout(resetTimer);
    }
    playPracticeSound("step", soundEnabledRef.current, playingStepIdx);
    const timer = window.setTimeout(() => {
      setDemoState((prev) =>
        prev.profileKey === profileKey &&
        prev.comboId === activeComboId &&
        prev.stepIdx !== null
          ? { ...prev, stepIdx: prev.stepIdx + 1 }
          : prev
      );
    }, 900);
    return () => window.clearTimeout(timer);
  }, [activeTab, playingStepIdx, profileKey, selectedCombo]);

  // Memoized keyboard highlight props — pass EMPTY_COMBOS during "correct"/"completed" flash or Tra phím inspect mode
  const atlasTargetCombos = useMemo(
    () =>
      atlasMode === "inspect" ||
      !inspectedItem.primary ||
      activeAtlasFeedback.kind === "correct"
        ? EMPTY_COMBOS
        : [inspectedItem.primary],
    [activeAtlasFeedback.kind, atlasMode, inspectedItem.primary]
  );

  const atlasCorrectCodes = useMemo(
    () =>
      atlasMode === "practice" && activeAtlasFeedback.kind === "correct"
        ? expandComboCodes(activeAtlasFeedback.matched)
        : EMPTY_STRING_SET,
    [activeAtlasFeedback, atlasMode]
  );

  const atlasWrongCodes = useMemo(
    () =>
      atlasMode === "practice" && activeAtlasFeedback.kind === "wrong"
        ? new Set([activeAtlasFeedback.pressedCode])
        : EMPTY_STRING_SET,
    [activeAtlasFeedback, atlasMode]
  );

  const comboStepBadges = useMemo(() => {
    if (!selectedCombo) return EMPTY_BADGES;
    return buildStepBadges(selectedCombo.steps.map((step) => step.primary?.code));
  }, [selectedCombo]);

  const comboHighlightTargets = useMemo(() => {
    if (!selectedCombo) return EMPTY_COMBOS;
    if (playingStepIdx !== null) {
      const demoPrimary = selectedCombo.steps[playingStepIdx]?.primary;
      return demoPrimary ? [demoPrimary] : EMPTY_COMBOS;
    }
    if (comboStatus === "completed" || selectedCombo.hasUnboundStep) {
      return EMPTY_COMBOS;
    }
    return activeComboStep?.primary ? [activeComboStep.primary] : EMPTY_COMBOS;
  }, [activeComboStep, comboStatus, playingStepIdx, selectedCombo]);

  const comboCorrectCodes = useMemo(() => {
    if (!selectedCombo || playingStepIdx !== null) return EMPTY_STRING_SET;
    const limit =
      comboStatus === "completed" ? selectedCombo.steps.length : safeComboStepIdx;
    if (limit === 0) return EMPTY_STRING_SET;

    const s = new Set<string>();
    for (let i = 0; i < limit; i++) {
      const c = selectedCombo.steps[i]?.primary;
      if (c) s.add(c.code);
    }
    // Exclude active target & active wrong key on repeat-key combos so active target stays amber
    if (comboStatus !== "completed") {
      if (activeComboStep?.primary?.code) {
        s.delete(activeComboStep.primary.code);
      }
      if (comboStatus === "wrong" && comboWrongInfo) {
        s.delete(comboWrongInfo.code);
      }
    }
    return s.size > 0 ? s : EMPTY_STRING_SET;
  }, [
    activeComboStep,
    comboStatus,
    comboWrongInfo,
    playingStepIdx,
    safeComboStepIdx,
    selectedCombo,
  ]);

  const comboWrongCodes = useMemo(
    () =>
      playingStepIdx === null && comboStatus === "wrong" && comboWrongInfo
        ? new Set([comboWrongInfo.code])
        : EMPTY_STRING_SET,
    [comboStatus, comboWrongInfo, playingStepIdx]
  );

  const practicedKeyCount = useMemo(
    () =>
      learnItems.filter(
        (i) =>
          practicedKeys.has(i.meta.command) ||
          (masteryMap[i.meta.command]?.correct ?? 0) > 0
      ).length,
    [learnItems, masteryMap, practicedKeys]
  );

  const practicedComboCount = useMemo(
    () =>
      resolvedCombos.filter(
        (c) =>
          practicedCombos.has(c.id) ||
          (masteryMap[`combo:${c.id}`]?.correct ?? 0) > 0
      ).length,
    [masteryMap, practicedCombos, resolvedCombos]
  );

  const checkedCount = preferences.checkedSettingsIds.length;
  const totalSettings = VALDEMAR_SETTINGS_GUIDE.length;
  const settingsProgress = Math.round((checkedCount / totalSettings) * 100);

  const atlasProgressPct =
    learnItems.length > 0
      ? Math.round((practicedKeyCount / learnItems.length) * 100)
      : 0;

  const comboProgressPct = selectedCombo
    ? Math.round(
        ((comboStatus === "completed"
          ? selectedCombo.steps.length
          : safeComboStepIdx) /
          selectedCombo.steps.length) *
          100
      )
    : 0;

  const activeConflict =
    activeTab === "atlas"
      ? atlasMode === "practice"
        ? inspectedItem.primary?.browserConflict
        : undefined
      : activeTab === "combos" && !selectedCombo?.hasUnboundStep
        ? activeComboStep?.primary?.browserConflict
        : undefined;

  const handleAtlasKeyClick = useCallback(
    (code: string, isMouse?: boolean, mouseButton?: number) => {
      if (atlasMode === "inspect") {
        inspectPhysicalKey(code);
        return;
      }

      const isModifierKey = !isMouse && getModifierFromCode(code) !== null;
      const isCurrentTarget = inspectedItem.combos.some((c) =>
        isMouse
          ? c.isMouse &&
            (mouseButton !== undefined
              ? c.mouseButton === mouseButton
              : c.code === code)
          : !c.isMouse && c.code === code
      );

      if (
        isModifierKey ||
        device.inputModality === "touch" ||
        hasAnyStickyModifier(stickyModifiers) ||
        isCurrentTarget
      ) {
        handleVirtualKeyClick(code, isMouse, mouseButton);
        return;
      }

      const match = learnItems.find((item) =>
        item.combos.some((c) =>
          isMouse
            ? c.isMouse &&
              (mouseButton !== undefined
                ? c.mouseButton === mouseButton
                : c.code === code)
            : !c.isMouse && c.code === code
        )
      );
      if (match) {
        selectAtlasCommand(match.meta.command);
      }
    },
    [
      atlasMode,
      device.inputModality,
      handleVirtualKeyClick,
      inspectPhysicalKey,
      inspectedItem.combos,
      learnItems,
      selectAtlasCommand,
      stickyModifiers,
    ]
  );

  const switchSubMode = useCallback(
    (next: LearnSubMode) => {
      cancelTransitions();
      setActiveTab(next);
      setAtlasRun({ profileKey, feedback: IDLE_ATLAS_FEEDBACK, missCount: 0 });
      setComboRun((prev) =>
        prev.status === "completed" ? { ...prev, status: "ready" } : prev
      );
    },
    [cancelTransitions, profileKey]
  );

  const difficultyMeta = selectedCombo
    ? DIFFICULTY_CHIP_META[selectedCombo.difficulty]
    : null;

  return (
    <div className="space-y-2 sm:space-y-3">
      {/* === UNIFIED 1-ROW HUD TOOLBAR (Reusing SSOT ArenaControlsBar!) === */}
      <div className="space-y-1.5">
        <ArenaControlsBar
        showKeyboardLock={activeTab !== "settings"}
        activeConflict={activeConflict}
        leftSlot={
          <>
            <div
              role="tablist"
              aria-label="Phần học"
              className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-border bg-background/75 p-0.5"
            >
              {(
                [
                  {
                    id: "atlas" as const,
                    label: "Phím đơn",
                    badge: `${practicedKeyCount}/${learnItems.length}`,
                    icon: KeyboardIcon,
                  },
                  {
                    id: "combos" as const,
                    label: "Combo",
                    badge: `${resolvedCombos.length}`,
                    icon: FlashIcon,
                  },
                  {
                    id: "settings" as const,
                    label: "Cài đặt",
                    badge: `${checkedCount}/${totalSettings}`,
                    icon: Settings02Icon,
                  },
                ] as const
              ).map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchSubMode(t.id)}
                    className={cn(
                      "touch-key inline-flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-2.5",
                      active
                        ? "bg-amber-500 text-slate-950 shadow-xs"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={t.icon} size={13} strokeWidth={2.1} />
                    <span>{t.label}</span>
                    <span
                      className={cn(
                        "hidden font-mono text-[10px] sm:inline",
                        active ? "text-slate-900/75" : "text-muted"
                      )}
                    >
                      {t.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeTab === "atlas" && (
              <>
                <PillSelect
                  ariaLabel="Lọc theo nhóm phím"
                  value={effectiveCategory}
                  options={categoryOptions}
                  onChange={(id) =>
                    handleCategoryChange(id as TacticalCategoryId | "all")
                  }
                />
                <div
                  role="group"
                  aria-label="Chế độ học phím đơn"
                  className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-border bg-background/75 p-0.5"
                >
                  <AppTooltip
                    triggerClassName="inline-flex h-full"
                    content="Tập gõ: bấm đúng phím sáng vàng để ghi nhớ cơ bắp"
                  >
                    <button
                      type="button"
                      aria-pressed={atlasMode === "practice"}
                      onClick={() => switchAtlasMode("practice")}
                      className={cn(
                        "touch-key inline-flex h-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        atlasMode === "practice"
                          ? "bg-amber-500 text-slate-950 shadow-xs"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      <HugeiconsIcon
                        icon={KeyboardIcon}
                        size={13}
                        strokeWidth={2.1}
                      />
                      <span>Tập gõ</span>
                    </button>
                  </AppTooltip>
                  <AppTooltip
                    triggerClassName="inline-flex h-full"
                    content="Tra phím: bấm hoặc click phím bất kỳ để xem toàn bộ tổ hợp (thường, ×2, Ctrl, Shift, Alt, Lưới) gắn trên phím đó"
                  >
                    <button
                      type="button"
                      aria-pressed={atlasMode === "inspect"}
                      onClick={() => switchAtlasMode("inspect")}
                      className={cn(
                        "touch-key inline-flex h-full shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        atlasMode === "inspect"
                          ? "bg-amber-500 text-slate-950 shadow-xs"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      <HugeiconsIcon
                        icon={Search01Icon}
                        size={13}
                        strokeWidth={2.1}
                      />
                      <span>Tra phím</span>
                    </button>
                  </AppTooltip>
                </div>
              </>
            )}

            {activeTab === "combos" && selectedCombo && (
              <>
                <PillSelect
                  ariaLabel="Chọn Combo để học"
                  value={selectedCombo.id}
                  options={comboOptions}
                  onChange={(id) => selectLearnCombo(id)}
                  searchable
                  searchPlaceholder="Tìm combo (proxy, delhi, 2tc, relic...)"
                  highlight
                  className="max-w-[210px] sm:max-w-[230px]"
                />
                <AppTooltip
                  content={
                    selectedCombo.hasUnboundStep
                      ? "Combo này có bước chưa gán phím trong hồ sơ hiện tại"
                      : "Xem minh họa tự động từng bước"
                  }
                >
                  <button
                    type="button"
                    disabled={selectedCombo.hasUnboundStep}
                    onClick={() => startDemoPlayback(0)}
                    className={cn(
                      "touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      selectedCombo.hasUnboundStep
                        ? "cursor-not-allowed border-border/60 bg-background/40 text-muted opacity-55"
                        : "cursor-pointer border-border bg-background/75 text-foreground hover:border-amber-400/60"
                    )}
                  >
                    <HugeiconsIcon icon={PlayIcon} size={13} strokeWidth={2.1} />
                    <span>Minh họa</span>
                  </button>
                </AppTooltip>
              </>
            )}
          </>
        }
        rightSlot={
          <>
            {activeTab === "atlas" && (
              <>
                <AppTooltip content="Phím trước (←)">
                  <button
                    type="button"
                    onClick={() => stepAtlasBy(-1, true)}
                    aria-label="Phím trước"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/70 text-muted transition-colors hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                  </button>
                </AppTooltip>
                <AppTooltip content="Phím tiếp theo (→)">
                  <button
                    type="button"
                    onClick={() => stepAtlasBy(1, true)}
                    aria-label="Phím tiếp theo"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/70 text-muted transition-colors hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                  </button>
                </AppTooltip>
                <Link
                  href="/"
                  className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500/15 px-2.5 text-xs font-bold text-amber-600 transition-colors hover:bg-amber-500 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-400"
                >
                  <span>Luyện phản xạ</span>
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={13}
                    strokeWidth={2.2}
                  />
                </Link>
              </>
            )}

            {activeTab === "combos" && (
              <>
                <span className="hidden shrink-0 items-center gap-1 whitespace-nowrap pr-1 text-xs font-semibold text-emerald-500 sm:inline-flex">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
                  {practicedComboCount}/{resolvedCombos.length}
                </span>
                <AppTooltip content="Combo trước (←)">
                  <button
                    type="button"
                    onClick={() => stepComboBy(-1, true)}
                    aria-label="Combo trước"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/70 text-muted transition-colors hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                  </button>
                </AppTooltip>
                <AppTooltip content="Combo tiếp theo (→)">
                  <button
                    type="button"
                    onClick={() => stepComboBy(1, true)}
                    aria-label="Combo tiếp theo"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/70 text-muted transition-colors hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                  </button>
                </AppTooltip>
                {selectedCombo &&
                  (selectedCombo.hasUnboundStep ? (
                    <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-amber-400/50 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      Thiếu phím trong hồ sơ
                    </span>
                  ) : (
                    <Link
                      href={`/combo?id=${encodeURIComponent(selectedCombo.id)}`}
                      className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500/15 px-2.5 text-xs font-bold text-amber-600 transition-colors hover:bg-amber-500 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-400"
                    >
                      <span>Luyện tốc độ</span>
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={13}
                        strokeWidth={2.2}
                      />
                    </Link>
                  ))}
              </>
            )}

            {activeTab === "settings" && (
              <div className="flex shrink-0 items-center gap-2">
                <AppTooltip content="Tải tệp hồ sơ phím Valdy.rkp gốc của Valdemar để nạp vào game AOE4">
                  <a
                    href="/profiles/Valdy.rkp"
                    download="Valdy.rkp"
                    className="touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/60 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-700 transition-colors hover:bg-amber-500 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-300"
                  >
                    <HugeiconsIcon icon={Download01Icon} size={14} strokeWidth={2.1} />
                    <span>Tải Valdy.rkp</span>
                  </a>
                </AppTooltip>
                <span className="shrink-0 whitespace-nowrap pr-1 font-mono text-xs font-bold text-amber-500">
                  {checkedCount}/{totalSettings} ({settingsProgress}%)
                </span>
              </div>
            )}
          </>
        }
      />

      {/* Hairline Progress Bar */}
      <ProgressBar
        aria-label="Tiến độ học"
        value={
          activeTab === "atlas"
            ? atlasProgressPct
            : activeTab === "combos"
              ? comboProgressPct
              : settingsProgress
        }
        color={
          (activeTab === "atlas" && atlasProgressPct === 100) ||
          (activeTab === "combos" && comboStatus === "completed") ||
          (activeTab === "settings" && settingsProgress === 100)
            ? "success"
            : "accent"
        }
        size="sm"
      >
        <ProgressBar.Track className="h-1">
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      </div>

      {/* === SUB-MODE 1: ACTIVE GUIDED SINGLE-KEY ARENA === */}
      {activeTab === "atlas" && (
        <>
          {isInspectEmptyKey ? (
            <ArenaStage
              compact
              tone="idle"
              eyebrow={
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Tra phím · Phím trống
                </span>
              }
              title={`Phím ${relatedKeyReport.keyLabel} — Phím trống`}
              subtitle={`Chưa được gán lệnh nào trong hồ sơ ${activeProfile.name}`}
              note="Bạn có thể tận dụng phím này để gán thêm phím tắt tùy chỉnh trong AOE4 hoặc mở mục Kiểm tra để lọc toàn bộ phím trống."
              feedback={
                <span className="text-xs text-muted">
                  {isTouch
                    ? "Chạm phím khác trên bàn phím ảo bên dưới để tiếp tục tra cứu."
                    : "Bấm hoặc click phím bất kỳ bên dưới để xem tất cả phím tắt gắn trên phím đó."}
                </span>
              }
            >
              <KeycapBadge
                tokens={[relatedKeyReport.keyLabel]}
                size="lg"
                tone="success"
              />
            </ArenaStage>
          ) : inspectStageBinding ? (
            <ArenaStage
              compact
              tone="idle"
              eyebrow={
                <span className="inline-flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                      inspectStageBinding.isGrid
                        ? "border-sky-400/50 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                        : "border-border bg-surface-secondary text-muted"
                    )}
                  >
                    {inspectStageBinding.isGrid
                      ? "Lưới 3×5"
                      : "Phím hệ thống / Đang ẩn"}
                  </span>
                  {inspectStageBinding.isGrid && (
                    <Link
                      href="/grid"
                      className="text-[11px] font-bold text-amber-600 hover:underline dark:text-amber-400"
                    >
                      Mở Lưới 3×5 →
                    </Link>
                  )}
                </span>
              }
              iconSrc={inspectStageBinding.icon}
              iconAlt={inspectStageBinding.nameVi}
              title={inspectStageBinding.nameVi}
              subtitle={inspectStageBinding.nameEn}
              note={inspectStageBinding.valdemarNoteVi}
              feedback={
                <span className="text-xs text-muted">
                  {isTouch
                    ? "Chạm phím khác bên dưới để tra cứu hoặc chuyển Tập gõ để luyện phản xạ."
                    : "Bấm phím bất kỳ hoặc chọn lệnh khác trong dải phím bên dưới."}
                </span>
              }
            >
              <KeycapBadge
                combo={inspectStageBinding.combo}
                size="lg"
                tone={inspectStageBinding.isGrid ? "accent" : "muted"}
              />
            </ArenaStage>
          ) : (
            <ArenaStage
              compact
              tone={
                atlasMode === "inspect"
                  ? "idle"
                  : activeAtlasFeedback.kind === "correct"
                    ? "correct"
                    : activeAtlasFeedback.kind === "wrong"
                      ? "wrong"
                      : activeAtlasFeedback.kind === "awaiting-double-tap"
                        ? "double-tap"
                        : "idle"
              }
              iconSrc={inspectedItem.meta.icon}
              iconAlt={inspectedItem.meta.nameVi}
              title={inspectedItem.meta.nameVi}
              subtitle={inspectedItem.meta.nameEn}
              note={inspectedItem.meta.valdemarNoteVi}
              feedback={
                atlasMode === "inspect" ? (
                  <span className="text-xs text-muted">
                    {isTouch
                      ? "Chế độ Tra phím: chạm phím bất kỳ bên dưới để xem tất cả phím tắt gắn trên phím đó."
                      : "Chế độ Tra phím: bấm hoặc click phím bất kỳ bên dưới để xem tất cả phím tắt gắn trên phím đó."}
                  </span>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-xs">
                    {inspectedItem.combos.length === 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/12 px-3 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                        <HugeiconsIcon icon={Alert02Icon} size={13} />
                        Phím này chưa được gán trong hồ sơ .rkp hiện tại — bấm → để chuyển phím khác.
                      </span>
                    ) : (
                      <>
                        {activeAtlasFeedback.kind === "idle" && (
                          <span className="text-muted">
                            {inspectedItem.primary?.doubleTap
                              ? isTouch
                                ? "Chạm đúp 2 lần phím sáng vàng bên dưới..."
                                : "Bấm đúp 2 lần phím sáng vàng trên bàn phím..."
                              : inspectedItem.primary?.isMouse
                                ? isTouch
                                  ? "Chạm M4 / M5 sáng vàng bên dưới..."
                                  : "Bấm nút hông chuột hoặc click M4 / M5 bên dưới..."
                                : isTouch
                                  ? "Chạm phím sáng vàng bên dưới để ghi nhớ cơ bắp..."
                                  : "Bấm phím sáng vàng trên bàn phím để ghi nhớ cơ bắp..."}
                          </span>
                        )}
                        {activeAtlasFeedback.kind === "awaiting-double-tap" && (
                          <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-0.5 font-bold text-sky-400">
                            Bấm đúp (1/2) — thêm 1 lần nữa!
                          </span>
                        )}
                        {activeAtlasFeedback.kind === "correct" && (
                          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
                            <HugeiconsIcon
                              icon={CheckmarkCircle02Icon}
                              size={16}
                              strokeWidth={2.2}
                            />
                            Chính xác! Chuyển sang phím tiếp theo...
                          </span>
                        )}
                        {activeAtlasFeedback.kind === "wrong" && (
                          <>
                            <span className="inline-flex flex-wrap items-center justify-center gap-1.5 font-bold text-rose-500">
                              <HugeiconsIcon
                                icon={CancelCircleIcon}
                                size={16}
                                strokeWidth={2.2}
                              />
                              Nhầm{" "}
                              <code className="rounded bg-rose-500/15 px-1 font-mono">
                                {activeAtlasFeedback.pressedLabel}
                              </code>{" "}
                              —{" "}
                              {isTouch
                                ? "chạm lại đúng phím sáng vàng!"
                                : "bấm lại đúng phím sáng vàng!"}
                            </span>
                            <MissingModifierHint
                              missingModifiers={activeAtlasFeedback.missingModifiers}
                              targetCombo={inspectedItem.primary}
                              isTouch={isTouch}
                            />
                            {atlasMissCount >= 2 && (
                              <span className="text-[11px] font-medium text-amber-500">
                                {isTouch ? (
                                  "Chạm trực tiếp phím sáng vàng bên dưới hoặc bấm → để bỏ qua."
                                ) : (
                                  <>
                                    Click trực tiếp phím sáng vàng bên dưới hoặc nhấn{" "}
                                    <kbd className="rounded border border-border bg-surface px-1 font-mono text-[10px]">
                                      →
                                    </kbd>{" "}
                                    để bỏ qua.
                                  </>
                                )}
                              </span>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                )
              }
            >
              {/* Always-Visible Target Keycap + Step Nav */}
              <div className="flex items-center gap-2.5">
                <AppTooltip content="Phím trước (←)">
                  <button
                    type="button"
                    onClick={() => stepAtlasBy(-1, true)}
                    aria-label="Phím trước"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
                  </button>
                </AppTooltip>

                <KeycapBadge
                  combo={inspectedItem.primary}
                  size="lg"
                  tone={
                    atlasMode === "practice" &&
                    activeAtlasFeedback.kind === "correct"
                      ? "success"
                      : "accent"
                  }
                />

                <AppTooltip content="Bỏ qua (→)">
                  <button
                    type="button"
                    onClick={() => stepAtlasBy(1, true)}
                    aria-label="Bỏ qua"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
                  </button>
                </AppTooltip>
              </div>
            </ArenaStage>
          )}

          {/* Compact 1-Row Related Hotkeys Strip (always in Tra phím, auto when >= 2 bindings in Tập gõ) */}
          {showRelatedStrip && (
            <RelatedKeysStrip
              report={relatedKeyReport}
              mode={atlasMode}
              activeCommandId={inspectedItem.meta.command}
              activePreviewKey={
                atlasMode === "inspect" && inspectStageBinding
                  ? getBindingKey(inspectStageBinding)
                  : effectivePreviewKey
              }
              expanded={effectiveStripExpanded}
              showSystem={effectiveShowSystem}
              onToggleExpanded={toggleStripExpanded}
              onToggleSystem={toggleStripSystem}
              onSelectBinding={handleSelectRelatedBinding}
              onDismissInlinePreview={dismissInlinePreview}
            />
          )}

          {/* Responsive Keyboard / Tactical Touch Pad anchored directly to the Arena */}
          <ResponsiveKeyboardSurface
            targetCombos={atlasTargetCombos}
            correctCodes={atlasCorrectCodes}
            wrongCodes={atlasWrongCodes}
            selectedKeyCode={atlasMode === "inspect" ? activePhysicalCode : null}
            latchedModifiers={atlasMode === "practice" ? stickyModifiers : undefined}
            showZoneColors
            showValdemarHints
            onKeyClick={handleAtlasKeyClick}
            compact
          />

          {/* === CLEARLY SEPARATED BELOW-THE-FOLD REFERENCE CATALOG === */}
          <section className="mt-6 space-y-3 border-t border-border/70 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Danh sách tất cả phím tắt ({filteredItems.length})
                </span>
                <span className="hidden text-[11px] text-muted/80 sm:inline">
                  · Chọn phím bất kỳ để đẩy lên vùng tập ở trên
                </span>
              </div>
              <SearchInput
                value={atlasQuery}
                onValueChange={setAtlasQuery}
                placeholder="Tìm phím (nha linh, tc, idle, monk, ctrl+f...)"
                className="sm:w-72"
              />
            </div>

            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-8 text-center">
                <p className="text-xs font-semibold text-muted">
                  {learnItems.length === 0
                    ? "Hồ sơ hiện tại chưa có phím nào được gán hoặc đang bật."
                    : "Không tìm thấy phím phù hợp."}
                </p>
                {learnItems.length === 0 && (
                  <Link
                    href="/learn?drawer=profile"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={SlidersHorizontalIcon} size={13} />
                    Mở hồ sơ .rkp
                  </Link>
                )}
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredItems.map(({ meta, primary }) => {
                const active = meta.command === inspectedItem.meta.command;
                const done =
                  practicedKeys.has(meta.command) ||
                  (masteryMap[meta.command]?.correct ?? 0) > 0;
                return (
                  <AppTooltip
                    key={meta.command}
                    placement="top"
                    delay={140}
                    shouldSkipAnimation
                    triggerClassName="block h-full w-full min-w-0"
                    content={
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold leading-snug text-overlay-foreground">
                            {meta.nameVi}
                          </span>
                          <KeycapBadge
                            combo={primary}
                            size="sm"
                            tone="accent"
                            className="shrink-0"
                          />
                        </div>
                        <div className="text-[11px] font-normal text-muted">
                          {meta.nameEn}
                        </div>
                        {meta.valdemarNoteVi && (
                          <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
                            {meta.valdemarNoteVi}
                          </p>
                        )}
                      </div>
                    }
                  >
                    <button
                      type="button"
                      onClick={() => selectAtlasCommand(meta.command, true)}
                      className={cn(
                        "cv-auto touch-key flex h-full w-full min-w-0 items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        active
                          ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                          : "border-border bg-surface/80 hover:border-amber-400/40"
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <AoeIcon
                          src={meta.icon}
                          alt={meta.nameVi}
                          size={28}
                          rounded="sm"
                          className="mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="flex items-start gap-1">
                            <span className="line-clamp-2 text-xs font-bold leading-snug">
                              {meta.shortVi}
                            </span>
                            {done && (
                              <HugeiconsIcon
                                icon={CheckmarkCircle02Icon}
                                size={12}
                                className="mt-0.5 shrink-0 text-emerald-500"
                              />
                            )}
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-[10px] text-muted">
                            {meta.nameVi}
                          </div>
                        </div>
                      </div>
                      <KeycapBadge
                        combo={primary}
                        size="sm"
                        tone={active ? "accent" : "default"}
                        className="shrink-0"
                      />
                    </button>
                  </AppTooltip>
                );
              })}
            </div>
            )}
          </section>
        </>
      )}

      {/* === SUB-MODE 2: ACTIVE GUIDED COMBO ARENA === */}
      {activeTab === "combos" && selectedCombo && (
        <>
          <ArenaStage
            compact
            tone={
              playingStepIdx !== null
                ? "idle"
                : comboStatus === "completed"
                  ? "correct"
                  : comboStatus === "wrong"
                    ? "wrong"
                    : comboStatus === "awaiting-double-tap"
                      ? "double-tap"
                      : "idle"
            }
            eyebrow={
              difficultyMeta && (
                <Chip size="sm" variant="soft" color={difficultyMeta.color}>
                  <Chip.Label>{difficultyMeta.labelVi}</Chip.Label>
                </Chip>
              )
            }
            iconSrc={selectedCombo.heroIcon}
            iconAlt={selectedCombo.titleVi}
            title={selectedCombo.titleVi}
            note={selectedCombo.proTipVi}
            feedback={
              <div className="flex flex-col items-center justify-center gap-1 text-xs">
                {selectedCombo.hasUnboundStep ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/12 px-3 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                    <HugeiconsIcon icon={Alert02Icon} size={13} />
                    Combo này có bước chưa gán phím trong hồ sơ .rkp hiện tại — bấm → để sang combo khác.
                  </span>
                ) : playingStepIdx !== null ? (
                  <span className="font-semibold text-amber-500">
                    Đang minh họa bước{" "}
                    {Math.min(playingStepIdx + 1, selectedCombo.steps.length)}/
                    {selectedCombo.steps.length}...
                  </span>
                ) : (
                  <>
                    {comboStatus === "ready" && activeComboStep && (
                      <span className="text-muted">
                        {isTouch ? "Chạm thử bước " : "Bấm thử bước "}
                        <strong className="text-amber-500">
                          {safeComboStepIdx + 1}
                        </strong>
                        :{" "}
                        <strong className="text-foreground">
                          {activeComboStep.actionContextVi}
                        </strong>
                      </span>
                    )}
                    {comboStatus === "awaiting-double-tap" && (
                      <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-0.5 font-bold text-sky-400">
                        Bấm đúp (1/2) — thêm 1 lần nữa!
                      </span>
                    )}
                    {comboStatus === "completed" && (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-500">
                        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} />
                        {isTouch
                          ? "Chuẩn combo! Chạm lại để đóng đinh cơ bắp hoặc bấm → sang combo kế."
                          : "Chuẩn combo! Bấm lại để đóng đinh cơ bắp hoặc → sang combo kế."}
                      </span>
                    )}
                    {comboStatus === "wrong" &&
                      comboWrongInfo &&
                      activeComboStep && (
                        <>
                          <div className="flex flex-wrap items-center justify-center gap-2 font-bold text-rose-500">
                            <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                            <span>
                              Nhầm{" "}
                              <code className="rounded bg-rose-500/15 px-1 font-mono">
                                {comboWrongInfo.label}
                              </code>{" "}
                              → Bước {safeComboStepIdx + 1}:
                            </span>
                            <KeycapBadge
                              combo={activeComboStep.primary}
                              size="sm"
                              tone="accent"
                            />
                          </div>
                          <MissingModifierHint
                            missingModifiers={comboWrongInfo.missingModifiers}
                            targetCombo={activeComboStep.primary}
                            isTouch={isTouch}
                          />
                          {comboMissCount >= 2 && (
                            <span className="text-[11px] text-amber-500">
                              {isTouch ? (
                                "Chạm phím sáng vàng bên dưới hoặc bấm → để đổi combo."
                              ) : (
                                <>
                                  Click phím sáng vàng bên dưới hoặc nhấn{" "}
                                  <kbd className="rounded border border-border bg-surface px-1 font-mono text-[10px]">
                                    →
                                  </kbd>{" "}
                                  để đổi combo.
                                </>
                              )}
                            </span>
                          )}
                        </>
                      )}
                  </>
                )}
              </div>
            }
          >
            {/* Interactive Step Chain (SSOT ComboStepChain) */}
            <ComboStepChain
              steps={selectedCombo.steps}
              currentStepIdx={playingStepIdx !== null ? 0 : safeComboStepIdx}
              completed={
                playingStepIdx !== null ? false : comboStatus === "completed"
              }
              isWrong={playingStepIdx === null && comboStatus === "wrong"}
              playingStepIdx={playingStepIdx}
              onStepClick={
                selectedCombo.hasUnboundStep ? undefined : startDemoPlayback
              }
            />
          </ArenaStage>

          <ResponsiveKeyboardSurface
            targetCombos={comboHighlightTargets}
            correctCodes={comboCorrectCodes}
            wrongCodes={comboWrongCodes}
            stepBadges={comboStepBadges}
            latchedModifiers={stickyModifiers}
            showZoneColors
            showValdemarHints
            onKeyClick={handleVirtualKeyClick}
            compact
          />

          {/* === CLEARLY SEPARATED BELOW-THE-FOLD COMBO CATALOG === */}
          <section className="mt-6 space-y-3 border-t border-border/70 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Tất cả {resolvedCombos.length} Combo Valdemar (
                  {filteredCombos.length})
                </span>
                {unboundComboCount > 0 && (
                  <span className="rounded-md border border-amber-400/45 bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    {unboundComboCount} thiếu phím trong hồ sơ
                  </span>
                )}
                <span className="hidden text-[11px] text-muted/80 sm:inline">
                  · Chọn bài để đẩy lên vùng tập ở trên
                </span>
              </div>
              <SearchInput
                value={comboQuery}
                onValueChange={setComboQuery}
                placeholder="Tìm combo (proxy, delhi, tc, relic, 2tc...)"
                className="sm:w-64"
              />
            </div>

            {filteredCombos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-8 text-center text-xs font-semibold text-muted">
                Không tìm thấy combo phù hợp.
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredCombos.map((combo) => {
                const selected = combo.id === selectedCombo.id;
                const done =
                  practicedCombos.has(combo.id) ||
                  (masteryMap[`combo:${combo.id}`]?.correct ?? 0) > 0;
                const stepChainText = combo.steps
                  .map((s) => s.primary?.shortLabel ?? "?")
                  .join(" → ");
                const missingStepLabels = combo.hasUnboundStep
                  ? combo.steps.filter((s) => s.isUnbound).map((s) => s.labelVi)
                  : [];
                return (
                  <AppTooltip
                    key={combo.id}
                    placement="top"
                    delay={140}
                    shouldSkipAnimation
                    triggerClassName="block h-full w-full min-w-0"
                    content={
                      <div className="space-y-1">
                        <div className="font-bold leading-snug text-overlay-foreground">
                          {combo.titleVi}
                        </div>
                        {combo.subtitleVi && (
                          <div className="text-[11px] font-normal leading-snug text-muted">
                            {combo.subtitleVi}
                          </div>
                        )}
                        <div className="font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                          {stepChainText}
                        </div>
                        {combo.hasUnboundStep ? (
                          <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-amber-600 dark:text-amber-300">
                            Thiếu phím trong hồ sơ: {missingStepLabels.join(", ")}
                          </p>
                        ) : (
                          combo.proTipVi && (
                            <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
                              {combo.proTipVi}
                            </p>
                          )
                        )}
                      </div>
                    }
                  >
                    <button
                      type="button"
                      onClick={() => selectLearnCombo(combo.id, true)}
                      className={cn(
                        "cv-auto touch-key flex h-full w-full min-w-0 flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        combo.hasUnboundStep
                          ? selected
                            ? "border-dashed border-amber-400 bg-amber-500/10 opacity-85"
                            : "border-dashed border-border bg-surface/50 opacity-70 hover:border-amber-400/40"
                          : selected
                            ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                            : "border-border bg-surface/80 hover:border-amber-400/40"
                      )}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2">
                          <AoeIcon
                            src={combo.heroIcon}
                            alt={combo.titleVi}
                            size={26}
                            rounded="sm"
                            className="mt-0.5"
                          />
                          <span className="line-clamp-2 text-xs font-bold leading-snug">
                            {combo.titleVi}
                          </span>
                        </div>
                        {combo.hasUnboundStep ? (
                          <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                            Thiếu phím trong hồ sơ
                          </span>
                        ) : (
                          done && (
                            <HugeiconsIcon
                              icon={CheckmarkCircle02Icon}
                              size={13}
                              className="mt-0.5 shrink-0 text-emerald-500"
                            />
                          )
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {combo.steps.map((s, idx) => (
                          <span
                            key={s.id}
                            className="inline-flex items-center gap-0.5"
                          >
                            {idx > 0 && (
                              <span className="text-[9px] text-muted">→</span>
                            )}
                            <KeycapBadge combo={s.primary} size="sm" />
                          </span>
                        ))}
                      </div>
                    </button>
                  </AppTooltip>
                );
              })}
            </div>
            )}
          </section>
        </>
      )}

      {/* === SUB-MODE 3: VALDEMAR IN-GAME SETTINGS CHECKLIST === */}
      {activeTab === "settings" && (
        <div className="space-y-4 pt-1">
          {(["controls", "camera", "game", "ui"] as const).map((section) => {
            const list = VALDEMAR_SETTINGS_GUIDE.filter(
              (s) => s.section === section
            );
            const title = list[0]?.sectionTitleVi ?? section;
            return (
              <div key={section} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  {title}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                  {list.map((item) => {
                    const checked = preferences.checkedSettingsIds.includes(
                      item.id
                    );
                    return (
                      <Checkbox
                        key={item.id}
                        isSelected={checked}
                        onChange={() => void toggleSettingChecked(item.id)}
                        className="cv-auto block w-full min-w-0"
                      >
                        <Checkbox.Content
                          className={cn(
                            "flex w-full items-start gap-3 rounded-xl border p-3 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-accent sm:p-3.5",
                            checked
                              ? "border-emerald-500/45 bg-emerald-500/[0.06]"
                              : "border-border bg-surface hover:border-amber-400/40"
                          )}
                        >
                          <Checkbox.Control className="mt-0.5 shrink-0">
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "text-sm font-bold",
                                  checked && "line-through opacity-70"
                                )}
                              >
                                {item.settingNameVi}
                              </span>
                              <span className="inline-flex max-w-full shrink-0 items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 sm:whitespace-nowrap dark:text-amber-300">
                                <HugeiconsIcon
                                  icon={CheckmarkCircle02Icon}
                                  size={12}
                                  className="shrink-0"
                                />
                                {item.recommendedValueVi}
                              </span>
                            </div>
                            <p className="text-xs text-muted">{item.whyVi}</p>
                          </div>
                        </Checkbox.Content>
                      </Checkbox>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LearnHubRouter() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const cmdParam = searchParams.get("cmd");
  const initialTab: LearnSubMode = cmdParam
    ? "atlas"
    : tabParam === "combos" || tabParam === "settings"
      ? tabParam
      : "atlas";
  const routeKey = `${tabParam ?? ""}|${cmdParam ?? ""}`;

  return (
    <LearnHubInner
      key={routeKey}
      initialTab={initialTab}
      initialCmd={cmdParam}
    />
  );
}

export function LearnHubView() {
  return (
    <ViewSuspense label="Đang tải trung tâm học phím...">
      <LearnHubRouter />
    </ViewSuspense>
  );
}
