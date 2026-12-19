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
import { Chip, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  FlashIcon,
  RefreshIcon,
  SlidersHorizontalIcon,
  TrophyIcon,
} from "@hugeicons/core-free-icons";
import {
  getComboSearchFields,
  type ResolvedComboLesson,
} from "@/domains/curriculum";
import {
  DOUBLE_TAP_WINDOW_MS,
  evaluatePracticeInput,
  type DoubleTapState,
  type InputSnapshot,
} from "@/domains/practice";
import type { NormalizedKeyCombo } from "@/domains/rkp";
import {
  useMastery,
  useMasteryActions,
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
import {
  ArenaStage,
  type ArenaStageTone,
} from "@/features/practice-shared/ArenaStage";
import { ComboStepChain } from "@/features/practice-shared/ComboStepChain";
import { MissingModifierHint } from "@/features/practice-shared/MissingModifierHint";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { SearchInput } from "@/shared/ui/SearchInput";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { ViewSuspense } from "@/shared/ui/ViewSuspense";
import { cn } from "@/shared/utils/cn";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";

type ComboMode = "single" | "mix-all";

type ComboRunStatus = "running" | "awaiting-double-tap" | "wrong" | "completed";

interface ComboWrongInfo {
  label: string;
  code: string;
  missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
}

interface ComboRunState {
  comboKey: string;
  stepIdx: number;
  status: ComboRunStatus;
  wrongInfo: ComboWrongInfo | null;
  completedMs: number | null;
  isNewRecord: boolean;
  stepMissCount: number;
}

function createInitialRunState(comboKey: string): ComboRunState {
  return {
    comboKey,
    stepIdx: 0,
    status: "running",
    wrongInfo: null,
    completedMs: null,
    isNewRecord: false,
    stepMissCount: 0,
  };
}

function getComboKey(combo: ResolvedComboLesson | undefined): string {
  if (!combo) return "";
  return `${combo.id}:${combo.steps.map((s) => s.primary?.signature ?? "").join("|")}`;
}

function ComboPracticeInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const initialMode = searchParams.get("mode");

  const device = useDeviceProfile();
  const { resolvedCombos } = useProfile();
  const { preferences, setHintLevel } = usePreferences();
  const masteryMap = useMastery();
  const { recordAttempt } = useMasteryActions();

  const playableCombos = useMemo(
    () => resolvedCombos.filter((c) => !c.hasUnboundStep),
    [resolvedCombos]
  );

  const unboundComboCount = resolvedCombos.length - playableCombos.length;
  const requestedUnboundCombo = useMemo(
    () =>
      initialId
        ? resolvedCombos.find((c) => c.id === initialId && c.hasUnboundStep)
        : undefined,
    [initialId, resolvedCombos]
  );

  const [mode, setMode] = useState<ComboMode>(
    initialMode === "mix" ? "mix-all" : "single"
  );
  const [prevInitialId, setPrevInitialId] = useState<string | null>(initialId);
  const [selectedComboId, setSelectedComboId] = useState<string>(() =>
    initialId && playableCombos.some((c) => c.id === initialId)
      ? initialId
      : (playableCombos[0]?.id ?? "")
  );

  // Sync ONLY when the URL `?id=` param itself changes — never hijack user selection on .rkp upload!
  if (initialId !== prevInitialId) {
    setPrevInitialId(initialId);
    if (initialId && playableCombos.some((c) => c.id === initialId)) {
      setSelectedComboId(initialId);
    }
  }

  const activeCombo: ResolvedComboLesson | undefined = useMemo(
    () =>
      playableCombos.find((c) => c.id === selectedComboId) ?? playableCombos[0],
    [playableCombos, selectedComboId]
  );

  const activeComboKey = useMemo(() => getComboKey(activeCombo), [activeCombo]);

  const [runState, setRunState] = useState<ComboRunState>(() =>
    createInitialRunState(activeComboKey)
  );
  const [comboSearch, setComboSearch] = useState("");
  const [completedCount, setCompletedCount] = useState(0);
  const [cleanStreak, setCleanStreak] = useState(0);

  // Derive clamped, combo-key-verified run state so OOB stepIdx / stale profile state is impossible
  const effectiveRun =
    runState.comboKey === activeComboKey &&
    activeCombo &&
    runState.stepIdx < activeCombo.steps.length
      ? runState
      : createInitialRunState(activeComboKey);

  const {
    stepIdx,
    status,
    wrongInfo,
    completedMs,
    isNewRecord,
    stepMissCount,
  } = effectiveRun;

  const currentStep = activeCombo?.steps[stepIdx];
  const personalBestMs = activeCombo
    ? masteryMap[`combo:${activeCombo.id}`]?.bestMs
    : undefined;

  const comboStartRef = useRef<number>(0);
  const hadErrorRef = useRef<boolean>(false);
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const doubleTapTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);

  // Live refs read inside async timeouts (synced in useLayoutEffect — 0 render-phase ref writes)
  const modeRef = useRef<ComboMode>(mode);
  const playableCombosRef = useRef<ResolvedComboLesson[]>(playableCombos);
  const activeComboIdRef = useRef<string | undefined>(activeCombo?.id);

  useLayoutEffect(() => {
    modeRef.current = mode;
    playableCombosRef.current = playableCombos;
    activeComboIdRef.current = activeCombo?.id;
  }, [activeCombo?.id, mode, playableCombos]);

  const clearTimers = useCallback(() => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (doubleTapTimerRef.current !== null) {
      window.clearTimeout(doubleTapTimerRef.current);
      doubleTapTimerRef.current = null;
    }
  }, []);

  const comboOptions = useMemo<PillSelectOption[]>(
    () =>
      playableCombos.map((c) => ({
        id: c.id,
        label: c.titleVi,
        subLabel: c.steps.map((s) => s.primary?.shortLabel ?? "?").join(" → "),
        icon: c.heroIcon,
        badge: masteryMap[`combo:${c.id}`]?.bestMs
          ? `${(masteryMap[`combo:${c.id}`]!.bestMs! / 1000).toFixed(2)}s`
          : `${c.steps.length}b`,
        searchTerms: getComboSearchFields(c),
      })),
    [masteryMap, playableCombos]
  );

  const expectedCombos = useMemo<NormalizedKeyCombo[]>(
    () => currentStep?.combos ?? [],
    [currentStep]
  );

  // Placeholder callback wired below via stable ref-free pattern after usePracticeInput?
  // Note: clearStickyModifiers from usePracticeInput is needed inside startCombo & handleInput.
  // Because usePracticeInput takes `onInput`, we define a ref updated in useLayoutEffect for clearStickyModifiers,
  // OR better yet we hold `onInputRef`? No — usePracticeInput itself stores `options` in a ref, so we can keep
  // `clearStickyModifiers` synced via a single clean `useLayoutEffect` ref!
  const clearStickyFnRef = useRef<() => void>(() => {});

  const startCombo = useCallback(
    (comboId: string) => {
      clearTimers();
      transitioningRef.current = false;
      hadErrorRef.current = false;
      doubleTapRef.current = null;
      comboStartRef.current = 0;
      clearStickyFnRef.current();

      const nextCombo =
        playableCombosRef.current.find((c) => c.id === comboId) ??
        playableCombosRef.current[0];
      const nextKey = getComboKey(nextCombo);

      setSelectedComboId(nextCombo?.id ?? comboId);
      setRunState(createInitialRunState(nextKey));
    },
    [clearTimers]
  );

  const advanceNextCombo = useCallback(() => {
    const list = playableCombosRef.current;
    if (list.length === 0) return;
    const currentId = activeComboIdRef.current;
    if (modeRef.current === "single" && currentId) {
      const stillPlayable = list.some((c) => c.id === currentId);
      startCombo(stillPlayable ? currentId : list[0].id);
      return;
    }
    const others = list.filter((c) => c.id !== currentId);
    const next =
      others.length > 0
        ? others[Math.floor(Math.random() * others.length)]
        : list[0];
    startCombo(next.id);
  }, [startCombo]);

  // Cancel any pending timers/refs whenever activeComboKey changes (profile swap, combo change, unmount)
  useEffect(() => {
    clearTimers();
    transitioningRef.current = false;
    hadErrorRef.current = false;
    doubleTapRef.current = null;
    comboStartRef.current = 0;
    clearStickyFnRef.current();
    return () => {
      clearTimers();
    };
  }, [activeComboKey, clearTimers]);

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (
        !activeCombo ||
        activeCombo.hasUnboundStep ||
        !currentStep ||
        currentStep.combos.length === 0 ||
        transitioningRef.current ||
        status === "completed"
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

      // Stamp execution start on the FIRST real keypress of Step 0 (not idle load time!)
      if (comboStartRef.current === 0) {
        comboStartRef.current = snapshot.timestamp;
      }

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", preferences.soundEnabled);
        setRunState({
          ...effectiveRun,
          comboKey: activeComboKey,
          status: "awaiting-double-tap",
          wrongInfo: null,
        });
        doubleTapTimerRef.current = window.setTimeout(() => {
          doubleTapRef.current = null;
          doubleTapTimerRef.current = null;
          setRunState((prev) =>
            prev.comboKey === activeComboKey &&
            prev.status === "awaiting-double-tap"
              ? { ...prev, status: "running" }
              : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      if (result.status === "correct") {
        clearStickyFnRef.current();
        const isLastStep = stepIdx >= activeCombo.steps.length - 1;
        if (isLastStep) {
          const totalMs = Math.max(
            80,
            snapshot.timestamp - comboStartRef.current
          );
          playPracticeSound("combo-complete", preferences.soundEnabled);
          const clean = !hadErrorRef.current;
          const achievedRecord =
            clean && (!personalBestMs || totalMs < personalBestMs);

          setRunState({
            comboKey: activeComboKey,
            stepIdx,
            status: "completed",
            wrongInfo: null,
            completedMs: totalMs,
            isNewRecord: achievedRecord,
            stepMissCount: 0,
          });
          setCompletedCount((c) => c + 1);
          if (clean) {
            setCleanStreak((s) => s + 1);
          }
          transitioningRef.current = true;
          void recordAttempt(`combo:${activeCombo.id}`, clean, totalMs);

          nextTimerRef.current = window.setTimeout(() => {
            nextTimerRef.current = null;
            transitioningRef.current = false;
            advanceNextCombo();
          }, 1050);
        } else {
          playPracticeSound("step", preferences.soundEnabled, stepIdx);
          setRunState({
            comboKey: activeComboKey,
            stepIdx: stepIdx + 1,
            status: "running",
            wrongInfo: null,
            completedMs: null,
            isNewRecord: false,
            stepMissCount: 0,
          });
        }
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        hadErrorRef.current = true;
        setCleanStreak(0);
        setRunState({
          comboKey: activeComboKey,
          stepIdx,
          status: "wrong",
          wrongInfo: {
            label: result.pressedLabel,
            code: result.pressedCode,
            missingModifiers: result.missingModifiers,
          },
          completedMs: null,
          isNewRecord: false,
          stepMissCount: stepMissCount + 1,
        });
      }
    },
    [
      activeCombo,
      activeComboKey,
      advanceNextCombo,
      currentStep,
      effectiveRun,
      personalBestMs,
      preferences.soundEnabled,
      recordAttempt,
      status,
      stepIdx,
      stepMissCount,
    ]
  );

  const stepComboBy = useCallback(
    (delta: number) => {
      const list = playableCombosRef.current;
      if (!activeCombo || list.length === 0) return;
      const idx = list.findIndex((c) => c.id === activeCombo.id);
      const next = list[(idx + delta + list.length) % list.length];
      if (next) {
        playPracticeSound("skip", preferences.soundEnabled);
        startCombo(next.id);
      }
    },
    [activeCombo, preferences.soundEnabled, startCombo]
  );

  const onArrowRight = useCallback(() => stepComboBy(1), [stepComboBy]);
  const onArrowLeft = useCallback(() => stepComboBy(-1), [stepComboBy]);

  const { stickyModifiers, clearStickyModifiers, handleVirtualKeyClick } =
    usePracticeInput({
      enabled: Boolean(
        activeCombo &&
          !activeCombo.hasUnboundStep &&
          currentStep &&
          currentStep.combos.length > 0
      ),
      expectedCombos,
      onInput: handleInput,
      onArrowRight,
      onArrowLeft,
    });

  useLayoutEffect(() => {
    clearStickyFnRef.current = clearStickyModifiers;
  }, [clearStickyModifiers]);

  const handleModeSwitch = useCallback(
    (nextMode: ComboMode) => {
      setMode(nextMode);
      modeRef.current = nextMode;
      // If switching mode while sitting on a completed transition, advance immediately with the new mode
      if (nextTimerRef.current !== null) {
        clearTimers();
        transitioningRef.current = false;
        advanceNextCombo();
      }
    },
    [advanceNextCombo, clearTimers]
  );

  const revealAllSteps = status === "wrong" || status === "completed";

  const stepBadges = useMemo<Readonly<Record<string, readonly number[]>>>(() => {
    if (!activeCombo) return EMPTY_BADGES;
    if (preferences.hintLevel === "hide" && !revealAllSteps) {
      return EMPTY_BADGES;
    }
    return buildStepBadges(activeCombo.steps.map((s) => s.primary?.code));
  }, [activeCombo, preferences.hintLevel, revealAllSteps]);

  const correctCodes = useMemo<ReadonlySet<string>>(() => {
    if (!activeCombo) return EMPTY_STRING_SET;
    if (status === "completed") {
      const s = new Set<string>();
      for (const step of activeCombo.steps) {
        for (const c of expandComboCodes(step.primary)) s.add(c);
      }
      return s.size > 0 ? s : EMPTY_STRING_SET;
    }
    if (stepIdx <= 0) return EMPTY_STRING_SET;
    const s = new Set<string>();
    for (let i = 0; i < stepIdx; i++) {
      const c = activeCombo.steps[i]?.primary;
      if (c) s.add(c.code);
    }
    // Never paint active target or current wrong key green on repeat-key combos
    if (currentStep?.primary) s.delete(currentStep.primary.code);
    if (status === "wrong" && wrongInfo) s.delete(wrongInfo.code);
    return s.size > 0 ? s : EMPTY_STRING_SET;
  }, [activeCombo, currentStep, status, stepIdx, wrongInfo]);

  const wrongCodes = useMemo<ReadonlySet<string>>(() => {
    if (status === "wrong" && wrongInfo) {
      return new Set([wrongInfo.code]);
    }
    return EMPTY_STRING_SET;
  }, [status, wrongInfo]);

  const targetCombos = useMemo<readonly NormalizedKeyCombo[]>(() => {
    if (!activeCombo || status === "completed") return EMPTY_COMBOS;
    return currentStep?.primary ? [currentStep.primary] : EMPTY_COMBOS;
  }, [activeCombo, currentStep, status]);

  const progressPct = activeCombo
    ? Math.min(
        100,
        Math.round(
          ((status === "completed" ? activeCombo.steps.length : stepIdx) /
            activeCombo.steps.length) *
            100
        )
      )
    : 0;

  const filteredList = useMemo(
    () => filterAndSortFuzzy(resolvedCombos, comboSearch, getComboSearchFields),
    [resolvedCombos, comboSearch]
  );

  const stageTone: ArenaStageTone =
    status === "completed"
      ? "correct"
      : status === "wrong"
        ? "wrong"
        : status === "awaiting-double-tap"
          ? "double-tap"
          : "idle";

  const isTouch = device.inputModality === "touch";

  return (
    <div className="space-y-2.5 sm:space-y-4">
      {/* Sleek HUD Toolbar */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        activeConflict={currentStep?.primary?.browserConflict}
        leftSlot={
          <>
            {activeCombo && (
              <PillSelect
                ariaLabel="Chọn bài Combo"
                value={activeCombo.id}
                options={comboOptions}
                onChange={(id) => {
                  setMode("single");
                  modeRef.current = "single";
                  startCombo(id);
                }}
                searchable
                searchPlaceholder="Tìm combo (proxy, delhi, 2tc, relic...)"
                highlight
                className="max-w-[210px] sm:max-w-[230px]"
              />
            )}

            <AppTooltip
              content={`Lặp liên tục 1 bài để đóng đinh cơ bắp, hoặc trộn ngẫu nhiên ${playableCombos.length} combo`}
            >
              <div className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border border-border bg-background/75 p-0.5">
                <button
                  type="button"
                  aria-pressed={mode === "single"}
                  onClick={() => handleModeSwitch("single")}
                  className={cn(
                    "touch-key inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    mode === "single"
                      ? "bg-surface-tertiary text-foreground"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  Lặp 1 bài
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "mix-all"}
                  onClick={() => handleModeSwitch("mix-all")}
                  className={cn(
                    "touch-key inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    mode === "mix-all"
                      ? "bg-surface-tertiary text-foreground"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  Trộn {playableCombos.length}
                </button>
              </div>
            </AppTooltip>
          </>
        }
        rightSlot={
          <div className="flex shrink-0 items-center gap-2 pr-1 text-xs">
            <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-emerald-500">
              <HugeiconsIcon icon={FlashIcon} size={14} />
              {completedCount}
            </span>
            <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              {cleanStreak}
            </span>
            {personalBestMs !== undefined && (
              <AppTooltip content="Kỷ lục nhanh nhất của bạn cho combo này">
                <span className="hidden h-8 shrink-0 items-center gap-1 whitespace-nowrap font-mono text-sky-400 sm:inline-flex">
                  <HugeiconsIcon icon={TrophyIcon} size={13} />
                  {(personalBestMs / 1000).toFixed(2)}s
                </span>
              </AppTooltip>
            )}
            {activeCombo && (
              <>
                <AppTooltip content="Bấm lại combo này từ đầu">
                  <button
                    type="button"
                    onClick={() => startCombo(activeCombo.id)}
                    aria-label="Làm lại combo"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-border bg-background/70 text-muted hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={RefreshIcon} size={14} />
                  </button>
                </AppTooltip>
                <AppTooltip content="Chuyển sang combo kế tiếp (→)">
                  <button
                    type="button"
                    onClick={onArrowRight}
                    aria-label="Combo tiếp theo"
                    className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-border bg-background/70 text-muted hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                  </button>
                </AppTooltip>
              </>
            )}
          </div>
        }
      />

      {/* Hairline Combo Progress */}
      {activeCombo && (
        <ProgressBar
          aria-label="Tiến độ chuỗi combo"
          value={progressPct}
          color={status === "completed" ? "success" : "accent"}
          size="sm"
        >
          <ProgressBar.Track className="h-1">
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}

      {/* Open Atmospheric Combo Stage OR Clean Empty State */}
      {!activeCombo ? (
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-surface/80 px-6 py-12 text-center">
          <p className="text-sm font-bold text-foreground">
            Không có combo nào đủ phím trong hồ sơ .rkp hiện tại.
          </p>
          <p className="text-xs text-muted">
            Một số phím cốt lõi đang bị bỏ gán (unbound) trong tệp .rkp của bạn.
            Hãy khôi phục Valdy.rkp mặc định hoặc nạp tệp khác.
          </p>
          <Link
            href="/combo?drawer=profile"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <HugeiconsIcon icon={SlidersHorizontalIcon} size={14} />
            Mở hồ sơ .rkp
          </Link>
        </div>
      ) : (
        <>
          {requestedUnboundCombo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
              <span>
                <strong>{requestedUnboundCombo.titleVi}</strong> đang thiếu phím
                trong hồ sơ hiện tại — đã chuyển sang bài khả dụng.
              </span>
              <Link
                href="/combo?drawer=profile"
                className="shrink-0 font-bold underline hover:text-amber-500"
              >
                Đổi hồ sơ
              </Link>
            </div>
          )}
          <ArenaStage
          tone={stageTone}
          iconSrc={activeCombo.heroIcon}
          iconAlt={activeCombo.titleVi}
          title={activeCombo.titleVi}
          note={activeCombo.proTipVi}
          compact
          feedback={
            <>
              {status === "running" && currentStep && (
                <span className="text-xs text-muted">
                  Bước <strong className="text-amber-500">{stepIdx + 1}</strong>:{" "}
                  <strong className="text-foreground">
                    {currentStep.actionContextVi}
                  </strong>
                </span>
              )}
              {status === "awaiting-double-tap" && (
                <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-500 dark:text-sky-400">
                  {isTouch
                    ? "Chạm đúp (1/2) — chạm thêm 1 lần nữa!"
                    : "Bấm đúp (1/2) — thêm 1 lần nữa!"}
                </span>
              )}
              {status === "wrong" && wrongInfo && currentStep && (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-rose-500">
                    <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                    <span>
                      Nhầm{" "}
                      <code className="rounded bg-rose-500/15 px-1 font-mono">
                        {wrongInfo.label}
                      </code>{" "}
                      → Bước {stepIdx + 1}:
                    </span>
                    <KeycapBadge
                      combo={currentStep.primary}
                      size="sm"
                      tone="accent"
                    />
                  </div>
                  <MissingModifierHint
                    missingModifiers={wrongInfo.missingModifiers}
                    targetCombo={currentStep.primary}
                    isTouch={isTouch}
                  />
                  {stepMissCount >= 2 && (
                    <span className="text-[11px] text-amber-500">
                      {isTouch ? (
                        "Chạm phím sáng vàng bên dưới hoặc nút mũi tên để đổi combo."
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
              {status === "completed" && completedMs !== null && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-emerald-500">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={19} />
                  <span className="font-mono">
                    {(completedMs / 1000).toFixed(2)}s ({completedMs}ms)
                  </span>
                  {isNewRecord && (
                    <Chip size="sm" color="warning" variant="soft">
                      <Chip.Label className="font-bold">Kỷ lục mới!</Chip.Label>
                    </Chip>
                  )}
                </div>
              )}
            </>
          }
        >
          <ComboStepChain
            steps={activeCombo.steps}
            currentStepIdx={stepIdx}
            completed={status === "completed"}
            isWrong={status === "wrong"}
            hintLevel={preferences.hintLevel}
            revealAllSteps={revealAllSteps}
          />
        </ArenaStage>
        </>
      )}

      {/* Responsive Keyboard / Touch Surface */}
      {activeCombo && (
        <ResponsiveKeyboardSurface
          targetCombos={targetCombos}
          correctCodes={correctCodes}
          wrongCodes={wrongCodes}
          stepBadges={stepBadges}
          showZoneColors={preferences.hintLevel !== "hide" || revealAllSteps}
          showValdemarHints={revealAllSteps}
          dimTargetHint={preferences.hintLevel === "fade" && !revealAllSteps}
          hideTargetHint={preferences.hintLevel === "hide" && !revealAllSteps}
          onKeyClick={handleVirtualKeyClick}
          latchedModifiers={stickyModifiers}
          compact
        />
      )}

      {/* Clearly Separated Below-the-Fold Combo Picker Catalog */}
      <section className="mt-6 space-y-3 border-t border-border/70 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Tất cả {resolvedCombos.length} Combo Valdemar ({filteredList.length})
            </span>
            {unboundComboCount > 0 && (
              <span className="rounded-md border border-rose-400/40 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                {unboundComboCount} thiếu phím trong hồ sơ
              </span>
            )}
            <span className="hidden text-[11px] text-muted/80 sm:inline">
              · Chọn bài để đẩy lên vùng tập ở trên
            </span>
          </div>
          <SearchInput
            value={comboSearch}
            onValueChange={setComboSearch}
            placeholder="Tìm combo (proxy, delhi, 2tc, relic...)"
            aria-label="Tìm kiếm combo"
            className="sm:w-64"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredList.map((combo) => {
            const active = combo.id === activeCombo?.id;
            const best = masteryMap[`combo:${combo.id}`]?.bestMs;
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
                      <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-rose-500">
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
                  aria-disabled={combo.hasUnboundStep || undefined}
                  onClick={() => {
                    if (combo.hasUnboundStep) return;
                    setMode("single");
                    modeRef.current = "single";
                    startCombo(combo.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={cn(
                    "cv-auto touch-key flex h-full w-full min-w-0 flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    combo.hasUnboundStep
                      ? "cursor-not-allowed border-dashed border-border opacity-55"
                      : active
                        ? "cursor-pointer border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                        : "cursor-pointer border-border bg-surface/80 hover:border-amber-400/40"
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
                      <span className="shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-500">
                        Thiếu phím trong hồ sơ
                      </span>
                    ) : best !== undefined ? (
                      <span className="shrink-0 font-mono text-[10px] font-semibold text-emerald-500">
                        {(best / 1000).toFixed(2)}s
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {combo.steps.map((s, i) => (
                      <span key={s.id} className="inline-flex items-center gap-0.5">
                        {i > 0 && <span className="text-[9px] text-muted">→</span>}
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
    </div>
  );
}

function ComboPracticeRouter() {
  const { activeProfileId, activeProfile } = useProfile();
  return (
    <ComboPracticeInner
      key={`${activeProfileId}|${activeProfile.parsedAt}`}
    />
  );
}

export function ComboPracticeView() {
  return (
    <ViewSuspense label="Đang tải bài luyện Combo...">
      <ComboPracticeRouter />
    </ViewSuspense>
  );
}
