import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { CommandMastery, HintLevel } from "@/domains/practice";

export const VALDY_DEFAULT_PROFILE_ID = "valdy-default";
export const LEGACY_CUSTOM_PROFILE_ID = "active-custom";
export const CURRENT_VALDY_DEFAULTS_VERSION = 3;

/**
 * Commands promoted from default-excluded to default-included in Valdy v2
 * (leaving only Shift+4 excluded by default).
 */
const VALDY_V2_PROMOTED_COMMANDS = new Set([
  "select_all",
  "pick_next_idle_military",
  "toggle_team_colours",
  "hkgroup_remove_all",
  "focus_selected",
]);

/**
 * Commands added to Valdy.rkp in v3 (Ctrl+D: Select Idle Villagers in radius).
 * Removed once from legacy saved excludedCommands arrays so existing users get it enabled by default.
 */
const VALDY_V3_PROMOTED_COMMANDS = new Set([
  "pick_all_idle_villagers_in_radius",
]);

export type ComboFlowMode = "repeat" | "sequential" | "shuffle";

export interface StoredCustomProfile {
  /** Unique profile id (e.g. "custom-..." or legacy migrated "active-custom") */
  id: string;
  /** Profile display name parsed from `.rkp` (or filename fallback) */
  name: string;
  fileName: string;
  rawContent: string;
  uploadedAt: string;
}

export interface UserPreferences {
  id: "prefs";
  hintLevel: HintLevel;
  adaptiveEnabled: boolean;
  soundEnabled: boolean;
  selectedCiv: string;
  checkedSettingsIds: string[];
  /** Legacy & Valdy default excluded commands (null = use catalog defaults) */
  excludedCommands: string[] | null;
  /** Currently active profile ID ("valdy-default" or a custom profile id) */
  activeProfileId: string;
  /** Per-custom-profile excluded command lists (Valdy continues reading/writing `excludedCommands`) */
  excludedCommandsByProfile: Record<string, string[] | null>;
  fullscreenTipDismissed: boolean;
  autoFullscreenOnPractice: boolean;
  /** Combo practice progression mode: repeat current, sequential next, or shuffle */
  comboFlowMode: ComboFlowMode;
  /** When true, combo practice auto-repeats/advances; when false, waits for user to pick Repeat or Next */
  comboAutoAdvance: boolean;
  /** Tracks one-time non-destructive Valdy default-command migrations */
  valdyDefaultsVersion: number;
  updatedAt: string;
}

interface Aoe4TrainerDB extends DBSchema {
  profiles: {
    key: string;
    value: StoredCustomProfile;
  };
  preferences: {
    key: string;
    value: UserPreferences;
  };
  mastery: {
    key: string;
    value: CommandMastery;
  };
}

const DB_NAME = "aoe4-hotkey-master-db";
const DB_VERSION = 1;

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: "prefs",
  hintLevel: "show",
  adaptiveEnabled: true,
  soundEnabled: true,
  selectedCiv: "standard",
  checkedSettingsIds: [],
  excludedCommands: null,
  activeProfileId: VALDY_DEFAULT_PROFILE_ID,
  excludedCommandsByProfile: {},
  fullscreenTipDismissed: false,
  autoFullscreenOnPractice: false,
  comboFlowMode: "sequential",
  comboAutoAdvance: true,
  valdyDefaultsVersion: CURRENT_VALDY_DEFAULTS_VERSION,
  updatedAt: new Date(0).toISOString(),
};

function sanitizeExcludedByProfile(
  raw: unknown
): Record<string, string[] | null> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, string[] | null> = {};
  for (const [profileId, val] of Object.entries(
    raw as Record<string, unknown>
  )) {
    if (!profileId || profileId === VALDY_DEFAULT_PROFILE_ID) continue;
    if (val === null) {
      clean[profileId] = null;
    } else if (Array.isArray(val)) {
      clean[profileId] = val.filter((x): x is string => typeof x === "string");
    }
  }
  return clean;
}

function extractProfileNameFallback(
  fileName: string,
  rawContent?: string
): string {
  if (rawContent) {
    const match = /\bname\s*=\s*"([^"]+)"/.exec(rawContent);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }
  const stripped = fileName.replace(/\.rkp$/i, "").trim();
  return stripped || "Custom Profile";
}

function normalizeStoredProfile(
  raw: Partial<StoredCustomProfile> & {
    id: string;
    fileName: string;
    rawContent: string;
  }
): { entry: StoredCustomProfile; migrated: boolean } {
  const hasValidName = typeof raw.name === "string" && raw.name.trim().length > 0;
  const hasValidDate =
    typeof raw.uploadedAt === "string" && raw.uploadedAt.trim().length > 0;
  const entry: StoredCustomProfile = {
    id: raw.id,
    name: hasValidName
      ? raw.name!.trim()
      : extractProfileNameFallback(raw.fileName, raw.rawContent),
    fileName: raw.fileName,
    rawContent: raw.rawContent,
    uploadedAt: hasValidDate ? raw.uploadedAt! : new Date().toISOString(),
  };
  return { entry, migrated: !hasValidName || !hasValidDate };
}

export function createCustomProfileId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `custom-${Date.now().toString(36)}-${rand}`;
}

function isValidComboFlowMode(val: unknown): val is ComboFlowMode {
  return val === "repeat" || val === "sequential" || val === "shuffle";
}

export function mergePreferencesWithDefaults(
  saved?: Partial<UserPreferences> | null
): UserPreferences {
  if (!saved) return DEFAULT_PREFERENCES;
  const activeProfileId =
    typeof saved.activeProfileId === "string" &&
    saved.activeProfileId.trim().length > 0
      ? saved.activeProfileId.trim()
      : DEFAULT_PREFERENCES.activeProfileId;

  const savedVersion =
    typeof saved.valdyDefaultsVersion === "number"
      ? saved.valdyDefaultsVersion
      : 1;

  // One-time non-destructive migrations for users who previously saved Valdy exclusions
  // before v2 (End / , / PgUp / Ctrl+Bksp / M4) or v3 (Ctrl+D) defaults were added.
  let resolvedExcludedCommands =
    saved.excludedCommands === undefined
      ? DEFAULT_PREFERENCES.excludedCommands
      : saved.excludedCommands;
  if (Array.isArray(resolvedExcludedCommands)) {
    if (savedVersion < 2) {
      resolvedExcludedCommands = resolvedExcludedCommands.filter(
        (cmd) => !VALDY_V2_PROMOTED_COMMANDS.has(cmd)
      );
    }
    if (savedVersion < 3) {
      resolvedExcludedCommands = resolvedExcludedCommands.filter(
        (cmd) => !VALDY_V3_PROMOTED_COMMANDS.has(cmd)
      );
    }
  }

  return {
    ...DEFAULT_PREFERENCES,
    ...saved,
    id: "prefs",
    hintLevel: saved.hintLevel ?? DEFAULT_PREFERENCES.hintLevel,
    adaptiveEnabled:
      typeof saved.adaptiveEnabled === "boolean"
        ? saved.adaptiveEnabled
        : DEFAULT_PREFERENCES.adaptiveEnabled,
    soundEnabled:
      typeof saved.soundEnabled === "boolean"
        ? saved.soundEnabled
        : DEFAULT_PREFERENCES.soundEnabled,
    selectedCiv: saved.selectedCiv ?? DEFAULT_PREFERENCES.selectedCiv,
    checkedSettingsIds: Array.isArray(saved.checkedSettingsIds)
      ? saved.checkedSettingsIds
      : DEFAULT_PREFERENCES.checkedSettingsIds,
    excludedCommands: resolvedExcludedCommands,
    activeProfileId,
    excludedCommandsByProfile: sanitizeExcludedByProfile(
      saved.excludedCommandsByProfile
    ),
    fullscreenTipDismissed:
      typeof saved.fullscreenTipDismissed === "boolean"
        ? saved.fullscreenTipDismissed
        : DEFAULT_PREFERENCES.fullscreenTipDismissed,
    autoFullscreenOnPractice:
      typeof saved.autoFullscreenOnPractice === "boolean"
        ? saved.autoFullscreenOnPractice
        : DEFAULT_PREFERENCES.autoFullscreenOnPractice,
    comboFlowMode: isValidComboFlowMode(saved.comboFlowMode)
      ? saved.comboFlowMode
      : DEFAULT_PREFERENCES.comboFlowMode,
    comboAutoAdvance:
      typeof saved.comboAutoAdvance === "boolean"
        ? saved.comboAutoAdvance
        : DEFAULT_PREFERENCES.comboAutoAdvance,
    valdyDefaultsVersion: Math.max(savedVersion, CURRENT_VALDY_DEFAULTS_VERSION),
    updatedAt: saved.updatedAt ?? DEFAULT_PREFERENCES.updatedAt,
  };
}

/**
 * Helper to read the active excluded-commands array for a given profile ID.
 * Valdy continues using legacy `prefs.excludedCommands` for 100% backward compatibility.
 */
export function getExcludedCommandsForProfile(
  prefs: UserPreferences,
  profileId: string
): string[] | null {
  if (profileId === VALDY_DEFAULT_PROFILE_ID) {
    return prefs.excludedCommands;
  }
  return prefs.excludedCommandsByProfile[profileId] ?? null;
}

/**
 * Helper to construct a preferences patch updating exclusions for a specific profile ID.
 */
export function buildExcludedCommandsPatch(
  prefs: UserPreferences,
  profileId: string,
  excluded: string[] | null
): Partial<UserPreferences> {
  if (profileId === VALDY_DEFAULT_PROFILE_ID) {
    return { excludedCommands: excluded };
  }
  return {
    excludedCommandsByProfile: {
      ...prefs.excludedCommandsByProfile,
      [profileId]: excluded,
    },
  };
}

let dbPromise: Promise<IDBPDatabase<Aoe4TrainerDB>> | null = null;
let lastKnownPrefs: UserPreferences = DEFAULT_PREFERENCES;
let prefWriteQueue: Promise<unknown> = Promise.resolve();

function isIdbAvailable(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

function getDb(): Promise<IDBPDatabase<Aoe4TrainerDB>> {
  if (!isIdbAvailable()) {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  if (!dbPromise) {
    dbPromise = openDB<Aoe4TrainerDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("profiles")) {
          db.createObjectStore("profiles", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("preferences")) {
          db.createObjectStore("preferences", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("mastery")) {
          db.createObjectStore("mastery", { keyPath: "id" });
        }
      },
      blocking(_currentVersion, _blockedVersion, event) {
        (event.target as IDBDatabase | null)?.close();
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

/**
 * Loads all saved custom profiles from IndexedDB (sorted newest first).
 * Seamlessly auto-migrates any legacy `id === "active-custom"` record without data loss.
 */
export async function loadAllCustomProfiles(): Promise<StoredCustomProfile[]> {
  if (!isIdbAvailable()) return [];
  try {
    const db = await getDb();
    const rawAll = await db.getAll("profiles");
    const result: StoredCustomProfile[] = [];
    const toPersist: StoredCustomProfile[] = [];

    for (const item of rawAll) {
      if (
        !item ||
        typeof item.id !== "string" ||
        !item.id ||
        item.id === VALDY_DEFAULT_PROFILE_ID ||
        typeof item.fileName !== "string" ||
        typeof item.rawContent !== "string"
      ) {
        continue;
      }
      const { entry, migrated } = normalizeStoredProfile(item);
      result.push(entry);
      if (migrated) {
        toPersist.push(entry);
      }
    }

    if (toPersist.length > 0) {
      try {
        const tx = db.transaction("profiles", "readwrite");
        for (const entry of toPersist) {
          await tx.store.put(entry);
        }
        await tx.done;
      } catch {
        // Ignore storage write errors in restricted/private mode
      }
    }

    return result.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  } catch {
    return [];
  }
}

/**
 * Saves or updates a custom profile entry in IndexedDB.
 * Refuses overwriting the built-in immutable Valdy default profile ID.
 */
export async function saveCustomProfileEntry(
  entry: StoredCustomProfile
): Promise<StoredCustomProfile> {
  if (entry.id === VALDY_DEFAULT_PROFILE_ID) {
    throw new Error("Không thể ghi đè hồ sơ mặc định Valdy.");
  }
  const { entry: normalized } = normalizeStoredProfile(entry);
  if (!isIdbAvailable()) return normalized;
  try {
    const db = await getDb();
    await db.put("profiles", normalized);
  } catch {
    // Safari Private Mode / storage quota fallback: keep working in-memory
  }
  return normalized;
}

/**
 * Deletes a custom profile entry by ID from IndexedDB.
 * Refuses deleting the built-in immutable Valdy default profile ID.
 */
export async function deleteCustomProfileEntry(id: string): Promise<void> {
  if (!id || id === VALDY_DEFAULT_PROFILE_ID) return;
  if (!isIdbAvailable()) return;
  try {
    const db = await getDb();
    await db.delete("profiles", id);
  } catch {
    // Ignore storage errors gracefully
  }
}

/**
 * Backward-compatible single-profile loader (returns legacy `active-custom` or newest custom profile).
 */
export async function loadCustomProfile(): Promise<StoredCustomProfile | null> {
  if (!isIdbAvailable()) return null;
  try {
    const db = await getDb();
    const legacy = await db.get("profiles", LEGACY_CUSTOM_PROFILE_ID);
    if (legacy) {
      return normalizeStoredProfile(legacy).entry;
    }
    const all = await loadAllCustomProfiles();
    return all[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Backward-compatible single-profile saver (writes to legacy `active-custom` slot).
 */
export async function saveCustomProfile(
  fileName: string,
  rawContent: string,
  name?: string
): Promise<StoredCustomProfile> {
  const record: StoredCustomProfile = {
    id: LEGACY_CUSTOM_PROFILE_ID,
    name: name?.trim() || extractProfileNameFallback(fileName, rawContent),
    fileName,
    rawContent,
    uploadedAt: new Date().toISOString(),
  };
  return saveCustomProfileEntry(record);
}

/**
 * Backward-compatible single-profile remover (deletes legacy `active-custom` slot).
 */
export async function clearCustomProfile(): Promise<void> {
  return deleteCustomProfileEntry(LEGACY_CUSTOM_PROFILE_ID);
}

export async function loadPreferences(): Promise<UserPreferences> {
  if (!isIdbAvailable()) return lastKnownPrefs;
  try {
    const db = await getDb();
    const saved = await db.get("preferences", "prefs");
    let resolved = mergePreferencesWithDefaults(saved);

    // Seamless legacy upgrade: if `activeProfileId` was never explicitly stored yet
    // and a legacy `active-custom` profile exists, select it automatically.
    if (!saved?.activeProfileId) {
      try {
        const legacyProfile = await db.get("profiles", LEGACY_CUSTOM_PROFILE_ID);
        if (legacyProfile) {
          resolved = {
            ...resolved,
            activeProfileId: LEGACY_CUSTOM_PROFILE_ID,
          };
        }
      } catch {
        // Ignore profile lookup errors
      }
    }

    const needsV2Persist =
      saved &&
      (typeof saved.valdyDefaultsVersion !== "number" ||
        saved.valdyDefaultsVersion < CURRENT_VALDY_DEFAULTS_VERSION);
    if (needsV2Persist) {
      try {
        await db.put("preferences", resolved);
      } catch {
        // Ignore storage write errors on read
      }
    }

    lastKnownPrefs = resolved;
    return resolved;
  } catch {
    return lastKnownPrefs;
  }
}

export type PreferencesPatchInput =
  | Partial<UserPreferences>
  | ((current: UserPreferences) => Partial<UserPreferences>);

/**
 * Serialized, atomic single-transaction read-modify-write for preferences.
 * Guarantees rapid back-to-back toggles never lose updates and degrades safely
 * in Safari Private Mode / restricted storage environments.
 */
export function savePreferences(
  prefs: PreferencesPatchInput
): Promise<UserPreferences> {
  const run = async (): Promise<UserPreferences> => {
    const fallbackCompute = (base: UserPreferences): UserPreferences => {
      const normalizedBase = mergePreferencesWithDefaults(base);
      const patch = typeof prefs === "function" ? prefs(normalizedBase) : prefs;
      return mergePreferencesWithDefaults({
        ...normalizedBase,
        ...patch,
        id: "prefs",
        updatedAt: new Date().toISOString(),
      });
    };

    if (!isIdbAvailable()) {
      lastKnownPrefs = fallbackCompute(lastKnownPrefs);
      return lastKnownPrefs;
    }

    try {
      const db = await getDb();
      const tx = db.transaction("preferences", "readwrite");
      const saved = await tx.store.get("prefs");
      const current = mergePreferencesWithDefaults(saved);
      const patch = typeof prefs === "function" ? prefs(current) : prefs;
      const next = mergePreferencesWithDefaults({
        ...current,
        ...patch,
        id: "prefs",
        updatedAt: new Date().toISOString(),
      });
      await tx.store.put(next);
      await tx.done;
      lastKnownPrefs = next;
      return next;
    } catch {
      lastKnownPrefs = fallbackCompute(lastKnownPrefs);
      return lastKnownPrefs;
    }
  };

  const chained = prefWriteQueue.then(run, run);
  prefWriteQueue = chained.then(
    () => undefined,
    () => undefined
  );
  return chained;
}

export async function loadAllMastery(): Promise<Record<string, CommandMastery>> {
  if (!isIdbAvailable()) return {};
  try {
    const db = await getDb();
    const all = await db.getAll("mastery");
    const map: Record<string, CommandMastery> = {};
    for (const item of all) map[item.id] = item;
    return map;
  } catch {
    return {};
  }
}

export async function saveMasteryRecord(record: CommandMastery): Promise<void> {
  if (!isIdbAvailable()) return;
  try {
    const db = await getDb();
    await db.put("mastery", record);
  } catch {
    // Ignore storage errors gracefully (e.g. Safari Private Mode)
  }
}

export async function resetAllMastery(): Promise<void> {
  if (!isIdbAvailable()) return;
  try {
    const db = await getDb();
    await db.clear("mastery");
  } catch {
    // Ignore storage errors gracefully
  }
}
