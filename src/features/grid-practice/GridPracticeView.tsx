"use client";

import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
} from "@hugeicons/core-free-icons";
import {
  CIVILIZATIONS,
  GRID_CONTEXTS,
  resolveGridForCiv,
  type GridContextType,
  type GridSlotItem,
} from "@/domains/aoe4";
import {
  DOUBLE_TAP_WINDOW_MS,
  evaluatePracticeInput,
  pickNextAdaptiveItem,
  type DoubleTapState,
  type InputSnapshot,
} from "@/domains/practice";
import {
  createComboFromSpec,
  resolveCommandCombos,
  type NormalizedKeyCombo,
  type ParsedRkpProfile,
} from "@/domains/rkp";
import {
  useMasteryActions,
  usePreferences,
  useProfile,
} from "@/features/app-shell/AppProvider";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import {
  buildStepBadges,
  CommandCardGrid,
  EMPTY_BADGES,
  EMPTY_COMBOS,
  EMPTY_STRING_SET,
  expandComboCodes,
  ResponsiveKeyboardSurface,
} from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import {
  ArenaStage,
  type ArenaStageTone,
} from "@/features/practice-shared/ArenaStage";
import { MissingModifierHint } from "@/features/practice-shared/MissingModifierHint";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { ViewSuspense } from "@/shared/ui/ViewSuspense";
import { cn } from "@/shared/utils/cn";

interface GridDrillStep {
  labelVi: string;
  combos: NormalizedKeyCombo[];
  primary: NormalizedKeyCombo;
}

interface GridDrillTarget {
  id: string;
  slot: GridSlotItem;
  contextId: GridContextType;
  contextNameVi: string;
  steps: GridDrillStep[];
}

interface PrefixButtonItem {
  id: GridContextType;
  label: string;
  combos: NormalizedKeyCombo[];
  primary: NormalizedKeyCombo;
}

interface GridWrongInfo {
  label: string;
  code: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
}

type GridDrillStatus = "idle" | "awaiting-double-tap" | "correct" | "wrong";

interface GridDrillState {
  poolKey: string;
  target: GridDrillTarget | null;
  stepIdx: number;
  status: GridDrillStatus;
  wrongInfo: GridWrongInfo | null;
  missCount: number;
}

const BUILD_AGE_PREFIX_BUTTONS: PrefixButtonItem[] = [
  {
    id: "build-age-1",
    label: "Đời I",
    combos: [createComboFromSpec("Q")],
    primary: createComboFromSpec("Q"),
  },
  {
    id: "build-age-2",
    label: "Đời II",
    combos: [createComboFromSpec("W")],
    primary: createComboFromSpec("W"),
  },
  {
    id: "build-age-3",
    label: "Đời III",
    combos: [createComboFromSpec("E")],
    primary: createComboFromSpec("E"),
  },
  {
    id: "build-age-4",
    label: "Đời IV",
    combos: [createComboFromSpec("R")],
    primary: createComboFromSpec("R"),
  },
];

function resolveTriggerCombos(
  profile: ParsedRkpProfile,
  triggerCommand: string,
  fallback?: string
): NormalizedKeyCombo[] {
  const fromRkp = resolveCommandCombos(profile, triggerCommand);
  if (fromRkp.length > 0) return fromRkp;
  // Respect explicit unbinds in the active profile without falling back to Valdy defaults
  if (
    profile.commandMap[triggerCommand] ||
    profile.gridCommandMap[triggerCommand]
  ) {
    return [];
  }
  return fallback ? [createComboFromSpec(fallback)] : [];
}

function resolveSlotCombos(
  profile: ParsedRkpProfile,
  slot: GridSlotItem
): NormalizedKeyCombo[] {
  if (profile.fullyRemappable && slot.rkpCommand) {
    const custom = resolveCommandCombos(profile, slot.rkpCommand);
    if (custom.length > 0) return custom;
  }
  return [createComboFromSpec(slot.defaultKey)];
}

function createInitialDrillState(
  poolKey: string,
  target: GridDrillTarget | null
): GridDrillState {
  return {
    poolKey,
    target,
    stepIdx: 0,
    status: "idle",
    wrongInfo: null,
    missCount: 0,
  };
}

function GridPracticeInner() {
  const searchParams = useSearchParams();
  const civParam = searchParams.get("civ");
  const validCivParam =
    civParam && CIVILIZATIONS.some((c) => c.code === civParam)
      ? civParam
      : null;

  const device = useDeviceProfile();
  const { activeProfile } = useProfile();
  const { preferences, setHintLevel, updatePreferences } = usePreferences();
  const { recordAttempt, getMasterySnapshot } = useMasteryActions();

  // Derive active civ cleanly: user manual override (scoped to current URL param) -> URL param -> hydrated IDB preference -> "standard"
  const [civSelection, setCivSelection] = useState<{
    forParam: string | null;
    override: string | null;
  }>({ forParam: validCivParam, override: null });

  const selectedCivCode =
    (civSelection.forParam === validCivParam ? civSelection.override : null) ??
    validCivParam ??
    (CIVILIZATIONS.some((c) => c.code === preferences.selectedCiv)
      ? preferences.selectedCiv
      : "standard");

  const [selectedContext, setSelectedContext] = useState<
    GridContextType | "all-build"
  >("all-build");
  const [requirePrefix, setRequirePrefix] = useState<boolean>(true);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState({ ok: 0, total: 0 });

  const civOptions = useMemo<PillSelectOption[]>(
    () =>
      CIVILIZATIONS.map((c) => ({
        id: c.code,
        label: c.nameVi,
        subLabel: c.nameEn,
        icon: c.flag,
        searchTerms: [c.code, c.nameEn],
      })),
    []
  );

  const contextOptions = useMemo<PillSelectOption[]>(
    () => [
      {
        id: "all-build",
        label: "Xây dựng Đời I–IV",
        icon: "/assets/aoe4/buildings/house.png",
        searchTerms: ["build", "age", "xay nha"],
      },
      ...GRID_CONTEXTS.map((ctx) => ({
        id: ctx.id,
        label: ctx.nameVi,
        subLabel: ctx.nameEn,
        icon: ctx.icon,
      })),
    ],
    []
  );

  const buildingPrefixButtons = useMemo<PrefixButtonItem[]>(() => {
    const list: PrefixButtonItem[] = [];
    for (const ctx of GRID_CONTEXTS) {
      if (!ctx.triggerCommand) continue;
      const combos = resolveTriggerCombos(
        activeProfile,
        ctx.triggerCommand,
        ctx.triggerKeyFallback
      );
      if (combos.length === 0) continue;
      const shortName = ctx.nameVi
        .replace(/\s*\([^)]*\)/g, "")
        .replace(/^Nâng cấp\s+/i, "")
        .replace(/^Xưởng vũ khí công thành$/i, "Xưởng CT")
        .trim();
      list.push({ id: ctx.id, label: shortName, combos, primary: combos[0] });
    }
    return list;
  }, [activeProfile]);

  const pool = useMemo<GridDrillTarget[]>(() => {
    const contextIds: GridContextType[] =
      selectedContext === "all-build"
        ? ["build-age-1", "build-age-2", "build-age-3", "build-age-4"]
        : [selectedContext];

    const targets: GridDrillTarget[] = [];
    for (const ctxId of contextIds) {
      const ctxMeta = GRID_CONTEXTS.find((c) => c.id === ctxId);
      if (!ctxMeta) continue;
      const slots = resolveGridForCiv(selectedCivCode, ctxId);

      let prefixStep: GridDrillStep | null = null;
      if (requirePrefix) {
        if (ctxMeta.ageMenuKey) {
          const combo = createComboFromSpec(ctxMeta.ageMenuKey);
          prefixStep = {
            labelVi: ctxMeta.nameVi.split("—")[1]?.trim() ?? ctxMeta.nameVi,
            combos: [combo],
            primary: combo,
          };
        } else if (ctxMeta.triggerCommand) {
          const triggerCombos = resolveTriggerCombos(
            activeProfile,
            ctxMeta.triggerCommand,
            ctxMeta.triggerKeyFallback
          );
          if (triggerCombos.length > 0) {
            prefixStep = {
              labelVi: ctxMeta.nameVi,
              combos: triggerCombos,
              primary: triggerCombos[0],
            };
          }
        }
      }

      for (const slot of slots) {
        const slotCombos = resolveSlotCombos(activeProfile, slot);
        const slotStep: GridDrillStep = {
          labelVi: slot.nameVi,
          combos: slotCombos,
          primary: slotCombos[0],
        };
        const steps = prefixStep ? [prefixStep, slotStep] : [slotStep];

        targets.push({
          id: `grid:${selectedCivCode}:${ctxId}:${slot.id}`,
          slot,
          contextId: ctxId,
          contextNameVi: ctxMeta.nameVi,
          steps,
        });
      }
    }
    return targets;
  }, [activeProfile, requirePrefix, selectedCivCode, selectedContext]);

  // Unique key capturing civ, context, prefix mode, AND active profile version
  const poolKey = `${selectedCivCode}|${selectedContext}|${requirePrefix ? "2" : "1"}|${activeProfile.parsedAt}`;

  const [drillState, setDrillState] = useState<GridDrillState>(() =>
    createInitialDrillState(poolKey, pool[0] ?? null)
  );

  // Derive valid target + clamped stepIdx synchronously whenever poolKey changes (civ/context/prefix/profile/hydration):
  // guarantees 0 stale targets, 0 stepIdx OOB freezes, 0 set-state-in-effect!
  const effectiveDrill = useMemo<GridDrillState>(() => {
    if (
      drillState.poolKey === poolKey &&
      drillState.target &&
      drillState.stepIdx < drillState.target.steps.length
    ) {
      return drillState;
    }
    // Try keeping the same building/unit slot when only requirePrefix or profile changed, else pool[0]
    const matched = drillState.target
      ? pool.find((p) => p.id === drillState.target!.id)
      : undefined;
    return createInitialDrillState(poolKey, matched ?? pool[0] ?? null);
  }, [drillState, pool, poolKey]);

  const {
    target: currentTarget,
    stepIdx,
    status,
    wrongInfo,
    missCount: missCountOnCurrent,
  } = effectiveDrill;

  const currentStep = currentTarget?.steps[stepIdx];

  const startRef = useRef<number>(0);
  const missedRef = useRef<boolean>(false);
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const timerRef = useRef<number | null>(null);
  const doubleTapTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);
  const clearStickyFnRef = useRef<() => void>(() => {});

  // Live refs synced in useLayoutEffect so timeouts NEVER read stale pool/adaptive/poolKey
  const poolRef = useRef<GridDrillTarget[]>(pool);
  const poolKeyRef = useRef<string>(poolKey);
  const adaptiveEnabledRef = useRef<boolean>(preferences.adaptiveEnabled);

  useLayoutEffect(() => {
    poolRef.current = pool;
    poolKeyRef.current = poolKey;
    adaptiveEnabledRef.current = preferences.adaptiveEnabled;
  }, [pool, poolKey, preferences.adaptiveEnabled]);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (doubleTapTimerRef.current !== null) {
      window.clearTimeout(doubleTapTimerRef.current);
      doubleTapTimerRef.current = null;
    }
  }, []);

  // Reset timers & refs cleanly whenever poolKey changes (civ/context/prefix/profile switch) or unmount
  useEffect(() => {
    clearTimers();
    transitioningRef.current = false;
    missedRef.current = false;
    doubleTapRef.current = null;
    startRef.current = Date.now();
    clearStickyFnRef.current();
    return () => {
      clearTimers();
    };
  }, [clearTimers, poolKey]);

  const loadNext = useCallback(
    (lastId: string | null) => {
      clearTimers();
      transitioningRef.current = false;
      missedRef.current = false;
      doubleTapRef.current = null;
      clearStickyFnRef.current();

      const next = pickNextAdaptiveItem({
        pool: poolRef.current,
        masteryMap: getMasterySnapshot(),
        lastId,
        adaptiveEnabled: adaptiveEnabledRef.current,
      });

      setDrillState(createInitialDrillState(poolKeyRef.current, next));
      startRef.current = Date.now();
    },
    [clearTimers, getMasterySnapshot]
  );

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (
        !currentTarget ||
        !currentStep ||
        transitioningRef.current ||
        status === "correct"
      ) {
        return;
      }

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: currentStep.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (doubleTapTimerRef.current !== null) {
        window.clearTimeout(doubleTapTimerRef.current);
        doubleTapTimerRef.current = null;
      }

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", preferences.soundEnabled);
        setDrillState({
          ...effectiveDrill,
          poolKey,
          status: "awaiting-double-tap",
          wrongInfo: null,
        });
        doubleTapTimerRef.current = window.setTimeout(() => {
          doubleTapRef.current = null;
          doubleTapTimerRef.current = null;
          setDrillState((prev) =>
            prev.poolKey === poolKey && prev.status === "awaiting-double-tap"
              ? { ...prev, status: "idle" }
              : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      if (result.status === "correct") {
        clearStickyFnRef.current();
        const isLast = stepIdx >= currentTarget.steps.length - 1;
        if (isLast) {
          const startedAt =
            startRef.current > 0 ? startRef.current : snapshot.timestamp;
          const ms = Math.max(80, snapshot.timestamp - startedAt);
          playPracticeSound("correct", preferences.soundEnabled);
          setLastReactionMs(ms);
          setDrillState({
            poolKey,
            target: currentTarget,
            stepIdx,
            status: "correct",
            wrongInfo: null,
            missCount: 0,
          });
          transitioningRef.current = true;
          if (!missedRef.current) {
            setStreak((s) => s + 1);
            setScore((prev) => ({ ok: prev.ok + 1, total: prev.total + 1 }));
            void recordAttempt(currentTarget.id, true, ms);
          }
          const completedTargetId = currentTarget.id;
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            transitioningRef.current = false;
            loadNext(completedTargetId);
          }, 460);
        } else {
          playPracticeSound("step", preferences.soundEnabled, stepIdx);
          setDrillState({
            poolKey,
            target: currentTarget,
            stepIdx: stepIdx + 1,
            status: "idle",
            wrongInfo: null,
            missCount: 0,
          });
        }
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setDrillState({
          poolKey,
          target: currentTarget,
          stepIdx,
          status: "wrong",
          wrongInfo: {
            label: result.pressedLabel,
            code: result.pressedCode,
            ctrl: snapshot.ctrl,
            shift: snapshot.shift,
            alt: snapshot.alt,
            missingModifiers: result.missingModifiers,
          },
          missCount: missCountOnCurrent + 1,
        });
        if (!missedRef.current) {
          missedRef.current = true;
          setStreak(0);
          setScore((prev) => ({ ok: prev.ok, total: prev.total + 1 }));
          const startedAt =
            startRef.current > 0 ? startRef.current : snapshot.timestamp;
          void recordAttempt(
            currentTarget.id,
            false,
            Math.max(80, snapshot.timestamp - startedAt)
          );
        }
      }
    },
    [
      currentStep,
      currentTarget,
      effectiveDrill,
      loadNext,
      missCountOnCurrent,
      poolKey,
      preferences.soundEnabled,
      recordAttempt,
      status,
      stepIdx,
    ]
  );

  const expectedCombos = useMemo<NormalizedKeyCombo[]>(
    () => currentStep?.combos ?? [],
    [currentStep]
  );

  const onArrowRight = useCallback(() => {
    if (!currentTarget) return;
    playPracticeSound("skip", preferences.soundEnabled);
    loadNext(currentTarget.id);
  }, [currentTarget, loadNext, preferences.soundEnabled]);

  const { stickyModifiers, clearStickyModifiers, handleVirtualKeyClick } =
    usePracticeInput({
      enabled: Boolean(currentTarget && currentStep),
      expectedCombos,
      onInput: handleInput,
      captureMouse: false,
      onArrowRight,
    });

  useLayoutEffect(() => {
    clearStickyFnRef.current = clearStickyModifiers;
  }, [clearStickyModifiers]);

  const visibleContextSlots = useMemo(() => {
    const ctxId =
      currentTarget?.contextId ??
      (selectedContext === "all-build" ? "build-age-1" : selectedContext);
    return resolveGridForCiv(selectedCivCode, ctxId);
  }, [currentTarget, selectedCivCode, selectedContext]);

  const resolvedKeyBySlotId = useMemo<
    Readonly<Record<string, string>> | undefined
  >(() => {
    if (!activeProfile.fullyRemappable) return undefined;
    const map: Record<string, string> = {};
    for (const slot of visibleContextSlots) {
      const combos = resolveSlotCombos(activeProfile, slot);
      if (combos[0]) {
        map[slot.id] = combos[0].shortLabel;
      }
    }
    return map;
  }, [activeProfile, visibleContextSlots]);

  const reveal = status === "wrong" || status === "correct";
  const isAtFinalGridStep =
    currentTarget !== null && stepIdx === currentTarget.steps.length - 1;
  const isBuildContext = Boolean(
    currentTarget?.contextId.startsWith("build-age-")
  );
  const showPhonePrefixBar =
    Boolean(currentTarget) &&
    device.hideGridKeyboard &&
    requirePrefix &&
    (currentTarget?.steps.length ?? 0) > 1;
  const activePrefixButtons = isBuildContext
    ? BUILD_AGE_PREFIX_BUTTONS
    : buildingPrefixButtons;
  const isTouch = device.inputModality === "touch";

  const stepBadges = useMemo<Readonly<Record<string, readonly number[]>>>(() => {
    if (!currentTarget) return EMPTY_BADGES;
    if (preferences.hintLevel === "hide" && !reveal) return EMPTY_BADGES;
    return buildStepBadges(currentTarget.steps.map((s) => s.primary.code));
  }, [currentTarget, preferences.hintLevel, reveal]);

  const targetCombos = useMemo<readonly NormalizedKeyCombo[]>(() => {
    if (!currentStep || status === "correct") return EMPTY_COMBOS;
    return [currentStep.primary];
  }, [currentStep, status]);

  const correctCodes = useMemo<ReadonlySet<string>>(() => {
    if (!currentTarget) return EMPTY_STRING_SET;
    if (status === "correct") {
      const s = new Set<string>();
      for (const step of currentTarget.steps) {
        for (const c of expandComboCodes(step.primary)) s.add(c);
      }
      return s.size > 0 ? s : EMPTY_STRING_SET;
    }
    if (stepIdx <= 0) return EMPTY_STRING_SET;
    const s = new Set<string>();
    for (let i = 0; i < stepIdx; i++) {
      const c = currentTarget.steps[i]?.primary;
      if (c) s.add(c.code);
    }
    if (currentStep?.primary) s.delete(currentStep.primary.code);
    if (status === "wrong" && wrongInfo) s.delete(wrongInfo.code);
    return s.size > 0 ? s : EMPTY_STRING_SET;
  }, [currentStep, currentTarget, status, stepIdx, wrongInfo]);

  const wrongCodes = useMemo<ReadonlySet<string>>(() => {
    if (status === "wrong" && wrongInfo) {
      return new Set([wrongInfo.code]);
    }
    return EMPTY_STRING_SET;
  }, [status, wrongInfo]);

  const handlePrefixButtonClick = useCallback(
    (btn: PrefixButtonItem) => {
      const combo = btn.primary;
      if (combo.ctrl || combo.shift || combo.alt) {
        clearStickyModifiers();
        handleInput({
          code: combo.code,
          isMouse: combo.isMouse,
          mouseButton: combo.mouseButton,
          ctrl: combo.ctrl,
          shift: combo.shift,
          alt: combo.alt,
          timestamp: Date.now(),
        });
        return;
      }
      handleVirtualKeyClick(combo.code, combo.isMouse, combo.mouseButton);
    },
    [clearStickyModifiers, handleInput, handleVirtualKeyClick]
  );

  const handleSlotClick = useCallback(
    (slot: GridSlotItem) => {
      if (!currentStep || !isAtFinalGridStep) return;
      const combos = resolveSlotCombos(activeProfile, slot);
      const combo = combos[0];
      if (!combo) return;
      if (combo.ctrl || combo.shift || combo.alt) {
        clearStickyModifiers();
        handleInput({
          code: combo.code,
          isMouse: combo.isMouse,
          mouseButton: combo.mouseButton,
          ctrl: combo.ctrl,
          shift: combo.shift,
          alt: combo.alt,
          timestamp: Date.now(),
        });
        return;
      }
      handleVirtualKeyClick(combo.code, combo.isMouse, combo.mouseButton);
    },
    [
      activeProfile,
      clearStickyModifiers,
      currentStep,
      handleInput,
      handleVirtualKeyClick,
      isAtFinalGridStep,
    ]
  );

  const stageTone: ArenaStageTone =
    status === "awaiting-double-tap" ? "double-tap" : status;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      {/* Sleek 1-Row HUD Bar using PillSelect (Zero raw <select>!) */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentStep?.primary.browserConflict}
        leftSlot={
          <>
            <PillSelect
              ariaLabel="Chọn nền văn minh"
              value={selectedCivCode}
              options={civOptions}
              onChange={(code) => {
                setCivSelection({ forParam: validCivParam, override: code });
                void updatePreferences({ selectedCiv: code });
              }}
              searchable
              searchPlaceholder="Tìm civ (dong la ma, byz, mongol, delhi...)"
              highlight
            />

            <PillSelect
              ariaLabel="Chọn bảng lệnh Grid"
              value={selectedContext}
              options={contextOptions}
              onChange={(id) =>
                setSelectedContext(id as GridContextType | "all-build")
              }
              searchable
              searchPlaceholder="Tìm bảng (doi 1, nha linh, lo ren...)"
            />

            <AppTooltip
              content={
                requirePrefix
                  ? "Đang bật 2 bước thực chiến: bấm phím mở Đời (Q/W/E/R) hoặc chọn nhà (5–9) trước rồi bấm lệnh"
                  : "Đang bật 1 bước nhanh: chỉ bấm phím vị trí trong thẻ 3×5"
              }
            >
              <button
                type="button"
                aria-pressed={requirePrefix}
                onClick={() => setRequirePrefix((v) => !v)}
                className={cn(
                  "touch-key inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  requirePrefix
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "border-border bg-background/75 text-muted hover:text-foreground"
                )}
              >
                {requirePrefix ? "2 bước" : "1 bước"}
              </button>
            </AppTooltip>
          </>
        }
        rightSlot={
          <div className="flex shrink-0 items-center gap-2.5 pr-1 text-xs">
            <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-emerald-500">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
              {score.ok}/{score.total}
            </span>
            <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              {streak}
            </span>
            {lastReactionMs !== null && (
              <span className="hidden h-8 shrink-0 items-center whitespace-nowrap font-mono text-sky-400 sm:inline-flex">
                {lastReactionMs}ms
              </span>
            )}
          </div>
        }
      />

      {/* Open Split Stage: Target Focus + Authentic 3×5 Command Card */}
      {currentTarget && (
        <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
          <ArenaStage
            tone={stageTone}
            iconSrc={currentTarget.slot.icon}
            iconAlt={currentTarget.slot.nameVi}
            eyebrow={`${currentTarget.contextNameVi} · Đời ${currentTarget.slot.age}`}
            title={currentTarget.slot.nameVi}
            subtitle={currentTarget.slot.nameEn}
            compact={device.hideGridKeyboard}
            className="lg:col-span-7"
            feedback={
              <>
                {status === "awaiting-double-tap" && (
                  <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-500 dark:text-sky-400">
                    {isTouch
                      ? "Chạm đúp (1/2) — chạm thêm 1 lần nữa!"
                      : "Bấm đúp (1/2) — thêm 1 lần nữa!"}
                  </span>
                )}
                {status === "correct" && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
                    Chính xác ({lastReactionMs}ms)
                  </span>
                )}
                {status === "wrong" && wrongInfo && currentStep && (
                  <>
                    <span className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold text-rose-500">
                      <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                      <span>
                        Nhầm{" "}
                        <code className="rounded bg-rose-500/15 px-1 font-mono">
                          {wrongInfo.label}
                        </code>{" "}
                        →
                      </span>
                      <KeycapBadge
                        combo={currentStep.primary}
                        size="sm"
                        tone="accent"
                      />
                    </span>
                    <MissingModifierHint
                      missingModifiers={wrongInfo.missingModifiers}
                      targetCombo={currentStep.primary}
                      isTouch={isTouch}
                    />
                    {missCountOnCurrent >= 2 && (
                      <span className="text-[11px] text-amber-500">
                        {isTouch ? (
                          stepIdx === 0 && showPhonePrefixBar ? (
                            "Chạm nút Bước 1 sáng vàng ở trên hoặc bấm nút mũi tên để bỏ qua."
                          ) : (
                            "Chạm ô sáng vàng trên thẻ 3×5 hoặc bấm nút mũi tên để bỏ qua."
                          )
                        ) : (
                          <>
                            {isAtFinalGridStep
                              ? "Click ô sáng vàng trên thẻ 3×5 hoặc nhấn "
                              : "Bấm phím Bước 1 sáng vàng trên bàn phím hoặc nhấn "}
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
            }
          >
            {/* Steps */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentTarget.steps.map((s, idx) => {
                const done = status === "correct" || idx < stepIdx;
                const active = status !== "correct" && idx === stepIdx;
                const showKey =
                  done || reveal || preferences.hintLevel !== "hide";
                return (
                  <div key={idx} className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        className="text-muted"
                      />
                    )}
                    <div
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold",
                        done
                          ? "border-emerald-400 bg-emerald-500/15 text-emerald-500"
                          : active
                            ? "border-amber-400 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "border-border bg-surface/70 text-muted"
                      )}
                    >
                      <span>{s.labelVi}</span>
                      {showKey ? (
                        <KeycapBadge
                          combo={s.primary}
                          size="sm"
                          tone={done ? "success" : active ? "accent" : "muted"}
                          className={
                            !done && !reveal && preferences.hintLevel === "fade"
                              ? "opacity-35"
                              : undefined
                          }
                        />
                      ) : (
                        <code className="font-mono text-[10px]">?</code>
                      )}
                    </div>
                  </div>
                );
              })}

              <AppTooltip content="Bỏ qua câu này (→)">
                <button
                  type="button"
                  onClick={onArrowRight}
                  aria-label="Bỏ qua"
                  className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg text-muted hover:bg-surface-secondary hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                </button>
              </AppTooltip>
            </div>
          </ArenaStage>

          <div className="space-y-2.5 lg:col-span-5">
            {/* Phone Portrait Touch Step-1 Prefix Bar (directly above 3x5 Grid) */}
            {showPhonePrefixBar && activePrefixButtons.length > 0 && (
              <div className="rounded-2xl border border-border bg-surface/95 p-2.5 shadow-sm">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-muted">
                    {isBuildContext
                      ? "Bước 1 · Chọn Đời xây dựng"
                      : "Bước 1 · Chọn công trình"}
                  </span>
                  {stepIdx > 0 || status === "correct" ? (
                    <span className="text-emerald-500">Xong ✓</span>
                  ) : (
                    <span className="text-amber-500">Chạm mở trước</span>
                  )}
                </div>
                <div
                  className={cn(
                    "grid gap-1.5",
                    isBuildContext
                      ? "grid-cols-4"
                      : "grid-cols-3 min-[400px]:grid-cols-4"
                  )}
                >
                  {activePrefixButtons.map((btn) => {
                    const isExpectedCtx = currentTarget.contextId === btn.id;
                    const isStep1Done = stepIdx > 0 || status === "correct";
                    const isDoneBtn = isStep1Done && isExpectedCtx;
                    const isWrongBtn =
                      status === "wrong" &&
                      stepIdx === 0 &&
                      wrongInfo !== null &&
                      btn.combos.some(
                        (c) =>
                          c.code === wrongInfo.code &&
                          c.ctrl === wrongInfo.ctrl &&
                          c.shift === wrongInfo.shift &&
                          c.alt === wrongInfo.alt
                      );
                    const isTargetBtn =
                      stepIdx === 0 &&
                      status !== "correct" &&
                      isExpectedCtx &&
                      (preferences.hintLevel !== "hide" || reveal);
                    const isFadedTarget =
                      isTargetBtn && preferences.hintLevel === "fade" && !reveal;
                    const hideHintLabel =
                      preferences.hintLevel === "hide" &&
                      !reveal &&
                      !isDoneBtn;
                    const fadeHintLabel =
                      preferences.hintLevel === "fade" &&
                      !reveal &&
                      !isDoneBtn;

                    return (
                      <button
                        key={btn.id}
                        type="button"
                        title={
                          hideHintLabel
                            ? btn.primary.shortLabel
                            : `${btn.label} (${btn.primary.shortLabel})`
                        }
                        onClick={() => handlePrefixButtonClick(btn)}
                        className={cn(
                          "aoe-keycap touch-key relative flex min-h-[40px] flex-col items-center justify-center rounded-xl border px-1 py-1 text-center transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                          isDoneBtn
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-500 ring-1 ring-emerald-400/60"
                            : isWrongBtn
                              ? "border-rose-400 bg-rose-500/20 text-rose-500 ring-1 ring-rose-400/70 animate-shake"
                              : isTargetBtn
                                ? isFadedTarget
                                  ? "border-amber-400/50 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                  : "border-amber-400 bg-amber-500/20 text-amber-700 dark:text-amber-300 ring-2 ring-amber-400/75 shadow-[0_0_14px_rgba(245,180,45,0.25)]"
                                : "border-border bg-surface-secondary text-foreground"
                        )}
                      >
                        {hideHintLabel ? (
                          <span className="font-mono text-xs font-bold leading-none">
                            {btn.primary.shortLabel}
                          </span>
                        ) : (
                          <>
                            <span
                              className={cn(
                                "max-w-full truncate text-[10px] font-bold leading-tight min-[390px]:text-[11px]",
                                fadeHintLabel && "opacity-55"
                              )}
                            >
                              {isBuildContext
                                ? `${btn.label} (${btn.primary.shortLabel})`
                                : btn.label}
                            </span>
                            {!isBuildContext && (
                              <span className="mt-0.5 font-mono text-[10px] font-semibold opacity-80">
                                {btn.primary.shortLabel}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <CommandCardGrid
              slots={visibleContextSlots}
              titleVi={currentTarget.contextNameVi}
              activeSlotId={
                isAtFinalGridStep || reveal ? currentTarget.slot.id : null
              }
              correctSlotId={status === "correct" ? currentTarget.slot.id : null}
              wrongKeyLabel={
                status === "wrong" && isAtFinalGridStep
                  ? wrongInfo?.label
                  : null
              }
              wrongKeyCode={
                status === "wrong" && isAtFinalGridStep ? wrongInfo?.code : null
              }
              resolvedKeyBySlotId={resolvedKeyBySlotId}
              stepDisabled={!isAtFinalGridStep && status !== "correct"}
              hintLevel={preferences.hintLevel}
              revealAnswer={reveal}
              onSlotClick={handleSlotClick}
            />
          </div>
        </div>
      )}

      {/* Visual Keyboard / Touch Surface (hidden on Phone Portrait touch where 3x5 card is the direct pad) */}
      {!device.hideGridKeyboard && (
        <ResponsiveKeyboardSurface
          targetCombos={targetCombos}
          correctCodes={correctCodes}
          wrongCodes={wrongCodes}
          stepBadges={stepBadges}
          showZoneColors={false}
          showValdemarHints={false}
          dimTargetHint={preferences.hintLevel === "fade" && !reveal}
          hideTargetHint={preferences.hintLevel === "hide" && !reveal}
          latchedModifiers={stickyModifiers}
          compact
          onKeyClick={handleVirtualKeyClick}
        />
      )}
    </div>
  );
}

export function GridPracticeView() {
  return (
    <ViewSuspense label="Đang tải lưới lệnh 3×5...">
      <GridPracticeInner />
    </ViewSuspense>
  );
}
