"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Switch } from "@heroui/react";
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
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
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
  const [civPickerOpen, setCivPickerOpen] = useState(false);
  const [civSearch, setCivSearch] = useState("");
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

  useEffect(() => {
    if (civParam && CIVILIZATIONS.some((c) => c.code === civParam)) {
      setSelectedCivCode(civParam);
    }
  }, [civParam]);

  const selectedCiv = useMemo(
    () => CIVILIZATIONS.find((c) => c.code === selectedCivCode) ?? CIVILIZATIONS[0],
    [selectedCivCode]
  );

  const filteredCivs = useMemo(
    () =>
      filterAndSortFuzzy(CIVILIZATIONS, civSearch, (c) => [
        c.nameVi,
        c.nameEn,
        c.code,
      ]),
    [civSearch]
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
      if (!currentTarget || !currentStep || status === "correct" || civPickerOpen) return;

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
          }, 500);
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
      civPickerOpen,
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
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") return;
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
    <div className="space-y-3.5">
      {/* Compact 1-Row Civ + Context + Hint Toolbar */}
      <ArenaControlsBar
        hintLevel={preferences.hintLevel}
        onHintLevelChange={(lvl) => void setHintLevel(lvl)}
        adaptiveEnabled={preferences.adaptiveEnabled}
        onAdaptiveChange={(v) => void updatePreferences({ adaptiveEnabled: v })}
        activeConflict={currentStep?.combo.browserConflict}
        leftSlot={
          <>
            {/* Searchable Civ Trigger */}
            <button
              type="button"
              onClick={() => setCivPickerOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/10 px-2.5 text-xs font-bold text-[var(--foreground)] cursor-pointer hover:bg-amber-500/15"
            >
              <AoeIcon src={selectedCiv.flag} alt={selectedCiv.nameVi} size={18} rounded="sm" />
              <span>{selectedCiv.nameVi}</span>
              <span className="text-[10px] text-[var(--muted)]">▾</span>
            </button>

            {/* Compact Context Dropdown */}
            <select
              aria-label="Chọn bảng lưới Grid"
              value={selectedContext}
              onChange={(e) =>
                setSelectedContext(e.target.value as GridContextType | "all-build")
              }
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs font-semibold text-[var(--foreground)] focus:border-amber-400 focus:outline-none"
            >
              <option value="all-build">Xây dựng Đời I–IV</option>
              {GRID_CONTEXTS.map((ctx) => (
                <option key={ctx.id} value={ctx.id}>
                  {ctx.nameVi}
                </option>
              ))}
            </select>

            <Switch
              size="sm"
              isSelected={requirePrefix}
              onChange={(val) => setRequirePrefix(val)}
            >
              <Switch.Content className="flex items-center gap-1.5 text-xs font-medium">
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <span>Bấm cả phím mở bảng</span>
              </Switch.Content>
            </Switch>
          </>
        }
      />

      {/* Collapsible Searchable Civilization Drawer */}
      {civPickerOpen && (
        <div className="rounded-xl border border-amber-400/40 bg-[var(--surface)] p-3 shadow-lg space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              autoFocus
              value={civSearch}
              onChange={(e) => setCivSearch(e.target.value)}
              placeholder="Tìm nền văn minh (VN không dấu hoặc EN: dong la ma, byz, mongol, delhi, nhat...)"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:max-w-md"
            />
            <Button size="sm" variant="ghost" onPress={() => setCivPickerOpen(false)}>
              Đóng
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filteredCivs.map((civ) => (
              <button
                key={civ.code}
                type="button"
                onClick={() => {
                  setSelectedCivCode(civ.code);
                  setCivPickerOpen(false);
                  setCivSearch("");
                  void updatePreferences({ selectedCiv: civ.code });
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  civ.code === selectedCivCode
                    ? "border-amber-400 bg-amber-500/15 text-amber-500"
                    : "border-[var(--border)] bg-[var(--background)]/65 hover:border-amber-400/45"
                )}
              >
                <AoeIcon src={civ.flag} alt={civ.nameVi} size={18} rounded="sm" />
                <span>{civ.nameVi}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Above-the-Fold Split Arena: Prompt + 3x5 Command Card */}
      {currentTarget && (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <Card
            variant="default"
            className={cn(
              "border-2 bg-[var(--surface)] shadow-lg lg:col-span-7",
              status === "correct"
                ? "border-emerald-400 bg-emerald-500/[0.06]"
                : status === "wrong"
                  ? "border-rose-400 bg-rose-500/[0.06]"
                  : "border-amber-400/35"
            )}
          >
            <Card.Content className="flex h-full flex-col items-center justify-between gap-3 p-5 text-center">
              <div className="flex w-full items-center justify-between text-xs text-[var(--muted)]">
                <span>
                  {currentTarget.contextNameVi} · Đời {currentTarget.slot.age}
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
                    {score.ok}/{score.total}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                    <HugeiconsIcon icon={FireIcon} size={14} />
                    {streak}
                  </span>
                  <span className="font-mono text-sky-400">
                    {lastReactionMs ? `${lastReactionMs}ms` : "—"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <AoeIcon
                  src={currentTarget.slot.icon}
                  alt={currentTarget.slot.nameVi}
                  size={68}
                  rounded="lg"
                  className="ring-2 ring-amber-400/45"
                />
                <div className="text-left">
                  <h2 className="text-2xl font-extrabold">{currentTarget.slot.nameVi}</h2>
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
                              : "border-[var(--border)] bg-[var(--background)]/60 text-[var(--muted)]"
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
              </div>

              <div className="flex min-h-[26px] w-full items-center justify-between">
                <span />
                <div>
                  {status === "correct" && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
                      Chính xác ({lastReactionMs}ms)
                    </span>
                  )}
                  {status === "wrong" && wrongInfo && currentStep && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-500">
                      <HugeiconsIcon icon={CancelCircleIcon} size={16} />
                      Nhầm <code>{wrongInfo.label}</code> →{" "}
                      <KeycapBadge combo={currentStep.combo} size="sm" tone="accent" />
                    </span>
                  )}
                </div>
                <Button size="sm" variant="ghost" onPress={() => loadNext(currentTarget.id)}>
                  Bỏ qua
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Button>
              </div>
            </Card.Content>
          </Card>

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
