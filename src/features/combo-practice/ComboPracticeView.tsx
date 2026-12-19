"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Chip, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  FlashIcon,
  RefreshIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import type { ResolvedComboLesson } from "@/domains/curriculum";
import {
  evaluatePracticeInput,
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
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { cn } from "@/shared/utils/cn";

type ComboMode = "single" | "mix-all";

function ComboPracticeInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");

  const {
    resolvedCombos,
    preferences,
    setHintLevel,
    recordAttempt,
  } = useApp();

  const playableCombos = useMemo(
    () => resolvedCombos.filter((c) => !c.hasUnboundStep),
    [resolvedCombos]
  );

  const [mode, setMode] = useState<ComboMode>(initialId ? "single" : "single");
  const [selectedComboId, setSelectedComboId] = useState<string>(
    initialId && playableCombos.some((c) => c.id === initialId)
      ? initialId
      : playableCombos[0]?.id ?? ""
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<
    "running" | "awaiting-double-tap" | "wrong" | "completed"
  >("running");
  const [wrongInfo, setWrongInfo] = useState<{ label: string; code: string } | null>(null);
  const [completedMs, setCompletedMs] = useState<number | null>(null);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [completedCount, setCompletedCount] = useState(0);
  const [cleanStreak, setCleanStreak] = useState(0);

  const comboStartRef = useRef<number>(Date.now());
  const hadErrorRef = useRef<boolean>(false);
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const nextTimerRef = useRef<number | null>(null);

  const activeCombo: ResolvedComboLesson | undefined = useMemo(
    () => playableCombos.find((c) => c.id === selectedComboId) ?? playableCombos[0],
    [playableCombos, selectedComboId]
  );

  const currentStep = activeCombo?.steps[stepIdx];

  const startCombo = useCallback((comboId: string) => {
    if (nextTimerRef.current) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    setSelectedComboId(comboId);
    setStepIdx(0);
    setStatus("running");
    setWrongInfo(null);
    setCompletedMs(null);
    hadErrorRef.current = false;
    doubleTapRef.current = null;
    comboStartRef.current = Date.now();
  }, []);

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
      if (!activeCombo || !currentStep || status === "completed") return;

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: currentStep.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("step", preferences.soundEnabled);
        setStatus("awaiting-double-tap");
        return;
      }

      if (result.status === "correct") {
        setWrongInfo(null);
        const isLastStep = stepIdx >= activeCombo.steps.length - 1;
        if (isLastStep) {
          const totalMs = Date.now() - comboStartRef.current;
          playPracticeSound("combo-complete", preferences.soundEnabled);
          setCompletedMs(totalMs);
          setStatus("completed");
          setCompletedCount((c) => c + 1);
          if (!hadErrorRef.current) {
            setCleanStreak((s) => s + 1);
          }
          void recordAttempt(
            `combo:${activeCombo.id}`,
            !hadErrorRef.current,
            totalMs
          );
          nextTimerRef.current = window.setTimeout(() => {
            advanceNextCombo();
          }, 1250);
        } else {
          playPracticeSound("step", preferences.soundEnabled);
          setStepIdx((i) => i + 1);
          setStatus("running");
        }
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        hadErrorRef.current = true;
        setCleanStreak(0);
        setWrongInfo({ label: result.pressedLabel, code: result.pressedCode });
        setStatus("wrong");
      }
    },
    [
      activeCombo,
      advanceNextCombo,
      currentStep,
      preferences.soundEnabled,
      recordAttempt,
      status,
      stepIdx,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (
        e.ctrlKey ||
        e.altKey ||
        e.code === "Tab" ||
        e.code === "Space" ||
        e.code === "Backquote" ||
        /^F([1-9]|1[0-2])$/.test(e.code)
      ) {
        e.preventDefault();
      }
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

    const onMouseDown = (e: MouseEvent) => {
      const snap = snapshotFromMouseEvent(e);
      if (!snap) return;
      e.preventDefault();
      handleInput(snap);
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("mousedown", onMouseDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("mousedown", onMouseDown, { capture: true });
    };
  }, [handleInput]);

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

  // Build step badges for visual keyboard (shown when Hint !== hide OR on wrong/completed answer review!)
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
    if (!activeCombo) return [];
    if (status === "completed") return [];
    return currentStep?.primary ? [currentStep.primary] : [];
  }, [activeCombo, currentStep, status]);

  const progressPct = activeCombo
    ? Math.round(
        ((status === "completed" ? activeCombo.steps.length : stepIdx) /
          activeCombo.steps.length) *
          100
      )
    : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Chip size="sm" color="success" variant="soft">
              <Chip.Label>Cấp độ 2 · Chuỗi Combo Thực Chiến</Chip.Label>
            </Chip>
            <span className="text-xs text-[var(--muted)]">
              {playableCombos.length} combo tự động đồng bộ từ file .rkp
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Luyện Combo Phím Tắt Valdemar
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                mode === "single"
                  ? "bg-amber-500 text-slate-950"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              )}
            >
              Lặp 1 Combo (Đóng đinh cơ bắp)
            </button>
            <button
              type="button"
              onClick={() => setMode("mix-all")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                mode === "mix-all"
                  ? "bg-amber-500 text-slate-950"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              )}
            >
              Trộn ngẫu nhiên 14 Combo
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
              <HugeiconsIcon icon={FlashIcon} size={14} />
              Xong: {completedCount}
            </span>
            <span className="text-[var(--border)]">|</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              Chuỗi sạch: {cleanStreak}
            </span>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        activeConflict={currentStep?.primary?.browserConflict}
      />

      {/* Active Combo Arena Card */}
      {activeCombo && (
        <Card
          variant="default"
          className={cn(
            "border-2 bg-[var(--surface)] shadow-xl transition-colors",
            status === "completed"
              ? "border-emerald-400 bg-emerald-500/[0.06]"
              : status === "wrong"
                ? "border-rose-400 bg-rose-500/[0.05]"
                : "border-amber-400/40"
          )}
        >
          <Card.Content className="space-y-5 p-5 sm:p-6">
            {/* Top Scenario Info */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                <AoeIcon src={activeCombo.heroIcon} alt={activeCombo.titleVi} size={56} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold">{activeCombo.titleVi}</h2>
                    <Chip
                      size="sm"
                      variant="soft"
                      color={
                        activeCombo.difficulty === "pro"
                          ? "danger"
                          : activeCombo.difficulty === "intermediate"
                            ? "warning"
                            : "success"
                      }
                    >
                      <Chip.Label>
                        {activeCombo.difficulty === "pro"
                          ? "Pro"
                          : activeCombo.difficulty === "intermediate"
                            ? "Trung cấp"
                            : "Cơ bản"}
                      </Chip.Label>
                    </Chip>
                  </div>
                  <p className="mt-1 max-w-3xl text-sm text-[var(--muted)]">
                    {activeCombo.scenarioVi}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => startCombo(activeCombo.id)}
                >
                  <HugeiconsIcon icon={RefreshIcon} size={14} />
                  Làm lại
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    const idx = playableCombos.findIndex((c) => c.id === activeCombo.id);
                    const next = playableCombos[(idx + 1) % playableCombos.length];
                    if (next) startCombo(next.id);
                  }}
                >
                  Combo tiếp
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Button>
              </div>
            </div>

            {/* Step-by-Step Progress Bar */}
            <ProgressBar
              aria-label="Tiến độ chuỗi combo"
              value={progressPct}
              color={status === "completed" ? "success" : "accent"}
              size="sm"
            >
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>

            {/* Visual Sequence Steps */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {activeCombo.steps.map((step, idx) => {
                const isDone = status === "completed" || idx < stepIdx;
                const isCurrent = status !== "completed" && idx === stepIdx;
                const showKeycap =
                  isDone ||
                  revealAllSteps ||
                  preferences.hintLevel === "show" ||
                  preferences.hintLevel === "fade";

                return (
                  <div key={step.id} className="flex items-center gap-2">
                    {idx > 0 && (
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={16}
                        className={isDone ? "text-emerald-500" : "text-[var(--muted)]"}
                      />
                    )}
                    <div
                      className={cn(
                        "flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition-all",
                        isDone
                          ? "border-emerald-400/70 bg-emerald-500/15"
                          : isCurrent
                            ? status === "wrong"
                              ? "border-rose-400 bg-rose-500/15 ring-2 ring-rose-400/50 scale-[1.03]"
                              : "border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/60 scale-[1.04] shadow-md"
                            : "border-[var(--border)] bg-[var(--background)]/55 opacity-65"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                          isDone
                            ? "bg-emerald-500 text-white"
                            : isCurrent
                              ? "bg-amber-400 text-slate-950"
                              : "bg-[var(--surface-tertiary)] text-[var(--muted)]"
                        )}
                      >
                        {isDone ? "✓" : idx + 1}
                      </span>
                      <AoeIcon src={step.icon} alt={step.labelVi} size={34} rounded="md" />
                      <div className="text-left">
                        <div className="text-xs font-bold leading-tight">
                          {step.labelVi}
                        </div>
                        <div className="mt-1">
                          {showKeycap ? (
                            <KeycapBadge
                              combo={step.primary}
                              size="sm"
                              tone={
                                isDone
                                  ? "success"
                                  : isCurrent
                                    ? "accent"
                                    : "muted"
                              }
                              className={
                                !isDone &&
                                !revealAllSteps &&
                                preferences.hintLevel === "fade"
                                  ? "opacity-40"
                                  : undefined
                              }
                            />
                          ) : (
                            <span className="inline-block rounded border border-dashed border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                              ???
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Status Banner */}
            <div className="min-h-[42px] flex items-center justify-center">
              {status === "running" && currentStep && (
                <div className="text-sm text-[var(--muted)]">
                  Bước <strong className="text-amber-500">{stepIdx + 1}/{activeCombo.steps.length}</strong>:{" "}
                  <strong className="text-[var(--foreground)]">{currentStep.actionContextVi}</strong>
                </div>
              )}
              {status === "awaiting-double-tap" && (
                <div className="rounded-xl border border-sky-400/60 bg-sky-500/15 px-4 py-1.5 text-sm font-bold text-sky-400">
                  Bấm đúp (1/2) — Nhấn thêm 1 lần nữa!
                </div>
              )}
              {status === "wrong" && wrongInfo && currentStep && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-rose-500">
                  <HugeiconsIcon icon={CancelCircleIcon} size={18} />
                  <span>
                    Nhầm phím <code className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono">{wrongInfo.label}</code> — Bước {stepIdx + 1} cần bấm:
                  </span>
                  <KeycapBadge combo={currentStep.primary} size="sm" tone="accent" />
                </div>
              )}
              {status === "completed" && completedMs !== null && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-base font-bold text-emerald-500">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={22} />
                  <span>Hoàn thành chuỗi Combo cực mượt trong</span>
                  <Chip size="sm" color="success" variant="soft">
                    <Chip.Label className="font-mono font-bold">
                      {(completedMs / 1000).toFixed(2)} giây ({completedMs} ms)
                    </Chip.Label>
                  </Chip>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/[0.05] px-3.5 py-2 text-xs text-[var(--muted)]">
              <HugeiconsIcon icon={SparklesIcon} size={15} className="shrink-0 text-amber-500" />
              <span>
                <strong>Mẹo Valdemar:</strong> {activeCombo.proTipVi}
              </span>
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Visual Interactive Keyboard with Step Badges */}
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
      />

      {/* Quick Combo Picker Grid */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-[var(--muted)]">
          Chọn nhanh bài Combo muốn luyện ({playableCombos.length} bài):
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {resolvedCombos.map((combo) => {
            const active = combo.id === activeCombo?.id;
            return (
              <button
                key={combo.id}
                type="button"
                disabled={combo.hasUnboundStep}
                onClick={() => {
                  setMode("single");
                  startCombo(combo.id);
                }}
                className={cn(
                  "flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer",
                  combo.hasUnboundStep
                    ? "opacity-45 cursor-not-allowed border-dashed border-[var(--border)]"
                    : active
                      ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={32} rounded="md" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold">{combo.titleVi}</div>
                    <div className="text-[10px] text-[var(--muted)]">
                      {combo.steps.length} bước · {combo.timestampRef}
                    </div>
                  </div>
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
      </div>
    </div>
  );
}

export default function ComboPracticeView() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Đang tải đấu trường Combo...
        </div>
      }
    >
      <ComboPracticeInner />
    </Suspense>
  );
}
