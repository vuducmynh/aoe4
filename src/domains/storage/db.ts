import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { CommandMastery, HintLevel } from "@/domains/practice";

export interface StoredCustomProfile {
  id: "active-custom";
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
  excludedCommands: string[] | null; // null = use catalog defaults
  fullscreenTipDismissed: boolean;
  autoFullscreenOnPractice: boolean;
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
  fullscreenTipDismissed: false,
  autoFullscreenOnPractice: false,
  updatedAt: new Date(0).toISOString(),
};

export function mergePreferencesWithDefaults(
  saved?: Partial<UserPreferences> | null
): UserPreferences {
  if (!saved) return DEFAULT_PREFERENCES;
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
    excludedCommands:
      saved.excludedCommands === undefined
        ? DEFAULT_PREFERENCES.excludedCommands
        : saved.excludedCommands,
    fullscreenTipDismissed:
      typeof saved.fullscreenTipDismissed === "boolean"
        ? saved.fullscreenTipDismissed
        : DEFAULT_PREFERENCES.fullscreenTipDismissed,
    autoFullscreenOnPractice:
      typeof saved.autoFullscreenOnPractice === "boolean"
        ? saved.autoFullscreenOnPractice
        : DEFAULT_PREFERENCES.autoFullscreenOnPractice,
    updatedAt: saved.updatedAt ?? DEFAULT_PREFERENCES.updatedAt,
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

export async function loadCustomProfile(): Promise<StoredCustomProfile | null> {
  if (!isIdbAvailable()) return null;
  try {
    const db = await getDb();
    return (await db.get("profiles", "active-custom")) ?? null;
  } catch {
    return null;
  }
}

export async function saveCustomProfile(
  fileName: string,
  rawContent: string
): Promise<StoredCustomProfile> {
  const record: StoredCustomProfile = {
    id: "active-custom",
    fileName,
    rawContent,
    uploadedAt: new Date().toISOString(),
  };
  if (!isIdbAvailable()) return record;
  try {
    const db = await getDb();
    await db.put("profiles", record);
  } catch {
    // Safari Private Mode / storage quota fallback: keep working in-memory
  }
  return record;
}

export async function clearCustomProfile(): Promise<void> {
  if (!isIdbAvailable()) return;
  try {
    const db = await getDb();
    await db.delete("profiles", "active-custom");
  } catch {
    // Ignore storage errors gracefully
  }
}

export async function loadPreferences(): Promise<UserPreferences> {
  if (!isIdbAvailable()) return lastKnownPrefs;
  try {
    const db = await getDb();
    const saved = await db.get("preferences", "prefs");
    const resolved = mergePreferencesWithDefaults(saved);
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
