"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Chip } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  RefreshIcon,
  Target01Icon,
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

export function SoloPracticeView() {
  const {
    activeProfile,
    excludedSet,
    masteryMap,
    preferences,
    setHintLevel,
    updatePreferences,
    recordAttempt,
  } = useApp();

  const [category, setCategory] = useState<TacticalCategoryId | "all">("all");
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

  // Build active drill pool filtered by exclusions + selected category
  const pool = useMemo<SoloTarget[]>(() => {
    const list: SoloTarget[] = [];
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (excludedSet.has(meta.command)) continue;
      if (category !== "all" && meta.category !== category) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      list.push({
        id: meta.command,
        meta,
        combos,
        primary: combos[0],
      });
    }
    return list;
  }, [activeProfile, excludedSet, category]);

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

  // Initialize / refresh when pool changes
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
      if (!currentTarget) return;
      if (feedback.kind === "correct") return;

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
        setFeedback({
          kind: "correct",
          reactionMs,
          matched: result.matchedCombo,
        });

        // Only count as clean streak/first-try correct if user didn't miss first
        const cleanCorrect = !wrongOnCurrentRef.current;
        if (cleanCorrect) {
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
            ...prev.slice(0, 49),
          ]);
          void recordAttempt(currentTarget.id, true, reactionMs);
        }

        advanceTimerRef.current = window.setTimeout(() => {
          loadNextQuestion(currentTarget.id);
        }, 620);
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
            ...prev.slice(0, 49),
          ]);
          void recordAttempt(currentTarget.id, false, reactionMs);
        }
      }
    },
    [
      currentTarget,
      feedback.kind,
      loadNextQuestion,
      preferences.soundEnabled,
      recordAttempt,
    ]
  );

  // Global keyboard + mouse X1/X2 listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      // Prevent browser default shortcuts during active drill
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
      if (e.button === 1 || e.button === 3 || e.button === 4) {
        e.preventDefault();
      }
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

  // Safe clickable keyboard fallback (matches modifiers expected by current target if clicked directly)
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

  // Visual keyboard feedback sets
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
    if (feedback.kind === "wrong") {
      s.add(feedback.pressedCode);
    }
    return s;
  }, [feedback]);

  // Always reveal correct answer visually on keyboard after wrong OR correct answer!
  const revealOnKeyboard = feedback.kind === "wrong" || feedback.kind === "correct";
  const hideHint = preferences.hintLevel === "hide" && !revealOnKeyboard;
  const dimHint = preferences.hintLevel === "fade" && !revealOnKeyboard;

  // Session summary metrics
  const sessionStats = useMemo(() => {
    const total = history.length;
    const ok = history.filter((h) => h.correct).length;
    const acc = total > 0 ? Math.round((ok / total) * 100) : 0;
    const avgMs =
      total > 0
        ? Math.round(history.reduce((sum, h) => sum + h.reactionMs, 0) / total)
        : 0;
    return { total, ok, acc, avgMs };
  }, [history]);

  return (
    <div className="space-y-5">
      {/* Top Title & Session Telemetry */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Chip size="sm" color="warning" variant="soft">
              <Chip.Label>Cấp độ 1 · Phản xạ phím đơn lẻ</Chip.Label>
            </Chip>
            <span className="text-xs text-[var(--muted)]">
              {pool.length} phím đang hoạt động
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Luyện Phím Tắt Đơn Lẻ
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} />
              {sessionStats.ok}/{sessionStats.total} ({sessionStats.acc}%)
            </span>
            <span className="text-[var(--border)]">|</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={15} />
              Chuỗi: {streak} (Max {bestStreak})
            </span>
            <span className="text-[var(--border)]">|</span>
            <span className="font-mono text-sky-400">
              {sessionStats.avgMs > 0 ? `${sessionStats.avgMs}ms` : "— ms"}
            </span>
          </div>
          {history.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                setHistory([]);
                setStreak(0);
              }}
            >
              <HugeiconsIcon icon={RefreshIcon} size={15} />
              Đặt lại phiên
            </Button>
          )}
        </div>
      </div>

      {/* Category Filter Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant={category === "all" ? "primary" : "secondary"}
          onPress={() => setCategory("all")}
        >
          Tất cả nhóm
        </Button>
        {HOTKEY_CATEGORY_GROUPS.map((g) => (
          <Button
            key={g.id}
            size="sm"
            variant={category === g.id ? "primary" : "secondary"}
            onPress={() => setCategory(g.id)}
          >
            {g.titleVi}
          </Button>
        ))}
      </div>

      {/* Controls Bar (Hint level + Adaptive + Keyboard Lock) */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentTarget?.primary.browserConflict}
      />

      {/* Main Prompt Card */}
      {!currentTarget ? (
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <Card.Content className="space-y-3">
            <p className="text-base font-semibold">
              Nhóm này hiện không có phím tắt nào được bật hoặc gán phím.
            </p>
            <p className="text-sm text-[var(--muted)]">
              Hãy chọn nhóm khác hoặc vào Quản lý Hồ sơ .rkp để bật lại các phím đã loại trừ.
            </p>
            <div>
              <Link href="/profiles">
                <Button variant="primary" size="sm">
                  Mở Quản lý Hồ sơ .rkp
                </Button>
              </Link>
            </div>
          </Card.Content>
        </Card>
      ) : (
        <Card
          variant="default"
          className={cn(
            "relative overflow-hidden border-2 bg-[var(--surface)] transition-colors duration-150 shadow-xl",
            feedback.kind === "correct"
              ? "border-emerald-400 bg-emerald-500/[0.06]"
              : feedback.kind === "wrong"
                ? "border-rose-400 bg-rose-500/[0.06]"
                : feedback.kind === "awaiting-double-tap"
                  ? "border-sky-400 bg-sky-500/[0.06]"
                  : "border-amber-400/40"
          )}
        >
          <Card.Content className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
            <div className="flex flex-col items-center gap-3">
              <AoeIcon
                src={currentTarget.meta.icon}
                alt={currentTarget.meta.nameVi}
                size={72}
                rounded="lg"
                className="ring-2 ring-amber-400/40 shadow-lg"
              />
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-widest text-amber-500">
                  Hãy bấm phím tắt cho lệnh
                </div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {currentTarget.meta.nameVi}
                </h2>
                <div className="text-xs text-[var(--muted)]">
                  {currentTarget.meta.nameEn} ·{" "}
                  <span className="text-[var(--foreground)]/80">
                    {currentTarget.meta.shortVi}
                  </span>
                </div>
              </div>
            </div>

            {/* Dynamic Prompt / Feedback Area */}
            <div className="min-h-[60px] flex flex-col items-center justify-center gap-2">
              {feedback.kind === "idle" && (
                <>
                  {preferences.hintLevel === "show" && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--muted)]">Gợi ý:</span>
                      <KeycapBadge combo={currentTarget.primary} size="lg" tone="accent" />
                    </div>
                  )}
                  {preferences.hintLevel === "fade" && (
                    <div className="flex items-center gap-2 opacity-40 transition-opacity hover:opacity-80">
                      <span className="text-xs text-[var(--muted)]">Gợi ý mờ:</span>
                      <KeycapBadge combo={currentTarget.primary} size="md" tone="muted" />
                    </div>
                  )}
                  {preferences.hintLevel === "hide" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1 text-xs text-[var(--muted)]">
                      <HugeiconsIcon icon={Target01Icon} size={14} />
                      Đang chờ bạn bấm phím trực tiếp...
                    </span>
                  )}
                </>
              )}

              {feedback.kind === "awaiting-double-tap" && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-sky-400/60 bg-sky-500/15 px-4 py-2 text-sm font-bold text-sky-500">
                  Bấm đúp (1/2) — Gõ thêm 1 lần nữa thật nhanh!
                </div>
              )}

              {feedback.kind === "correct" && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 text-emerald-500">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={22} strokeWidth={2.2} />
                  <span className="text-base font-bold">Chính xác!</span>
                  <KeycapBadge combo={feedback.matched} size="md" tone="success" />
                  <Chip size="sm" color="success" variant="soft">
                    <Chip.Label className="font-mono font-bold">
                      {feedback.reactionMs} ms
                    </Chip.Label>
                  </Chip>
                </div>
              )}

              {feedback.kind === "wrong" && (
                <div className="flex flex-col items-center gap-2">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-rose-500">
                    <HugeiconsIcon icon={CancelCircleIcon} size={20} strokeWidth={2.2} />
                    <span className="text-sm font-bold">
                      Bạn vừa bấm <code className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono">{feedback.pressedLabel}</code> — Đáp án đúng là:
                    </span>
                    <KeycapBadge combo={currentTarget.primary} size="md" tone="accent" />
                  </div>
                  <p className="max-w-xl text-xs text-[var(--muted)]">
                    Nhìn vị trí phím sáng <strong className="text-amber-500">màu vàng</strong> trên bàn phím bên dưới rồi bấm lại đúng phím đó để khắc sâu trí nhớ cơ bắp!
                  </p>
                </div>
              )}
            </div>

            {/* Tactical Note + Skip Action */}
            <div className="flex w-full flex-col items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-3 text-xs sm:flex-row">
              <span className="text-left text-[var(--muted)]">
                <strong>Valdemar:</strong> {currentTarget.meta.valdemarNoteVi}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onPress={() => loadNextQuestion(currentTarget.id)}
                className="shrink-0"
              >
                Câu tiếp theo
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
              </Button>
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Visual Keyboard & Mouse — ALWAYS shows live presses + target/answer reveal */}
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
      />

      {/* Recent Attempts Log */}
      {history.length > 0 && (
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)]">
          <Card.Header className="pb-2">
            <Card.Title className="flex items-center gap-2 text-sm font-bold">
              <HugeiconsIcon icon={TrophyIcon} size={16} className="text-amber-500" />
              Lịch sử phản xạ gần nhất ({history.length} lượt)
            </Card.Title>
          </Card.Header>
          <Card.Content className="flex flex-wrap gap-2">
            {history.slice(0, 12).map((item, idx) => (
              <div
                key={`${item.targetId}-${idx}`}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs",
                  item.correct
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
                    : "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-200"
                )}
              >
                <span className="font-medium">{item.labelVi}</span>
                <code className="font-mono font-bold">{item.expectedLabel}</code>
                <span className="font-mono text-[10px] opacity-80">
                  {item.reactionMs}ms
                </span>
              </div>
            ))}
          </Card.Content>
        </Card>
      )}
    </div>
  );
}
