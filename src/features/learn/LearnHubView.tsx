"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Checkbox, Chip, ProgressBar, Tabs } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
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
  HOTKEY_CATEGORY_GROUPS,
  VALDEMAR_SETTINGS_GUIDE,
  type ResolvedComboLesson,
} from "@/domains/curriculum";
import {
  evaluatePracticeInput,
  isSafeAppNavKey,
  isUiOverlayOrInputActive,
  preventBrowserDefaultForPractice,
  shouldIgnorePracticeKeyEvent,
  snapshotFromKeyboardEvent,
  snapshotFromMouseEvent,
  type DoubleTapState,
  type InputSnapshot,
} from "@/domains/practice";
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { InteractiveKeyboard } from "@/features/keyboard";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

type AtlasFeedback =
  | { kind: "idle" }
  | { kind: "awaiting-double-tap" }
  | { kind: "correct"; matched: NormalizedKeyCombo }
  | { kind: "wrong"; pressedLabel: string; pressedCode: string };

type ComboLearnStatus = "ready" | "awaiting-double-tap" | "wrong" | "completed";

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

  const [activeTab, setActiveTab] = useState<string>(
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
  } | null>(null);
  const [comboMissCount, setComboMissCount] = useState(0);
  const [practicedCombos, setPracticedCombos] = useState<Set<string>>(new Set());

  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());

  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const atlasTimerRef = useRef<number | null>(null);
  const atlasTransitioningRef = useRef(false);
  const comboTimerRef = useRef<number | null>(null);
  const comboTransitioningRef = useRef(false);

  // Sync URL query params when coming from Ctrl+K quick search
  useEffect(() => {
    if (cmdParam) {
      setActiveTab("atlas");
      setSelectedCommandId(cmdParam);
      setAtlasFeedback({ kind: "idle" });
      setAtlasMissCount(0);
    } else if (tabParam === "atlas" || tabParam === "combos" || tabParam === "settings") {
      setActiveTab(tabParam);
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

  const selectAtlasCommand = useCallback((cmdId: string) => {
    if (atlasTimerRef.current) {
      window.clearTimeout(atlasTimerRef.current);
      atlasTimerRef.current = null;
    }
    atlasTransitioningRef.current = false;
    doubleTapRef.current = null;
    setSelectedCommandId(cmdId);
    setAtlasFeedback({ kind: "idle" });
    setAtlasMissCount(0);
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

  const selectLearnCombo = useCallback((comboId: string) => {
    if (comboTimerRef.current) {
      window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    comboTransitioningRef.current = false;
    doubleTapRef.current = null;
    setSelectedComboId(comboId);
    setPlayingStepIdx(null);
    setComboStepIdx(0);
    setComboStatus("ready");
    setComboWrongInfo(null);
    setComboMissCount(0);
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

  // Active typing handler for Tab 1 (Single Keys)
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
        }, 480);
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setAtlasMissCount((c) => c + 1);
        setAtlasFeedback({
          kind: "wrong",
          pressedLabel: result.pressedLabel,
          pressedCode: result.pressedCode,
        });
      }
    },
    [inspectedItem, preferences.soundEnabled, stepAtlasBy]
  );

  // Active typing handler for Tab 2 (Combos)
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

      // Stop demo animation immediately when user starts typing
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
            setComboStepIdx(0);
            setComboStatus("ready");
            doubleTapRef.current = null;
          }, 850);
        } else {
          playPracticeSound("step", preferences.soundEnabled, comboStepIdx);
          setComboStepIdx((i) => i + 1);
          setComboStatus("ready");
        }
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setComboMissCount((c) => c + 1);
        setComboWrongInfo({ label: result.pressedLabel, code: result.pressedCode });
        setComboStatus("wrong");
      }
    },
    [activeComboStep, comboStepIdx, playingStepIdx, preferences.soundEnabled, selectedCombo]
  );

  // Unified conflict-free keyboard & mouse capture for Tab 1 and Tab 2
  useEffect(() => {
    if (activeTab !== "atlas" && activeTab !== "combos") return;

    const expectedCombos =
      activeTab === "atlas"
        ? inspectedItem.combos
        : activeComboStep?.combos ?? [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnorePracticeKeyEvent(e, expectedCombos)) return;

      // Safe non-conflicting navigation (← / →)
      if (isSafeAppNavKey(e, expectedCombos, "ArrowRight")) {
        e.preventDefault();
        if (activeTab === "atlas") stepAtlasBy(1, true);
        else stepComboBy(1, true);
        return;
      }
      if (isSafeAppNavKey(e, expectedCombos, "ArrowLeft")) {
        e.preventDefault();
        if (activeTab === "atlas") stepAtlasBy(-1, true);
        else stepComboBy(-1, true);
        return;
      }

      preventBrowserDefaultForPractice(e, expectedCombos);
      if (e.repeat) return;

      setPressedCodes((prev) => new Set(prev).add(e.code));
      const snap = snapshotFromKeyboardEvent(e);
      if (activeTab === "atlas") handleAtlasInput(snap);
      else handleComboInput(snap);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const onBlur = () => {
      setPressedCodes(new Set());
    };

    const onMouseDown = (e: MouseEvent) => {
      if (isUiOverlayOrInputActive(e.target)) return;
      const snap = snapshotFromMouseEvent(e);
      if (!snap) return;
      e.preventDefault();
      e.stopPropagation();
      if (activeTab === "atlas") handleAtlasInput(snap);
      else handleComboInput(snap);
    };

    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) e.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("mousedown", onMouseDown, { capture: true });
    window.addEventListener("auxclick", onAuxClick, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("mousedown", onMouseDown, { capture: true });
      window.removeEventListener("auxclick", onAuxClick, { capture: true });
    };
  }, [
    activeComboStep,
    activeTab,
    handleAtlasInput,
    handleComboInput,
    inspectedItem.combos,
    stepAtlasBy,
    stepComboBy,
  ]);

  // Step-by-step animated playback for Combo Playbook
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

  const checkedCount = preferences.checkedSettingsIds.length;
  const totalSettings = VALDEMAR_SETTINGS_GUIDE.length;
  const settingsProgress = Math.round((checkedCount / totalSettings) * 100);

  // Clicking a virtual key in Tab 1: if it's the current target -> type it! Otherwise switch to inspect that key.
  const handleAtlasKeyClick = (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => {
    const isCurrentTarget = inspectedItem.combos.some(
      (c) => c.code === code && Boolean(c.isMouse) === Boolean(isMouse)
    );
    if (isCurrentTarget && inspectedItem.primary) {
      handleAtlasInput({
        code,
        isMouse: Boolean(isMouse),
        mouseButton,
        ctrl: inspectedItem.primary.ctrl,
        shift: inspectedItem.primary.shift,
        alt: inspectedItem.primary.alt,
        timestamp: Date.now(),
      });
      return;
    }

    const match = learnItems.find((item) =>
      item.combos.some(
        (c) => c.code === code && Boolean(c.isMouse) === Boolean(isMouse)
      )
    );
    if (match) {
      selectAtlasCommand(match.meta.command);
    }
  };

  // Clicking a virtual key in Tab 2: type directly into current combo step!
  const handleComboKeyClick = (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => {
    if (!activeComboStep?.primary) return;
    const matchTargetMod = activeComboStep.primary.code === code;
    handleComboInput({
      code,
      isMouse: Boolean(isMouse),
      mouseButton,
      ctrl: matchTargetMod ? activeComboStep.primary.ctrl : false,
      shift: matchTargetMod ? activeComboStep.primary.shift : false,
      alt: matchTargetMod ? activeComboStep.primary.alt : false,
      timestamp: Date.now(),
    });
  };

  return (
    <div className="space-y-4">
      <Tabs
        selectedKey={activeTab}
        onSelectionChange={(k) => {
          setActiveTab(String(k));
          setPlayingStepIdx(null);
          doubleTapRef.current = null;
        }}
        variant="primary"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs.ListContainer>
            <Tabs.List aria-label="Các phần học" className="w-full sm:w-auto">
              <Tabs.Tab id="atlas" className="gap-1.5 font-semibold">
                <HugeiconsIcon icon={KeyboardIcon} size={15} strokeWidth={2} />
                <span>Học phím đơn ({practicedKeyCount}/{learnItems.length})</span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="combos" className="gap-1.5 font-semibold">
                <HugeiconsIcon icon={FlashIcon} size={15} strokeWidth={2} />
                <span>Học Combo ({resolvedCombos.length})</span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="settings" className="gap-1.5 font-semibold">
                <HugeiconsIcon icon={Settings02Icon} size={15} strokeWidth={2} />
                <span>
                  Cài đặt game ({checkedCount}/{totalSettings})
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </div>

        {/* === TAB 1: ACTIVE GUIDED SINGLE-KEY LEARNING === */}
        <Tabs.Panel id="atlas" className="mt-4 space-y-4">
          {/* Guided Learning Stage (Shows Answer + Lets User Type Until Correct!) */}
          <Card
            variant="default"
            className={cn(
              "border transition-colors bg-[var(--surface)]",
              atlasFeedback.kind === "correct"
                ? "border-emerald-400/70"
                : atlasFeedback.kind === "wrong"
                  ? "border-rose-400/70"
                  : "border-amber-400/35"
            )}
          >
            <Card.Content className="space-y-3 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <AoeIcon
                    src={inspectedItem.meta.icon}
                    alt={inspectedItem.meta.nameVi}
                    size={48}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h2 className="text-base font-extrabold sm:text-lg">
                        {inspectedItem.meta.nameVi}
                      </h2>
                      <span className="text-xs text-[var(--muted)]">
                        {inspectedItem.meta.nameEn}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
                      {inspectedItem.meta.valdemarNoteVi}
                    </p>
                  </div>
                </div>

                {/* Always-visible Answer + Prev/Next Nav */}
                <div className="flex shrink-0 items-center gap-2">
                  <KeycapBadge
                    combo={inspectedItem.primary}
                    size="lg"
                    tone={atlasFeedback.kind === "correct" ? "success" : "accent"}
                  />
                  <div className="flex items-center gap-1">
                    <AppTooltip content="Phím trước (←)">
                      <button
                        type="button"
                        onClick={() => stepAtlasBy(-1, true)}
                        aria-label="Phím trước"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} />
                      </button>
                    </AppTooltip>
                    <AppTooltip content="Bỏ qua sang phím tiếp theo (→)">
                      <button
                        type="button"
                        onClick={() => stepAtlasBy(1, true)}
                        aria-label="Bỏ qua sang phím tiếp theo"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                      </button>
                    </AppTooltip>
                  </div>
                </div>
              </div>

              {/* Live Muscle-Memory Typing Prompt / Feedback */}
              <div className="flex min-h-[26px] flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-2.5 text-xs">
                {atlasFeedback.kind === "idle" && (
                  <span className="text-[var(--muted)]">
                    {inspectedItem.primary?.browserConflict === "close-tab" ||
                    inspectedItem.primary?.browserConflict === "switch-tab"
                      ? "Phím trùng phím tắt trình duyệt — click trực tiếp phím sáng vàng bên dưới để tập an toàn"
                      : inspectedItem.primary?.doubleTap
                        ? "Bấm đúp 2 lần phím sáng vàng để ghi nhớ cơ bắp"
                        : inspectedItem.primary?.isMouse
                          ? "Bấm nút hông chuột hoặc click M4 / M5 bên dưới để ghi nhớ"
                          : "Bấm phím theo đáp án trên bàn phím để ghi nhớ cơ bắp"}
                  </span>
                )}
                {atlasFeedback.kind === "awaiting-double-tap" && (
                  <span className="font-bold text-sky-400">
                    Bấm đúp (1/2) — thêm 1 lần nữa!
                  </span>
                )}
                {atlasFeedback.kind === "correct" && (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} />
                    Chính xác! Đang chuyển sang phím tiếp theo...
                  </span>
                )}
                {atlasFeedback.kind === "wrong" && (
                  <div className="flex flex-wrap items-center gap-2 text-rose-500">
                    <span className="inline-flex items-center gap-1 font-bold">
                      <HugeiconsIcon icon={CancelCircleIcon} size={15} />
                      Nhầm{" "}
                      <code className="rounded bg-rose-500/15 px-1 font-mono">
                        {atlasFeedback.pressedLabel}
                      </code>{" "}
                      — thử bấm lại đúng phím sáng vàng!
                    </span>
                    {atlasMissCount >= 2 && (
                      <span className="text-[var(--muted)]">
                        (Click phím sáng vàng hoặc bấm <kbd className="font-mono font-bold">→</kbd> để bỏ qua)
                      </span>
                    )}
                  </div>
                )}

                <span className="hidden font-mono text-[11px] text-[var(--muted)] sm:inline">
                  ← Trước · → Bỏ qua
                </span>
              </div>
            </Card.Content>
          </Card>

          <InteractiveKeyboard
            targetCombos={inspectedItem.primary ? [inspectedItem.primary] : []}
            pressedCodes={pressedCodes}
            correctCodes={atlasCorrectCodes}
            wrongCodes={atlasWrongCodes}
            showZoneColors
            showValdemarHints
            onKeyClick={handleAtlasKeyClick}
            compact
          />

          {/* Compact Filter Bar: PillSelect + Fuzzy Search */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <PillSelect
                ariaLabel="Lọc theo nhóm phím"
                value={selectedCategory}
                options={categoryOptions}
                onChange={(id) => setSelectedCategory(id as TacticalCategoryId | "all")}
              />
              <input
                type="text"
                value={atlasQuery}
                onChange={(e) => setAtlasQuery(e.target.value)}
                placeholder="Tìm phím (nha linh, tc, idle, monk, ctrl+f...)"
                className="h-8 w-64 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:w-72"
              />
            </div>

            <Link href="/">
              <Button size="sm" variant="primary" className="font-semibold">
                Vào luyện phản xạ
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} />
              </Button>
            </Link>
          </div>

          {/* Compact Command Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map(({ meta, primary }) => {
              const active = meta.command === inspectedItem.meta.command;
              const done =
                practicedKeys.has(meta.command) ||
                (masteryMap[meta.command]?.correct ?? 0) > 0;
              return (
                <button
                  key={meta.command}
                  type="button"
                  onClick={() => selectAtlasCommand(meta.command)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer",
                    active
                      ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AoeIcon src={meta.icon} alt={meta.nameVi} size={34} rounded="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold">{meta.shortVi}</span>
                        {done && (
                          <HugeiconsIcon
                            icon={CheckmarkCircle02Icon}
                            size={13}
                            className="shrink-0 text-emerald-500"
                          />
                        )}
                      </div>
                      <div className="truncate text-[11px] text-[var(--muted)]">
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
        </Tabs.Panel>

        {/* === TAB 2: ACTIVE GUIDED COMBO LEARNING === */}
        <Tabs.Panel id="combos" className="mt-4 space-y-4">
          {selectedCombo && (
            <>
              <Card
                variant="default"
                className={cn(
                  "border transition-colors bg-[var(--surface)]",
                  comboStatus === "completed"
                    ? "border-emerald-400/70"
                    : comboStatus === "wrong"
                      ? "border-rose-400/70"
                      : "border-amber-400/35"
                )}
              >
                <Card.Content className="space-y-3 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <AoeIcon
                        src={selectedCombo.heroIcon}
                        alt={selectedCombo.titleVi}
                        size={44}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-extrabold sm:text-lg">
                            {selectedCombo.titleVi}
                          </h2>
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
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          {selectedCombo.proTipVi}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <AppTooltip content="Xem minh họa tự động từng bước">
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => setPlayingStepIdx(0)}
                          className="font-semibold"
                        >
                          <HugeiconsIcon icon={PlayIcon} size={14} strokeWidth={2} />
                          Minh họa
                        </Button>
                      </AppTooltip>
                      <AppTooltip content="Combo trước (←)">
                        <button
                          type="button"
                          onClick={() => stepComboBy(-1, true)}
                          aria-label="Combo trước"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                        >
                          <HugeiconsIcon icon={ArrowLeft01Icon} size={15} />
                        </button>
                      </AppTooltip>
                      <AppTooltip content="Combo tiếp theo (→)">
                        <button
                          type="button"
                          onClick={() => stepComboBy(1, true)}
                          aria-label="Combo tiếp theo"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                        >
                          <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                        </button>
                      </AppTooltip>
                      <Link href={`/combo?id=${selectedCombo.id}`}>
                        <Button size="sm" variant="primary" className="font-semibold">
                          Luyện tốc độ
                          <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} />
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Interactive Visual Sequence Strip (Type step-by-step with answers shown!) */}
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-2.5">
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
                              "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all cursor-pointer",
                              isDone
                                ? "border-emerald-400/75 bg-emerald-500/15"
                                : isDemo || isActive
                                  ? comboStatus === "wrong" && isActive
                                    ? "border-rose-400 bg-rose-500/15 ring-1 ring-rose-400"
                                    : "border-amber-400 bg-amber-500/20 ring-1 ring-amber-400 scale-[1.02]"
                                  : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/50"
                            )}
                          >
                            <span
                              className={cn(
                                "font-mono text-[11px] font-bold",
                                isDone ? "text-emerald-500" : "text-amber-500"
                              )}
                            >
                              {isDone ? "✓" : `${idx + 1}.`}
                            </span>
                            <AoeIcon src={step.icon} alt={step.labelVi} size={22} rounded="sm" />
                            <span className="text-xs font-semibold">{step.labelVi}</span>
                            <KeycapBadge
                              combo={step.primary}
                              size="sm"
                              tone={
                                isDone
                                  ? "success"
                                  : isDemo || isActive
                                    ? "accent"
                                    : "default"
                              }
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Live Guided Typing Feedback for Combo */}
                  <div className="flex min-h-[22px] flex-wrap items-center justify-between gap-2 text-xs">
                    {comboStatus === "ready" && activeComboStep && (
                      <span className="text-[var(--muted)]">
                        Bấm thử bước{" "}
                        <strong className="text-amber-500">{comboStepIdx + 1}</strong>:{" "}
                        <strong className="text-[var(--foreground)]">
                          {activeComboStep.actionContextVi}
                        </strong>
                      </span>
                    )}
                    {comboStatus === "awaiting-double-tap" && (
                      <span className="font-bold text-sky-400">
                        Bấm đúp (1/2) — thêm 1 lần nữa!
                      </span>
                    )}
                    {comboStatus === "completed" && (
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
                        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} />
                        Chuẩn combo! Bấm lại để đóng đinh cơ bắp hoặc → sang combo kế.
                      </span>
                    )}
                    {comboStatus === "wrong" && comboWrongInfo && activeComboStep && (
                      <div className="flex flex-wrap items-center gap-2 text-rose-500">
                        <span className="inline-flex items-center gap-1 font-bold">
                          <HugeiconsIcon icon={CancelCircleIcon} size={15} />
                          Nhầm{" "}
                          <code className="rounded bg-rose-500/15 px-1 font-mono">
                            {comboWrongInfo.label}
                          </code>{" "}
                          — thử bấm lại bước {comboStepIdx + 1}:
                        </span>
                        <KeycapBadge combo={activeComboStep.primary} size="sm" tone="accent" />
                        {comboMissCount >= 2 && (
                          <span className="text-[var(--muted)]">
                            (Click phím sáng vàng hoặc bấm → để đổi combo)
                          </span>
                        )}
                      </div>
                    )}
                    <span className="hidden font-mono text-[11px] text-[var(--muted)] sm:inline">
                      ← Trước · → Combo kế
                    </span>
                  </div>
                </Card.Content>
              </Card>

              <InteractiveKeyboard
                targetCombos={comboHighlightTargets}
                pressedCodes={pressedCodes}
                correctCodes={comboCorrectCodes}
                wrongCodes={comboWrongCodes}
                stepBadges={comboStepBadges}
                showZoneColors
                showValdemarHints
                onKeyClick={handleComboKeyClick}
                compact
              />
            </>
          )}

          <input
            type="text"
            value={comboQuery}
            onChange={(e) => setComboQuery(e.target.value)}
            placeholder="Tìm combo (proxy, delhi, tc, relic, 2tc, nha linh, kỵ binh...)"
            className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:max-w-sm"
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCombos.map((combo) => {
              const selected = combo.id === selectedCombo?.id;
              const done =
                practicedCombos.has(combo.id) ||
                (masteryMap[`combo:${combo.id}`]?.correct ?? 0) > 0;
              return (
                <button
                  key={combo.id}
                  type="button"
                  onClick={() => selectLearnCombo(combo.id)}
                  className={cn(
                    "flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    selected
                      ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={34} rounded="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold">{combo.titleVi}</span>
                        {done && (
                          <HugeiconsIcon
                            icon={CheckmarkCircle02Icon}
                            size={13}
                            className="shrink-0 text-emerald-500"
                          />
                        )}
                      </div>
                      <div className="truncate text-[11px] text-[var(--muted)]">
                        {combo.steps.length} bước · Video {combo.timestampRef}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {combo.steps.map((s, idx) => (
                      <span key={s.id} className="inline-flex items-center gap-0.5">
                        {idx > 0 && <span className="text-[10px] text-[var(--muted)]">→</span>}
                        <KeycapBadge combo={s.primary} size="sm" />
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </Tabs.Panel>

        {/* === TAB 3: VALDEMAR IN-GAME SETTINGS CHECKLIST === */}
        <Tabs.Panel id="settings" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Tiến độ chỉnh cài đặt trong game AOE4</span>
                <span className="font-mono text-amber-500">
                  {checkedCount}/{totalSettings} ({settingsProgress}%)
                </span>
              </div>
              <ProgressBar
                aria-label="Tiến độ cài đặt game"
                value={settingsProgress}
                color={settingsProgress === 100 ? "success" : "accent"}
                size="sm"
                className="mt-1.5"
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
            </div>
          </div>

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
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-300">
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
        </Tabs.Panel>
      </Tabs>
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
