"use client";

interface AudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  compressor: DynamicsCompressorNode;
}

const MAX_CONCURRENT_VOICES = 12;
const RESUME_STALE_CUTOFF_MS = 180;

// Gentle pentatonic notes (C5, D5, E5, G5, A5, C6) for pleasant combo progression
const STEP_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

let audioGraph: AudioGraph | null = null;
let isMuted = false;
let activeVoices = 0;
let activeWrongStoppers: Array<() => void> = [];
let unlockArmed = false;
let visibilityBound = false;
let hasUnlockedOnce = false;

function isContextPaused(ctx: AudioContext): boolean {
  const state = ctx.state as string;
  return state === "suspended" || state === "interrupted";
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
}

function ensureAudioGraph(): AudioGraph | null {
  if (typeof window === "undefined") return null;
  if (audioGraph && audioGraph.ctx.state !== "closed") {
    return audioGraph;
  }

  const Ctx = getAudioContextCtor();
  if (!Ctx) return null;

  try {
    const ctx = new Ctx();
    const masterGain = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();

    masterGain.gain.value = isMuted ? 0 : 1;

    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.12;

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    audioGraph = { ctx, masterGain, compressor };
    ensureVisibilityLifecycle();
    return audioGraph;
  } catch {
    audioGraph = null;
    return null;
  }
}

function playSilentUnlockBuffer(ctx: AudioContext): void {
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = () => {
      try {
        source.disconnect();
      } catch {
        // ignore
      }
    };
    source.start(0);
  } catch {
    // ignore unlock buffer failure
  }
}

function handleUserGestureUnlock(): void {
  const graph = ensureAudioGraph();
  if (!graph) return;

  try {
    if (isContextPaused(graph.ctx)) {
      void graph.ctx.resume().catch(() => {});
    }
    playSilentUnlockBuffer(graph.ctx);
    hasUnlockedOnce = true;

    if (graph.ctx.state === "running") {
      disarmUnlockListeners();
    }
  } catch {
    // ignore
  }
}

function armUnlockListeners(): void {
  if (unlockArmed || typeof window === "undefined") return;
  unlockArmed = true;
  window.addEventListener("pointerdown", handleUserGestureUnlock, {
    capture: true,
    passive: true,
  });
  window.addEventListener("keydown", handleUserGestureUnlock, {
    capture: true,
    passive: true,
  });
}

function disarmUnlockListeners(): void {
  if (!unlockArmed || typeof window === "undefined") return;
  unlockArmed = false;
  window.removeEventListener("pointerdown", handleUserGestureUnlock, {
    capture: true,
  });
  window.removeEventListener("keydown", handleUserGestureUnlock, {
    capture: true,
  });
}

function ensureVisibilityLifecycle(): void {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;

  document.addEventListener("visibilitychange", () => {
    if (!audioGraph || audioGraph.ctx.state === "closed") return;
    if (document.hidden) {
      try {
        void audioGraph.ctx.suspend().catch(() => {});
      } catch {
        // ignore
      }
      // Re-arm gesture unlock so returning on iOS ("interrupted") recovers on first tap
      armUnlockListeners();
    } else if (hasUnlockedOnce && !isMuted && isContextPaused(audioGraph.ctx)) {
      try {
        void audioGraph.ctx.resume().catch(() => {});
      } catch {
        // ignore
      }
    }
  });
}

// Arm capture-phase user gesture unlock early on client load so even the first tap unlocks cleanly
if (typeof window !== "undefined") {
  armUnlockListeners();
}

export function setSoundMuted(muted: boolean): void {
  isMuted = muted;
  if (!audioGraph || audioGraph.ctx.state === "closed") return;

  try {
    const { ctx, masterGain } = audioGraph;
    if (ctx.state === "running") {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.015);
    } else {
      masterGain.gain.value = muted ? 0 : 1;
    }
  } catch {
    // ignore
  }
}

function cancelActiveWrongBuzzes(): void {
  if (activeWrongStoppers.length === 0) return;
  const stoppers = activeWrongStoppers;
  activeWrongStoppers = [];
  for (const stop of stoppers) {
    stop();
  }
}

function playTone(
  graph: AudioGraph,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    duration: number;
    volume: number;
    lowpassHz?: number;
    isWrongBuzz?: boolean;
  }
): void {
  if (activeVoices >= MAX_CONCURRENT_VOICES) return;

  try {
    const { ctx, masterGain } = graph;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const attack = Math.min(0.008, opts.duration * 0.25);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let filter: BiquadFilterNode | null = null;

    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), start);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.freqEnd),
        start + opts.duration
      );
    }

    // Smooth attack & natural decay (zero harsh clicks)
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

    if (opts.lowpassHz) {
      filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(opts.lowpassHz, start);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(masterGain);

    activeVoices += 1;
    let cleaned = false;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      activeVoices = Math.max(0, activeVoices - 1);
      if (opts.isWrongBuzz) {
        activeWrongStoppers = activeWrongStoppers.filter((fn) => fn !== forceStop);
      }
      try {
        osc.disconnect();
      } catch {
        // ignore
      }
      if (filter) {
        try {
          filter.disconnect();
        } catch {
          // ignore
        }
      }
      try {
        gain.disconnect();
      } catch {
        // ignore
      }
    };

    const forceStop = () => {
      if (cleaned) return;
      try {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.008);
        osc.stop(now + 0.03);
      } catch {
        cleanup();
      }
    };

    if (opts.isWrongBuzz) {
      activeWrongStoppers.push(forceStop);
    }

    osc.onended = cleanup;
    osc.start(start);
    osc.stop(start + opts.duration + 0.02);
  } catch {
    // Never throw Web Audio errors into practice input handlers
  }
}

export type PracticeSoundKind =
  | "correct"
  | "wrong"
  | "step"
  | "tap"
  | "combo-complete"
  | "skip";

function scheduleSoundKind(
  graph: AudioGraph,
  kind: PracticeSoundKind,
  stepIndex: number
): void {
  switch (kind) {
    case "tap":
      // Crisp soft tactile click for double-tap 1/2
      playTone(graph, {
        type: "triangle",
        freqStart: 480,
        freqEnd: 620,
        duration: 0.055,
        volume: 0.065,
        lowpassHz: 1800,
      });
      break;

    case "step": {
      // Ascending warm marimba note per combo step
      const freq = STEP_NOTES[Math.min(Math.max(0, stepIndex), STEP_NOTES.length - 1)];
      playTone(graph, {
        type: "sine",
        freqStart: freq,
        duration: 0.13,
        volume: 0.08,
      });
      playTone(graph, {
        type: "triangle",
        freqStart: freq * 2,
        duration: 0.06,
        volume: 0.02,
        lowpassHz: 2600,
      });
      break;
    }

    case "correct":
      // Warm crystalline major-fifth chime (pleasant even over 200 reps)
      playTone(graph, {
        type: "sine",
        freqStart: 587.33, // D5
        duration: 0.14,
        volume: 0.075,
      });
      playTone(graph, {
        type: "sine",
        freqStart: 880.0, // A5
        delay: 0.045,
        duration: 0.19,
        volume: 0.07,
      });
      break;

    case "combo-complete":
      // Noble warm 3-note triumph chord flourish
      playTone(graph, {
        type: "sine",
        freqStart: 523.25,
        delay: 0,
        duration: 0.22,
        volume: 0.075,
      });
      playTone(graph, {
        type: "sine",
        freqStart: 659.25,
        delay: 0.06,
        duration: 0.24,
        volume: 0.07,
      });
      playTone(graph, {
        type: "sine",
        freqStart: 783.99,
        delay: 0.12,
        duration: 0.28,
        volume: 0.07,
      });
      playTone(graph, {
        type: "triangle",
        freqStart: 1046.5,
        delay: 0.17,
        duration: 0.34,
        volume: 0.045,
        lowpassHz: 2800,
      });
      break;

    case "wrong":
      // Cancel previous wrong buzzes so rapid misses never stack or clip
      cancelActiveWrongBuzzes();
      // Muted warm wooden low thud — unmistakably wrong, never grating
      playTone(graph, {
        type: "triangle",
        freqStart: 195,
        freqEnd: 135,
        duration: 0.12,
        volume: 0.085,
        lowpassHz: 520,
        isWrongBuzz: true,
      });
      playTone(graph, {
        type: "sine",
        freqStart: 145,
        freqEnd: 112,
        delay: 0.055,
        duration: 0.11,
        volume: 0.065,
        lowpassHz: 420,
        isWrongBuzz: true,
      });
      break;

    case "skip":
      playTone(graph, {
        type: "sine",
        freqStart: 420,
        freqEnd: 310,
        duration: 0.07,
        volume: 0.04,
      });
      break;
  }
}

export function playPracticeSound(
  kind: PracticeSoundKind,
  enabled: boolean,
  stepIndex = 0
): void {
  if (!enabled || isMuted) return;
  if (typeof document !== "undefined" && document.hidden) return;

  const graph = ensureAudioGraph();
  if (!graph) return;

  if (graph.ctx.state === "running") {
    scheduleSoundKind(graph, kind, stepIndex);
    return;
  }

  if (isContextPaused(graph.ctx)) {
    const requestedAt =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      void graph.ctx
        .resume()
        .then(() => {
          if (!enabled || isMuted) return;
          if (typeof document !== "undefined" && document.hidden) return;
          const elapsed =
            (typeof performance !== "undefined" ? performance.now() : Date.now()) -
            requestedAt;
          if (elapsed > RESUME_STALE_CUTOFF_MS) return;
          if (graph.ctx.state !== "running") return;
          hasUnlockedOnce = true;
          disarmUnlockListeners();
          // Recompute ctx.currentTime cleanly AFTER resume resolves
          scheduleSoundKind(graph, kind, stepIndex);
        })
        .catch(() => {});
    } catch {
      // ignore
    }
  }
}
