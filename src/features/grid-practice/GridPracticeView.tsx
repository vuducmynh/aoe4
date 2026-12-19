"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  evaluatePracticeInput,
  isSafeAppNavKey,
  pickNextAdaptiveItem,
  preventBrowserDefaultForPractice,
  shouldIgnorePracticeKeyEvent,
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
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { PillSelect, type PillSelectOption } from "@/shared/ui/PillSelect";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { cn } from "@/shared/utils/cn";

interface GridDrillTarget {
  id: string;
  slot: GridSlotItem;
  contextId: GridContextType;
  contextNameVi: string;
  steps: Array<{ labelVi: string; combo: NormalizedKeyCombo }>;
}

function GridPracticeInner() {
  const searchParams = useSearchParams();
  const civParam = searchParams.get("civ");

  const {
    activeProfile,
    masteryMap,
    preferences,
    setHintLevel,
    updatePreferences,
    recordAttempt,
  } = useApp();

  const [selectedCivCode, setSelectedCivCode] = useState<string>(
    civParam && CIVILIZATIONS.some((c) => c.code === civParam)
      ? civParam
      : preferences.selectedCiv || "standard"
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
  const [missCountOnCurrent, setMissCountOnCurrent] = useState(0);

  const startRef = useRef<number>(Date.now());
  const missedRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);

  useEffect(() => {
    if (civParam && CIVILIZATIONS.some((c) => c.code === civParam)) {
      setSelectedCivCode(civParam);
    }
  }, [civParam]);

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

      let prefixStep: { labelVi: string; combo: NormalizedKeyCombo } | null = null;
      if (requirePrefix) {
        if (ctxMeta.ageMenuKey) {
          prefixStep = {
            labelVi: ctxMeta.nameVi.split("—")[1]?.trim() ?? ctxMeta.nameVi,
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
            prefixStep = { labelVi: ctxMeta.nameVi, combo: triggerCombo };
          }
        }
      }

      for (const slot of slots) {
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
      transitioningRef.current = false;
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
      setMissCountOnCurrent(0);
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
      if (
        !currentTarget ||
        !currentStep ||
        transitioningRef.current ||
        status === "correct"
      ) {
        return;
      }

      const { result } = evaluatePracticeInput({
        input: snapshot,
        acceptedCombos: [currentStep.combo],
        pendingDoubleTap: null,
      });

      if (result.status === "ignore") return;

      if (result.status === "correct") {
        setWrongInfo(null);
        setMissCountOnCurrent(0);
        const isLast = stepIdx >= currentTarget.steps.length - 1;
        if (isLast) {
          const ms = Date.now() - startRef.current;
          playPracticeSound("correct", preferences.soundEnabled);
          setLastReactionMs(ms);
          setStatus("correct");
          transitioningRef.current = true;
          if (!missedRef.current) {
            setStreak((s) => s + 1);
            setScore((prev) => ({ ok: prev.ok + 1, total: prev.total + 1 }));
            void recordAttempt(currentTarget.id, true, ms);
          }
          timerRef.current = window.setTimeout(() => {
            transitioningRef.current = false;
            loadNext(currentTarget.id);
          }, 460);
        } else {
          playPracticeSound("step", preferences.soundEnabled, stepIdx);
          setStepIdx((i) => i + 1);
          setStatus("idle");
        }
      } else if (result.status === "wrong") {
        playPracticeSound("wrong", preferences.soundEnabled);
        setMissCountOnCurrent((c) => c + 1);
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
    const expectedCombos = currentStep ? [currentStep.combo] : [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnorePracticeKeyEvent(e, expectedCombos)) return;

      if (currentTarget && isSafeAppNavKey(e, expectedCombos, "ArrowRight")) {
        e.preventDefault();
        playPracticeSound("skip", preferences.soundEnabled);
        loadNext(currentTarget.id);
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
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onBlur);
    };
  }, [currentStep, currentTarget, handleInput, loadNext, preferences.soundEnabled]);

  const visibleContextSlots = useMemo(() => {
    const ctxId =
      currentTarget?.contextId ??
      (selectedContext === "all-build" ? "build-age-1" : selectedContext);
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
    <div className="flex flex-1 flex-col justify-between gap-4">
      {/* Sleek 1-Row HUD Bar using PillSelect (Zero raw <select>!) */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentStep?.combo.browserConflict}
        leftSlot={
          <>
            <PillSelect
              ariaLabel="Chọn nền văn minh"
              value={selectedCivCode}
              options={civOptions}
              onChange={(code) => {
                setSelectedCivCode(code);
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
                  "inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold leading-none transition-colors cursor-pointer",
                  requirePrefix
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-500"
                    : "border-[var(--border)] bg-[var(--background)]/75 text-[var(--muted)]"
                )}
              >
                {requirePrefix ? "2 bước" : "1 bước"}
              </button>
            </AppTooltip>
          </>
        }
        rightSlot={
          <div className="flex items-center gap-2.5 pr-1 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
              {score.ok}/{score.total}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              {streak}
            </span>
            {lastReactionMs && (
              <span className="hidden font-mono text-sky-400 sm:inline">
                {lastReactionMs}ms
              </span>
            )}
          </div>
        }
      />

      {/* Open Split Stage: Target Focus + Authentic 3×5 Command Card */}
      {currentTarget && (
        <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
          <div className="relative flex flex-col items-center justify-center gap-3.5 py-2 text-center lg:col-span-7">
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute top-1/2 left-1/2 -z-10 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl",
                status === "correct"
                  ? "bg-emerald-500/25"
                  : status === "wrong"
                    ? "bg-rose-500/25"
                    : "bg-amber-500/12"
              )}
            />

            <span className="text-xs font-semibold text-[var(--muted)]">
              {currentTarget.contextNameVi} · Đời {currentTarget.slot.age}
            </span>

            <div className="flex items-center gap-4">
              <AoeIcon
                src={currentTarget.slot.icon}
                alt={currentTarget.slot.nameVi}
                size={72}
                rounded="lg"
                className={cn(
                  "shadow-xl ring-2",
                  status === "correct"
                    ? "ring-emerald-400"
                    : status === "wrong"
                      ? "animate-shake ring-rose-400"
                      : "ring-amber-400/45"
                )}
              />
              <div className="text-left">
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {currentTarget.slot.nameVi}
                </h1>
                <p className="text-xs text-[var(--muted)]">
                  {currentTarget.slot.nameEn}
                </p>
              </div>
            </div>

            {/* Steps */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentTarget.steps.map((s, idx) => {
                const done = status === "correct" || idx < stepIdx;
                const active = status !== "correct" && idx === stepIdx;
                const showKey = done || reveal || preferences.hintLevel !== "hide";
                return (
                  <div key={idx} className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        className="text-[var(--muted)]"
                      />
                    )}
                    <div
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold",
                        done
                          ? "border-emerald-400 bg-emerald-500/15 text-emerald-500"
                          : active
                            ? "border-amber-400 bg-amber-500/15 text-amber-500"
                            : "border-[var(--border)] bg-[var(--surface)]/70 text-[var(--muted)]"
                      )}
                    >
                      <span>{s.labelVi}</span>
                      {showKey ? (
                        <KeycapBadge
                          combo={s.combo}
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
                  onClick={() => {
                    playPracticeSound("skip", preferences.soundEnabled);
                    loadNext(currentTarget.id);
                  }}
                  aria-label="Bỏ qua"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                </button>
              </AppTooltip>
            </div>

            <div className="flex min-h-[24px] items-center justify-center">
              {status === "correct" && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
                  Chính xác ({lastReactionMs}ms)
                </span>
              )}
              {status === "wrong" && wrongInfo && currentStep && (
                <div className="flex flex-col items-center gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-500">
                    <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                    Nhầm <code>{wrongInfo.label}</code> →{" "}
                    <KeycapBadge combo={currentStep.combo} size="sm" tone="accent" />
                  </span>
                  {missCountOnCurrent >= 2 && (
                    <span className="text-[11px] text-amber-500">
                      Click ô sáng vàng trên thẻ 3×5 hoặc nhấn{" "}
                      <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px]">
                        →
                      </kbd>{" "}
                      để bỏ qua.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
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

      {/* Visual Keyboard */}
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
        compact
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

export function GridPracticeView() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Đang tải...
        </div>
      }
    >
      <GridPracticeInner />
    </Suspense>
  );
}
