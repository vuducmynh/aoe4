"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  BookOpen01Icon,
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
  type DoubleTapState,
  type InputSnapshot,
  type PracticeAttemptRecord,
} from "@/domains/practice";
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import { ResponsiveKeyboardSurface } from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { ArenaStage } from "@/features/practice-shared/ArenaStage";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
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
  | {
      kind: "wrong";
      pressedLabel: string;
      pressedCode: string;
      missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
    };

const SPRINT_GOAL = 20;

function getMainKeyToken(combo?: NormalizedKeyCombo | null): string {
  if (!combo) return "";
  const nonMods = combo.tokens.filter(
    (t) => t !== "Ctrl" && t !== "Shift" && t !== "Alt" && t !== "×2"
  );
  return nonMods[nonMods.length - 1] ?? combo.shortLabel;
}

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

  const device = useDeviceProfile();
  const isTouch = device.inputModality === "touch";

  const [category, setCategory] = useState<TacticalCategoryId | "all" | "weak">(
    focusParam === "weak" ? "weak" : "all"
  );
  const [sessionMode, setSessionMode] = useState<"sprint20" | "endless">("sprint20");
  const [roundFinished, setRoundFinished] = useState(false);
  const [currentTarget, setCurrentTarget] = useState<SoloTarget | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: "idle" });
  const [history, setHistory] = useState<PracticeAttemptRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missCountOnCurrent, setMissCountOnCurrent] = useState(0);

  const startedAtRef = useRef<number>(Date.now());
  const doubleTapRef = useRef<DoubleTapState | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);
  const wrongOnCurrentRef = useRef<boolean>(false);
  const clearStickyRef = useRef<() => void>(() => {});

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
    return opts;
  }, [allActivePool, weakCount]);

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
      transitioningRef.current = false;
      const next = pickNextAdaptiveItem({
        pool,
        masteryMap,
        lastId: previousId,
        adaptiveEnabled: preferences.adaptiveEnabled,
      });
      setCurrentTarget(next);
      setFeedback({ kind: "idle" });
      setMissCountOnCurrent(0);
      clearStickyRef.current();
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
      if (
        !currentTarget ||
        roundFinished ||
        transitioningRef.current ||
        feedback.kind === "correct"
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

      if (result.status === "awaiting-double-tap") {
        playPracticeSound("tap", preferences.soundEnabled);
        setFeedback({ kind: "awaiting-double-tap", code: result.code });
        return;
      }

      const reactionMs = Date.now() - startedAtRef.current;

      if (result.status === "correct") {
        playPracticeSound("correct", preferences.soundEnabled);
        setFeedback({ kind: "correct", reactionMs, matched: result.matchedCombo });
        setMissCountOnCurrent(0);
        transitioningRef.current = true;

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
          transitioningRef.current = false;
          if (sessionMode === "sprint20" && nextCount >= SPRINT_GOAL) {
            playPracticeSound("combo-complete", preferences.soundEnabled);
            setRoundFinished(true);
          } else {
            loadNextQuestion(currentTarget.id);
          }
        }, 460);
      } else {
        playPracticeSound("wrong", preferences.soundEnabled);
        setMissCountOnCurrent((c) => c + 1);
        setFeedback({
          kind: "wrong",
          pressedLabel: result.pressedLabel,
          pressedCode: result.pressedCode,
          missingModifiers: result.missingModifiers,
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

  const expectedCombos = useMemo(
    () => currentTarget?.combos ?? [],
    [currentTarget]
  );

  const {
    pressedCodes,
    stickyModifiers,
    clearStickyModifiers,
    handleVirtualKeyClick,
  } = usePracticeInput({
    enabled: !roundFinished,
    expectedCombos,
    onInput: handleInput,
    onArrowRight: currentTarget
      ? () => {
          playPracticeSound("skip", preferences.soundEnabled);
          loadNextQuestion(currentTarget.id);
        }
      : undefined,
    onEnter: roundFinished ? () => restartSession() : undefined,
    allowEnterWhenDisabled: roundFinished,
  });
  clearStickyRef.current = clearStickyModifiers;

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

  const totalEverPracticed = Object.keys(masteryMap).length;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      {/* Unified Sleek HUD Toolbar */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentTarget?.primary.browserConflict}
        leftSlot={
          <>
            <PillSelect
              ariaLabel="Chọn nhóm phím luyện"
              value={category}
              options={categoryOptions}
              onChange={(id) =>
                restartSession(id as TacticalCategoryId | "all" | "weak")
              }
            />

            <AppTooltip content="Chế độ lượt 20 câu (có bảng tổng kết) hoặc luyện vô tận">
              <div className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--border)] bg-[var(--background)]/75 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSessionMode("sprint20");
                    restartSession();
                  }}
                  className={cn(
                    "inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none cursor-pointer",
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
                    "inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-none cursor-pointer",
                    sessionMode === "endless"
                      ? "bg-[var(--surface-tertiary)] text-[var(--foreground)]"
                      : "text-[var(--muted)]"
                  )}
                >
                  ∞
                </button>
              </div>
            </AppTooltip>
          </>
        }
        rightSlot={
          <div className="flex items-center gap-2 pr-0.5 text-xs sm:gap-2.5 sm:pr-1">
            {sessionMode === "sprint20" && (
              <span className="shrink-0 whitespace-nowrap font-mono font-bold text-amber-500">
                {Math.min(history.length, SPRINT_GOAL)}/{SPRINT_GOAL}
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
            {history.length > 0 && (
              <AppTooltip content="Đặt lại lượt hiện tại">
                <button
                  type="button"
                  onClick={() => restartSession()}
                  aria-label="Làm lại lượt"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)]/70 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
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
          value={Math.min(100, Math.round((history.length / SPRINT_GOAL) * 100))}
          size="sm"
          color="accent"
        >
          <ProgressBar.Track className="h-1">
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}

      {/* Center Open Stage (No heavy SaaS box!) */}
      {roundFinished ? (
        <div className="mx-auto w-full max-w-2xl space-y-5 rounded-3xl border border-amber-400/40 bg-[var(--surface)]/90 p-6 shadow-2xl">
          <div className="flex flex-col items-center gap-2 text-center">
            <HugeiconsIcon icon={TrophyIcon} size={40} className="text-amber-500" />
            <h2 className="text-2xl font-extrabold">Hoàn thành {SPRINT_GOAL} câu!</h2>
            <div className="flex flex-wrap justify-center gap-5 pt-1 text-sm">
              <span>
                Chính xác <strong className="font-mono text-emerald-500">{sessionStats.acc}%</strong>
              </span>
              <span>
                Phản xạ <strong className="font-mono text-sky-400">{sessionStats.avgMs}ms</strong>
              </span>
              <span>
                Chuỗi max <strong className="font-mono text-amber-500">{bestStreak}</strong>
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs"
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
            {sessionStats.slowest.map((s, idx) => (
              <div
                key={`${s.targetId}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--background)]/60 px-3 py-2 text-xs"
              >
                <span className="truncate font-medium">{s.labelVi}</span>
                <span className="shrink-0 font-mono text-amber-500">
                  {s.expectedLabel} · {s.reactionMs}ms
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Button variant="primary" onPress={() => restartSession()} className="font-bold">
              <HugeiconsIcon icon={RefreshIcon} size={15} />
              Chơi lượt mới{device.showDesktopShortcuts ? " (Enter)" : ""}
            </Button>
            {weakCount > 0 && (
              <Button variant="secondary" onPress={() => restartSession("weak")}>
                Ôn {weakCount} phím yếu
              </Button>
            )}
            <Link href="/combo">
              <Button variant="outline">
                Luyện Combo
                <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
              </Button>
            </Link>
          </div>
        </div>
      ) : !currentTarget ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center">
          <p className="font-semibold">Không có phím nào đang bật trong nhóm này.</p>
          <Button size="sm" variant="primary" onPress={() => restartSession("all")}>
            Về tất cả phím
          </Button>
        </div>
      ) : (
        <ArenaStage
          tone={
            feedback.kind === "correct"
              ? "correct"
              : feedback.kind === "wrong"
                ? "wrong"
                : feedback.kind === "awaiting-double-tap"
                  ? "double-tap"
                  : "idle"
          }
          iconSrc={currentTarget.meta.icon}
          iconAlt={currentTarget.meta.nameVi}
          title={currentTarget.meta.nameVi}
          subtitle={currentTarget.meta.nameEn}
          feedback={
            <>
              {feedback.kind === "idle" && (
                <div className="flex items-center gap-2.5">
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
                    <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3.5 py-1 text-xs font-medium text-[var(--muted)]">
                      {isTouch ? "Chạm phím bên dưới..." : "Nhấn phím trên bàn phím..."}
                    </span>
                  )}

                  <AppTooltip content="Bỏ qua phím này (→)">
                    <button
                      type="button"
                      onClick={() => {
                        playPracticeSound("skip", preferences.soundEnabled);
                        loadNextQuestion(currentTarget.id);
                      }}
                      aria-label="Bỏ qua"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
                    </button>
                  </AppTooltip>
                </div>
              )}

              {feedback.kind === "awaiting-double-tap" && (
                <span className="rounded-full border border-sky-400/60 bg-sky-500/15 px-3.5 py-1 text-xs font-bold text-sky-400">
                  Bấm đúp (1/2) — thêm 1 lần nữa!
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
                <div className="flex flex-col items-center gap-1.5 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-rose-500">
                    <HugeiconsIcon icon={CancelCircleIcon} size={18} strokeWidth={2.2} />
                    <span className="text-xs font-bold">
                      Nhầm{" "}
                      <code className="rounded bg-rose-500/15 px-1 font-mono">
                        {feedback.pressedLabel}
                      </code>{" "}
                      → Đúng:
                    </span>
                    <KeycapBadge combo={currentTarget.primary} size="md" tone="accent" />
                  </div>
                  {feedback.missingModifiers && feedback.missingModifiers.length > 0 && (
                    <p className="rounded-full border border-sky-400/50 bg-sky-500/12 px-3 py-0.5 text-xs font-bold text-sky-600 dark:text-sky-300">
                      Thiếu {feedback.missingModifiers.join(" + ")}!{" "}
                      {isTouch
                        ? `Chạm giữ ${feedback.missingModifiers.join(" + ")} trước rồi bấm ${getMainKeyToken(currentTarget.primary)}`
                        : `Giữ ${feedback.missingModifiers.join(" + ")} rồi bấm ${getMainKeyToken(currentTarget.primary)}`}
                    </p>
                  )}
                  <p className="max-w-lg text-xs text-[var(--muted)]">
                    {currentTarget.meta.valdemarNoteVi}
                  </p>
                  {missCountOnCurrent >= 2 && (
                    <p className="text-[11px] font-medium text-amber-500">
                      {isTouch ? (
                        <>
                          Gợi ý: chạm phím sáng vàng bên dưới hoặc{" "}
                          <button
                            type="button"
                            onClick={() => {
                              playPracticeSound("skip", preferences.soundEnabled);
                              loadNextQuestion(currentTarget.id);
                            }}
                            className="font-bold underline cursor-pointer"
                          >
                            Bỏ qua →
                          </button>
                        </>
                      ) : (
                        <>
                          Gợi ý: bấm lại đúng phím sáng vàng, click trực tiếp trên bàn phím ảo, hoặc nhấn{" "}
                          <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px]">
                            →
                          </kbd>{" "}
                          để bỏ qua.
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}
            </>
          }
        />
      )}

      {/* Mechanical Visual Keyboard / Tactical Touch Pad */}
      {!roundFinished && (
        <div className="space-y-2">
          <ResponsiveKeyboardSurface
            targetCombos={currentTarget ? [currentTarget.primary] : []}
            pressedCodes={pressedCodes}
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

          {totalEverPracticed === 0 && (
            <div className="flex justify-center">
              <Link
                href="/learn"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-amber-500"
              >
                <HugeiconsIcon icon={BookOpen01Icon} size={14} />
                Mới bắt đầu? Xem bản đồ phím & cài đặt Valdemar ở mục Học phím →
              </Link>
            </div>
          )}
        </div>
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
