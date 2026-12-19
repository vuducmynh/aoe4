export type TacticalCategoryId =
  | "tc-eco"
  | "resource-pull"
  | "production"
  | "macro-fkeys"
  | "army-select"
  | "queue-reaction"
  | "control-groups"
  | "utility-excluded";

export interface HotkeyCommandMeta {
  /** Exact AOE4 command identifier from .rkp, e.g. "select_all_town_centers" */
  command: string;
  /** Official Vietnamese UI string extracted from LocaleVietnamese.sga */
  nameVi: string;
  /** Short crisp label for compact badges / drill prompts */
  shortVi: string;
  /** Official English string from LocaleEnglish.sga */
  nameEn: string;
  /** Tactical category matching Valdemar's system */
  category: TacticalCategoryId;
  /** Local offline official PNG icon path in public/assets/aoe4/... */
  icon?: string;
  /** Whether included in default solo practice (false = noise like chat/replay/unused) */
  defaultIncluded: boolean;
  /** Why Valdemar uses (or skips) this key in real matches */
  valdemarNoteVi: string;
  /** Keyboard zone tag for visual learning */
  zone: "left-army" | "center-tc" | "right-prod" | "top-fkeys" | "left-ctrl" | "thumb-utility" | "mouse" | "other";
  /** Relative priority in lessons & drills (1 = essential core) */
  priority: 1 | 2 | 3;
  /** Extra English/AOE4 slang aliases for fuzzy search (e.g. "tc", "rax", "idle") */
  aliases?: string[];
}

export interface GridSlotItem {
  /** Stable slot id */
  id: string;
  /** Corresponding command in .rkp fullyRemappableBindingGroups if available */
  rkpCommand?: string;
  /** Default AOE4 grid row (0=Q-T, 1=A-G, 2=Z-Del) */
  row: 0 | 1 | 2;
  /** Default AOE4 grid column (0..4) */
  col: 0 | 1 | 2 | 3 | 4;
  /** Default key token in standard Grid Keys (Q/W/E/R/T/A/S/D/F/G/Z/X/C/V/Delete) */
  defaultKey: string;
  /** Official Vietnamese name from LocaleVietnamese.sga */
  nameVi: string;
  /** Official English name */
  nameEn: string;
  /** Verified local offline PNG icon path under public/, or undefined when no exact asset exists */
  icon?: string;
  /** Short tactical hint */
  hintVi: string;
  /** Age available (1-4) */
  age: 1 | 2 | 3 | 4;
  /** Optional prefix key required from Villager menu (e.g. Q=Age1, W=Age2, E=Age3, R=Age4) */
  menuPrefixKey?: string;
}

export type GridContextType =
  | "villager-card"
  | "build-age-1"
  | "build-age-2"
  | "build-age-3"
  | "build-age-4"
  | "infantry-field-build"
  | "town-center"
  | "barracks"
  | "archery-range"
  | "stable"
  | "siege-workshop"
  | "siege-upgrades"
  | "blacksmith"
  | "mill"
  | "lumber-camp"
  | "mining-camp"
  | "monastery"
  | "market"
  | "university"
  | "keep"
  | "dock"
  | "dock-upgrades";

export interface GridContextMeta {
  id: GridContextType;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  /** Verified local offline PNG icon path under public/, or omitted when abstract/no exact asset exists */
  icon?: string;
  /** Prefix command to select this building/group (e.g. "select_all_town_centers" -> 5, "pick_all_barracks" -> 6) */
  triggerCommand?: string;
  triggerKeyFallback?: string;
  /** Concise Vietnamese label for the trigger step (e.g. "Chọn Nhà chính") */
  triggerLabelVi?: string;
  /** Villager build menu key (e.g. "Q"/"W"/"E"/"R" for build-age-1..4), resolved against .rkp */
  ageMenuKey?: string;
  /** 0-based (row, col) on the Villager Base Card so .rkp hud_dynamic_modern overrides resolve dynamically */
  ageMenuRowCol?: { row: 0 | 1 | 2; col: 0 | 1 | 2 | 3 | 4 };
  /** Secondary UI panel command (e.g. "access_secondary_ui_panel" -> Y) for Infantry Field Build, Siege/Dock Upgrades */
  secondaryPanelCommand?: string;
  secondaryPanelKeyFallback?: string;
  secondaryPanelLabelVi?: string;
  /** Optional subtle contextual note shown on the drill stage (e.g. "Chọn Bộ binh (1) → Y → phím") */
  contextNoteVi?: string;
}

export interface CivDefinition {
  code: string;
  nameVi: string;
  nameEn: string;
  flag: string;
  accentColor: string;
  /** Unique summary for hotkey learners */
  hotkeyTipVi: string;
  /** Optional complete card replacement for civ-unique buildings (or [] when civ lacks the building) */
  replaceContext?: Partial<Record<GridContextType, GridSlotItem[]>>;
  /** Optional per-context slot overrides/additions on top of standard grid */
  overrides?: Partial<Record<GridContextType, GridSlotItem[]>>;
  /** Optional slot IDs removed for this civ (e.g. Mongols have no Houses/Walls/Keeps) */
  removedIds?: Partial<Record<GridContextType, string[]>>;
  /** Optional civ-specific display title for a context (e.g. "Lều tròn (Ger)" for Mongol Mill) */
  contextTitleOverrides?: Partial<Record<GridContextType, string>>;
}
