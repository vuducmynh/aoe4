import type { TacticalCategoryId } from "@/domains/aoe4";
import type { NormalizedKeyCombo } from "@/domains/rkp";

export interface ValdemarSettingItem {
  id: string;
  section: "controls" | "camera" | "game" | "ui";
  sectionTitleVi: string;
  settingNameVi: string;
  settingNameEn: string;
  recommendedValueVi: string;
  recommendedValueEn: string;
  defaultNoteVi?: string;
  whyVi: string;
  critical: boolean;
}

export interface HotkeyCategoryGroup {
  id: TacticalCategoryId;
  titleVi: string;
  subtitleVi: string;
  valdemarPrincipleVi: string;
  accent: "gold" | "emerald" | "sky" | "amber" | "violet" | "rose" | "slate";
  iconPath: string;
}

export interface ComboStepSpec {
  id: string;
  /** Either an AOE4 commandId resolved from .rkp, OR a grid key (with optional rkpCommand fallback) */
  kind: "rkp-command" | "grid-key";
  commandId?: string;
  fallbackCombo?: string;
  doubleTap?: boolean;
  labelVi: string;
  actionContextVi: string;
  /** Official AOE4 PNG icon ONLY when it maps 1-to-1 to a real game resource/unit/building/tech */
  icon?: string;
}

export interface ComboLessonSpec {
  id: string;
  titleVi: string;
  subtitleVi: string;
  difficulty: "basic" | "intermediate" | "pro";
  category: "macro" | "micro" | "proxy-override" | "reaction" | "civ-special";
  timestampRef: string;
  scenarioVi: string;
  proTipVi: string;
  heroIcon?: string;
  steps: ComboStepSpec[];
}

export interface ResolvedComboStep extends ComboStepSpec {
  combos: NormalizedKeyCombo[];
  primary: NormalizedKeyCombo | null;
  isUnbound: boolean;
}

export interface ResolvedComboLesson extends Omit<ComboLessonSpec, "steps"> {
  steps: ResolvedComboStep[];
  hasUnboundStep: boolean;
}
