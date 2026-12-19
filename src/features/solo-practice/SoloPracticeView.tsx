"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  RefreshIcon,
  TrophyIcon,
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  type HotkeyCommandMeta,
  type TacticalCategoryId,
} from "@/domains/aoe4";
import { HOTKEY_CATEGORY_GROUPS } from "@/domains/curriculum";
import {
  evaluatePracticeInput,
  pickNextAdaptiveItem,
  snapshotFromKeyboardEvent,
  snapshotFromMouseEvent,
  type DoubleTapState,
  type InputSnapshot,
  type PracticeAttemptRecord,
} from "@/domains/practice";
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { InteractiveKeyboard } from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { cn } from "@/shared/utils/cn";

interface SoloTarget {
  id: string;
  meta: HotkeyCommandMeta;
  combos: NormalizedKeyCombo[];
  primary: NormalizedKeyCombo;
}

type FeedbackState =
  | { kind: "idle" }
  | { kind: "awaiting-double-tap"; code: string }
  | { kind: "correct"; reactionMs: number; matched: NormalizedKeyCombo }
  | { kind: "wrong"; pressedLabel: string; pressedCode: string };

const SPRINT_GOAL = 20;

function SoloPracticeInner() {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get("focus");

  const {
    activeProfile,
    excludedSet,
    masteryMap,
    preferences,
    setHintLevel,
    updatePreferences,
    recordAttempt,
  } = useApp();

  const [category, setCategory] = useState<TacticalCategoryId | "all" | "weak">(
    focusParam === "weak" ? "weak" : "all"
  );
  const [sessionMode, setSessionMode] = useState<"sprint20" | "endless">("sprint20");
  const [roundFinished, setRoundFinished] = useState(false);
  const [currentTarget, setCurrentTarget] = useState<SoloTarget | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: "idle" });
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<PracticeAttemptRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  const startedAtRef = useRef<number>(Date.now());
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const wrongOnCurrentRef = useRef<boolean>(false);

  const allActivePool = useMemo<SoloTarget[]>(() => {
    const list: SoloTarget[] = [];
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      list.push({ id: meta.command, meta, combos, primary: combos[0] });
    }
    return list;
  }, [activeProfile, excludedSet]);

  const weakCount = useMemo(
    () =>
      allActivePool.filter((item) => {
        const m = masteryMap[item.id];
        return m && m.attempts >= 1 && (m.wrong > 0 || m.avgReactionMs > 1400);
      }).length,
    [allActivePool, masteryMap]
  );

  const pool = useMemo<SoloTarget[]>(() => {
    if (category === "all") return allActivePool;
    if (category === "weak") {
      const weak = allActivePool.filter((item) => {
        const m = masteryMap[item.id];
        return m && m.attempts >= 1 && (m.wrong > 0 || m.avgReactionMs > 1400);
      });
      return weak.length > 0 ? weak : allActivePool;
    }
    return allActivePool.filter((item) => item.meta.category === category);
  }, [allActivePool, category, masteryMap]);

  const loadNextQuestion = useCallback(
    (previousId: string | null) => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      const next = pickNextAdaptiveItem({
        pool,
        masteryMap,
        lastId: previousId,
        adaptiveEnabled: preferences.adaptiveEnabled,
      });
      setCurrentTarget(next);
      setFeedback({ kind: "idle" });
      doubleTapRef.current = null;
      wrongOnCurrentRef.current = false;
      startedAtRef.current = Date.now();
    },
    [pool, masteryMap, preferences.adaptiveEnabled]
  );

  const restartSession = useCallback(
    (newCategory?: TacticalCategoryId | "all" | "weak") => {
      if (newCategory) setCategory(newCategory);
      setHistory([]);
      setStreak(0);
      setBestStreak(0);
      setRoundFinished(false);
      loadNextQuestion(null);
    },
    [loadNextQuestion]
  );

  useEffect(() => {
    if (!currentTarget || !pool.some((p) => p.id === currentTarget.id)) {
      loadNextQuestion(null);
    }
  }, [pool, currentTarget, loadNextQuestion]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (!currentTarget || roundFinished || feedback.kind === "correct") return;

      const { result, nextDoubleTap } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: currentTarget.combos,
        pendingDoubleTap: doubleTapRef.current,
      });
      doubleTapRef.current = nextDoubleTap;

      if (result.status === "ignore") return;

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("step", preferences.soundEnabled);
        setFeedback({ kind: "awaiting-double-tap", code: result.code });
        return;
      }

      const reactionMs = Date.now() - startedAtRef.current;

      if (result.status === "correct") {
        playPracticeSound("correct", preferences.soundEnabled);
        setFeedback({ kind: "correct", reactionMs, matched: result.matchedCombo });

        let nextCount = history.length;
        if (!wrongOnCurrentRef.current) {
          nextCount = history.length + 1;
          setStreak((s) => {
            const next = s + 1;
            setBestStreak((b) => Math.max(b, next));
            return next;
          });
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
        }

        advanceTimerRef.current = window.setTimeout(() => {
          if (sessionMode === "sprint20" && nextCount >= SPRINT_GOAL) {
            playPracticeSound("combo-complete", preferences.soundEnabled);
            setRoundFinished(true);
          } else {
            loadNextQuestion(currentTarget.id);
          }
        }, 520);
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setFeedback({
          kind: "wrong",
          pressedLabel: result.pressedLabel,
          pressedCode: result.pressedCode,
        });
        if (!wrongOnCurrentRef.current) {
          wrongOnCurrentRef.current = true;
          setStreak(0);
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
        }
      }
    },
    [
      currentTarget,
      feedback.kind,
      history.length,
      loadNextQuestion,
      preferences.soundEnabled,
      recordAttempt,
      roundFinished,
      sessionMode,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") return;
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
      e.stopPropagation();
      handleInput(snap);
    };

    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 3 || e.button === 4) e.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("mousedown", onMouseDown, { capture: true });
    window.addEventListener("auxclick", onAuxClick, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("mousedown", onMouseDown, { capture: true });
      window.removeEventListener("auxclick", onAuxClick, { capture: true });
    };
  }, [handleInput]);

  const handleVirtualKeyClick = (
    code: string,
    isMouse?: boolean,
    mouseButton?: number
  ) => {
    if (!currentTarget) return;
    const matchTargetMod = currentTarget.primary.code === code;
    handleInput({
      code,
      isMouse: Boolean(isMouse),
      mouseButton,
      ctrl: matchTargetMod ? currentTarget.primary.ctrl : false,
      shift: matchTargetMod ? currentTarget.primary.shift : false,
      alt: matchTargetMod ? currentTarget.primary.alt : false,
      timestamp: Date.now(),
    });
  };

  const correctCodes = useMemo(() => {
    const s = new Set<string>();
    if (feedback.kind === "correct") {
      s.add(feedback.matched.code);
      if (feedback.matched.ctrl) s.add("ControlLeft");
      if (feedback.matched.shift) s.add("ShiftLeft");
      if (feedback.matched.alt) s.add("AltLeft");
    }
    return s;
  }, [feedback]);

  const wrongCodes = useMemo(() => {
    const s = new Set<string>();
    if (feedback.kind === "wrong") s.add(feedback.pressedCode);
    return s;
  }, [feedback]);

  const revealOnKeyboard = feedback.kind === "wrong" || feedback.kind === "correct";
  const hideHint = preferences.hintLevel === "hide" && !revealOnKeyboard;
  const dimHint = preferences.hintLevel === "fade" && !revealOnKeyboard;

  const sessionStats = useMemo(() => {
    const total = history.length;
    const ok = history.filter((h) => h.correct).length;
    const acc = total > 0 ? Math.round((ok / total) * 100) : 0;
    const avgMs =
      total > 0
        ? Math.round(history.reduce((sum, h) => sum + h.reactionMs, 0) / total)
        : 0;
    const missed = history.filter((h) => !h.correct);
    const slowest = [...history]
      .sort((a, b) => b.reactionMs - a.reactionMs)
      .slice(0, 4);
    return { total, ok, acc, avgMs, missed, slowest };
  }, [history]);

  return (
    <div className="space-y-3.5">
      {/* Unified Single-Row Top Bar */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentTarget?.primary.browserConflict}
        leftSlot={
          <>
            <select
              aria-label="Chọn nhóm phím luyện"
              value={category}
              onChange={(e) =>
                restartSession(e.target.value as TacticalCategoryId | "all" | "weak")
              }
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs font-semibold text-[var(--foreground)] focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Tất cả nhóm ({allActivePool.length})</option>
              {weakCount > 0 && (
                <option value="weak">Chỉ phím hay sai / chậm ({weakCount})</option>
              )}
              {HOTKEY_CATEGORY_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.titleVi}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--background)]/75 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSessionMode("sprint20");
                  restartSession();
                }}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-semibold cursor-pointer",
                  sessionMode === "sprint20"
                    ? "bg-[var(--surface-tertiary)] text-[var(--foreground)]"
                    : "text-[var(--muted)]"
                )}
              >
                20 câu
              </button>
              <button
                type="button"
                onClick={() => {
                  setSessionMode("endless");
                  setRoundFinished(false);
                }}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-semibold cursor-pointer",
                  sessionMode === "endless"
                    ? "bg-[var(--surface-tertiary)] text-[var(--foreground)]"
                    : "text-[var(--muted)]"
                )}
              >
                Vô tận
              </button>
            </div>
          </>
        }
      />

      {/* Compact Live Telemetry + Sprint Progress */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          {sessionMode === "sprint20" && (
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-amber-500">
                {Math.min(history.length, SPRINT_GOAL)}/{SPRINT_GOAL}
              </span>
              <div className="w-28">
                <ProgressBar
                  aria-label="Tiến độ lượt 20 câu"
                  value={Math.min(100, Math.round((history.length / SPRINT_GOAL) * 100))}
                  size="sm"
                  color="accent"
                >
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
              </div>
            </div>
          )}
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
            {sessionStats.ok}/{sessionStats.total} ({sessionStats.acc}%)
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
            <HugeiconsIcon icon={FireIcon} size={14} />
            {streak}
          </span>
          <span className="font-mono text-sky-400">
            {sessionStats.avgMs > 0 ? `${sessionStats.avgMs}ms` : "—"}
          </span>
        </div>

        {history.length > 0 && (
          <Button size="sm" variant="ghost" onPress={() => restartSession()}>
            <HugeiconsIcon icon={RefreshIcon} size={14} />
            Làm lại
          </Button>
        )}
      </div>

      {/* End-of-Round Aegis-style Analysis Card (after 20 questions) */}
      {roundFinished ? (
        <Card variant="default" className="border-2 border-amber-400/50 bg-[var(--surface)] shadow-xl">
          <Card.Content className="space-y-5 p-6">
            <div className="flex flex-col items-center gap-2 text-center">
              <HugeiconsIcon icon={TrophyIcon} size={36} className="text-amber-500" />
              <h2 className="text-2xl font-extrabold">Hoàn thành lượt {SPRINT_GOAL} câu!</h2>
              <div className="flex flex-wrap justify-center gap-4 pt-1 text-sm">
                <div>
                  Chính xác: <strong className="font-mono text-emerald-500">{sessionStats.acc}%</strong>
                </div>
                <div>
                  Phản xạ TB: <strong className="font-mono text-sky-400">{sessionStats.avgMs}ms</strong>
                </div>
                <div>
                  Chuỗi cao nhất: <strong className="font-mono text-amber-500">{bestStreak}</strong>
                </div>
              </div>
            </div>

            {sessionStats.missed.length > 0 && (
              <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.05] p-3.5">
                <div className="text-xs font-bold text-rose-500">
                  Phím bấm nhầm trong lượt ({sessionStats.missed.length}):
                </div>
                <div className="flex flex-wrap gap-2">
                  {sessionStats.missed.map((m, idx) => (
                    <span
                      key={`${m.targetId}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-[var(--surface)] px-2.5 py-1 text-xs"
                    >
                      <span className="font-semibold">{m.labelVi}</span>
                      <code className="font-mono font-bold text-amber-500">
                        {m.expectedLabel}
                      </code>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-3.5">
              <div className="text-xs font-bold text-[var(--muted)]">
                Phím phản xạ chậm nhất:
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {sessionStats.slowest.map((s, idx) => (
                  <div
                    key={`${s.targetId}-${idx}`}
                    className="flex items-center justify-between rounded-lg bg-[var(--surface)] px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium">{s.labelVi}</span>
                    <span className="font-mono text-amber-500">
                      {s.expectedLabel} · {s.reactionMs}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              <Button
                variant="primary"
                size="md"
                onPress={() => restartSession()}
                className="font-semibold"
              >
                <HugeiconsIcon icon={RefreshIcon} size={16} />
                Chơi lượt mới
              </Button>
              {weakCount > 0 && (
                <Button
                  variant="secondary"
                  size="md"
                  onPress={() => restartSession("weak")}
                  className="font-semibold"
                >
                  Ôn riêng phím yếu ({weakCount})
                </Button>
              )}
              <Link href="/combo">
                <Button variant="outline" size="md" className="font-semibold">
                  Chuyển sang Luyện Combo
                  <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
                </Button>
              </Link>
            </div>
          </Card.Content>
        </Card>
      ) : !currentTarget ? (
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
          <Card.Content className="space-y-2">
            <p className="font-semibold">Không có phím nào đang bật trong nhóm này.</p>
            <div>
              <Link href="/profiles">
                <Button variant="primary" size="sm">
                  Mở bộ lọc phím
                </Button>
              </Link>
            </div>
          </Card.Content>
        </Card>
      ) : (
        /* Focused Above-the-Fold Prompt Card */
        <Card
          variant="default"
          className={cn(
            "border-2 bg-[var(--surface)] shadow-lg transition-colors duration-150",
            feedback.kind === "correct"
              ? "border-emerald-400 bg-emerald-500/[0.06]"
              : feedback.kind === "wrong"
                ? "border-rose-400 bg-rose-500/[0.06]"
                : feedback.kind === "awaiting-double-tap"
                  ? "border-sky-400 bg-sky-500/[0.06]"
                  : "border-amber-400/35"
          )}
        >
          <Card.Content className="flex flex-col items-center gap-3.5 px-5 py-5 text-center sm:py-6">
            <div className="flex items-center gap-4">
              <AoeIcon
                src={currentTarget.meta.icon}
                alt={currentTarget.meta.nameVi}
                size={60}
                rounded="lg"
                className="ring-2 ring-amber-400/40"
              />
              <div className="text-left">
                <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  {currentTarget.meta.nameVi}
                </h2>
                <div className="text-xs text-[var(--muted)]">
                  {currentTarget.meta.nameEn}
                </div>
              </div>
            </div>

            {/* Crisp Feedback / Hint Row */}
            <div className="flex min-h-[40px] flex-wrap items-center justify-center gap-2">
              {feedback.kind === "idle" && (
                <>
                  {preferences.hintLevel === "show" && (
                    <KeycapBadge combo={currentTarget.primary} size="lg" tone="accent" />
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
                    <span className="text-xs text-[var(--muted)]">Bấm phím tắt...</span>
                  )}
                </>
              )}

              {feedback.kind === "awaiting-double-tap" && (
                <span className="rounded-lg border border-sky-400/60 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-400">
                  Bấm thêm 1 lần nữa (1/2)
                </span>
              )}

              {feedback.kind === "correct" && (
                <div className="flex items-center gap-2 text-emerald-500">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} strokeWidth={2.2} />
                  <KeycapBadge combo={feedback.matched} size="md" tone="success" />
                  <span className="font-mono text-sm font-bold">
                    {feedback.reactionMs}ms
                  </span>
                </div>
              )}

              {feedback.kind === "wrong" && (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-rose-500">
                    <HugeiconsIcon icon={CancelCircleIcon} size={18} strokeWidth={2.2} />
                    <span className="text-xs font-bold">
                      Nhầm <code className="rounded bg-rose-500/15 px-1 font-mono">{feedback.pressedLabel}</code> → Đúng:
                    </span>
                    <KeycapBadge combo={currentTarget.primary} size="md" tone="accent" />
                  </div>
                  <p className="max-w-xl text-xs text-[var(--muted)]">
                    {currentTarget.meta.valdemarNoteVi}
                  </p>
                </div>
              )}
            </div>

            <div className="flex w-full justify-end">
              <Button
                size="sm"
                variant="ghost"
                onPress={() => loadNextQuestion(currentTarget.id)}
              >
                Bỏ qua
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
              </Button>
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Visual Interactive Keyboard — immediately visible above the fold */}
      {!roundFinished && (
        <InteractiveKeyboard
          targetCombos={currentTarget ? [currentTarget.primary] : []}
          pressedCodes={pressedCodes}
          correctCodes={correctCodes}
          wrongCodes={wrongCodes}
          showZoneColors={preferences.hintLevel !== "hide" || revealOnKeyboard}
          showValdemarHints={revealOnKeyboard}
          dimTargetHint={dimHint}
          hideTargetHint={hideHint}
          onKeyClick={handleVirtualKeyClick}
          compact
        />
      )}
    </div>
  );
}

export function SoloPracticeView() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Đang tải...
        </div>
      }
    >
      <SoloPracticeInner />
    </Suspense>
  );
}
