"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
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
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FlashIcon,
  KeyboardIcon,
  PlayIcon,
  Settings02Icon,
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
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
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
  const { activeProfile, resolvedCombos, excludedSet } = useProfile();
  const { preferences, toggleSettingChecked } = usePreferences();
  const masteryMap = useMastery();

  const device = useDeviceProfile();
  const isTouch = device.inputModality === "touch";

  const [activeTab, setActiveTab] = useState<LearnSubMode>(initialTab);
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

  // Active muscle-memory state for Tab 1 (Single Keys)
  const [atlasFeedback, setAtlasFeedback] =
    useState<AtlasFeedback>(IDLE_ATLAS_FEEDBACK);
  const [atlasMissCount, setAtlasMissCount] = useState(0);
  const [practicedKeys, setPracticedKeys] = useState<Set<string>>(
    () => new Set()
  );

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
    setPlayingStepIdx(null);
    clearStickyRef.current();
  }, [clearTimersAndRefs]);

  // Cancel any in-flight timers if activeProfile changes or component unmounts
  useEffect(() => {
    return () => {
      clearTimersAndRefs();
    };
  }, [activeProfile, clearTimersAndRefs]);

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
    return opts;
  }, [learnItems]);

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
      selectedCategory === "all"
        ? learnItems
        : learnItems.filter((item) => item.meta.category === selectedCategory);
    return filterAndSortFuzzy(byCat, atlasQuery, (item) =>
      getCommandSearchFields(item.meta, item.primary?.displayLabel)
    );
  }, [learnItems, selectedCategory, atlasQuery]);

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

  const activeAtlasFeedback = useMemo<AtlasFeedback>(() => {
    if (atlasFeedback.kind === "idle") return IDLE_ATLAS_FEEDBACK;
    if (atlasFeedback.commandId !== inspectedItem.meta.command) {
      return IDLE_ATLAS_FEEDBACK;
    }
    return atlasFeedback;
  }, [atlasFeedback, inspectedItem.meta.command]);

  const selectedCombo: ResolvedComboLesson | undefined = useMemo(
    () =>
      resolvedCombos.find((c) => c.id === selectedComboId) ?? resolvedCombos[0],
    [resolvedCombos, selectedComboId]
  );

  const safeComboStepIdx =
    selectedCombo && comboStepIdx < selectedCombo.steps.length
      ? comboStepIdx
      : 0;
  const activeComboStep = selectedCombo?.steps[safeComboStepIdx];

  const selectAtlasCommand = useCallback(
    (cmdId: string, scrollTop = false) => {
      cancelTransitions();
      setSelectedCommandId(cmdId);
      setAtlasFeedback(IDLE_ATLAS_FEEDBACK);
      setAtlasMissCount(0);
      if (scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [cancelTransitions]
  );

  const handleCategoryChange = useCallback(
    (nextCat: TacticalCategoryId | "all") => {
      cancelTransitions();
      setSelectedCategory(nextCat);
      setAtlasFeedback(IDLE_ATLAS_FEEDBACK);
      setAtlasMissCount(0);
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
    [cancelTransitions, inspectedItem.meta.command, learnItems]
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
      setComboStepIdx(0);
      setComboStatus("ready");
      setComboWrongInfo(null);
      setComboMissCount(0);
      if (scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [cancelTransitions]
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
      cancelTransitions();
      setComboStepIdx(0);
      setComboStatus("ready");
      setComboWrongInfo(null);
      setComboMissCount(0);
      setPlayingStepIdx(fromStep);
    },
    [cancelTransitions]
  );

  // Active typing handler for Single Keys
  const handleAtlasInput = useCallback(
    (snapshot: InputSnapshot) => {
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
        setAtlasFeedback({ kind: "awaiting-double-tap", commandId: cmdId });
        doubleTapResetRef.current = window.setTimeout(() => {
          doubleTapResetRef.current = null;
          doubleTapRef.current = null;
          setAtlasFeedback((prev) =>
            prev.kind === "awaiting-double-tap" && prev.commandId === cmdId
              ? IDLE_ATLAS_FEEDBACK
              : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      if (result.status === "correct") {
        playPracticeSound("correct", soundEnabledRef.current);
        setAtlasFeedback({
          kind: "correct",
          commandId: cmdId,
          matched: result.matchedCombo,
        });
        setAtlasMissCount(0);
        setPracticedKeys((prev) => new Set(prev).add(cmdId));
        atlasTransitioningRef.current = true;
        atlasTimerRef.current = window.setTimeout(() => {
          atlasTimerRef.current = null;
          atlasTransitioningRef.current = false;
          stepAtlasBy(1, false);
        }, 460);
      } else {
        playPracticeSound("wrong", soundEnabledRef.current);
        setAtlasMissCount((c) => c + 1);
        setAtlasFeedback({
          kind: "wrong",
          commandId: cmdId,
          pressedLabel: result.pressedLabel,
          pressedCode: result.pressedCode,
          missingModifiers: result.missingModifiers,
        });
      }
    },
    [inspectedItem, stepAtlasBy]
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
        setPlayingStepIdx(null);
      }

      if (doubleTapResetRef.current !== null) {
        window.clearTimeout(doubleTapResetRef.current);
        doubleTapResetRef.current = null;
      }

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", soundEnabledRef.current);
        setComboStatus("awaiting-double-tap");
        doubleTapResetRef.current = window.setTimeout(() => {
          doubleTapResetRef.current = null;
          doubleTapRef.current = null;
          setComboStatus((prev) =>
            prev === "awaiting-double-tap" ? "ready" : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      if (result.status === "correct") {
        setComboWrongInfo(null);
        setComboMissCount(0);
        const isLast = safeComboStepIdx >= selectedCombo.steps.length - 1;
        if (isLast) {
          playPracticeSound("combo-complete", soundEnabledRef.current);
          setComboStatus("completed");
          setPracticedCombos((prev) => new Set(prev).add(selectedCombo.id));
          comboTransitioningRef.current = true;
          comboTimerRef.current = window.setTimeout(() => {
            comboTimerRef.current = null;
            comboTransitioningRef.current = false;
            clearStickyRef.current();
            setComboStepIdx(0);
            setComboStatus("ready");
            doubleTapRef.current = null;
          }, 850);
        } else {
          playPracticeSound("step", soundEnabledRef.current, safeComboStepIdx);
          clearStickyRef.current();
          setComboStepIdx(safeComboStepIdx + 1);
          setComboStatus("ready");
        }
      } else {
        playPracticeSound("wrong", soundEnabledRef.current);
        setComboMissCount((c) => c + 1);
        setComboWrongInfo({
          label: result.pressedLabel,
          code: result.pressedCode,
          missingModifiers: result.missingModifiers,
        });
        setComboStatus("wrong");
      }
    },
    [activeComboStep, playingStepIdx, safeComboStepIdx, selectedCombo]
  );

  const expectedCombos = useMemo(() => {
    if (activeTab === "atlas") return inspectedItem.combos;
    if (activeTab === "combos" && !selectedCombo?.hasUnboundStep) {
      return activeComboStep?.combos ?? [];
    }
    return [];
  }, [
    activeComboStep,
    activeTab,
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

  const { stickyModifiers, clearStickyModifiers, handleVirtualKeyClick } =
    usePracticeInput({
      enabled: activeTab === "atlas" || activeTab === "combos",
      expectedCombos,
      onInput: handleActiveInput,
      onArrowRight: handleNavRight,
      onArrowLeft: handleNavLeft,
    });

  useLayoutEffect(() => {
    clearStickyRef.current = clearStickyModifiers;
  }, [clearStickyModifiers]);

  // Step-by-step animated playback for Combos (strictly scoped to activeTab === "combos")
  useEffect(() => {
    if (activeTab !== "combos" || playingStepIdx === null || !selectedCombo) {
      return;
    }
    if (playingStepIdx >= selectedCombo.steps.length) {
      const resetTimer = window.setTimeout(() => setPlayingStepIdx(null), 650);
      return () => window.clearTimeout(resetTimer);
    }
    playPracticeSound("step", soundEnabledRef.current, playingStepIdx);
    const timer = window.setTimeout(() => {
      setPlayingStepIdx((prev) => (prev === null ? null : prev + 1));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [activeTab, playingStepIdx, selectedCombo]);

  // Memoized keyboard highlight props — pass EMPTY_COMBOS during "correct"/"completed" flash
  const atlasTargetCombos = useMemo(
    () =>
      !inspectedItem.primary || activeAtlasFeedback.kind === "correct"
        ? EMPTY_COMBOS
        : [inspectedItem.primary],
    [activeAtlasFeedback.kind, inspectedItem.primary]
  );

  const atlasCorrectCodes = useMemo(
    () =>
      activeAtlasFeedback.kind === "correct"
        ? expandComboCodes(activeAtlasFeedback.matched)
        : EMPTY_STRING_SET,
    [activeAtlasFeedback]
  );

  const atlasWrongCodes = useMemo(
    () =>
      activeAtlasFeedback.kind === "wrong"
        ? new Set([activeAtlasFeedback.pressedCode])
        : EMPTY_STRING_SET,
    [activeAtlasFeedback]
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
      ? inspectedItem.primary?.browserConflict
      : activeTab === "combos" && !selectedCombo?.hasUnboundStep
        ? activeComboStep?.primary?.browserConflict
        : undefined;

  const handleAtlasKeyClick = useCallback(
    (code: string, isMouse?: boolean, mouseButton?: number) => {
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
      device.inputModality,
      handleVirtualKeyClick,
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
      setAtlasFeedback(IDLE_ATLAS_FEEDBACK);
      setComboStatus((prev) => (prev === "completed" ? "ready" : prev));
    },
    [cancelTransitions]
  );

  const difficultyMeta = selectedCombo
    ? DIFFICULTY_CHIP_META[selectedCombo.difficulty]
    : null;

  return (
    <div className="space-y-2.5 sm:space-y-4">
      {/* === UNIFIED 1-ROW HUD TOOLBAR (Reusing SSOT ArenaControlsBar!) === */}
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
              <PillSelect
                ariaLabel="Lọc theo nhóm phím"
                value={selectedCategory}
                options={categoryOptions}
                onChange={(id) =>
                  handleCategoryChange(id as TacticalCategoryId | "all")
                }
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
                  className="max-w-[210px] sm:max-w-[230px]"
                />
                <AppTooltip content="Xem minh họa tự động từng bước">
                  <button
                    type="button"
                    onClick={() => startDemoPlayback(0)}
                    className="touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background/75 px-2.5 text-xs font-semibold leading-none text-foreground transition-colors hover:border-amber-400/60 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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
                    <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-border bg-background/50 px-2.5 text-xs font-semibold text-muted">
                      Thiếu phím .rkp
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
              <span className="shrink-0 whitespace-nowrap pr-1 font-mono text-xs font-bold text-amber-500">
                {checkedCount}/{totalSettings} ({settingsProgress}%)
              </span>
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

      {/* === SUB-MODE 1: ACTIVE GUIDED SINGLE-KEY ARENA === */}
      {activeTab === "atlas" && (
        <>
          <ArenaStage
            tone={
              activeAtlasFeedback.kind === "correct"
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
                  activeAtlasFeedback.kind === "correct" ? "success" : "accent"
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

          {/* Responsive Keyboard / Tactical Touch Pad anchored directly to the Arena */}
          <ResponsiveKeyboardSurface
            targetCombos={atlasTargetCombos}
            correctCodes={atlasCorrectCodes}
            wrongCodes={atlasWrongCodes}
            latchedModifiers={stickyModifiers}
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
              onStepClick={startDemoPlayback}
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
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Tất cả {resolvedCombos.length} Combo Valdemar (
                  {filteredCombos.length})
                </span>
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

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredCombos.map((combo) => {
                const selected = combo.id === selectedCombo.id;
                const done =
                  practicedCombos.has(combo.id) ||
                  (masteryMap[`combo:${combo.id}`]?.correct ?? 0) > 0;
                const stepChainText = combo.steps
                  .map((s) => s.primary?.shortLabel ?? "?")
                  .join(" → ");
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
                            Một số phím trong combo này chưa được gán trong hồ sơ .rkp hiện tại.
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
                            Thiếu phím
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
