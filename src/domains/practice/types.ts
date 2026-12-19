import type { NormalizedKeyCombo } from "@/domains/rkp";

export type HintLevel = "show" | "fade" | "hide";

export interface InputSnapshot {
  code: string;
  isMouse: boolean;
  mouseButton?: number;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  timestamp: number;
}

export type MatchResult =
  | { status: "ignore" }
  | { status: "awaiting-double-tap"; code: string }
  | { status: "correct"; matchedCombo: NormalizedKeyCombo }
  | {
      status: "wrong";
      pressedLabel: string;
      pressedCode: string;
      missingModifiers?: ("Ctrl" | "Shift" | "Alt")[];
    };

export interface CommandMastery {
  id: string;
  attempts: number;
  correct: number;
  wrong: number;
  streak: number;
  avgReactionMs: number;
  bestMs?: number;
  lastPracticedAt: string;
}

export interface PracticeAttemptRecord {
  targetId: string;
  labelVi: string;
  expectedLabel: string;
  correct: boolean;
  reactionMs: number;
  pressedLabel?: string;
}
