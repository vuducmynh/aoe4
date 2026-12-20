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
import { Button, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  Infinity01Icon,
  RefreshIcon,
  SlidersHorizontalIcon,
  TrophyIcon,
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  type HotkeyCommandMeta,
  type TacticalCategoryId,
} from "@/domains/aoe4";
import { HOTKEY_CATEGORY_GROUPS } from "@/domains/curriculum";
import {
  advanceRequeueTurn,
  clearRequeueItem,
  createEmptyRequeueState,
  DOUBLE_TAP_WINDOW_MS,
  evaluatePracticeInput,
  getPendingRequeueIds,
  pickNextAdaptiveItem,
  scheduleRequeueMiss,
  selectDueRequeueItem,
  shouldTriggerRequeue,
  type CommandMastery,
  type DoubleTapState,
  type HintLevel,
  type InputSnapshot,
  type PracticeAttemptRecord,
  type RequeueState,
} from "@/domains/practice";
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
import {
  useMastery,
  useMasteryActions,
  usePreferences,
  useProfile,
} from "@/features/app-shell/AppProvider";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import {
  EMPTY_COMBOS,
  EMPTY_STRING_SET,
  expandComboCodes,
  ResponsiveKeyboardSurface,
} from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { ArenaStage } from "@/features/practice-shared/ArenaStage";
import { MissingModifierHint } from "@/features/practice-shared/MissingModifierHint";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { ViewSuspense } from "@/shared/ui/ViewSuspense";
import { cn } from "@/shared/utils/cn";

type SoloCategory = TacticalCategoryId | "all" | "weak";
type SessionMode = "sprint20" | "endless";

interface SoloTarget {
  id: string;
  meta: HotkeyCommandMeta;
  combos: NormalizedKeyCombo[];
  primary: NormalizedKeyCombo;
}

type FeedbackState =
  | { kind: "idle" }
  | { kind: "awaiting-double-tap"; targetId: string; code: string }
  | {
      kind: "correct";
      targetId: string;
      reactionMs: number;
      matched: NormalizedKeyCombo;
    }
  | {
      kind: "wrong";
      targetId: string;
      pressedLabel: string;
      pressedCode: string;
      missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
    };

interface SessionTotals {
  ok: number;
  total: number;
  sumMs: number;
}

const SPRINT_GOAL = 20;
const IDLE_FEEDBACK: FeedbackState = { kind: "idle" };
const INITIAL_TOTALS: SessionTotals = { ok: 0, total: 0, sumMs: 0 };

function isWeakItem(
  itemId: string,
  masteryMap: Record<string, CommandMastery>
): boolean {
  const m = masteryMap[itemId];
  return Boolean(m && m.attempts >= 1 && (m.wrong > 0 || m.avgReactionMs > 1400));
}

function buildCategoryPool(
  allActivePool: SoloTarget[],
  category: SoloCategory,
  masteryMap: Record<string, CommandMastery>,
  weakSnapshotIds?: ReadonlySet<string> | null
): SoloTarget[] {
  if (category === "all") return allActivePool;
  if (category === "weak") {
    if (weakSnapshotIds && weakSnapshotIds.size > 0) {
      const snap = allActivePool.filter((item) => weakSnapshotIds.has(item.id));
      if (snap.length > 0) return snap;
    }
    const weak = allActivePool.filter((item) => isWeakItem(item.id, masteryMap));
    return weak.length > 0 ? weak : allActivePool;
  }
  return allActivePool.filter((item) => item.meta.category === category);
}

function SoloPracticeInner({ focusParam }: { focusParam: string | null }) {
  const { hydrated, activeProfile, excludedSet } = useProfile();
  const { preferences, setHintLevel, updatePreferences } = usePreferences();
  const masteryMap = useMastery();
  const { recordAttempt, getMasterySnapshot } = useMasteryActions();

  const device = useDeviceProfile();
  const isTouch = device.inputModality === "touch";

  const allActivePool = useMemo<SoloTarget[]>(() => {
    const list: SoloTarget[] = [];
    const seen = new Set<string>();
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      seen.add(meta.command);
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      list.push({ id: meta.command, meta, combos, primary: combos[0] });
    }
    for (const [cmdId, binding] of Object.entries(activeProfile.commandMap)) {
      if (seen.has(cmdId)) continue;
      if (excludedSet.has(cmdId)) continue;
      if (binding.combos.length === 0) continue;
      const meta = getCommandMeta(cmdId, binding.group);
      list.push({
        id: cmdId,
        meta,
        combos: binding.combos,
        primary: binding.combos[0],
      });
    }
    return list;
  }, [activeProfile, excludedSet]);

  const allActiveById = useMemo(() => {
    const map = new Map<string, SoloTarget>();
    for (const item of allActivePool) {
      map.set(item.id, item);
    }
    return map;
  }, [allActivePool]);

  const [category, setCategory] = useState<SoloCategory>(
    focusParam === "weak" ? "weak" : "all"
  );
  const [weakSnapshotIds, setWeakSnapshotIds] =
    useState<ReadonlySet<string> | null>(null);
  const [sessionMode, setSessionMode] = useState<SessionMode>("endless");
  const [roundFinished, setRoundFinished] = useState(false);
  const [currentTargetId, setCurrentTargetId] = useState<string | null>(
    () => allActivePool[0]?.id ?? null
  );
  const [feedback, setFeedback] = useState<FeedbackState>(IDLE_FEEDBACK);
  const [history, setHistory] = useState<PracticeAttemptRecord[]>([]);
  const [sessionTotals, setSessionTotals] =
    useState<SessionTotals>(INITIAL_TOTALS);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missCountOnCurrent, setMissCountOnCurrent] = useState(0);

  const startedAtRef = useRef<number>(0);
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const doubleTapResetTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);
  const wrongOnCurrentRef = useRef<boolean>(false);
  const streakRef = useRef<number>(0);
  const sessionTotalsRef = useRef<SessionTotals>(INITIAL_TOTALS);
  const sessionModeRef = useRef<SessionMode>(sessionMode);
  const adaptiveEnabledRef = useRef<boolean>(preferences.adaptiveEnabled);
  const soundEnabledRef = useRef<boolean>(preferences.soundEnabled);
  const hintLevelRef = useRef<HintLevel>(preferences.hintLevel);
  const requeueRef = useRef<RequeueState>(createEmptyRequeueState());
  const clearStickyRef = useRef<() => void>(() => {});

  const weakCount = useMemo(
    () => allActivePool.filter((item) => isWeakItem(item.id, masteryMap)).length,
    [allActivePool, masteryMap]
  );

  // If mastery was cleared while in "weak" mode, gracefully present "all"
  const effectiveCategory: SoloCategory =
    category === "weak" && weakCount === 0 ? "all" : category;

  const categoryOptions = useMemo<PillSelectOption[]>(() => {
    const opts: PillSelectOption[] = [
      { id: "all", label: "Tất cả phím", badge: `${allActivePool.length}` },
    ];
    if (weakCount > 0) {
      opts.push({
        id: "weak",
        label: "Phím yếu / hay sai",
        badge: `${weakCount}`,
        searchTerms: ["weak", "sai", "cham"],
      });
    }
    for (const g of HOTKEY_CATEGORY_GROUPS) {
      const count = allActivePool.filter((x) => x.meta.category === g.id).length;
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
    const extraCount = allActivePool.filter(
      (x) => x.meta.category === "utility-excluded"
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
  }, [allActivePool, weakCount]);

  const pool = useMemo<SoloTarget[]>(() => {
    if (effectiveCategory === "all") return allActivePool;
    if (effectiveCategory === "weak") {
      return buildCategoryPool(
        allActivePool,
        "weak",
        masteryMap,
        weakSnapshotIds
      );
    }
    return allActivePool.filter((item) => item.meta.category === effectiveCategory);
  }, [allActivePool, effectiveCategory, masteryMap, weakSnapshotIds]);

  const poolRef = useRef<SoloTarget[]>(pool);

  // Derive live target directly from allActiveById so .rkp rebinds refresh immediately,
  // excluded commands fall back cleanly, and active transitions are never interrupted.
  const currentTarget = useMemo<SoloTarget | null>(() => {
    if (currentTargetId) {
      const liveItem = allActiveById.get(currentTargetId);
      if (liveItem) {
        if (
          roundFinished ||
          feedback.kind === "correct" ||
          pool.some((p) => p.id === currentTargetId)
        ) {
          return liveItem;
        }
      }
    }
    return pool[0] ?? null;
  }, [allActiveById, currentTargetId, feedback.kind, pool, roundFinished]);

  // Discard stale feedback if currentTarget fell back (e.g. excluded via ProfileDrawer)
  const activeFeedback = useMemo<FeedbackState>(() => {
    if (feedback.kind === "idle") return IDLE_FEEDBACK;
    if (!currentTarget || feedback.targetId !== currentTarget.id) {
      return IDLE_FEEDBACK;
    }
    return feedback;
  }, [currentTarget, feedback]);

  useLayoutEffect(() => {
    sessionModeRef.current = sessionMode;
    adaptiveEnabledRef.current = preferences.adaptiveEnabled;
    soundEnabledRef.current = preferences.soundEnabled;
    hintLevelRef.current = preferences.hintLevel;
    poolRef.current = pool;
  });

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, [currentTarget?.id]);

  const cancelPendingTimers = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (doubleTapResetTimerRef.current !== null) {
      window.clearTimeout(doubleTapResetTimerRef.current);
      doubleTapResetTimerRef.current = null;
    }
    transitioningRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingTimers();
    };
  }, [cancelPendingTimers]);

  const loadNextQuestion = useCallback(
    (previousId: string | null, overridePool?: SoloTarget[]) => {
      cancelPendingTimers();
      const sourcePool = overridePool ?? poolRef.current;

      if (previousId !== null) {
        requeueRef.current = advanceRequeueTurn(requeueRef.current);
      }

      const useRequeue = shouldTriggerRequeue(hintLevelRef.current);
      let next: SoloTarget | null = null;
      if (useRequeue) {
        const dueResult = selectDueRequeueItem({
          state: requeueRef.current,
          pool: sourcePool,
          lastId: previousId,
        });
        requeueRef.current = dueResult.nextState;
        next = dueResult.item;
      }

      if (!next) {
        next = pickNextAdaptiveItem({
          pool: sourcePool,
          masteryMap: getMasterySnapshot(),
          lastId: previousId,
          adaptiveEnabled: adaptiveEnabledRef.current,
          excludeIds: useRequeue
            ? getPendingRequeueIds(requeueRef.current)
            : undefined,
        });
      }

      setCurrentTargetId(next?.id ?? null);
      setFeedback(IDLE_FEEDBACK);
      setMissCountOnCurrent(0);
      clearStickyRef.current();
      doubleTapRef.current = null;
      wrongOnCurrentRef.current = false;
      startedAtRef.current = Date.now();
    },
    [cancelPendingTimers, getMasterySnapshot]
  );

  const restartSession = useCallback(
    (newCategory?: SoloCategory) => {
      const targetCategory = newCategory ?? effectiveCategory;
      const masterySnapshot = getMasterySnapshot();
      let nextWeakSnap: ReadonlySet<string> | null = null;
      if (targetCategory === "weak") {
        const weakIds = allActivePool
          .filter((item) => isWeakItem(item.id, masterySnapshot))
          .map((item) => item.id);
        nextWeakSnap = weakIds.length > 0 ? new Set(weakIds) : null;
      }

      if (newCategory !== undefined) {
        setCategory(newCategory);
      }
      setWeakSnapshotIds(nextWeakSnap);
      setHistory([]);
      sessionTotalsRef.current = INITIAL_TOTALS;
      setSessionTotals(INITIAL_TOTALS);
      streakRef.current = 0;
      setStreak(0);
      setBestStreak(0);
      setRoundFinished(false);

      const nextPool = buildCategoryPool(
        allActivePool,
        targetCategory,
        masterySnapshot,
        nextWeakSnap
      );
      poolRef.current = nextPool;
      requeueRef.current = createEmptyRequeueState();
      loadNextQuestion(null, nextPool);
    },
    [allActivePool, effectiveCategory, getMasterySnapshot, loadNextQuestion]
  );

  const handleSwitchMode = useCallback(
    (nextMode: SessionMode) => {
      sessionModeRef.current = nextMode;
      setSessionMode(nextMode);
      if (nextMode === "sprint20") {
        restartSession();
      } else {
        // Switching to Endless from Sprint 20 Victory or mid-460ms transition must unfreeze cleanly
        if (
          roundFinished ||
          activeFeedback.kind === "correct" ||
          transitioningRef.current
        ) {
          setRoundFinished(false);
          loadNextQuestion(currentTarget?.id ?? null);
        }
      }
    },
    [
      activeFeedback.kind,
      currentTarget?.id,
      loadNextQuestion,
      restartSession,
      roundFinished,
    ]
  );

  const skipCurrentQuestion = useCallback(() => {
    if (!currentTarget) return;
    // If wrong attempt already brought Sprint 20 count to SPRINT_GOAL, finish cleanly instead of Q21+
    if (
      sessionModeRef.current === "sprint20" &&
      sessionTotalsRef.current.total >= SPRINT_GOAL
    ) {
      cancelPendingTimers();
      playPracticeSound("combo-complete", soundEnabledRef.current);
      setRoundFinished(true);
      return;
    }
    playPracticeSound("skip", soundEnabledRef.current);
    if (!wrongOnCurrentRef.current) {
      requeueRef.current = clearRequeueItem(requeueRef.current, currentTarget.id);
    }
    loadNextQuestion(currentTarget.id);
  }, [cancelPendingTimers, currentTarget, loadNextQuestion]);

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (
        !currentTarget ||
        roundFinished ||
        transitioningRef.current ||
        activeFeedback.kind === "correct"
      ) {
        return;
      }

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: currentTarget.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (doubleTapResetTimerRef.current !== null) {
        window.clearTimeout(doubleTapResetTimerRef.current);
        doubleTapResetTimerRef.current = null;
      }

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", soundEnabledRef.current);
        const targetId = currentTarget.id;
        setFeedback({
          kind: "awaiting-double-tap",
          targetId,
          code: result.code,
        });
        doubleTapResetTimerRef.current = window.setTimeout(() => {
          doubleTapResetTimerRef.current = null;
          doubleTapRef.current = null;
          setFeedback((prev) =>
            prev.kind === "awaiting-double-tap" && prev.targetId === targetId
              ? IDLE_FEEDBACK
              : prev
          );
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      const reactionMs =
        startedAtRef.current > 0 ? Date.now() - startedAtRef.current : 0;

      if (result.status === "correct") {
        playPracticeSound("correct", soundEnabledRef.current);
        setFeedback({
          kind: "correct",
          targetId: currentTarget.id,
          reactionMs,
          matched: result.matchedCombo,
        });
        setMissCountOnCurrent(0);
        transitioningRef.current = true;

        let nextCount = sessionTotalsRef.current.total;
        if (!wrongOnCurrentRef.current) {
          const updatedTotals: SessionTotals = {
            ok: sessionTotalsRef.current.ok + 1,
            total: sessionTotalsRef.current.total + 1,
            sumMs: sessionTotalsRef.current.sumMs + reactionMs,
          };
          sessionTotalsRef.current = updatedTotals;
          nextCount = updatedTotals.total;
          setSessionTotals(updatedTotals);

          const nextStreak = streakRef.current + 1;
          streakRef.current = nextStreak;
          setStreak(nextStreak);
          setBestStreak((b) => Math.max(b, nextStreak));

          setHistory((prev) => [
            {
              targetId: currentTarget.id,
              labelVi: currentTarget.meta.shortVi,
              expectedLabel: currentTarget.primary.shortLabel,
              correct: true,
              reactionMs,
            },
            ...prev.slice(0, 99),
          ]);
          void recordAttempt(currentTarget.id, true, reactionMs);
          requeueRef.current = clearRequeueItem(
            requeueRef.current,
            currentTarget.id
          );
        }

        const completedTargetId = currentTarget.id;
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          transitioningRef.current = false;
          if (sessionModeRef.current === "sprint20" && nextCount >= SPRINT_GOAL) {
            playPracticeSound("combo-complete", soundEnabledRef.current);
            setRoundFinished(true);
          } else {
            loadNextQuestion(completedTargetId);
          }
        }, 460);
      } else {
        playPracticeSound("wrong", soundEnabledRef.current);
        setMissCountOnCurrent((c) => c + 1);
        setFeedback({
          kind: "wrong",
          targetId: currentTarget.id,
          pressedLabel: result.pressedLabel,
          pressedCode: result.pressedCode,
          missingModifiers: result.missingModifiers,
        });
        if (!wrongOnCurrentRef.current) {
          wrongOnCurrentRef.current = true;
          streakRef.current = 0;
          setStreak(0);

          const updatedTotals: SessionTotals = {
            ok: sessionTotalsRef.current.ok,
            total: sessionTotalsRef.current.total + 1,
            sumMs: sessionTotalsRef.current.sumMs + reactionMs,
          };
          sessionTotalsRef.current = updatedTotals;
          setSessionTotals(updatedTotals);

          setHistory((prev) => [
            {
              targetId: currentTarget.id,
              labelVi: currentTarget.meta.shortVi,
              expectedLabel: currentTarget.primary.shortLabel,
              correct: false,
              reactionMs,
              pressedLabel: result.pressedLabel,
            },
            ...prev.slice(0, 99),
          ]);
          void recordAttempt(currentTarget.id, false, reactionMs);
          if (shouldTriggerRequeue(hintLevelRef.current)) {
            requeueRef.current = scheduleRequeueMiss(
              requeueRef.current,
              currentTarget.id,
              poolRef.current.length
            );
          }
        }
      }
    },
    [
      activeFeedback.kind,
      currentTarget,
      loadNextQuestion,
      recordAttempt,
      roundFinished,
    ]
  );

  const expectedCombos = useMemo(
    () => currentTarget?.combos ?? [],
    [currentTarget]
  );

  const handleRestartEnter = useCallback(() => {
    restartSession();
  }, [restartSession]);

  const { stickyModifiers, clearStickyModifiers, handleVirtualKeyClick } =
    usePracticeInput({
      enabled: !roundFinished && Boolean(currentTarget),
      expectedCombos,
      onInput: handleInput,
      onArrowRight: currentTarget ? skipCurrentQuestion : undefined,
      onEnter: roundFinished ? handleRestartEnter : undefined,
      allowEnterWhenDisabled: roundFinished,
    });

  useLayoutEffect(() => {
    clearStickyRef.current = clearStickyModifiers;
  }, [clearStickyModifiers]);

  // Pass EMPTY_COMBOS during the brief "correct" flash so matched key glows emerald cleanly
  const keyboardTargetCombos = useMemo(
    () =>
      !currentTarget || activeFeedback.kind === "correct"
        ? EMPTY_COMBOS
        : [currentTarget.primary],
    [activeFeedback.kind, currentTarget]
  );

  const correctCodes = useMemo(
    () =>
      activeFeedback.kind === "correct"
        ? expandComboCodes(activeFeedback.matched)
        : EMPTY_STRING_SET,
    [activeFeedback]
  );

  const wrongCodes = useMemo(
    () =>
      activeFeedback.kind === "wrong"
        ? new Set([activeFeedback.pressedCode])
        : EMPTY_STRING_SET,
    [activeFeedback]
  );

  const revealOnKeyboard =
    activeFeedback.kind === "wrong" || activeFeedback.kind === "correct";
  const hideHint = preferences.hintLevel === "hide" && !revealOnKeyboard;
  const dimHint = preferences.hintLevel === "fade" && !revealOnKeyboard;

  const sessionStats = useMemo(() => {
    const { ok, total, sumMs } = sessionTotals;
    const acc = total > 0 ? Math.round((ok / total) * 100) : 0;
    const avgMs = total > 0 ? Math.round(sumMs / total) : 0;
    const missed = history.filter((h) => !h.correct);
    const slowest = [...history]
      .sort((a, b) => b.reactionMs - a.reactionMs)
      .slice(0, 4);
    return { total, ok, acc, avgMs, missed, slowest };
  }, [history, sessionTotals]);

  const totalEverPracticed = Object.keys(masteryMap).length;

  const handleHintChange = useCallback(
    (lvl: HintLevel) => {
      void setHintLevel(lvl);
    },
    [setHintLevel]
  );

  const handleAdaptiveChange = useCallback(
    (v: boolean) => {
      void updatePreferences({ adaptiveEnabled: v });
    },
    [updatePreferences]
  );

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {/* Unified Sleek HUD Toolbar + Hairline Sprint Progress */}
      <div className="space-y-1.5">
        <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={handleHintChange}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={handleAdaptiveChange}
        activeConflict={currentTarget?.primary.browserConflict}
        leftSlot={
          <>
            <PillSelect
              ariaLabel="Chọn nhóm phím luyện"
              value={effectiveCategory}
              options={categoryOptions}
              onChange={(id) => restartSession(id as SoloCategory)}
            />

            <div className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-background/75 p-0.5">
              <AppTooltip
                content="Luyện vô tận không giới hạn câu (mặc định)"
                triggerClassName="inline-flex h-full"
              >
                <button
                  type="button"
                  aria-label="Luyện vô tận"
                  aria-pressed={sessionMode === "endless"}
                  onClick={() => handleSwitchMode("endless")}
                  className={cn(
                    "touch-key inline-flex h-full shrink-0 items-center justify-center whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    sessionMode === "endless"
                      ? "bg-surface-tertiary text-foreground"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  <HugeiconsIcon
                    icon={Infinity01Icon}
                    size={15}
                    strokeWidth={2.2}
                  />
                </button>
              </AppTooltip>
              <AppTooltip
                content="Chế độ lượt 20 câu (có bảng tổng kết cuối lượt)"
                triggerClassName="inline-flex h-full"
              >
                <button
                  type="button"
                  aria-pressed={sessionMode === "sprint20"}
                  onClick={() => handleSwitchMode("sprint20")}
                  className={cn(
                    "touch-key inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    sessionMode === "sprint20"
                      ? "bg-surface-tertiary text-foreground"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  20 câu
                </button>
              </AppTooltip>
            </div>
          </>
        }
        rightSlot={
          <div className="flex items-center gap-2 pr-0.5 text-xs sm:gap-2.5 sm:pr-1">
            {sessionMode === "sprint20" && (
              <span className="shrink-0 whitespace-nowrap font-mono font-bold text-amber-500">
                {Math.min(sessionTotals.total, SPRINT_GOAL)}/{SPRINT_GOAL}
              </span>
            )}
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-emerald-500">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
              {sessionStats.ok}/{sessionStats.total}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              {streak}
            </span>
            {sessionStats.avgMs > 0 && (
              <span className="hidden shrink-0 whitespace-nowrap font-mono text-sky-400 sm:inline">
                {sessionStats.avgMs}ms
              </span>
            )}
            {sessionTotals.total > 0 && (
              <AppTooltip content="Đặt lại lượt hiện tại">
                <button
                  type="button"
                  onClick={() => restartSession()}
                  aria-label="Làm lại lượt"
                  className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/70 text-muted transition-colors hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <HugeiconsIcon icon={RefreshIcon} size={14} />
                </button>
              </AppTooltip>
            )}
          </div>
        }
      />

      {/* Hairline Sprint Progress Bar */}
      {sessionMode === "sprint20" && !roundFinished && (
        <ProgressBar
          aria-label="Tiến độ lượt 20 câu"
          value={Math.min(
            100,
            Math.round((sessionTotals.total / SPRINT_GOAL) * 100)
          )}
          size="sm"
          color="accent"
        >
          <ProgressBar.Track className="h-1">
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}
      </div>

      {/* Center Open Stage */}
      {roundFinished ? (
        <div className="mx-auto my-2 w-full max-w-2xl space-y-4 rounded-3xl border border-amber-400/40 bg-surface/90 p-5 shadow-2xl sm:my-4 sm:p-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <HugeiconsIcon icon={TrophyIcon} size={40} className="text-amber-500" />
            <h2 className="text-2xl font-extrabold">Hoàn thành {SPRINT_GOAL} câu!</h2>
            <div className="flex flex-wrap justify-center gap-5 pt-1 text-sm">
              <span>
                Chính xác{" "}
                <strong className="font-mono text-emerald-500">
                  {sessionStats.acc}%
                </strong>
              </span>
              <span>
                Phản xạ{" "}
                <strong className="font-mono text-sky-400">
                  {sessionStats.avgMs}ms
                </strong>
              </span>
              <span>
                Chuỗi max{" "}
                <strong className="font-mono text-amber-500">{bestStreak}</strong>
              </span>
            </div>
          </div>

          {sessionStats.missed.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-rose-500/30 bg-rose-500/[0.06] p-3.5">
              <div className="text-xs font-bold text-rose-500">
                Phím bấm nhầm ({sessionStats.missed.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sessionStats.missed.map((m, idx) => (
                  <span
                    key={`${m.targetId}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1 text-xs"
                  >
                    <span className="font-medium">{m.labelVi}</span>
                    <code className="font-mono font-bold text-amber-500">
                      {m.expectedLabel}
                    </code>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {sessionStats.slowest.map((s, idx) => {
              const meta = getCommandMeta(s.targetId);
              return (
                <AppTooltip
                  key={`${s.targetId}-${idx}`}
                  placement="top"
                  delay={140}
                  shouldSkipAnimation
                  triggerClassName="block w-full min-w-0"
                  content={
                    <div className="space-y-0.5">
                      <div className="font-bold leading-snug">
                        {meta?.nameVi ?? s.labelVi}
                      </div>
                      {meta?.nameEn && (
                        <div className="text-[11px] font-normal text-muted">
                          {meta.nameEn}
                        </div>
                      )}
                      <div className="font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                        {s.expectedLabel} · {s.reactionMs}ms
                      </div>
                    </div>
                  }
                >
                  <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs">
                    <span className="line-clamp-2 font-medium leading-snug">
                      {s.labelVi}
                    </span>
                    <span className="shrink-0 font-mono text-amber-500">
                      {s.expectedLabel} · {s.reactionMs}ms
                    </span>
                  </div>
                </AppTooltip>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button
              variant="primary"
              onPress={() => restartSession()}
              className="font-bold"
            >
              <HugeiconsIcon icon={RefreshIcon} size={15} />
              Chơi lượt mới{device.showDesktopShortcuts ? " (Enter)" : ""}
            </Button>
            {weakCount > 0 && (
              <Button variant="secondary" onPress={() => restartSession("weak")}>
                Ôn {weakCount} phím yếu
              </Button>
            )}
            <Link
              href="/combo"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:border-amber-400/60 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Luyện Combo</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
            </Link>
          </div>
        </div>
      ) : !currentTarget ? (
        <div className="mx-auto my-6 flex max-w-md flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface/80 px-6 py-8 text-center">
          <p className="text-sm font-bold text-foreground">
            {allActivePool.length === 0
              ? "Không có phím nào đang bật trong hồ sơ .rkp này."
              : "Nhóm này chưa có phím nào được gán hoặc đang bật."}
          </p>
          {allActivePool.length === 0 ? (
            <Link
              href="/?drawer=profile"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <HugeiconsIcon icon={SlidersHorizontalIcon} size={14} />
              Mở hồ sơ .rkp
            </Link>
          ) : (
            <Button size="sm" variant="primary" onPress={() => restartSession("all")}>
              Về tất cả phím ({allActivePool.length})
            </Button>
          )}
        </div>
      ) : (
        <ArenaStage
          compact
          tone={
            activeFeedback.kind === "correct"
              ? "correct"
              : activeFeedback.kind === "wrong"
                ? "wrong"
                : activeFeedback.kind === "awaiting-double-tap"
                  ? "double-tap"
                  : "idle"
          }
          iconSrc={currentTarget.meta.icon}
          iconAlt={currentTarget.meta.nameVi}
          title={currentTarget.meta.nameVi}
          subtitle={currentTarget.meta.nameEn}
          feedback={
            <div className="flex min-h-[32px] flex-col items-center justify-center gap-1">
              {activeFeedback.kind === "idle" && (
                <div className="flex items-center justify-center gap-2">
                  {preferences.hintLevel === "show" && (
                    <KeycapBadge
                      combo={currentTarget.primary}
                      size="lg"
                      tone="accent"
                    />
                  )}
                  {preferences.hintLevel === "fade" && (
                    <KeycapBadge
                      combo={currentTarget.primary}
                      size="md"
                      tone="muted"
                      className="opacity-35"
                    />
                  )}
                  {preferences.hintLevel === "hide" && (
                    <KeycapBadge tokens={["?"]} size="lg" tone="muted" />
                  )}

                  <AppTooltip content="Bỏ qua phím này (→)">
                    <button
                      type="button"
                      onClick={skipCurrentQuestion}
                      aria-label="Bỏ qua"
                      className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                    </button>
                  </AppTooltip>
                </div>
              )}

              {activeFeedback.kind === "awaiting-double-tap" && (
                <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-400">
                  Bấm đúp (1/2) — thêm 1 lần nữa!
                </span>
              )}

              {activeFeedback.kind === "correct" && (
                <div className="flex items-center gap-2 text-emerald-500">
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={18}
                    strokeWidth={2.2}
                  />
                  <KeycapBadge
                    combo={activeFeedback.matched}
                    size="md"
                    tone="success"
                  />
                  <span className="font-mono text-sm font-bold">
                    {activeFeedback.reactionMs}ms
                  </span>
                </div>
              )}

              {activeFeedback.kind === "wrong" && (
                <div className="flex flex-col items-center gap-1 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-rose-500">
                    <HugeiconsIcon
                      icon={CancelCircleIcon}
                      size={17}
                      strokeWidth={2.2}
                    />
                    <span className="text-xs font-bold">
                      Nhầm{" "}
                      <code className="rounded bg-rose-500/15 px-1 font-mono">
                        {activeFeedback.pressedLabel}
                      </code>{" "}
                      → Đúng:
                    </span>
                    <KeycapBadge
                      combo={currentTarget.primary}
                      size="md"
                      tone="accent"
                    />
                  </div>
                  <MissingModifierHint
                    missingModifiers={activeFeedback.missingModifiers}
                    targetCombo={currentTarget.primary}
                    isTouch={isTouch}
                  />
                  {currentTarget.meta.valdemarNoteVi && (
                    <p className="line-clamp-2 max-w-lg text-[11px] leading-snug text-muted sm:text-xs">
                      {currentTarget.meta.valdemarNoteVi}
                    </p>
                  )}
                  {missCountOnCurrent >= 2 && (
                    <p className="text-[11px] font-medium text-amber-500">
                      {isTouch ? (
                        <>
                          Gợi ý: chạm phím sáng vàng bên dưới hoặc{" "}
                          <button
                            type="button"
                            onClick={skipCurrentQuestion}
                            className="font-bold underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            Bỏ qua →
                          </button>
                        </>
                      ) : (
                        <>
                          Gợi ý: bấm lại đúng phím sáng vàng, click trực tiếp trên
                          bàn phím ảo, hoặc nhấn{" "}
                          <kbd className="rounded border border-border bg-surface px-1 font-mono text-[10px]">
                            →
                          </kbd>{" "}
                          để bỏ qua.
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          }
        />
      )}

      {/* Mechanical Visual Keyboard / Tactical Touch Pad */}
      {!roundFinished && (
        <div className="space-y-2">
          <ResponsiveKeyboardSurface
            targetCombos={keyboardTargetCombos}
            correctCodes={correctCodes}
            wrongCodes={wrongCodes}
            latchedModifiers={stickyModifiers}
            showZoneColors={preferences.hintLevel !== "hide" || revealOnKeyboard}
            showValdemarHints={revealOnKeyboard}
            dimTargetHint={dimHint}
            hideTargetHint={hideHint}
            onKeyClick={handleVirtualKeyClick}
            compact
          />

          {hydrated && totalEverPracticed === 0 && (
            <div className="flex justify-center">
              <Link
                href="/learn"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-amber-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <HugeiconsIcon icon={BookOpen01Icon} size={14} />
                Mới bắt đầu? Xem bản đồ phím &amp; cài đặt Valdemar ở mục Học phím →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SoloPracticeRouter() {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get("focus");
  const { activeProfileId, activeProfile } = useProfile();
  return (
    <SoloPracticeInner
      key={`${focusParam ?? "default"}|${activeProfileId}|${activeProfile.parsedAt}`}
      focusParam={focusParam}
    />
  );
}

export function SoloPracticeView() {
  return (
    <ViewSuspense label="Đang tải bài luyện phím đơn...">
      <SoloPracticeRouter />
    </ViewSuspense>
  );
}
