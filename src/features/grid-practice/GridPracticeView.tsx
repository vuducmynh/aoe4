"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Chip, Switch } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  FireIcon,
  Grid02Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import {
  CIVILIZATIONS,
  GRID_CONTEXTS,
  resolveGridForCiv,
  type GridContextType,
  type GridSlotItem,
} from "@/domains/aoe4";
import {
  evaluatePracticeInput,
  pickNextAdaptiveItem,
  snapshotFromKeyboardEvent,
  type InputSnapshot,
} from "@/domains/practice";
import {
  createComboFromSpec,
  resolveCommandCombos,
  type NormalizedKeyCombo,
} from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { CommandCardGrid, InteractiveKeyboard } from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { cn } from "@/shared/utils/cn";

interface GridDrillTarget {
  id: string;
  slot: GridSlotItem;
  contextId: GridContextType;
  contextNameVi: string;
  /** Step 0 (optional prefix, e.g. Q for Build Age I, or 6 for Barracks) + final grid key */
  steps: Array<{ labelVi: string; combo: NormalizedKeyCombo }>;
}

export function GridPracticeView() {
  const {
    activeProfile,
    masteryMap,
    preferences,
    setHintLevel,
    updatePreferences,
    recordAttempt,
  } = useApp();

  const [selectedCivCode, setSelectedCivCode] = useState<string>(
    preferences.selectedCiv || "standard"
  );
  const [selectedContext, setSelectedContext] = useState<
    GridContextType | "all-build"
  >("all-build");
  const [requirePrefix, setRequirePrefix] = useState<boolean>(true);
  const [currentTarget, setCurrentTarget] = useState<GridDrillTarget | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [wrongInfo, setWrongInfo] = useState<{ label: string; code: string } | null>(null);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState({ ok: 0, total: 0 });

  const startRef = useRef<number>(Date.now());
  const missedRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);

  const selectedCiv = useMemo(
    () => CIVILIZATIONS.find((c) => c.code === selectedCivCode) ?? CIVILIZATIONS[0],
    [selectedCivCode]
  );

  // Build active pool of grid drill targets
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

      // Resolve optional prefix combo (Age menu Q/W/E/R OR building hotkey from .rkp!)
      let prefixStep: { labelVi: string; combo: NormalizedKeyCombo } | null = null;
      if (requirePrefix) {
        if (ctxMeta.ageMenuKey) {
          prefixStep = {
            labelVi: `Mở bảng ${ctxMeta.nameVi.split("—")[1]?.trim() ?? ctxMeta.nameVi}`,
            combo: createComboFromSpec(ctxMeta.ageMenuKey),
          };
        } else if (ctxMeta.triggerCommand) {
          const fromRkp = resolveCommandCombos(activeProfile, ctxMeta.triggerCommand);
          const triggerCombo =
            fromRkp[0] ??
            (ctxMeta.triggerKeyFallback
              ? createComboFromSpec(ctxMeta.triggerKeyFallback)
              : null);
          if (triggerCombo) {
            prefixStep = {
              labelVi: `Chọn ${ctxMeta.nameVi}`,
              combo: triggerCombo,
            };
          }
        }
      }

      for (const slot of slots) {
        // If user has fullyRemappable .rkp AND slot maps to rkpCommand, honor custom key!
        let keyCombo = createComboFromSpec(slot.defaultKey);
        if (activeProfile.fullyRemappable && slot.rkpCommand) {
          const custom = resolveCommandCombos(activeProfile, slot.rkpCommand);
          if (custom[0]) keyCombo = custom[0];
        }

        const steps = prefixStep
          ? [prefixStep, { labelVi: slot.nameVi, combo: keyCombo }]
          : [{ labelVi: slot.nameVi, combo: keyCombo }];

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

  const loadNext = useCallback(
    (lastId: string | null) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const next = pickNextAdaptiveItem({
        pool,
        masteryMap,
        lastId,
        adaptiveEnabled: preferences.adaptiveEnabled,
      });
      setCurrentTarget(next);
      setStepIdx(0);
      setStatus("idle");
      setWrongInfo(null);
      missedRef.current = false;
      startRef.current = Date.now();
    },
    [masteryMap, pool, preferences.adaptiveEnabled]
  );

  useEffect(() => {
    if (!currentTarget || !pool.some((p) => p.id === currentTarget.id)) {
      loadNext(null);
    }
  }, [currentTarget, loadNext, pool]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const currentStep = currentTarget?.steps[stepIdx];

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (!currentTarget || !currentStep || status === "correct") return;

      const { result } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: [currentStep.combo],
        pendingDoubleTap: null,
      });

      if (result.status === "ignore") return;

      if (result.status === "correct") {
        setWrongInfo(null);
        const isLast = stepIdx >= currentTarget.steps.length - 1;
        if (isLast) {
          const ms = Date.now() - startRef.current;
          playPracticeSound("correct", preferences.soundEnabled);
          setLastReactionMs(ms);
          setStatus("correct");
          if (!missedRef.current) {
            setStreak((s) => s + 1);
            setScore((prev) => ({ ok: prev.ok + 1, total: prev.total + 1 }));
            void recordAttempt(currentTarget.id, true, ms);
          }
          timerRef.current = window.setTimeout(() => {
            loadNext(currentTarget.id);
          }, 560);
        } else {
          playPracticeSound("step", preferences.soundEnabled);
          setStepIdx((i) => i + 1);
          setStatus("idle");
        }
      } else if (result.status === "wrong") {
        playPracticeSound("wrong", preferences.soundEnabled);
        setWrongInfo({ label: result.pressedLabel, code: result.pressedCode });
        setStatus("wrong");
        if (!missedRef.current) {
          missedRef.current = true;
          setStreak(0);
          setScore((prev) => ({ ok: prev.ok, total: prev.total + 1 }));
          void recordAttempt(currentTarget.id, false, Date.now() - startRef.current);
        }
      }
    },
    [
      currentStep,
      currentTarget,
      loadNext,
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
      if (e.ctrlKey || e.altKey || /^F[1-6]$/.test(e.code) || e.code === "Tab") {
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
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
    };
  }, [handleInput]);

  // Slots currently visible on the 3x5 Command Card
  const visibleContextSlots = useMemo(() => {
    const ctxId = currentTarget?.contextId ?? (selectedContext === "all-build" ? "build-age-1" : selectedContext);
    return resolveGridForCiv(selectedCivCode, ctxId);
  }, [currentTarget, selectedCivCode, selectedContext]);

  const reveal = status === "wrong" || status === "correct";
  const isAtFinalGridStep =
    currentTarget !== null && stepIdx === currentTarget.steps.length - 1;

  const stepBadges = useMemo(() => {
    if (!currentTarget) return {};
    if (preferences.hintLevel === "hide" && !reveal) return {};
    const b: Record<string, number[]> = {};
    currentTarget.steps.forEach((s, i) => {
      const code = s.combo.code;
      if (!b[code]) b[code] = [];
      b[code].push(i + 1);
    });
    return b;
  }, [currentTarget, preferences.hintLevel, reveal]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Chip size="sm" color="accent" variant="soft">
              <Chip.Label>Kiểu Aegis · Lưới 3×5 chuẩn AOE4</Chip.Label>
            </Chip>
            <span className="text-xs text-[var(--muted)]">
              {CIVILIZATIONS.length} nền văn minh · {pool.length} lệnh trong bộ luyện
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Luyện Lưới Grid Xây Nhà & Xin Quân
          </h1>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} />
            {score.ok}/{score.total}
          </span>
          <span className="text-[var(--border)]">|</span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
            <HugeiconsIcon icon={FireIcon} size={15} />
            Chuỗi: {streak}
          </span>
          <span className="text-[var(--border)]">|</span>
          <span className="font-mono text-sky-400">
            {lastReactionMs ? `${lastReactionMs}ms` : "— ms"}
          </span>
        </div>
      </div>

      {/* Civilization Picker Strip with Official Offline Flags */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Chọn Nền Văn Minh (Civilization):
          </span>
          <Switch
            size="sm"
            isSelected={requirePrefix}
            onChange={(val) => setRequirePrefix(val)}
          >
            <Switch.Content className="flex items-center gap-2 text-xs font-medium">
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span>Yêu cầu bấm phím mở Đời / Chọn nhà trước (2 bước thực chiến)</span>
            </Switch.Content>
          </Switch>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CIVILIZATIONS.map((civ) => {
            const active = civ.code === selectedCivCode;
            return (
              <button
                key={civ.code}
                type="button"
                onClick={() => {
                  setSelectedCivCode(civ.code);
                  void updatePreferences({ selectedCiv: civ.code });
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "border-amber-400 bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/50"
                    : "border-[var(--border)] bg-[var(--background)]/60 text-[var(--foreground)]/85 hover:border-amber-400/40"
                )}
              >
                <AoeIcon src={civ.flag} alt={civ.nameVi} size={18} rounded="sm" />
                <span>{civ.nameVi}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/[0.06] px-3 py-2 text-xs text-[var(--muted)]">
          <HugeiconsIcon icon={SparklesIcon} size={15} className="shrink-0 text-amber-500" />
          <span>
            <strong className="text-[var(--foreground)]">{selectedCiv.nameVi}:</strong>{" "}
            {selectedCiv.hotkeyTipVi}
          </span>
        </div>
      </div>

      {/* Grid Context Filter (Ages I-IV & Production Buildings) */}
      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant={selectedContext === "all-build" ? "primary" : "secondary"}
          onPress={() => setSelectedContext("all-build")}
        >
          <HugeiconsIcon icon={Grid02Icon} size={14} />
          Tất cả Xây dựng Đời I–IV
        </Button>
        {GRID_CONTEXTS.map((ctx) => (
          <Button
            key={ctx.id}
            size="sm"
            variant={selectedContext === ctx.id ? "primary" : "secondary"}
            onPress={() => setSelectedContext(ctx.id)}
          >
            {ctx.nameVi}
          </Button>
        ))}
      </div>

      {/* Controls Bar */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentStep?.combo.browserConflict}
      />

      {/* Arena Split Layout: Left Prompt + Right 3x5 Command Card */}
      {currentTarget && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Prompt Card */}
          <Card
            variant="default"
            className={cn(
              "border-2 bg-[var(--surface)] shadow-lg lg:col-span-7",
              status === "correct"
                ? "border-emerald-400 bg-emerald-500/[0.06]"
                : status === "wrong"
                  ? "border-rose-400 bg-rose-500/[0.06]"
                  : "border-amber-400/40"
            )}
          >
            <Card.Content className="flex h-full flex-col items-center justify-between gap-4 p-6 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Chip size="sm" variant="soft" color="accent">
                  <Chip.Label>{currentTarget.contextNameVi}</Chip.Label>
                </Chip>
                <Chip size="sm" variant="soft">
                  <Chip.Label>Đời {currentTarget.slot.age}</Chip.Label>
                </Chip>
              </div>

              <div className="flex flex-col items-center gap-3">
                <AoeIcon
                  src={currentTarget.slot.icon}
                  alt={currentTarget.slot.nameVi}
                  size={80}
                  rounded="lg"
                  className="ring-2 ring-amber-400/45 shadow-lg"
                />
                <div>
                  <h2 className="text-2xl font-bold sm:text-3xl">
                    {currentTarget.slot.nameVi}
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    {currentTarget.slot.nameEn} — {currentTarget.slot.hintVi}
                  </p>
                </div>
              </div>

              {/* Step Chain Indicator */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {currentTarget.steps.map((s, idx) => {
                  const done = status === "correct" || idx < stepIdx;
                  const active = status !== "correct" && idx === stepIdx;
                  const showKey =
                    done || reveal || preferences.hintLevel !== "hide";
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      {idx > 0 && (
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={16}
                          className="text-[var(--muted)]"
                        />
                      )}
                      <div
                        className={cn(
                          "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold",
                          done
                            ? "border-emerald-400 bg-emerald-500/15 text-emerald-500"
                            : active
                              ? "border-amber-400 bg-amber-500/15 text-amber-500"
                              : "border-[var(--border)] bg-[var(--background)]/60 text-[var(--muted)]"
                        )}
                      >
                        <span>
                          B{idx + 1}: {s.labelVi}
                        </span>
                        {showKey ? (
                          <KeycapBadge
                            combo={s.combo}
                            size="sm"
                            tone={done ? "success" : active ? "accent" : "muted"}
                            className={
                              !done && !reveal && preferences.hintLevel === "fade"
                                ? "opacity-40"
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
              </div>

              {/* Feedback Strip */}
              <div className="min-h-[28px] flex items-center justify-center">
                {status === "correct" && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-500">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} />
                    Chính xác! ({lastReactionMs} ms)
                  </span>
                )}
                {status === "wrong" && wrongInfo && currentStep && (
                  <span className="inline-flex flex-wrap items-center justify-center gap-1.5 text-sm font-semibold text-rose-500">
                    <HugeiconsIcon icon={CancelCircleIcon} size={18} />
                    Bạn bấm <code>{wrongInfo.label}</code> — Cần bấm{" "}
                    <KeycapBadge combo={currentStep.combo} size="sm" tone="accent" />
                  </span>
                )}
              </div>

              <Button
                size="sm"
                variant="ghost"
                onPress={() => loadNext(currentTarget.id)}
              >
                Bỏ qua / Câu tiếp
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
              </Button>
            </Card.Content>
          </Card>

          {/* Official 3x5 Command Card Visualizer */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <CommandCardGrid
              slots={visibleContextSlots}
              titleVi={currentTarget.contextNameVi}
              activeSlotId={isAtFinalGridStep || reveal ? currentTarget.slot.id : null}
              correctSlotId={status === "correct" ? currentTarget.slot.id : null}
              wrongKeyLabel={status === "wrong" ? wrongInfo?.label : null}
              hintLevel={preferences.hintLevel}
              revealAnswer={reveal}
              onSlotClick={(slot) => {
                if (!currentStep) return;
                const combo = createComboFromSpec(slot.defaultKey);
                handleInput({
                  code: combo.code,
                  isMouse: false,
                  ctrl: false,
                  shift: false,
                  alt: false,
                  timestamp: Date.now(),
                });
              }}
            />
          </div>
        </div>
      )}

      {/* Visual Interactive Keyboard */}
      <InteractiveKeyboard
        targetCombos={currentStep ? [currentStep.combo] : []}
        pressedCodes={pressedCodes}
        correctCodes={
          status === "correct" && currentTarget
            ? new Set(currentTarget.steps.map((s) => s.combo.code))
            : new Set()
        }
        wrongCodes={
          status === "wrong" && wrongInfo ? new Set([wrongInfo.code]) : new Set()
        }
        stepBadges={stepBadges}
        showZoneColors={false}
        showValdemarHints={false}
        dimTargetHint={preferences.hintLevel === "fade" && !reveal}
        hideTargetHint={preferences.hintLevel === "hide" && !reveal}
        onKeyClick={(code) =>
          handleInput({
            code,
            isMouse: false,
            ctrl: false,
            shift: false,
            alt: false,
            timestamp: Date.now(),
          })
        }
      />
    </div>
  );
}
