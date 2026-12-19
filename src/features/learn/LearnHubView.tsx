"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Checkbox, Chip, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FlashIcon,
  FullScreenIcon,
  KeyboardIcon,
  PlayIcon,
  Settings02Icon,
  SquareLock02Icon,
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  getCommandSearchFields,
  type HotkeyCommandMeta,
  type TacticalCategoryId,
} from "@/domains/aoe4";
import {
  HOTKEY_CATEGORY_GROUPS,
  VALDEMAR_SETTINGS_GUIDE,
  type ResolvedComboLesson,
} from "@/domains/curriculum";
import {
  disableArenaKeyboardLock,
  enableArenaKeyboardLock,
  evaluatePracticeInput,
  getModifierFromCode,
  hasAnyStickyModifier,
  type DoubleTapState,
  type InputSnapshot,
} from "@/domains/practice";
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import { ResponsiveKeyboardSurface } from "@/features/keyboard";
import { ArenaStage } from "@/features/practice-shared/ArenaStage";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

type LearnSubMode = "atlas" | "combos" | "settings";

type AtlasFeedback =
  | { kind: "idle" }
  | { kind: "awaiting-double-tap" }
  | { kind: "correct"; matched: NormalizedKeyCombo }
  | {
      kind: "wrong";
      pressedLabel: string;
      pressedCode: string;
      missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
    };

type ComboLearnStatus = "ready" | "awaiting-double-tap" | "wrong" | "completed";

function getMainKeyToken(combo?: NormalizedKeyCombo | null): string {
  if (!combo) return "";
  const nonMods = combo.tokens.filter(
    (t) => t !== "Ctrl" && t !== "Shift" && t !== "Alt" && t !== "×2"
  );
  return nonMods[nonMods.length - 1] ?? combo.shortLabel;
}

function LearnHubInner() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const cmdParam = searchParams.get("cmd");

  const {
    activeProfile,
    resolvedCombos,
    excludedSet,
    masteryMap,
    preferences,
    toggleSettingChecked,
  } = useApp();

  const device = useDeviceProfile();
  const isTouch = device.inputModality === "touch";

  const [activeTab, setActiveTab] = useState<LearnSubMode>(
    tabParam === "combos" || tabParam === "settings" ? tabParam : "atlas"
  );
  const [selectedCategory, setSelectedCategory] = useState<
    TacticalCategoryId | "all"
  >("all");
  const [atlasQuery, setAtlasQuery] = useState("");
  const [comboQuery, setComboQuery] = useState("");
  const [selectedCommandId, setSelectedCommandId] = useState<string>(
    cmdParam || "select_all_town_centers"
  );
  const [selectedComboId, setSelectedComboId] = useState<string>(
    resolvedCombos[0]?.id ?? "macro-no-look-villager"
  );
  const [isLocked, setIsLocked] = useState(false);

  // Active muscle-memory state for Tab 1 (Single Keys)
  const [atlasFeedback, setAtlasFeedback] = useState<AtlasFeedback>({ kind: "idle" });
  const [atlasMissCount, setAtlasMissCount] = useState(0);
  const [practicedKeys, setPracticedKeys] = useState<Set<string>>(new Set());

  // Active muscle-memory state for Tab 2 (Combos)
  const [playingStepIdx, setPlayingStepIdx] = useState<number | null>(null);
  const [comboStepIdx, setComboStepIdx] = useState(0);
  const [comboStatus, setComboStatus] = useState<ComboLearnStatus>("ready");
  const [comboWrongInfo, setComboWrongInfo] = useState<{
    label: string;
    code: string;
    missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
  } | null>(null);
  const [comboMissCount, setComboMissCount] = useState(0);
  const [practicedCombos, setPracticedCombos] = useState<Set<string>>(new Set());

  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const atlasTimerRef = useRef<number | null>(null);
  const atlasTransitioningRef = useRef(false);
  const comboTimerRef = useRef<number | null>(null);
  const comboTransitioningRef = useRef(false);
  const clearStickyRef = useRef<() => void>(() => {});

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

  // Sync URL query params when coming from Ctrl+K quick search
  useEffect(() => {
    if (cmdParam) {
      setActiveTab("atlas");
      setSelectedCommandId(cmdParam);
      setAtlasFeedback({ kind: "idle" });
      setAtlasMissCount(0);
      clearStickyRef.current();
    } else if (tabParam === "atlas" || tabParam === "combos" || tabParam === "settings") {
      setActiveTab(tabParam);
      clearStickyRef.current();
    }
  }, [cmdParam, tabParam]);

  useEffect(() => {
    return () => {
      if (atlasTimerRef.current) window.clearTimeout(atlasTimerRef.current);
      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
    };
  }, []);

  const learnItems = useMemo(() => {
    const items: Array<{
      meta: HotkeyCommandMeta;
      combos: NormalizedKeyCombo[];
      primary: NormalizedKeyCombo | null;
    }> = [];
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      items.push({ meta, combos, primary: combos[0] ?? null });
    }
    return items.sort((a, b) => a.meta.priority - b.meta.priority);
  }, [activeProfile, excludedSet]);

  const categoryOptions = useMemo<PillSelectOption[]>(() => {
    const opts: PillSelectOption[] = [
      { id: "all", label: "Tất cả phím", badge: `${learnItems.length}` },
    ];
    for (const g of HOTKEY_CATEGORY_GROUPS) {
      const count = learnItems.filter((item) => item.meta.category === g.id).length;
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
    return opts;
  }, [learnItems]);

  const comboOptions = useMemo<PillSelectOption[]>(
    () =>
      resolvedCombos.map((c) => ({
        id: c.id,
        label: c.titleVi,
        subLabel: c.steps.map((s) => s.primary?.shortLabel ?? "?").join(" → "),
        icon: c.heroIcon,
        badge: `${c.steps.length}b`,
        searchTerms: [c.subtitleVi, c.category, ...c.steps.map((s) => s.labelVi)],
      })),
    [resolvedCombos]
  );

  const filteredItems = useMemo(() => {
    const byCat =
      selectedCategory === "all"
        ? learnItems
        : learnItems.filter((item) => item.meta.category === selectedCategory);
    return filterAndSortFuzzy(byCat, atlasQuery, (item) =>
      getCommandSearchFields(item.meta, item.primary?.displayLabel)
    );
  }, [learnItems, selectedCategory, atlasQuery]);

  const filteredCombos = useMemo(
    () =>
      filterAndSortFuzzy(resolvedCombos, comboQuery, (c) => [
        c.titleVi,
        c.subtitleVi,
        c.category,
        ...c.steps.map((s) => s.labelVi),
        ...c.steps.map((s) => s.primary?.shortLabel ?? ""),
      ]),
    [resolvedCombos, comboQuery]
  );

  const inspectedItem = useMemo(() => {
    const found = learnItems.find((i) => i.meta.command === selectedCommandId);
    if (found) return found;
    const fallbackMeta = getCommandMeta(selectedCommandId);
    const combos = resolveCommandCombos(activeProfile, selectedCommandId);
    return { meta: fallbackMeta, combos, primary: combos[0] ?? null };
  }, [learnItems, selectedCommandId, activeProfile]);

  const selectedCombo: ResolvedComboLesson | undefined = useMemo(
    () => resolvedCombos.find((c) => c.id === selectedComboId) ?? resolvedCombos[0],
    [resolvedCombos, selectedComboId]
  );

  const activeComboStep = selectedCombo?.steps[comboStepIdx];

  const selectAtlasCommand = useCallback((cmdId: string, scrollTop = false) => {
    if (atlasTimerRef.current) {
      window.clearTimeout(atlasTimerRef.current);
      atlasTimerRef.current = null;
    }
    atlasTransitioningRef.current = false;
    doubleTapRef.current = null;
    clearStickyRef.current();
    setSelectedCommandId(cmdId);
    setAtlasFeedback({ kind: "idle" });
    setAtlasMissCount(0);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const stepAtlasBy = useCallback(
    (delta: number, playSkipSound = false) => {
      const list = filteredItems.length > 0 ? filteredItems : learnItems;
      if (list.length === 0) return;
      const idx = list.findIndex((i) => i.meta.command === selectedCommandId);
      const nextIdx =
        idx === -1 ? 0 : (idx + delta + list.length) % list.length;
      if (playSkipSound) {
        playPracticeSound("skip", preferences.soundEnabled);
      }
      selectAtlasCommand(list[nextIdx].meta.command);
    },
    [filteredItems, learnItems, preferences.soundEnabled, selectAtlasCommand, selectedCommandId]
  );

  const selectLearnCombo = useCallback((comboId: string, scrollTop = false) => {
    if (comboTimerRef.current) {
      window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    comboTransitioningRef.current = false;
    doubleTapRef.current = null;
    clearStickyRef.current();
    setSelectedComboId(comboId);
    setPlayingStepIdx(null);
    setComboStepIdx(0);
    setComboStatus("ready");
    setComboWrongInfo(null);
    setComboMissCount(0);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const stepComboBy = useCallback(
    (delta: number, playSkipSound = false) => {
      const list = filteredCombos.length > 0 ? filteredCombos : resolvedCombos;
      if (list.length === 0) return;
      const idx = list.findIndex((c) => c.id === selectedCombo?.id);
      const nextIdx =
        idx === -1 ? 0 : (idx + delta + list.length) % list.length;
      if (playSkipSound) {
        playPracticeSound("skip", preferences.soundEnabled);
      }
      selectLearnCombo(list[nextIdx].id);
    },
    [filteredCombos, preferences.soundEnabled, resolvedCombos, selectLearnCombo, selectedCombo?.id]
  );

  // Active typing handler for Single Keys
  const handleAtlasInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (atlasTransitioningRef.current || inspectedItem.combos.length === 0) return;

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: inspectedItem.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", preferences.soundEnabled);
        setAtlasFeedback({ kind: "awaiting-double-tap" });
        return;
      }

      if (result.status === "correct") {
        playPracticeSound("correct", preferences.soundEnabled);
        setAtlasFeedback({ kind: "correct", matched: result.matchedCombo });
        setAtlasMissCount(0);
        setPracticedKeys((prev) => new Set(prev).add(inspectedItem.meta.command));
        atlasTransitioningRef.current = true;
        atlasTimerRef.current = window.setTimeout(() => {
          atlasTransitioningRef.current = false;
          stepAtlasBy(1, false);
        }, 460);
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setAtlasMissCount((c) => c + 1);
        setAtlasFeedback({
          kind: "wrong",
          pressedLabel: result.pressedLabel,
          pressedCode: result.pressedCode,
          missingModifiers: result.missingModifiers,
        });
      }
    },
    [inspectedItem, preferences.soundEnabled, stepAtlasBy]
  );

  // Active typing handler for Combos
  const handleComboInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (
        !selectedCombo ||
        !activeComboStep ||
        comboTransitioningRef.current ||
        activeComboStep.combos.length === 0
      ) {
        return;
      }

      if (playingStepIdx !== null) {
        setPlayingStepIdx(null);
      }

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: activeComboStep.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", preferences.soundEnabled);
        setComboStatus("awaiting-double-tap");
        return;
      }

      if (result.status === "correct") {
        setComboWrongInfo(null);
        setComboMissCount(0);
        const isLast = comboStepIdx >= selectedCombo.steps.length - 1;
        if (isLast) {
          playPracticeSound("combo-complete", preferences.soundEnabled);
          setComboStatus("completed");
          setPracticedCombos((prev) => new Set(prev).add(selectedCombo.id));
          comboTransitioningRef.current = true;
          comboTimerRef.current = window.setTimeout(() => {
            comboTransitioningRef.current = false;
            clearStickyRef.current();
            setComboStepIdx(0);
            setComboStatus("ready");
            doubleTapRef.current = null;
          }, 850);
        } else {
          playPracticeSound("step", preferences.soundEnabled, comboStepIdx);
          clearStickyRef.current();
          setComboStepIdx((i) => i + 1);
          setComboStatus("ready");
        }
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setComboMissCount((c) => c + 1);
        setComboWrongInfo({
          label: result.pressedLabel,
          code: result.pressedCode,
          missingModifiers: result.missingModifiers,
        });
        setComboStatus("wrong");
      }
    },
    [activeComboStep, comboStepIdx, playingStepIdx, preferences.soundEnabled, selectedCombo]
  );

  const expectedCombos = useMemo(() => {
    if (activeTab === "atlas") return inspectedItem.combos;
    if (activeTab === "combos") return activeComboStep?.combos ?? [];
    return [];
  }, [activeComboStep, activeTab, inspectedItem.combos]);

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

  const {
    pressedCodes,
    stickyModifiers,
    clearStickyModifiers,
    handleVirtualKeyClick,
  } = usePracticeInput({
    enabled: activeTab === "atlas" || activeTab === "combos",
    expectedCombos,
    onInput: handleActiveInput,
    onArrowRight: () => {
      if (activeTab === "atlas") stepAtlasBy(1, true);
      else if (activeTab === "combos") stepComboBy(1, true);
    },
    onArrowLeft: () => {
      if (activeTab === "atlas") stepAtlasBy(-1, true);
      else if (activeTab === "combos") stepComboBy(-1, true);
    },
  });
  clearStickyRef.current = clearStickyModifiers;

  // Step-by-step animated playback for Combos
  useEffect(() => {
    if (playingStepIdx === null || !selectedCombo) return;
    if (playingStepIdx >= selectedCombo.steps.length) {
      const resetTimer = window.setTimeout(() => setPlayingStepIdx(null), 650);
      return () => window.clearTimeout(resetTimer);
    }
    playPracticeSound("step", preferences.soundEnabled, playingStepIdx);
    const timer = window.setTimeout(() => {
      setPlayingStepIdx((prev) => (prev === null ? null : prev + 1));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [playingStepIdx, preferences.soundEnabled, selectedCombo]);

  const atlasCorrectCodes = useMemo(() => {
    const s = new Set<string>();
    if (atlasFeedback.kind === "correct") {
      s.add(atlasFeedback.matched.code);
      if (atlasFeedback.matched.ctrl) s.add("ControlLeft");
      if (atlasFeedback.matched.shift) s.add("ShiftLeft");
      if (atlasFeedback.matched.alt) s.add("AltLeft");
    }
    return s;
  }, [atlasFeedback]);

  const atlasWrongCodes = useMemo(() => {
    const s = new Set<string>();
    if (atlasFeedback.kind === "wrong") s.add(atlasFeedback.pressedCode);
    return s;
  }, [atlasFeedback]);

  const comboStepBadges = useMemo(() => {
    if (!selectedCombo) return {};
    const badges: Record<string, number[]> = {};
    selectedCombo.steps.forEach((step, idx) => {
      const code = step.primary?.code;
      if (!code) return;
      if (!badges[code]) badges[code] = [];
      badges[code].push(idx + 1);
    });
    return badges;
  }, [selectedCombo]);

  const comboHighlightTargets = useMemo(() => {
    if (!selectedCombo) return [];
    if (playingStepIdx !== null && selectedCombo.steps[playingStepIdx]?.primary) {
      return [selectedCombo.steps[playingStepIdx].primary!];
    }
    if (comboStatus !== "completed" && activeComboStep?.primary) {
      return [activeComboStep.primary];
    }
    return selectedCombo.steps
      .map((s) => s.primary)
      .filter((c): c is NormalizedKeyCombo => Boolean(c));
  }, [activeComboStep, comboStatus, playingStepIdx, selectedCombo]);

  const comboCorrectCodes = useMemo(() => {
    const s = new Set<string>();
    if (!selectedCombo) return s;
    const limit = comboStatus === "completed" ? selectedCombo.steps.length : comboStepIdx;
    for (let i = 0; i < limit; i++) {
      const c = selectedCombo.steps[i]?.primary;
      if (c) s.add(c.code);
    }
    return s;
  }, [comboStatus, comboStepIdx, selectedCombo]);

  const comboWrongCodes = useMemo(() => {
    const s = new Set<string>();
    if (comboStatus === "wrong" && comboWrongInfo) s.add(comboWrongInfo.code);
    return s;
  }, [comboStatus, comboWrongInfo]);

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
        ((comboStatus === "completed" ? selectedCombo.steps.length : comboStepIdx) /
          selectedCombo.steps.length) *
          100
      )
    : 0;

  const activeConflict =
    activeTab === "atlas"
      ? inspectedItem.primary?.browserConflict
      : activeTab === "combos"
        ? activeComboStep?.primary?.browserConflict
        : undefined;

  const handleAtlasKeyClick = (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => {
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
  };

  const switchSubMode = (next: LearnSubMode) => {
    setActiveTab(next);
    setPlayingStepIdx(null);
    doubleTapRef.current = null;
    clearStickyModifiers();
  };

  return (
    <div className="space-y-4">
      {/* === UNIFIED 1-ROW HUD TOOLBAR (Consistent with Solo, Combo & Grid!) === */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[var(--border)]/80 bg-[var(--surface)]/85 px-2.5 py-1.5 backdrop-blur-md sm:gap-2 sm:px-3 sm:py-2">
          {/* Left: Single-line Sub-Mode Switcher + Contextual Filter */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div
              role="tablist"
              aria-label="Phần học"
              className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--background)]/75 p-0.5"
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
                      "inline-flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer sm:px-2.5",
                      active
                        ? "bg-amber-500 text-slate-950 shadow-xs"
                        : "text-[var(--muted)] hover:text-[var(--foreground)]"
                    )}
                  >
                    <HugeiconsIcon icon={t.icon} size={13} strokeWidth={2.1} />
                    <span>{t.label}</span>
                    <span
                      className={cn(
                        "hidden font-mono text-[10px] sm:inline",
                        active ? "text-slate-900/75" : "text-[var(--muted)]"
                      )}
                    >
                      {t.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeTab === "atlas" && (
              <PillSelect
                ariaLabel="Lọc theo nhóm phím"
                value={selectedCategory}
                options={categoryOptions}
                onChange={(id) => setSelectedCategory(id as TacticalCategoryId | "all")}
              />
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
                  className="max-w-[230px]"
                />
                <AppTooltip content="Xem minh họa tự động từng bước">
                  <button
                    type="button"
                    onClick={() => setPlayingStepIdx(0)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--background)]/75 px-2.5 text-xs font-semibold leading-none text-[var(--foreground)] transition-colors hover:border-amber-400/60 cursor-pointer"
                  >
                    <HugeiconsIcon icon={PlayIcon} size={13} strokeWidth={2.1} />
                    <span>Minh họa</span>
                  </button>
                </AppTooltip>
              </>
            )}
          </div>

          {/* Right: Progress + Nav + Fullscreen Lock + Direct Practice CTA */}
          <div className="flex flex-wrap items-center gap-1.5">
            {activeTab === "atlas" && (
              <>
                <AppTooltip content="Phím trước (←)">
                  <button
                    type="button"
                    onClick={() => stepAtlasBy(-1, true)}
                    aria-label="Phím trước"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                  </button>
                </AppTooltip>
                <AppTooltip content="Phím tiếp theo (→)">
                  <button
                    type="button"
                    onClick={() => stepAtlasBy(1, true)}
                    aria-label="Phím tiếp theo"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                  </button>
                </AppTooltip>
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
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                  </button>
                </AppTooltip>
                <AppTooltip content="Combo tiếp theo (→)">
                  <button
                    type="button"
                    onClick={() => stepComboBy(1, true)}
                    aria-label="Combo tiếp theo"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                  </button>
                </AppTooltip>
              </>
            )}

            {activeTab !== "settings" && device.canUseKeyboardLock && (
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

            {activeTab === "atlas" && (
              <Link
                href="/"
                className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500/15 px-2.5 text-xs font-bold text-amber-500 transition-colors hover:bg-amber-500 hover:text-slate-950"
              >
                <span>Luyện phản xạ</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2.2} />
              </Link>
            )}

            {activeTab === "combos" && selectedCombo && (
              <Link
                href={`/combo?id=${selectedCombo.id}`}
                className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500/15 px-2.5 text-xs font-bold text-amber-500 transition-colors hover:bg-amber-500 hover:text-slate-950"
              >
                <span>Luyện tốc độ</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2.2} />
              </Link>
            )}

            {activeTab === "settings" && (
              <span className="shrink-0 whitespace-nowrap pr-1 font-mono text-xs font-bold text-amber-500">
                {checkedCount}/{totalSettings} ({settingsProgress}%)
              </span>
            )}
          </div>
        </div>

        {/* Contextual 1-line micro-alert for browser-reserved keys */}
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
                className="shrink-0 whitespace-nowrap font-bold text-amber-500 underline cursor-pointer"
              >
                Khóa phím
              </button>
            </div>
          )}
      </div>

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

      {/* === SUB-MODE 1: ACTIVE GUIDED SINGLE-KEY ARENA === */}
      {activeTab === "atlas" && (
        <>
          {/* Open Atmospheric Arena Stage (Same visual grammar as Solo Practice!) */}
          <ArenaStage
            tone={
              atlasFeedback.kind === "correct"
                ? "correct"
                : atlasFeedback.kind === "wrong"
                  ? "wrong"
                  : atlasFeedback.kind === "awaiting-double-tap"
                    ? "double-tap"
                    : "idle"
            }
            iconSrc={inspectedItem.meta.icon}
            iconAlt={inspectedItem.meta.nameVi}
            title={inspectedItem.meta.nameVi}
            subtitle={inspectedItem.meta.nameEn}
            note={inspectedItem.meta.valdemarNoteVi}
            feedback={
              <div className="flex flex-col items-center justify-center gap-1 text-xs">
                {atlasFeedback.kind === "idle" && (
                  <span className="text-[var(--muted)]">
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
                {atlasFeedback.kind === "awaiting-double-tap" && (
                  <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-0.5 font-bold text-sky-400">
                    Bấm đúp (1/2) — thêm 1 lần nữa!
                  </span>
                )}
                {atlasFeedback.kind === "correct" && (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={2.2} />
                    Chính xác! Chuyển sang phím tiếp theo...
                  </span>
                )}
                {atlasFeedback.kind === "wrong" && (
                  <>
                    <span className="inline-flex flex-wrap items-center justify-center gap-1.5 font-bold text-rose-500">
                      <HugeiconsIcon icon={CancelCircleIcon} size={16} strokeWidth={2.2} />
                      Nhầm{" "}
                      <code className="rounded bg-rose-500/15 px-1 font-mono">
                        {atlasFeedback.pressedLabel}
                      </code>{" "}
                      — {isTouch ? "chạm lại đúng phím sáng vàng!" : "bấm lại đúng phím sáng vàng!"}
                    </span>
                    {atlasFeedback.missingModifiers &&
                      atlasFeedback.missingModifiers.length > 0 && (
                        <span className="rounded-full border border-sky-400/50 bg-sky-500/12 px-3 py-0.5 font-bold text-sky-600 dark:text-sky-300">
                          Thiếu {atlasFeedback.missingModifiers.join(" + ")}!{" "}
                          {isTouch
                            ? `Chạm giữ ${atlasFeedback.missingModifiers.join(" + ")} trước rồi bấm ${getMainKeyToken(inspectedItem.primary)}`
                            : `Giữ ${atlasFeedback.missingModifiers.join(" + ")} rồi bấm ${getMainKeyToken(inspectedItem.primary)}`}
                        </span>
                      )}
                    {atlasMissCount >= 2 && (
                      <span className="text-[11px] font-medium text-amber-500">
                        {isTouch ? (
                          "Chạm trực tiếp phím sáng vàng bên dưới hoặc bấm → để bỏ qua."
                        ) : (
                          <>
                            Click trực tiếp phím sáng vàng bên dưới hoặc nhấn{" "}
                            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px]">
                              →
                            </kbd>{" "}
                            để bỏ qua.
                          </>
                        )}
                      </span>
                    )}
                  </>
                )}
              </div>
            }
          >
            {/* Always-Visible Target Keycap + Step Nav */}
            <div className="flex items-center gap-2.5">
              <AppTooltip content="Phím trước (←)">
                <button
                  type="button"
                  onClick={() => stepAtlasBy(-1, true)}
                  aria-label="Phím trước"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
                </button>
              </AppTooltip>

              <KeycapBadge
                combo={inspectedItem.primary}
                size="lg"
                tone={atlasFeedback.kind === "correct" ? "success" : "accent"}
              />

              <AppTooltip content="Bỏ qua (→)">
                <button
                  type="button"
                  onClick={() => stepAtlasBy(1, true)}
                  aria-label="Bỏ qua"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
                </button>
              </AppTooltip>
            </div>
          </ArenaStage>

          {/* Responsive Keyboard / Tactical Touch Pad anchored directly to the Arena */}
          <ResponsiveKeyboardSurface
            targetCombos={inspectedItem.primary ? [inspectedItem.primary] : []}
            pressedCodes={pressedCodes}
            correctCodes={atlasCorrectCodes}
            wrongCodes={atlasWrongCodes}
            latchedModifiers={stickyModifiers}
            showZoneColors
            showValdemarHints
            onKeyClick={handleAtlasKeyClick}
            compact
          />

          {/* === CLEARLY SEPARATED BELOW-THE-FOLD REFERENCE CATALOG === */}
          <section className="mt-6 space-y-3 border-t border-[var(--border)]/70 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Danh sách tất cả phím tắt ({filteredItems.length})
                </span>
                <span className="hidden text-[11px] text-[var(--muted)]/80 sm:inline">
                  · Chọn phím bất kỳ để đẩy lên vùng tập ở trên
                </span>
              </div>
              <input
                type="text"
                value={atlasQuery}
                onChange={(e) => setAtlasQuery(e.target.value)}
                placeholder="Tìm phím (nha linh, tc, idle, monk, ctrl+f...)"
                className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:w-72"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredItems.map(({ meta, primary }) => {
                const active = meta.command === inspectedItem.meta.command;
                const done =
                  practicedKeys.has(meta.command) ||
                  (masteryMap[meta.command]?.correct ?? 0) > 0;
                return (
                  <button
                    key={meta.command}
                    type="button"
                    onClick={() => selectAtlasCommand(meta.command, true)}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                        : "border-[var(--border)] bg-[var(--surface)]/80 hover:border-amber-400/40"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <AoeIcon src={meta.icon} alt={meta.nameVi} size={28} rounded="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-xs font-bold">{meta.shortVi}</span>
                          {done && (
                            <HugeiconsIcon
                              icon={CheckmarkCircle02Icon}
                              size={12}
                              className="shrink-0 text-emerald-500"
                            />
                          )}
                        </div>
                        <div className="truncate text-[10px] text-[var(--muted)]">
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
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* === SUB-MODE 2: ACTIVE GUIDED COMBO ARENA === */}
      {activeTab === "combos" && selectedCombo && (
        <>
          {/* Open Atmospheric Combo Stage (Same layout as ComboPracticeView!) */}
          <ArenaStage
            compact
            tone={
              comboStatus === "completed"
                ? "correct"
                : comboStatus === "wrong"
                  ? "wrong"
                  : comboStatus === "awaiting-double-tap"
                    ? "double-tap"
                    : "idle"
            }
            eyebrow={
              <Chip
                size="sm"
                variant="soft"
                color={
                  selectedCombo.difficulty === "pro"
                    ? "danger"
                    : selectedCombo.difficulty === "intermediate"
                      ? "warning"
                      : "success"
                }
              >
                <Chip.Label>
                  {selectedCombo.difficulty === "pro"
                    ? "Pro"
                    : selectedCombo.difficulty === "intermediate"
                      ? "Trung cấp"
                      : "Cơ bản"}
                </Chip.Label>
              </Chip>
            }
            iconSrc={selectedCombo.heroIcon}
            iconAlt={selectedCombo.titleVi}
            title={selectedCombo.titleVi}
            note={selectedCombo.proTipVi}
            feedback={
              <div className="flex flex-col items-center justify-center gap-1 text-xs">
                {comboStatus === "ready" && activeComboStep && (
                  <span className="text-[var(--muted)]">
                    {isTouch ? "Chạm thử bước " : "Bấm thử bước "}
                    <strong className="text-amber-500">{comboStepIdx + 1}</strong>:{" "}
                    <strong className="text-[var(--foreground)]">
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
                {comboStatus === "wrong" && comboWrongInfo && activeComboStep && (
                  <>
                    <div className="flex flex-wrap items-center justify-center gap-2 font-bold text-rose-500">
                      <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                      <span>
                        Nhầm{" "}
                        <code className="rounded bg-rose-500/15 px-1 font-mono">
                          {comboWrongInfo.label}
                        </code>{" "}
                        → Bước {comboStepIdx + 1}:
                      </span>
                      <KeycapBadge combo={activeComboStep.primary} size="sm" tone="accent" />
                    </div>
                    {comboWrongInfo.missingModifiers &&
                      comboWrongInfo.missingModifiers.length > 0 && (
                        <span className="rounded-full border border-sky-400/50 bg-sky-500/12 px-3 py-0.5 font-bold text-sky-600 dark:text-sky-300">
                          Thiếu {comboWrongInfo.missingModifiers.join(" + ")}!{" "}
                          {isTouch
                            ? `Chạm giữ ${comboWrongInfo.missingModifiers.join(" + ")} trước rồi bấm ${getMainKeyToken(activeComboStep.primary)}`
                            : `Giữ ${comboWrongInfo.missingModifiers.join(" + ")} rồi bấm ${getMainKeyToken(activeComboStep.primary)}`}
                        </span>
                      )}
                    {comboMissCount >= 2 && (
                      <span className="text-[11px] text-amber-500">
                        {isTouch ? (
                          "Chạm phím sáng vàng bên dưới hoặc bấm → để đổi combo."
                        ) : (
                          <>
                            Click phím sáng vàng bên dưới hoặc nhấn{" "}
                            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px]">
                              →
                            </kbd>{" "}
                            để đổi combo.
                          </>
                        )}
                      </span>
                    )}
                  </>
                )}
              </div>
            }
          >
            {/* Interactive Step Chain (Answers always visible while typing) */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              {selectedCombo.steps.map((step, idx) => {
                const isDemo = playingStepIdx === idx;
                const isDone = comboStatus === "completed" || idx < comboStepIdx;
                const isActive =
                  playingStepIdx === null &&
                  comboStatus !== "completed" &&
                  idx === comboStepIdx;

                return (
                  <div key={step.id} className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        className={isDone ? "text-emerald-500" : "text-[var(--muted)]"}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setPlayingStepIdx(idx)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all cursor-pointer sm:px-3 sm:py-2",
                        isDone
                          ? "border-emerald-400/70 bg-emerald-500/15"
                          : isDemo || isActive
                            ? comboStatus === "wrong" && isActive
                              ? "border-rose-400 bg-rose-500/15 ring-2 ring-rose-400/45"
                              : "border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/55 scale-[1.03]"
                            : "border-[var(--border)] bg-[var(--surface)]/75 hover:border-amber-400/50"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold",
                          isDone
                            ? "bg-emerald-500 text-white"
                            : isDemo || isActive
                              ? "bg-amber-400 text-slate-950"
                              : "bg-[var(--surface-tertiary)] text-[var(--muted)]"
                        )}
                      >
                        {isDone ? "✓" : idx + 1}
                      </span>
                      <AoeIcon src={step.icon} alt={step.labelVi} size={26} rounded="sm" />
                      <div>
                        <div className="text-xs font-bold leading-tight">{step.labelVi}</div>
                        <div className="mt-0.5">
                          <KeycapBadge
                            combo={step.primary}
                            size="sm"
                            tone={isDone ? "success" : isDemo || isActive ? "accent" : "muted"}
                          />
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </ArenaStage>

          <ResponsiveKeyboardSurface
            targetCombos={comboHighlightTargets}
            pressedCodes={pressedCodes}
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
          <section className="mt-6 space-y-3 border-t border-[var(--border)]/70 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Tất cả {resolvedCombos.length} Combo Valdemar ({filteredCombos.length})
                </span>
                <span className="hidden text-[11px] text-[var(--muted)]/80 sm:inline">
                  · Chọn bài để đẩy lên vùng tập ở trên
                </span>
              </div>
              <input
                type="text"
                value={comboQuery}
                onChange={(e) => setComboQuery(e.target.value)}
                placeholder="Tìm combo (proxy, delhi, tc, relic, 2tc...)"
                className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:w-64"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredCombos.map((combo) => {
                const selected = combo.id === selectedCombo.id;
                const done =
                  practicedCombos.has(combo.id) ||
                  (masteryMap[`combo:${combo.id}`]?.correct ?? 0) > 0;
                return (
                  <button
                    key={combo.id}
                    type="button"
                    onClick={() => selectLearnCombo(combo.id, true)}
                    className={cn(
                      "flex flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                      selected
                        ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                        : "border-[var(--border)] bg-[var(--surface)]/80 hover:border-amber-400/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={26} rounded="sm" />
                        <span className="truncate text-xs font-bold">{combo.titleVi}</span>
                      </div>
                      {done && (
                        <HugeiconsIcon
                          icon={CheckmarkCircle02Icon}
                          size={13}
                          className="shrink-0 text-emerald-500"
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {combo.steps.map((s, idx) => (
                        <span key={s.id} className="inline-flex items-center gap-0.5">
                          {idx > 0 && <span className="text-[9px] text-[var(--muted)]">→</span>}
                          <KeycapBadge combo={s.primary} size="sm" />
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* === SUB-MODE 3: VALDEMAR IN-GAME SETTINGS CHECKLIST === */}
      {activeTab === "settings" && (
        <div className="space-y-4 pt-1">
          {(["controls", "camera", "game", "ui"] as const).map((section) => {
            const list = VALDEMAR_SETTINGS_GUIDE.filter((s) => s.section === section);
            const title = list[0]?.sectionTitleVi ?? section;
            return (
              <div key={section} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  {title}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                  {list.map((item) => {
                    const checked = preferences.checkedSettingsIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => void toggleSettingChecked(item.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void toggleSettingChecked(item.id);
                          }
                        }}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-3.5 transition-all cursor-pointer",
                          checked
                            ? "border-emerald-500/45 bg-emerald-500/[0.06]"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                        )}
                      >
                        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            isSelected={checked}
                            onChange={() => void toggleSettingChecked(item.id)}
                            aria-label={item.settingNameVi}
                          >
                            <Checkbox.Content>
                              <Checkbox.Control>
                                <Checkbox.Indicator />
                              </Checkbox.Control>
                            </Checkbox.Content>
                          </Checkbox>
                        </div>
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
                            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-300">
                              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} />
                              {item.recommendedValueVi}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted)]">{item.whyVi}</p>
                        </div>
                      </div>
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

export function LearnHubView() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Đang tải...
        </div>
      }
    >
      <LearnHubInner />
    </Suspense>
  );
}
