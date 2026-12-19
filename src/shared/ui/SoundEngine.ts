"use client";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    duration: number;
    volume: number;
    lowpassHz?: number;
  }
) {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freqStart, start);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, start + opts.duration);
  }

  // Smooth attack & natural decay (zero harsh clicks)
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(opts.volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

  if (opts.lowpassHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(opts.lowpassHz, start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.02);
}

// Gentle pentatonic notes (C5, D5, E5, G5, A5, C6) for pleasant combo progression
const STEP_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export type PracticeSoundKind =
  | "correct"
  | "wrong"
  | "step"
  | "tap"
  | "combo-complete"
  | "skip";

export function playPracticeSound(
  kind: PracticeSoundKind,
  enabled: boolean,
  stepIndex = 0
): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (kind) {
    case "tap":
      // Crisp soft tactile click for double-tap 1/2
      playTone(ctx, {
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
      const freq = STEP_NOTES[Math.min(stepIndex, STEP_NOTES.length - 1)];
      playTone(ctx, {
        type: "sine",
        freqStart: freq,
        duration: 0.13,
        volume: 0.08,
      });
      playTone(ctx, {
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
      playTone(ctx, {
        type: "sine",
        freqStart: 587.33, // D5
        duration: 0.14,
        volume: 0.075,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 880.0, // A5
        delay: 0.045,
        duration: 0.19,
        volume: 0.07,
      });
      break;

    case "combo-complete":
      // Noble warm 3-note triumph chord flourish
      playTone(ctx, { type: "sine", freqStart: 523.25, delay: 0, duration: 0.22, volume: 0.075 });
      playTone(ctx, { type: "sine", freqStart: 659.25, delay: 0.06, duration: 0.24, volume: 0.07 });
      playTone(ctx, { type: "sine", freqStart: 783.99, delay: 0.12, duration: 0.28, volume: 0.07 });
      playTone(ctx, { type: "triangle", freqStart: 1046.5, delay: 0.17, duration: 0.34, volume: 0.045, lowpassHz: 2800 });
      break;

    case "wrong":
      // Muted warm wooden low thud — unmistakably wrong, never grating
      playTone(ctx, {
        type: "triangle",
        freqStart: 195,
        freqEnd: 135,
        duration: 0.12,
        volume: 0.085,
        lowpassHz: 520,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 145,
        freqEnd: 112,
        delay: 0.055,
        duration: 0.11,
        volume: 0.065,
        lowpassHz: 420,
      });
      break;

    case "skip":
      playTone(ctx, {
        type: "sine",
        freqStart: 420,
        freqEnd: 310,
        duration: 0.07,
        volume: 0.04,
      });
      break;
  }
}
