"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Delete02Icon,
  FlashIcon,
  KeyboardIcon,
  PinIcon,
  PinOffIcon,
} from "@hugeicons/core-free-icons";
import {
  evaluateLiveInspectorKey,
  getModifierFromCode,
  type InputSnapshot,
  type LiveDoubleTapTracker,
  type LiveInputEventEntry,
  type LiveSequenceStep,
} from "@/domains/practice";
import {
  analyzeProfileKeyOccupancy,
  filterFreeKeyEntries,
  type KeyOccupancyEntry,
  type ModifierFlags,
  type NormalizedKeyCombo,
} from "@/domains/rkp";
import {
  usePreferences,
  useProfile,
} from "@/features/app-shell/AppProvider";
import {
  EMPTY_COMBOS,
  EMPTY_STRING_SET,
  ResponsiveKeyboardSurface,
} from "@/features/keyboard";
import { ArenaControlsBar } from "@/features/practice-shared/ArenaControlsBar";
import { usePracticeInput } from "@/features/practice-shared/usePracticeInput";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { SearchInput } from "@/shared/ui/SearchInput";
import { playPracticeSound } from "@/shared/ui/SoundEngine";
import { ViewSuspense } from "@/shared/ui/ViewSuspense";
import { cn } from "@/shared/utils/cn";

const MAX_HISTORY_ENTRIES = 80;
const SPOTLIGHT_NORMAL_PACE_MS = 110;
const SPOTLIGHT_FAST_PACE_MS = 65;
const SPOTLIGHT_FAST_THRESHOLD = 3;
const INSPECTOR_EMPTY_COMBOS: NormalizedKeyCombo[] = [];
const EMPTY_MODIFIER_FLAGS: ModifierFlags = {
  ctrl: false,
  shift: false,
  alt: false,
};
const PURE_MODIFIER_CODES = new Set([
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
]);

type InspectorKeyboardMode = "guided" | "plain" | "free";

const MODIFIER_TOGGLES: ReadonlyArray<{
  key: keyof ModifierFlags;
  label: string;
}> = [
  { key: "ctrl", label: "Ctrl" },
  { key: "shift", label: "Shift" },
  { key: "alt", label: "Alt" },
];

function buildOccupancyTokens(
  label: string,
  modifiers: ModifierFlags
): string[] {
  const tokens: string[] = [];
  if (modifiers.ctrl) tokens.push("Ctrl");
  if (modifiers.shift) tokens.push("Shift");
  if (modifiers.alt) tokens.push("Alt");
  tokens.push(label);
  return tokens;
}

function formatCompactChipLabel(entry: KeyOccupancyEntry): string {
  return entry.comboLabel.replace(/\s*\+\s*/g, "+");
}

function formatDeltaMs(deltaMs: number | null): string | null {
  if (deltaMs === null || deltaMs < 0) return null;
  if (deltaMs < 1000) return `+${Math.round(deltaMs)}ms`;
  return `+${(deltaMs / 1000).toFixed(1)}s`;
}

function buildSnapshotCombo(entry: LiveInputEventEntry): NormalizedKeyCombo {
  const { snapshot, isDoubleTap, keyLabel, keyTokens } = entry;
  return {
    raw: keyLabel,
    code: snapshot.code,
    isMouse: snapshot.isMouse,
    mouseButton: snapshot.mouseButton,
    ctrl: snapshot.ctrl,
    shift: snapshot.shift,
    alt: snapshot.alt,
    doubleTap: isDoubleTap,
    signature: `snap:${snapshot.code}:${isDoubleTap ? "2" : "1"}`,
    tokens: keyTokens,
    displayLabel: keyLabel,
    shortLabel: keyLabel,
  };
}

function expandSnapshotCodes(snapshot: InputSnapshot): Set<string> {
  const set = new Set<string>([snapshot.code]);
  if (snapshot.ctrl) set.add("ControlLeft");
  if (snapshot.shift) set.add("ShiftLeft");
  if (snapshot.alt) set.add("AltLeft");
  return set;
}

function LiveInspectorViewInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlMode = searchParams.get("mode");
  const { activeProfile, isCustomProfile, excludedSet, resolvedCombos } =
    useProfile();
  const { preferences } = usePreferences();

  const [history, setHistory] = useState<LiveInputEventEntry[]>([]);
  const [liveEntry, setLiveEntry] = useState<LiveInputEventEntry | null>(null);
  const [pinnedSeq, setPinnedSeq] = useState<number | null>(null);
  const [queuedCount, setQueuedCount] = useState<number>(0);

  const [keyboardModeState, setKeyboardModeState] = useState<{
    forUrlMode: string | null;
    mode: InspectorKeyboardMode;
  }>(() => ({
    forUrlMode: urlMode,
    mode: urlMode === "free" ? "free" : "guided",
  }));

  const keyboardMode: InspectorKeyboardMode =
    keyboardModeState.forUrlMode === urlMode
      ? keyboardModeState.mode
      : urlMode === "free"
        ? "free"
        : "guided";

  const setKeyboardMode = useCallback(
    (next: InspectorKeyboardMode) => {
      setKeyboardModeState({ forUrlMode: urlMode, mode: next });
    },
    [urlMode]
  );

  const isFreeMode = keyboardMode === "free";

  // Free Keys Explorer state
  const [freeModifiers, setFreeModifiers] =
    useState<ModifierFlags>(EMPTY_MODIFIER_FLAGS);
  const [freeQuery, setFreeQuery] = useState("");
  const [includeReplay, setIncludeReplay] = useState(false);
  const [selectedFreeCode, setSelectedFreeCode] = useState<string | null>(null);
  const lastFreeModSourceRef = useRef<"manual" | "physical">("manual");

  const seqCounterRef = useRef<number>(1);
  const doubleTapRef = useRef<LiveDoubleTapTracker | null>(null);
  const sequenceRef = useRef<LiveSequenceStep[]>([]);
  const spotlightQueueRef = useRef<LiveInputEventEntry[]>([]);
  const drainTimerRef = useRef<number | null>(null);
  const lastSpotlightAtRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(preferences.soundEnabled);
  const drainNextRef = useRef<() => void>(() => {});

  const toggleFreeModifier = useCallback((mod: keyof ModifierFlags) => {
    lastFreeModSourceRef.current = "manual";
    setFreeModifiers((prev) => ({ ...prev, [mod]: !prev[mod] }));
  }, []);

  const resetFreeModifiers = useCallback(() => {
    lastFreeModSourceRef.current = "manual";
    setFreeModifiers(EMPTY_MODIFIER_FLAGS);
  }, []);

  const occupancyReport = useMemo(
    () =>
      isFreeMode
        ? analyzeProfileKeyOccupancy(activeProfile, freeModifiers, {
            includeReplay,
          })
        : null,
    [activeProfile, freeModifiers, includeReplay, isFreeMode]
  );

  const replayOnlyFreeCount = useMemo(() => {
    if (!occupancyReport) return 0;
    let count = 0;
    for (const entry of Object.values(occupancyReport.byCode)) {
      const gameplayCount = entry.occupants.filter((o) => !o.isReplay).length;
      if (gameplayCount === 0 && entry.replayOccupants.length > 0) {
        count++;
      }
    }
    return count;
  }, [occupancyReport]);

  const filteredFreeKeys = useMemo(() => {
    if (!occupancyReport) return [];
    return filterFreeKeyEntries(occupancyReport.freeKeys, freeQuery);
  }, [freeQuery, occupancyReport]);

  const filteredBoundKeys = useMemo(() => {
    if (!occupancyReport || !freeQuery.trim()) return [];
    return filterFreeKeyEntries(occupancyReport.boundKeys, freeQuery);
  }, [freeQuery, occupancyReport]);

  const { freeKeyHighlightCodes, freeKeyDimCodes } = useMemo(() => {
    if (!occupancyReport) {
      return {
        freeKeyHighlightCodes: undefined,
        freeKeyDimCodes: undefined,
      };
    }
    const highlight = new Set<string>(filteredFreeKeys.map((e) => e.code));
    const dim = new Set<string>();
    for (const entry of Object.values(occupancyReport.byCode)) {
      if (!highlight.has(entry.code)) {
        dim.add(entry.code);
      }
    }
    return {
      freeKeyHighlightCodes: highlight,
      freeKeyDimCodes: dim,
    };
  }, [filteredFreeKeys, occupancyReport]);

  const effectiveSelectedCode = useMemo(() => {
    if (!occupancyReport) return null;
    if (selectedFreeCode && occupancyReport.byCode[selectedFreeCode]) {
      return selectedFreeCode;
    }
    if (freeQuery.trim()) {
      if (filteredFreeKeys.length === 1) {
        return filteredFreeKeys[0].code;
      }
      if (filteredFreeKeys.length === 0 && filteredBoundKeys.length >= 1) {
        return filteredBoundKeys[0].code;
      }
    }
    return null;
  }, [
    filteredBoundKeys,
    filteredFreeKeys,
    freeQuery,
    occupancyReport,
    selectedFreeCode,
  ]);

  const selectedOccupancyEntry = useMemo(
    () =>
      occupancyReport && effectiveSelectedCode
        ? (occupancyReport.byCode[effectiveSelectedCode] ?? null)
        : null,
    [effectiveSelectedCode, occupancyReport]
  );

  const selectedOccupancyTokens = useMemo(
    () =>
      selectedOccupancyEntry
        ? buildOccupancyTokens(selectedOccupancyEntry.label, freeModifiers)
        : [],
    [freeModifiers, selectedOccupancyEntry]
  );

  const hasActiveFreeMods =
    freeModifiers.ctrl || freeModifiers.shift || freeModifiers.alt;

  useEffect(() => {
    soundEnabledRef.current = preferences.soundEnabled;
  }, [preferences.soundEnabled]);

  // Reset in-flight double-tap / combo sequence when active .rkp profile changes
  useEffect(() => {
    doubleTapRef.current = null;
    sequenceRef.current = [];
  }, [activeProfile]);

  const playEntrySound = useCallback((entry: LiveInputEventEntry) => {
    const enabled = soundEnabledRef.current;
    if (entry.completedCombos.length > 0) {
      playPracticeSound("combo-complete", enabled);
    } else if (entry.primaryMatch) {
      const hintProgress = entry.nextComboHints[0]?.completedSteps ?? 1;
      playPracticeSound("step", enabled, Math.min(Math.max(0, hintProgress - 1), 5));
    } else {
      playPracticeSound("tap", enabled);
    }
  }, []);

  useEffect(() => {
    drainNextRef.current = () => {
      drainTimerRef.current = null;
      const next = spotlightQueueRef.current.shift();
      if (!next) {
        setQueuedCount(0);
        return;
      }
      lastSpotlightAtRef.current = performance.now();
      setLiveEntry(next);
      setQueuedCount(spotlightQueueRef.current.length);
      playEntrySound(next);

      if (spotlightQueueRef.current.length > 0) {
        const delay =
          spotlightQueueRef.current.length > SPOTLIGHT_FAST_THRESHOLD
            ? SPOTLIGHT_FAST_PACE_MS
            : SPOTLIGHT_NORMAL_PACE_MS;
        drainTimerRef.current = window.setTimeout(drainNextRef.current, delay);
      }
    };
  }, [playEntrySound]);

  useEffect(() => {
    return () => {
      if (drainTimerRef.current !== null) {
        window.clearTimeout(drainTimerRef.current);
        drainTimerRef.current = null;
      }
    };
  }, []);

  const handleInput = useCallback(
    (snapshot: InputSnapshot) => {
      if (isFreeMode) {
        if (
          !snapshot.isMouse &&
          (!snapshot.code || snapshot.code === "Unidentified")
        ) {
          return;
        }
        if (!snapshot.isMouse && PURE_MODIFIER_CODES.has(snapshot.code)) {
          return;
        }
        const hasPhysicalMods = snapshot.ctrl || snapshot.shift || snapshot.alt;
        if (hasPhysicalMods) {
          lastFreeModSourceRef.current = "physical";
          setFreeModifiers({
            ctrl: snapshot.ctrl,
            shift: snapshot.shift,
            alt: snapshot.alt,
          });
        } else if (lastFreeModSourceRef.current === "physical") {
          setFreeModifiers(EMPTY_MODIFIER_FLAGS);
        }
        setSelectedFreeCode(snapshot.code);
        playPracticeSound("tap", soundEnabledRef.current);
        return;
      }

      const evaluation = evaluateLiveInspectorKey({
        snapshot,
        profile: activeProfile,
        excludedSet,
        resolvedCombos,
        prevDoubleTap: doubleTapRef.current,
        prevSequence: sequenceRef.current,
        nextSeq: seqCounterRef.current,
      });

      if (!evaluation) return;

      doubleTapRef.current = evaluation.nextDoubleTap;
      sequenceRef.current = evaluation.nextSequence;

      const { entry, coalescedPrevSeq } = evaluation;
      const finalEntry: LiveInputEventEntry =
        coalescedPrevSeq !== null ? { ...entry, seq: coalescedPrevSeq } : entry;

      if (coalescedPrevSeq === null) {
        seqCounterRef.current = finalEntry.seq + 1;
      } else {
        seqCounterRef.current = Math.max(seqCounterRef.current, finalEntry.seq + 1);
      }

      // Pressing any new key automatically unpins back to live inspection
      setPinnedSeq(null);

      // Update numbered history immediately (0 dropped keypresses)
      setHistory((prev) => {
        if (coalescedPrevSeq !== null) {
          const withoutPrev = prev.filter((item) => item.seq !== coalescedPrevSeq);
          return [finalEntry, ...withoutPrev].slice(0, MAX_HISTORY_ENTRIES);
        }
        return [finalEntry, ...prev].slice(0, MAX_HISTORY_ENTRIES);
      });

      // If coalescing an entry still waiting in the spotlight queue, upgrade it in place
      if (coalescedPrevSeq !== null) {
        const queuedIdx = spotlightQueueRef.current.findIndex(
          (item) => item.seq === coalescedPrevSeq
        );
        if (queuedIdx !== -1) {
          spotlightQueueRef.current[queuedIdx] = finalEntry;
          return;
        }
      }

      // Paced Spotlight Queue: 0ms latency when idle, smooth GPU-paced drain on rapid spam
      const now = performance.now();
      const elapsed = now - lastSpotlightAtRef.current;
      const isIdle =
        drainTimerRef.current === null &&
        spotlightQueueRef.current.length === 0 &&
        (lastSpotlightAtRef.current === 0 || elapsed >= SPOTLIGHT_NORMAL_PACE_MS);

      if (isIdle) {
        lastSpotlightAtRef.current = now;
        setLiveEntry(finalEntry);
        setQueuedCount(0);
        playEntrySound(finalEntry);
      } else {
        spotlightQueueRef.current.push(finalEntry);
        setQueuedCount(spotlightQueueRef.current.length);
        if (drainTimerRef.current === null) {
          const pace =
            spotlightQueueRef.current.length > SPOTLIGHT_FAST_THRESHOLD
              ? SPOTLIGHT_FAST_PACE_MS
              : SPOTLIGHT_NORMAL_PACE_MS;
          const remaining = Math.max(25, pace - elapsed);
          drainTimerRef.current = window.setTimeout(
            drainNextRef.current,
            remaining
          );
        }
      }
    },
    [activeProfile, excludedSet, isFreeMode, playEntrySound, resolvedCombos]
  );

  const handleFreeModeKeyClick = useCallback(
    (code: string, isMouse?: boolean) => {
      if (!isMouse) {
        const mod = getModifierFromCode(code);
        if (mod) {
          toggleFreeModifier(mod);
          playPracticeSound("tap", soundEnabledRef.current);
          return;
        }
      }
      if (occupancyReport?.byCode[code]) {
        setSelectedFreeCode(code);
        playPracticeSound("tap", soundEnabledRef.current);
      }
    },
    [occupancyReport, toggleFreeModifier]
  );

  const { stickyModifiers, clearStickyModifiers, handleVirtualKeyClick } =
    usePracticeInput({
      enabled: true,
      expectedCombos: INSPECTOR_EMPTY_COMBOS,
      onInput: handleInput,
      captureMouse: true,
    });

  const handleClearHistory = useCallback(() => {
    if (drainTimerRef.current !== null) {
      window.clearTimeout(drainTimerRef.current);
      drainTimerRef.current = null;
    }
    spotlightQueueRef.current = [];
    doubleTapRef.current = null;
    sequenceRef.current = [];
    seqCounterRef.current = 1;
    lastSpotlightAtRef.current = 0;
    clearStickyModifiers();
    setHistory([]);
    setLiveEntry(null);
    setPinnedSeq(null);
    setQueuedCount(0);
  }, [clearStickyModifiers]);

  const displayedEntry = useMemo(() => {
    if (pinnedSeq !== null) {
      const found = history.find((item) => item.seq === pinnedSeq);
      if (found) return found;
    }
    return liveEntry;
  }, [history, liveEntry, pinnedSeq]);

  const isPinned =
    pinnedSeq !== null &&
    displayedEntry !== null &&
    displayedEntry.seq === pinnedSeq;

  const hasCompletedCombo = Boolean(
    displayedEntry && displayedEntry.completedCombos.length > 0
  );

  const keyboardTargetCombos = useMemo<readonly NormalizedKeyCombo[]>(() => {
    if (!displayedEntry || hasCompletedCombo) return EMPTY_COMBOS;
    if (displayedEntry.primaryMatch) {
      return [displayedEntry.primaryMatch.matchedCombo];
    }
    return [buildSnapshotCombo(displayedEntry)];
  }, [displayedEntry, hasCompletedCombo]);

  const keyboardCorrectCodes = useMemo<ReadonlySet<string>>(() => {
    if (!displayedEntry || !hasCompletedCombo) return EMPTY_STRING_SET;
    return expandSnapshotCodes(displayedEntry.snapshot);
  }, [displayedEntry, hasCompletedCombo]);

  const isUnboundDisplayed = Boolean(
    displayedEntry && !displayedEntry.primaryMatch && !hasCompletedCombo
  );

  const activeStickyLabels = useMemo(() => {
    const mods: string[] = [];
    if (stickyModifiers.ctrl) mods.push("Ctrl");
    if (stickyModifiers.shift) mods.push("Shift");
    if (stickyModifiers.alt) mods.push("Alt");
    return mods;
  }, [stickyModifiers]);

  const spotlightGlowClass = useMemo(() => {
    if (!displayedEntry) {
      return "bg-[radial-gradient(circle,oklch(0.769_0.188_70.08/0.11),transparent_70%)]";
    }
    if (displayedEntry.completedCombos.length > 0) {
      return "bg-[radial-gradient(circle,oklch(0.696_0.17_162.48/0.22),transparent_70%)]";
    }
    if (displayedEntry.isDoubleTap) {
      return "bg-[radial-gradient(circle,oklch(0.685_0.169_237.323/0.20),transparent_70%)]";
    }
    if (displayedEntry.primaryMatch) {
      return "bg-[radial-gradient(circle,oklch(0.769_0.188_70.08/0.16),transparent_70%)]";
    }
    return "bg-[radial-gradient(circle,oklch(0.55_0.02_260/0.14),transparent_70%)]";
  }, [displayedEntry]);

  const spotlightKey = displayedEntry
    ? `${displayedEntry.seq}-${displayedEntry.isDoubleTap ? "dt" : "st"}`
    : "idle";

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Live Inspector HUD Bar */}
      <ArenaControlsBar
        showKeyboardLock
        leftSlot={
          <>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background/80 px-2.5 text-xs font-bold text-foreground transition-colors hover:border-amber-400/60 hover:bg-surface-secondary cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2.2} />
              <span>Thoát</span>
            </button>

            <span className="inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Đang nghe phím</span>
            </span>

            {!isFreeMode && activeStickyLabels.length > 0 && (
              <button
                type="button"
                onClick={clearStickyModifiers}
                className="touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-2.5 text-xs font-semibold text-cyan-800 transition-colors hover:bg-cyan-500/25 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-cyan-200"
              >
                <span>Giữ: {activeStickyLabels.join(" + ")}</span>
                <span className="text-[10px] opacity-75">✕</span>
              </button>
            )}
          </>
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5">
            {/* 3 Keyboard Display Modes: Guided | Plain | Free Keys Explorer */}
            <div
              role="group"
              aria-label="Chế độ hiển thị bàn phím"
              className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-background/80 p-0.5 text-xs font-semibold"
            >
              <AppTooltip
                content={
                  isCustomProfile
                    ? `Hiện màu vùng phím & nhãn gợi ý (${activeProfile.name})`
                    : "Hiện màu vùng phím & nhãn gợi ý Valdemar"
                }
              >
                <button
                  type="button"
                  aria-pressed={keyboardMode === "guided"}
                  onClick={() => setKeyboardMode("guided")}
                  className={cn(
                    "touch-key inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-2.5",
                    keyboardMode === "guided"
                      ? "bg-amber-500 text-slate-950 font-bold shadow-xs"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  Có gợi ý
                </button>
              </AppTooltip>
              <AppTooltip content="Bàn phím trơn không màu, không chữ gợi ý (giống luyện ẩn đáp án)">
                <button
                  type="button"
                  aria-pressed={keyboardMode === "plain"}
                  onClick={() => setKeyboardMode("plain")}
                  className={cn(
                    "touch-key inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-2.5",
                    keyboardMode === "plain"
                      ? "bg-amber-500 text-slate-950 font-bold shadow-xs"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  Phím trơn
                </button>
              </AppTooltip>
              <AppTooltip content="Xem tất cả phím còn trống theo Ctrl / Shift / Alt">
                <button
                  type="button"
                  aria-pressed={keyboardMode === "free"}
                  onClick={() => setKeyboardMode("free")}
                  className={cn(
                    "touch-key inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-2.5",
                    keyboardMode === "free"
                      ? "bg-emerald-500 text-slate-950 font-bold shadow-xs"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  Phím trống
                </button>
              </AppTooltip>
            </div>

            {!isFreeMode && history.length > 0 && (
              <>
                <span className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background/70 px-2.5 font-mono text-xs font-semibold text-muted">
                  <strong className="text-foreground">{history.length}</strong> lệnh
                </span>

                <AppTooltip content="Xóa lịch sử lệnh">
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="touch-key inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background/75 px-2.5 text-xs font-semibold text-muted transition-colors hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:hover:text-rose-400"
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                    <span className="hidden sm:inline">Xóa</span>
                  </button>
                </AppTooltip>
              </>
            )}
          </div>
        }
      />

      {/* Desktop: Free Keys Explorer OR Spotlight + History; Keyboard always full-width */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {isFreeMode && occupancyReport ? (
          <section
            aria-label="Tra cứu phím trống"
            className="order-1 min-w-0 rounded-2xl border border-emerald-500/35 bg-surface/90 p-3 sm:p-3.5 lg:col-span-12"
          >
            {/* Row 1: Compact Filter Strip */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Multi-selectable Modifier Simulator */}
              <div
                role="group"
                aria-label="Tổ hợp phím bổ trợ"
                className="inline-flex shrink-0 items-center gap-1"
              >
                {MODIFIER_TOGGLES.map((mod) => {
                  const active = freeModifiers[mod.key];
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleFreeModifier(mod.key)}
                      className={cn(
                        "touch-key inline-flex h-8 items-center rounded-lg border px-2.5 font-mono text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        active
                          ? "border-cyan-400/75 bg-cyan-500/20 font-bold text-cyan-800 dark:text-cyan-200"
                          : "border-border bg-background/80 font-semibold text-muted hover:border-cyan-400/45 hover:text-foreground"
                      )}
                    >
                      {mod.label}
                    </button>
                  );
                })}
                {hasActiveFreeMods && (
                  <AppTooltip content="Bỏ chọn tổ hợp (về phím đơn)">
                    <button
                      type="button"
                      aria-label="Xóa tổ hợp phím bổ trợ"
                      onClick={resetFreeModifiers}
                      className="touch-key inline-flex h-8 w-7 items-center justify-center rounded-lg border border-border bg-background/80 text-muted transition-colors hover:border-rose-400/50 hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2.4} />
                    </button>
                  </AppTooltip>
                )}
              </div>

              {/* Compact Search Input */}
              <div className="relative min-w-[160px] flex-1 sm:min-w-[200px]">
                <SearchInput
                  value={freeQuery}
                  onValueChange={(val) => {
                    setFreeQuery(val);
                    setSelectedFreeCode(null);
                  }}
                  surface="background"
                  placeholder="Tìm phím trống (u, j, f7, m4...)"
                  aria-label="Tìm phím trống hoặc lệnh đang gán"
                  className={freeQuery ? "pr-7" : undefined}
                />
                {freeQuery && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => {
                      setFreeQuery("");
                      setSelectedFreeCode(null);
                    }}
                    className="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-muted transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2.4} />
                  </button>
                )}
              </div>

              {/* Count Pill + Optional Replay Filter + Active Profile */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {freeQuery.trim()
                    ? `${filteredFreeKeys.length}/${occupancyReport.freeCount} trống`
                    : `${occupancyReport.freeCount} trống`}
                </span>

                {(replayOnlyFreeCount > 0 || includeReplay) && (
                  <AppTooltip content="Tính cả phím tắt chế độ xem lại (Replay) là đã gán">
                    <button
                      type="button"
                      aria-pressed={includeReplay}
                      onClick={() => setIncludeReplay((v) => !v)}
                      className={cn(
                        "touch-key inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        includeReplay
                          ? "border-amber-400/65 bg-amber-500/15 font-bold text-amber-700 dark:text-amber-300"
                          : "border-border bg-background/75 font-semibold text-muted hover:text-foreground"
                      )}
                    >
                      <span>Tính cả Replay</span>
                    </button>
                  </AppTooltip>
                )}

                <span className="hidden h-8 shrink-0 items-center rounded-lg border border-border bg-background/70 px-2 font-mono text-[11px] font-semibold text-muted sm:inline-flex">
                  {activeProfile.name}
                </span>
              </div>
            </div>

            {/* Row 2: Compact Wrapping Free Key Chips (or Matching Bound Chips) */}
            <div className="mt-2.5 max-h-[68px] overflow-y-auto pr-0.5">
              {filteredFreeKeys.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1">
                  {filteredFreeKeys.map((entry) => {
                    const isSelected = effectiveSelectedCode === entry.code;
                    const hasReplayNote =
                      !includeReplay && entry.replayOccupants.length > 0;
                    return (
                      <button
                        key={entry.code}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          setSelectedFreeCode((prev) =>
                            prev === entry.code ? null : entry.code
                          )
                        }
                        className={cn(
                          "inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-mono text-[11px] font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                          isSelected
                            ? "border-emerald-400 bg-emerald-500 text-slate-950 font-extrabold shadow-xs"
                            : "border-emerald-400/45 bg-emerald-500/10 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-500/20 dark:text-emerald-200"
                        )}
                      >
                        <span>{formatCompactChipLabel(entry)}</span>
                        {hasReplayNote && (
                          <span
                            aria-hidden
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              isSelected ? "bg-slate-950/70" : "bg-sky-400"
                            )}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : filteredBoundKeys.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-muted">
                    Đã gán:
                  </span>
                  {filteredBoundKeys.slice(0, 12).map((entry) => {
                    const isSelected = effectiveSelectedCode === entry.code;
                    const primaryOcc = entry.occupants[0];
                    return (
                      <button
                        key={entry.code}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedFreeCode(entry.code)}
                        className={cn(
                          "inline-flex h-6 max-w-full items-center gap-1.5 rounded-md border px-2 text-[11px] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                          isSelected
                            ? "border-amber-400 bg-amber-500/20 font-bold text-foreground"
                            : "border-border bg-background/80 font-medium text-muted hover:border-amber-400/50 hover:text-foreground"
                        )}
                      >
                        <span className="shrink-0 font-mono font-bold text-foreground">
                          {formatCompactChipLabel(entry)}
                        </span>
                        {primaryOcc && (
                          <span className="max-w-[140px] truncate">
                            {primaryOcc.shortVi}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-1 text-xs text-muted">
                  Không có phím khớp &ldquo;{freeQuery}&rdquo;
                </div>
              )}
            </div>

            {/* Row 3: Crisp 1-Line Selected Key Readout */}
            {selectedOccupancyEntry && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <KeycapBadge
                    tokens={selectedOccupancyTokens}
                    size="sm"
                    tone={
                      selectedOccupancyEntry.status === "free"
                        ? "success"
                        : "accent"
                    }
                    className="shrink-0"
                  />

                  {selectedOccupancyEntry.status === "free" ? (
                    <>
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Trống
                      </span>
                      {selectedOccupancyEntry.replayOccupants.length > 0 && (
                        <span className="text-xs text-muted">
                          · Dùng ở Replay:{" "}
                          <strong className="font-semibold text-foreground">
                            {selectedOccupancyEntry.replayOccupants
                              .map((r) => r.shortVi)
                              .join(", ")}
                          </strong>
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-semibold text-muted">
                        Đã gán:
                      </span>
                      {selectedOccupancyEntry.occupants[0] && (
                        <span className="min-w-0 truncate text-xs font-bold text-foreground">
                          {selectedOccupancyEntry.occupants[0].nameVi}
                          {selectedOccupancyEntry.occupants[0].combo.doubleTap
                            ? " (×2)"
                            : ""}
                        </span>
                      )}
                      {selectedOccupancyEntry.occupants.length > 1 && (
                        <AppTooltip
                          placement="top"
                          content={
                            <div className="space-y-1">
                              {selectedOccupancyEntry.occupants.map((occ) => (
                                <div
                                  key={`${occ.group}:${occ.commandId}:${occ.combo.signature}`}
                                  className="text-[11px] leading-snug"
                                >
                                  <span className="font-bold">{occ.shortVi}</span>
                                  {occ.combo.doubleTap && (
                                    <span className="ml-1 font-mono text-[10px] text-sky-400">
                                      ×2
                                    </span>
                                  )}
                                  {occ.nameEn && (
                                    <span className="text-muted">
                                      {" "}
                                      · {occ.nameEn}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          }
                        >
                          <span className="shrink-0 rounded-md border border-border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
                            +{selectedOccupancyEntry.occupants.length - 1} lệnh khác
                          </span>
                        </AppTooltip>
                      )}
                    </>
                  )}
                </div>

                {selectedFreeCode !== null && (
                  <button
                    type="button"
                    aria-label="Bỏ chọn phím"
                    onClick={() => setSelectedFreeCode(null)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2.3} />
                  </button>
                )}
              </div>
            )}
          </section>
        ) : (
          /* Live Spotlight Card */
          <section
            aria-label="Màn hình hiển thị phím đang bấm"
            className={cn(
              "relative order-1 min-w-0 overflow-hidden rounded-2xl border bg-surface/90 p-4 transition-colors sm:p-5 lg:order-1",
              history.length > 0 ? "lg:col-span-8" : "lg:col-span-12",
              hasCompletedCombo
                ? "border-emerald-400/60"
                : isPinned
                  ? "border-sky-400/60"
                  : "border-border/80"
            )}
          >
          {/* Atmospheric radial halo */}
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1/2 left-1/2 -z-0 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-200",
              spotlightGlowClass
            )}
          />

          {!displayedEntry ? (
            /* Minimal Idle State — zero descriptive clutter */
            <div className="relative z-10 flex min-h-[168px] flex-col items-center justify-center gap-2.5 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/10 text-amber-500">
                <HugeiconsIcon icon={KeyboardIcon} size={22} strokeWidth={1.9} />
              </div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                  Bấm phím bất kỳ
                </h1>
                <span className="rounded-md border border-border bg-background/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                  {activeProfile.name}
                </span>
              </div>
            </div>
          ) : (
            /* Active Spotlight State */
            <div
              key={spotlightKey}
              className="motion-safe:animate-spotlight-in relative z-10 flex min-h-[196px] flex-col gap-3"
            >
                {/* Top Meta Strip: #seq, delta, pinned badge, queue count, status pill */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-md border border-border bg-background/85 px-2 py-0.5 font-mono text-xs font-bold text-foreground">
                      #{displayedEntry.seq}
                    </span>

                    {displayedEntry.deltaMs !== null && (
                      <span className="rounded-md bg-surface-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted">
                        {formatDeltaMs(displayedEntry.deltaMs)}
                      </span>
                    )}

                    {isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                        <HugeiconsIcon icon={PinIcon} size={11} strokeWidth={2.2} />
                        <span>Đang ghim</span>
                        <button
                          type="button"
                          onClick={() => setPinnedSeq(null)}
                          className="ml-1 underline hover:no-underline cursor-pointer"
                        >
                          Về trực tiếp
                        </button>
                      </span>
                    )}

                    {queuedCount > 0 && !isPinned && (
                      <span className="inline-flex items-center rounded-md border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        +{queuedCount}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {displayedEntry.isDoubleTap && (
                      <span className="rounded-md border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                        Nhấp đúp
                      </span>
                    )}

                    {displayedEntry.primaryMatch ? (
                      <>
                        {displayedEntry.primaryMatch.isExcluded && (
                          <span className="rounded-md border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            Đang tắt khi luyện
                          </span>
                        )}
                        {displayedEntry.primaryMatch.isSystem && (
                          <span className="rounded-md border border-border bg-surface-secondary px-2 py-0.5 text-[11px] font-semibold text-muted">
                            Phím hệ thống
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="rounded-md border border-dashed border-border bg-background/60 px-2 py-0.5 text-[11px] font-semibold text-muted">
                        Chưa gán trong .rkp
                      </span>
                    )}
                  </div>
                </div>

                {/* Main Command Spotlight Row */}
                <div className="my-auto flex flex-col items-start gap-3 py-1 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex shrink-0 items-center gap-3">
                    {displayedEntry.primaryMatch?.icon && (
                      <AoeIcon
                        src={displayedEntry.primaryMatch.icon}
                        alt={displayedEntry.primaryMatch.nameVi}
                        size={56}
                        rounded="lg"
                        className={cn(
                          "shadow-md ring-2",
                          hasCompletedCombo
                            ? "ring-emerald-400"
                            : displayedEntry.isDoubleTap
                              ? "ring-sky-400/75"
                              : "ring-amber-400/55"
                        )}
                      />
                    )}
                    <KeycapBadge
                      tokens={displayedEntry.keyTokens}
                      size="lg"
                      tone={
                        hasCompletedCombo
                          ? "success"
                          : displayedEntry.primaryMatch
                            ? "accent"
                            : "muted"
                      }
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1 text-left">
                    <h2 className="text-lg font-extrabold leading-snug tracking-tight sm:text-xl">
                      {displayedEntry.primaryMatch
                        ? displayedEntry.primaryMatch.nameVi
                        : `Phím ${displayedEntry.keyLabel} chưa được gán`}
                    </h2>

                    {displayedEntry.primaryMatch ? (
                      <>
                        <p className="text-xs font-medium text-muted">
                          {displayedEntry.primaryMatch.nameEn}
                        </p>
                        {displayedEntry.primaryMatch.valdemarNoteVi &&
                          (!isCustomProfile ||
                            displayedEntry.primaryMatch.category ===
                              "grid-card") && (
                          <p className="text-xs leading-relaxed text-muted/95">
                            {displayedEntry.primaryMatch.valdemarNoteVi}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-muted">
                        Chưa gán trong{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {activeProfile.name}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Secondary Matches Sharing Same Hotkey */}
                {displayedEntry.secondaryMatches.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
                    <span className="text-[11px] font-semibold text-muted">
                      Cũng dùng cho:
                    </span>
                    {displayedEntry.secondaryMatches.slice(0, 6).map((sec) => (
                      <AppTooltip
                        key={sec.commandId}
                        placement="top"
                        content={
                          <div className="space-y-0.5">
                            <div className="font-bold leading-snug">{sec.nameVi}</div>
                            <div className="text-[11px] font-normal text-muted">
                              {sec.nameEn}
                            </div>
                            {sec.valdemarNoteVi &&
                              (!isCustomProfile ||
                                sec.category === "grid-card") && (
                              <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
                                {sec.valdemarNoteVi}
                              </p>
                            )}
                          </div>
                        }
                      >
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/75 px-2 py-0.5 text-[11px] font-medium text-foreground">
                          {sec.icon && (
                            <AoeIcon
                              src={sec.icon}
                              alt={sec.shortVi}
                              size={16}
                              rounded="sm"
                            />
                          )}
                          <span>{sec.shortVi}</span>
                          {sec.isSystem && (
                            <span className="text-[10px] text-muted">(Hệ thống)</span>
                          )}
                        </span>
                      </AppTooltip>
                    ))}
                    {displayedEntry.secondaryMatches.length > 6 && (
                      <span className="rounded-md bg-surface-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
                        +{displayedEntry.secondaryMatches.length - 6} khác
                      </span>
                    )}
                  </div>
                )}

                {/* Completed Combo Emerald Banner */}
                {displayedEntry.completedCombos.length > 0 && (
                  <div className="space-y-2">
                    {displayedEntry.completedCombos.map(({ combo }) => (
                      <div
                        key={combo.id}
                        className="flex flex-col gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/10 p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                              <HugeiconsIcon icon={FlashIcon} size={11} strokeWidth={2.5} />
                              COMBO!
                            </span>
                            <span className="text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                              {combo.titleVi}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1">
                            {combo.steps.map((step, idx) => (
                              <span
                                key={`${combo.id}-s-${idx}`}
                                className="inline-flex items-center gap-1"
                              >
                                {idx > 0 && (
                                  <span className="text-[10px] font-bold text-emerald-600/80 dark:text-emerald-300/80">
                                    →
                                  </span>
                                )}
                                <KeycapBadge
                                  combo={step.primary}
                                  size="sm"
                                  tone="success"
                                />
                              </span>
                            ))}
                          </div>

                          {combo.proTipVi && (
                            <p className="text-[11px] leading-snug text-emerald-900/85 dark:text-emerald-100/85">
                              {combo.proTipVi}
                            </p>
                          )}
                        </div>

                        <Link
                          href={`/combo?id=${encodeURIComponent(combo.id)}`}
                          className="touch-key inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-emerald-400/60 bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <span>Luyện combo này</span>
                          <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2.4} />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                {/* Combo Prefix Continuation Strip */}
                {displayedEntry.nextComboHints.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
                    <span className="text-[11px] font-semibold text-muted">
                      Nối tiếp combo:
                    </span>
                    {displayedEntry.nextComboHints.map((hint) => {
                      const remainingSteps = hint.combo.steps.slice(
                        hint.completedSteps
                      );
                      const remainingLabel = remainingSteps
                        .map((s) => s.primary?.shortLabel ?? "?")
                        .join(" → ");
                      return (
                        <AppTooltip
                          key={hint.combo.id}
                          placement="top"
                          content={
                            <div className="space-y-1">
                              <div className="font-bold">{hint.combo.titleVi}</div>
                              <div className="text-[11px] font-normal text-muted">
                                Bước tiếp theo:{" "}
                                <strong className="text-amber-500">
                                  {hint.nextStep.primary?.displayLabel ?? "?"}
                                </strong>{" "}
                                ({hint.nextStep.labelVi})
                              </div>
                            </div>
                          }
                        >
                          <Link
                            href={`/combo?id=${encodeURIComponent(hint.combo.id)}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/[0.08] px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-amber-400/70 hover:bg-amber-500/15"
                          >
                            <span className="max-w-[160px] truncate">
                              {hint.combo.titleVi}:
                            </span>
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                              → {remainingLabel}
                            </span>
                          </Link>
                        </AppTooltip>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Full-Width Reused SSOT Interactive Keyboard + Gaming Mouse (identical proportions to /, /learn, /combo) */}
        <div className="order-2 min-w-0 lg:order-3 lg:col-span-12">
          <ResponsiveKeyboardSurface
            targetCombos={isFreeMode ? EMPTY_COMBOS : keyboardTargetCombos}
            correctCodes={isFreeMode ? EMPTY_STRING_SET : keyboardCorrectCodes}
            dimTargetHint={isFreeMode ? false : isUnboundDisplayed}
            latchedModifiers={isFreeMode ? freeModifiers : stickyModifiers}
            showZoneColors={keyboardMode === "guided"}
            showValdemarHints={keyboardMode === "guided"}
            freeKeyOccupancy={occupancyReport?.byCode}
            freeKeyHighlightCodes={freeKeyHighlightCodes}
            freeKeyDimCodes={freeKeyDimCodes}
            selectedKeyCode={effectiveSelectedCode}
            compact
            onKeyClick={isFreeMode ? handleFreeModeKeyClick : handleVirtualKeyClick}
          />
        </div>

        {/* Numbered Command History Log — only visible once user starts pressing keys */}
        {!isFreeMode && history.length > 0 && (
          <div className="order-3 min-w-0 lg:relative lg:order-2 lg:col-span-4">
            <aside
              aria-label="Lịch sử lệnh đã bấm"
              className="flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-surface/90 lg:absolute lg:inset-0"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/75 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <HugeiconsIcon
                    icon={Activity01Icon}
                    size={15}
                    strokeWidth={2.1}
                    className="text-amber-500"
                  />
                  <h2 className="text-xs font-extrabold tracking-tight sm:text-sm">
                    Lịch sử lệnh
                  </h2>
                  <span className="rounded-md bg-surface-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted">
                    {history.length}/{MAX_HISTORY_ENTRIES}
                  </span>
                </div>

                {isPinned && (
                  <button
                    type="button"
                    onClick={() => setPinnedSeq(null)}
                    className="touch-key inline-flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-700 transition-colors hover:bg-sky-500/25 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-sky-300"
                  >
                    <HugeiconsIcon icon={PinOffIcon} size={11} strokeWidth={2.2} />
                    <span>Bỏ ghim</span>
                  </button>
                )}
              </div>

              <div className="max-h-[320px] min-h-0 flex-1 overflow-y-auto p-2 lg:max-h-none">
                <div className="space-y-1">
                  {history.map((item) => {
                    const rowPinned = pinnedSeq === item.seq;
                    const rowActive = displayedEntry?.seq === item.seq;
                    const rowCombo = item.completedCombos.length > 0;
                    const deltaLabel = formatDeltaMs(item.deltaMs);

                    return (
                      <button
                        key={`${item.seq}-${item.isDoubleTap ? "dt" : "st"}`}
                        type="button"
                        onClick={() =>
                          setPinnedSeq((prev) => (prev === item.seq ? null : item.seq))
                        }
                        aria-pressed={rowPinned}
                        className={cn(
                          "touch-key flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                          rowPinned
                            ? "border-sky-400/70 bg-sky-500/15"
                            : rowActive
                              ? rowCombo
                                ? "border-emerald-400/60 bg-emerald-500/10"
                                : "border-amber-400/55 bg-amber-500/10"
                              : "border-transparent bg-background/55 hover:border-border hover:bg-surface-secondary/70"
                        )}
                      >
                        <span className="w-7 shrink-0 font-mono text-[11px] font-bold text-muted">
                          #{item.seq}
                        </span>

                        <KeycapBadge
                          tokens={item.keyTokens}
                          size="sm"
                          tone={
                            rowCombo
                              ? "success"
                              : item.primaryMatch
                                ? "accent"
                                : "muted"
                          }
                          className="shrink-0"
                        />

                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate text-xs font-semibold",
                            item.primaryMatch ? "text-foreground" : "text-muted"
                          )}
                        >
                          {item.primaryMatch?.shortVi ?? "Chưa gán"}
                        </span>

                        <div className="flex shrink-0 items-center gap-1">
                          {rowCombo && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                              Combo!
                            </span>
                          )}
                          {deltaLabel && (
                            <span className="font-mono text-[10px] text-muted">
                              {deltaLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

export function LiveInspectorView() {
  return (
    <ViewSuspense label="Đang tải kiểm tra phím...">
      <LiveInspectorViewInner />
    </ViewSuspense>
  );
}
