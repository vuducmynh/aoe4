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
  pickNextAdaptiveItem,
  type InputSnapshot,
} from "@/domains/practice";
import {
  createComboFromSpec,
  resolveCommandCombos,
  type NormalizedKeyCombo,
} from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import { CommandCardGrid, ResponsiveKeyboardSurface } from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { ArenaStage } from "@/features/practice-shared/ArenaStage";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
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

interface PrefixButtonItem {
  id: GridContextType;
  label: string;
  combo: NormalizedKeyCombo;
}

const BUILD_AGE_PREFIX_BUTTONS: PrefixButtonItem[] = [
  { id: "build-age-1", label: "Đời I", combo: createComboFromSpec("Q") },
  { id: "build-age-2", label: "Đời II", combo: createComboFromSpec("W") },
  { id: "build-age-3", label: "Đời III", combo: createComboFromSpec("E") },
  { id: "build-age-4", label: "Đời IV", combo: createComboFromSpec("R") },
];

function GridPracticeInner() {
  const searchParams = useSearchParams();
  const civParam = searchParams.get("civ");

  const device = useDeviceProfile();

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
  const [wrongInfo, setWrongInfo] = useState<{
    label: string;
    code: string;
    missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
  } | null>(null);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const [missCountOnCurrent, setMissCountOnCurrent] = useState(0);

  const startRef = useRef<number>(Date.now());
  const missedRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);
  const transitioningRef = useRef<boolean>(false);
  const clearStickyRef = useRef<() => void>(() => {});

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

  const buildingPrefixButtons = useMemo<PrefixButtonItem[]>(() => {
    const list: PrefixButtonItem[] = [];
    for (const ctx of GRID_CONTEXTS) {
      if (!ctx.triggerCommand) continue;
      const fromRkp = resolveCommandCombos(activeProfile, ctx.triggerCommand);
      const combo =
        fromRkp[0] ??
        (ctx.triggerKeyFallback
          ? createComboFromSpec(ctx.triggerKeyFallback)
          : null);
      if (!combo) continue;
      const shortName = ctx.nameVi
        .replace(/\s*\([^)]*\)/g, "")
        .replace(/^Nâng cấp\s+/i, "")
        .replace(/^Xưởng vũ khí công thành$/i, "Xưởng CT")
        .trim();
      list.push({ id: ctx.id, label: shortName, combo });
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
      clearStickyRef.current();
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
        clearStickyRef.current();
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
        setWrongInfo({
          label: result.pressedLabel,
          code: result.pressedCode,
          missingModifiers: result.missingModifiers,
        });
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

  const expectedCombos = useMemo(
    () => (currentStep ? [currentStep.combo] : []),
    [currentStep]
  );

  const {
    pressedCodes,
    stickyModifiers,
    clearStickyModifiers,
    handleVirtualKeyClick,
  } = usePracticeInput({
    enabled: Boolean(currentTarget && currentStep),
    expectedCombos,
    onInput: handleInput,
    captureMouse: false,
    onArrowRight: () => {
      if (!currentTarget) return;
      playPracticeSound("skip", preferences.soundEnabled);
      loadNext(currentTarget.id);
    },
  });

  clearStickyRef.current = clearStickyModifiers;

  useEffect(() => {
    clearStickyModifiers();
  }, [currentTarget?.id, stepIdx, clearStickyModifiers]);

  const visibleContextSlots = useMemo(() => {
    const ctxId =
      currentTarget?.contextId ??
      (selectedContext === "all-build" ? "build-age-1" : selectedContext);
    return resolveGridForCiv(selectedCivCode, ctxId);
  }, [currentTarget, selectedCivCode, selectedContext]);

  const reveal = status === "wrong" || status === "correct";
  const isAtFinalGridStep =
    currentTarget !== null && stepIdx === currentTarget.steps.length - 1;
  const isBuildContext = Boolean(currentTarget?.contextId.startsWith("build-age-"));
  const showPhonePrefixBar =
    Boolean(currentTarget) &&
    device.hideGridKeyboard &&
    requirePrefix &&
    (currentTarget?.steps.length ?? 0) > 1;
  const activePrefixButtons = isBuildContext
    ? BUILD_AGE_PREFIX_BUTTONS
    : buildingPrefixButtons;
  const isTouch = device.inputModality === "touch";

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

  const handlePrefixButtonClick = (btn: PrefixButtonItem) => {
    if (btn.combo.ctrl || btn.combo.shift || btn.combo.alt) {
      handleInput({
        code: btn.combo.code,
        isMouse: btn.combo.isMouse,
        mouseButton: btn.combo.mouseButton,
        ctrl: btn.combo.ctrl,
        shift: btn.combo.shift,
        alt: btn.combo.alt,
        timestamp: Date.now(),
      });
      return;
    }
    handleVirtualKeyClick(
      btn.combo.code,
      btn.combo.isMouse,
      btn.combo.mouseButton
    );
  };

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
                  "touch-key inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold leading-none transition-colors cursor-pointer",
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
          <div className="flex shrink-0 items-center gap-2.5 pr-1 text-xs">
            <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-emerald-500">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
              {score.ok}/{score.total}
            </span>
            <span className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-amber-500">
              <HugeiconsIcon icon={FireIcon} size={14} />
              {streak}
            </span>
            {lastReactionMs && (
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
            tone={status}
            iconSrc={currentTarget.slot.icon}
            iconAlt={currentTarget.slot.nameVi}
            eyebrow={`${currentTarget.contextNameVi} · Đời ${currentTarget.slot.age}`}
            title={currentTarget.slot.nameVi}
            subtitle={currentTarget.slot.nameEn}
            compact={device.hideGridKeyboard}
            className="lg:col-span-7"
            feedback={
              <>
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
                      {wrongInfo.missingModifiers &&
                      wrongInfo.missingModifiers.length > 0 ? (
                        <>
                          Thiếu{" "}
                          <code className="rounded bg-cyan-500/15 px-1 font-mono text-cyan-500">
                            {wrongInfo.missingModifiers.join("+")}
                          </code>
                          !{" "}
                          {isTouch
                            ? `Chạm giữ ${wrongInfo.missingModifiers.join(" + ")} trước...`
                            : ""}
                        </>
                      ) : (
                        <>
                          Nhầm <code>{wrongInfo.label}</code> →
                        </>
                      )}{" "}
                      <KeycapBadge combo={currentStep.combo} size="sm" tone="accent" />
                    </span>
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
                            Click ô sáng vàng trên thẻ 3×5 hoặc nhấn{" "}
                            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px]">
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
                  className="touch-key inline-flex h-8 w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                </button>
              </AppTooltip>
            </div>
          </ArenaStage>

          <div className="space-y-2.5 lg:col-span-5">
            {/* Phone Portrait Touch Step-1 Prefix Bar (directly above 3x5 Grid) */}
            {showPhonePrefixBar && activePrefixButtons.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-2.5 shadow-sm">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[var(--muted)]">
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
                      wrongInfo?.code === btn.combo.code;
                    const isTargetBtn =
                      stepIdx === 0 &&
                      status !== "correct" &&
                      isExpectedCtx &&
                      (preferences.hintLevel !== "hide" || reveal);
                    const isFadedTarget =
                      isTargetBtn && preferences.hintLevel === "fade" && !reveal;

                    return (
                      <button
                        key={btn.id}
                        type="button"
                        title={`${btn.label} (${btn.combo.shortLabel})`}
                        onClick={() => handlePrefixButtonClick(btn)}
                        className={cn(
                          "aoe-keycap touch-key flex min-h-[40px] flex-col items-center justify-center rounded-xl border px-1 py-1 text-center transition-all cursor-pointer",
                          isDoneBtn
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-500 ring-1 ring-emerald-400/60"
                            : isWrongBtn
                              ? "border-rose-400 bg-rose-500/20 text-rose-500 ring-1 ring-rose-400/70 animate-shake"
                              : isTargetBtn
                                ? isFadedTarget
                                  ? "border-amber-400/50 bg-amber-500/15 text-amber-500"
                                  : "border-amber-400 bg-amber-500/20 text-amber-500 ring-2 ring-amber-400/75 shadow-[0_0_14px_rgba(245,180,45,0.25)]"
                                : "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)]"
                        )}
                      >
                        <span className="max-w-full truncate text-[10px] font-bold leading-tight min-[390px]:text-[11px]">
                          {isBuildContext
                            ? `${btn.label} (${btn.combo.shortLabel})`
                            : btn.label}
                        </span>
                        {!isBuildContext && (
                          <span className="mt-0.5 font-mono text-[10px] font-semibold opacity-80">
                            {btn.combo.shortLabel}
                          </span>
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
              activeSlotId={isAtFinalGridStep || reveal ? currentTarget.slot.id : null}
              correctSlotId={status === "correct" ? currentTarget.slot.id : null}
              wrongKeyLabel={
                status === "wrong" && isAtFinalGridStep ? wrongInfo?.label : null
              }
              hintLevel={preferences.hintLevel}
              revealAnswer={reveal}
              onSlotClick={(slot) => {
                if (!currentStep) return;
                let combo = createComboFromSpec(slot.defaultKey);
                if (activeProfile.fullyRemappable && slot.rkpCommand) {
                  const custom = resolveCommandCombos(activeProfile, slot.rkpCommand);
                  if (custom[0]) combo = custom[0];
                }
                if (combo.ctrl || combo.shift || combo.alt) {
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
                handleVirtualKeyClick(combo.code, false);
              }}
            />
          </div>
        </div>
      )}

      {/* Visual Keyboard / Touch Surface (hidden on Phone Portrait touch where 3x5 card is the direct pad) */}
      {!device.hideGridKeyboard && (
        <ResponsiveKeyboardSurface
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
