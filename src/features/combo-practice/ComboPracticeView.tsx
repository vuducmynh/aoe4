"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chip, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  FlashIcon,
  RefreshIcon,
  TrophyIcon,
} from "@hugeicons/core-free-icons";
import type { ResolvedComboLesson } from "@/domains/curriculum";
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
import type { NormalizedKeyCombo } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { InteractiveKeyboard } from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

type ComboMode = "single" | "mix-all";

function ComboPracticeInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const initialMode = searchParams.get("mode");

  const {
    resolvedCombos,
    masteryMap,
    preferences,
    setHintLevel,
    recordAttempt,
  } = useApp();

  const playableCombos = useMemo(
    () => resolvedCombos.filter((c) => !c.hasUnboundStep),
    [resolvedCombos]
  );

  const [mode, setMode] = useState<ComboMode>(
    initialMode === "mix" ? "mix-all" : "single"
  );
  const [selectedComboId, setSelectedComboId] = useState<string>(
    initialId && playableCombos.some((c) => c.id === initialId)
      ? initialId
      : playableCombos[0]?.id ?? ""
  );
  const [comboSearch, setComboSearch] = useState("");
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<
    "running" | "awaiting-double-tap" | "wrong" | "completed"
  >("running");
  const [wrongInfo, setWrongInfo] = useState<{ label: string; code: string } | null>(null);
  const [completedMs, setCompletedMs] = useState<number | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [completedCount, setCompletedCount] = useState(0);
  const [cleanStreak, setCleanStreak] = useState(0);
  const [stepMissCount, setStepMissCount] = useState(0);

  const comboStartRef = useRef<number>(Date.now());
  const hadErrorRef = useRef<boolean>(false);
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);

  const activeCombo: ResolvedComboLesson | undefined = useMemo(
    () => playableCombos.find((c) => c.id === selectedComboId) ?? playableCombos[0],
    [playableCombos, selectedComboId]
  );

  const currentStep = activeCombo?.steps[stepIdx];
  const personalBestMs = activeCombo
    ? masteryMap[`combo:${activeCombo.id}`]?.bestMs
    : undefined;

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
        searchTerms: [c.subtitleVi, c.category, ...c.steps.map((s) => s.labelVi)],
      })),
    [masteryMap, playableCombos]
  );

  const startCombo = useCallback((comboId: string) => {
    if (nextTimerRef.current) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    transitioningRef.current = false;
    setSelectedComboId(comboId);
    setStepIdx(0);
    setStatus("running");
    setWrongInfo(null);
    setStepMissCount(0);
    setCompletedMs(null);
    setIsNewRecord(false);
    hadErrorRef.current = false;
    doubleTapRef.current = null;
    comboStartRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (initialId && playableCombos.some((c) => c.id === initialId)) {
      startCombo(initialId);
    }
  }, [initialId, playableCombos, startCombo]);

  const advanceNextCombo = useCallback(() => {
    if (playableCombos.length === 0) return;
    if (mode === "single" && activeCombo) {
      startCombo(activeCombo.id);
      return;
    }
    const others = playableCombos.filter((c) => c.id !== activeCombo?.id);
    const next =
      others.length > 0
        ? others[Math.floor(Math.random() * others.length)]
        : playableCombos[0];
    startCombo(next.id);
  }, [activeCombo, mode, playableCombos, startCombo]);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    };
  }, []);

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (
        !activeCombo ||
        !currentStep ||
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

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", preferences.soundEnabled);
        setStatus("awaiting-double-tap");
        return;
      }

      if (result.status === "correct") {
        setWrongInfo(null);
        setStepMissCount(0);
        const isLastStep = stepIdx >= activeCombo.steps.length - 1;
        if (isLastStep) {
          const totalMs = Date.now() - comboStartRef.current;
          playPracticeSound("combo-complete", preferences.soundEnabled);
          setCompletedMs(totalMs);
          setStatus("completed");
          setCompletedCount((c) => c + 1);
          transitioningRef.current = true;
          const clean = !hadErrorRef.current;
          if (clean) {
            setCleanStreak((s) => s + 1);
            if (!personalBestMs || totalMs < personalBestMs) {
              setIsNewRecord(true);
            }
          }
          void recordAttempt(`combo:${activeCombo.id}`, clean, totalMs);
          nextTimerRef.current = window.setTimeout(() => {
            transitioningRef.current = false;
            advanceNextCombo();
          }, 1050);
        } else {
          playPracticeSound("step", preferences.soundEnabled, stepIdx);
          setStepIdx((i) => i + 1);
          setStatus("running");
        }
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        hadErrorRef.current = true;
        setCleanStreak(0);
        setStepMissCount((c) => c + 1);
        setWrongInfo({ label: result.pressedLabel, code: result.pressedCode });
        setStatus("wrong");
      }
    },
    [
      activeCombo,
      advanceNextCombo,
      currentStep,
      personalBestMs,
      preferences.soundEnabled,
      recordAttempt,
      status,
      stepIdx,
    ]
  );

  const stepComboBy = useCallback(
    (delta: number) => {
      if (!activeCombo || playableCombos.length === 0) return;
      const idx = playableCombos.findIndex((c) => c.id === activeCombo.id);
      const next =
        playableCombos[(idx + delta + playableCombos.length) % playableCombos.length];
      if (next) {
        playPracticeSound("skip", preferences.soundEnabled);
        startCombo(next.id);
      }
    },
    [activeCombo, playableCombos, preferences.soundEnabled, startCombo]
  );

  useEffect(() => {
    const expectedCombos = currentStep?.combos ?? [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnorePracticeKeyEvent(e, expectedCombos)) return;

      if (isSafeAppNavKey(e, expectedCombos, "ArrowRight")) {
        e.preventDefault();
        stepComboBy(1);
        return;
      }
      if (isSafeAppNavKey(e, expectedCombos, "ArrowLeft")) {
        e.preventDefault();
        stepComboBy(-1);
        return;
      }

      preventBrowserDefaultForPractice(e, expectedCombos);
      if (e.repeat) return;
      setPressedCodes((prev) => new Set(prev).add(e.code));
      handleInput(snapshotFromKeyboardEvent(e));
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
      handleInput(snap);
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
  }, [currentStep, handleInput, stepComboBy]);

  const handleVirtualKeyClick = (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => {
    if (!currentStep?.primary) return;
    const matchTargetMod = currentStep.primary.code === code;
    handleInput({
      code,
      isMouse: Boolean(isMouse),
      mouseButton,
      ctrl: matchTargetMod ? currentStep.primary.ctrl : false,
      shift: matchTargetMod ? currentStep.primary.shift : false,
      alt: matchTargetMod ? currentStep.primary.alt : false,
      timestamp: Date.now(),
    });
  };

  const revealAllSteps = status === "wrong" || status === "completed";
  const stepBadges = useMemo(() => {
    if (!activeCombo) return {};
    if (preferences.hintLevel === "hide" && !revealAllSteps) return {};
    const badges: Record<string, number[]> = {};
    activeCombo.steps.forEach((s, idx) => {
      const code = s.primary?.code;
      if (!code) return;
      if (!badges[code]) badges[code] = [];
      badges[code].push(idx + 1);
    });
    return badges;
  }, [activeCombo, preferences.hintLevel, revealAllSteps]);

  const correctCodes = useMemo(() => {
    const s = new Set<string>();
    if (!activeCombo) return s;
    const limit = status === "completed" ? activeCombo.steps.length : stepIdx;
    for (let i = 0; i < limit; i++) {
      const c = activeCombo.steps[i]?.primary;
      if (c) s.add(c.code);
    }
    return s;
  }, [activeCombo, status, stepIdx]);

  const wrongCodes = useMemo(() => {
    const s = new Set<string>();
    if (status === "wrong" && wrongInfo) s.add(wrongInfo.code);
    return s;
  }, [status, wrongInfo]);

  const targetCombos: NormalizedKeyCombo[] = useMemo(() => {
    if (!activeCombo || status === "completed") return [];
    return currentStep?.primary ? [currentStep.primary] : [];
  }, [activeCombo, currentStep, status]);

  const progressPct = activeCombo
    ? Math.round(
        ((status === "completed" ? activeCombo.steps.length : stepIdx) /
          activeCombo.steps.length) *
          100
      )
    : 0;

  const filteredList = useMemo(
    () =>
      filterAndSortFuzzy(resolvedCombos, comboSearch, (c) => [
        c.titleVi,
        c.subtitleVi,
        c.category,
        ...c.steps.map((s) => s.labelVi),
        ...c.steps.map((s) => s.primary?.shortLabel ?? ""),
      ]),
    [resolvedCombos, comboSearch]
  );

  return (
    <div className="space-y-4">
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
                  startCombo(id);
                }}
                searchable
                searchPlaceholder="Tìm combo (proxy, delhi, 2tc, relic...)"
                highlight
                className="max-w-[230px]"
              />
            )}

            <AppTooltip
              content={`Lặp liên tục 1 bài để đóng đinh cơ bắp, hoặc trộn ngẫu nhiên ${playableCombos.length} combo`}
            >
              <div className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 p-0.5">
                <button
                  type="button"
                  onClick={() => setMode("single")}
                  className={cn(
                    "inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold leading-none cursor-pointer",
                    mode === "single"
                      ? "bg-[var(--surface-tertiary)] text-[var(--foreground)]"
                      : "text-[var(--muted)]"
                  )}
                >
                  Lặp 1 bài
                </button>
                <button
                  type="button"
                  onClick={() => setMode("mix-all")}
                  className={cn(
                    "inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold leading-none cursor-pointer",
                    mode === "mix-all"
                      ? "bg-[var(--surface-tertiary)] text-[var(--foreground)]"
                      : "text-[var(--muted)]"
                  )}
                >
                  Trộn {playableCombos.length}
                </button>
              </div>
            </AppTooltip>
          </>
        }
        rightSlot={
          <div className="flex items-center gap-2 pr-1 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
              <HugeiconsIcon icon={FlashIcon} size={14} />
              {completedCount}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              {cleanStreak}
            </span>
            {personalBestMs && (
              <AppTooltip content="Kỷ lục nhanh nhất của bạn cho combo này">
                <span className="hidden items-center gap-1 font-mono text-sky-400 sm:inline-flex">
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
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <HugeiconsIcon icon={RefreshIcon} size={14} />
                  </button>
                </AppTooltip>
                <AppTooltip content="Chuyển sang combo kế tiếp (→)">
                  <button
                    type="button"
                    onClick={() => stepComboBy(1)}
                    aria-label="Combo tiếp theo"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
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

      {/* Open Atmospheric Combo Stage */}
      {activeCombo && (
        <div className="flex flex-col items-center gap-4 py-2 text-center">
          <div className="flex items-center gap-3">
            <AoeIcon src={activeCombo.heroIcon} alt={activeCombo.titleVi} size={46} />
            <div className="text-left">
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                {activeCombo.titleVi}
              </h1>
              <p className="text-xs text-[var(--muted)]">{activeCombo.proTipVi}</p>
            </div>
          </div>

          {/* Step Chain */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {activeCombo.steps.map((step, idx) => {
              const isDone = status === "completed" || idx < stepIdx;
              const isCurrent = status !== "completed" && idx === stepIdx;
              const showKeycap =
                isDone || revealAllSteps || preferences.hintLevel !== "hide";

              return (
                <div key={step.id} className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      size={14}
                      className={isDone ? "text-emerald-500" : "text-[var(--muted)]"}
                    />
                  )}
                  <div
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 transition-all",
                      isDone
                        ? "border-emerald-400/70 bg-emerald-500/15"
                        : isCurrent
                          ? status === "wrong"
                            ? "border-rose-400 bg-rose-500/15 ring-2 ring-rose-400/45"
                            : "border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/55 scale-[1.03]"
                          : "border-[var(--border)] bg-[var(--surface)]/70 opacity-60"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold",
                        isDone
                          ? "bg-emerald-500 text-white"
                          : isCurrent
                            ? "bg-amber-400 text-slate-950"
                            : "bg-[var(--surface-tertiary)] text-[var(--muted)]"
                      )}
                    >
                      {isDone ? "✓" : idx + 1}
                    </span>
                    <AoeIcon src={step.icon} alt={step.labelVi} size={28} rounded="sm" />
                    <div className="text-left">
                      <div className="text-xs font-bold leading-tight">{step.labelVi}</div>
                      <div className="mt-0.5">
                        {showKeycap ? (
                          <KeycapBadge
                            combo={step.primary}
                            size="sm"
                            tone={isDone ? "success" : isCurrent ? "accent" : "muted"}
                            className={
                              !isDone &&
                              !revealAllSteps &&
                              preferences.hintLevel === "fade"
                                ? "opacity-35"
                                : undefined
                            }
                          />
                        ) : (
                          <span className="font-mono text-[10px] text-[var(--muted)]">?</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Crisp Live Feedback Line */}
          <div className="flex min-h-[30px] items-center justify-center">
            {status === "running" && currentStep && (
              <span className="text-xs text-[var(--muted)]">
                Bước <strong className="text-amber-500">{stepIdx + 1}</strong>:{" "}
                <strong className="text-[var(--foreground)]">
                  {currentStep.actionContextVi}
                </strong>
              </span>
            )}
            {status === "awaiting-double-tap" && (
              <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-400">
                Bấm đúp (1/2) — thêm 1 lần nữa!
              </span>
            )}
            {status === "wrong" && wrongInfo && currentStep && (
              <div className="flex flex-col items-center gap-1">
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-rose-500">
                  <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                  <span>
                    Nhầm <code className="rounded bg-rose-500/15 px-1 font-mono">{wrongInfo.label}</code> → Bước {stepIdx + 1}:
                  </span>
                  <KeycapBadge combo={currentStep.primary} size="sm" tone="accent" />
                </div>
                {stepMissCount >= 2 && (
                  <span className="text-[11px] text-amber-500">
                    Click phím sáng vàng bên dưới hoặc nhấn{" "}
                    <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px]">
                      →
                    </kbd>{" "}
                    để đổi combo.
                  </span>
                )}
              </div>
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
          </div>
        </div>
      )}

      {/* Visual Keyboard */}
      <InteractiveKeyboard
        targetCombos={targetCombos}
        pressedCodes={pressedCodes}
        correctCodes={correctCodes}
        wrongCodes={wrongCodes}
        stepBadges={stepBadges}
        showZoneColors={preferences.hintLevel !== "hide" || revealAllSteps}
        showValdemarHints={revealAllSteps}
        dimTargetHint={preferences.hintLevel === "fade" && !revealAllSteps}
        hideTargetHint={preferences.hintLevel === "hide" && !revealAllSteps}
        onKeyClick={handleVirtualKeyClick}
        compact
      />

      {/* Clearly Separated Below-the-Fold Combo Picker Catalog */}
      <section className="mt-6 space-y-3 border-t border-[var(--border)]/70 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Tất cả {resolvedCombos.length} Combo Valdemar ({filteredList.length})
            </span>
            <span className="hidden text-[11px] text-[var(--muted)]/80 sm:inline">
              · Chọn bài để đẩy lên vùng tập ở trên
            </span>
          </div>
          <input
            type="text"
            value={comboSearch}
            onChange={(e) => setComboSearch(e.target.value)}
            placeholder="Tìm combo (proxy, delhi, 2tc, relic...)"
            className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:w-64"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredList.map((combo) => {
            const active = combo.id === activeCombo?.id;
            const best = masteryMap[`combo:${combo.id}`]?.bestMs;
            return (
              <button
                key={combo.id}
                type="button"
                disabled={combo.hasUnboundStep}
                onClick={() => {
                  setMode("single");
                  startCombo(combo.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={cn(
                  "flex flex-col justify-between gap-2 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                  combo.hasUnboundStep
                    ? "opacity-45 cursor-not-allowed border-dashed border-[var(--border)]"
                    : active
                      ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)]/80 hover:border-amber-400/40"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={26} rounded="sm" />
                    <span className="truncate text-xs font-bold">{combo.titleVi}</span>
                  </div>
                  {best && (
                    <span className="shrink-0 font-mono text-[10px] font-semibold text-emerald-500">
                      {(best / 1000).toFixed(2)}s
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {combo.steps.map((s, i) => (
                    <span key={s.id} className="inline-flex items-center gap-0.5">
                      {i > 0 && <span className="text-[9px] text-[var(--muted)]">→</span>}
                      <KeycapBadge combo={s.primary} size="sm" />
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function ComboPracticeView() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Đang tải...
        </div>
      }
    >
      <ComboPracticeInner />
    </Suspense>
  );
}
