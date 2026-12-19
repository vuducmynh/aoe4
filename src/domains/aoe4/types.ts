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
  /** Default key token in standard Grid Keys (Q/W/E/R/T/A/S/D/F/G/Z/X/C/V) */
  defaultKey: string;
  /** Official Vietnamese name from LocaleVietnamese.sga */
  nameVi: string;
  /** Official English name */
  nameEn: string;
  /** Local offline PNG icon path */
  icon: string;
  /** Short tactical hint */
  hintVi: string;
  /** Age available (1-4) */
  age: 1 | 2 | 3 | 4;
  /** Optional prefix key required from Villager menu (e.g. Q=Age1, W=Age2, E=Age3, R=Age4) */
  menuPrefixKey?: string;
}

export type GridContextType =
  | "build-age-1"
  | "build-age-2"
  | "build-age-3"
  | "build-age-4"
  | "town-center"
  | "barracks"
  | "archery-range"
  | "stable"
  | "siege-workshop"
  | "blacksmith"
  | "eco-upgrades";

export interface GridContextMeta {
  id: GridContextType;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  icon: string;
  /** Prefix key to open this menu/building (for multi-key drill, e.g. Q for Build Age I, 5 for TC, 6 for Barracks...) */
  triggerCommand?: string;
  triggerKeyFallback?: string;
  ageMenuKey?: string;
}

export interface CivDefinition {
  code: string;
  nameVi: string;
  nameEn: string;
  flag: string;
  accentColor: string;
  /** Unique summary for hotkey learners */
  hotkeyTipVi: string;
  /** Optional per-context slot overrides/additions on top of standard grid */
  overrides?: Partial<Record<GridContextType, GridSlotItem[]>>;
  /** Optional slot IDs removed for this civ (e.g. Mongols have no Houses/Walls/Keeps) */
  removedIds?: Partial<Record<GridContextType, string[]>>;
}
