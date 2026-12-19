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

let dbPromise: Promise<IDBPDatabase<Aoe4TrainerDB>> | null = null;

function getDb(): Promise<IDBPDatabase<Aoe4TrainerDB>> {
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
    });
  }
  return dbPromise;
}

export async function loadCustomProfile(): Promise<StoredCustomProfile | null> {
  if (typeof window === "undefined") return null;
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
  const db = await getDb();
  await db.put("profiles", record);
  return record;
}

export async function clearCustomProfile(): Promise<void> {
  const db = await getDb();
  await db.delete("profiles", "active-custom");
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: "prefs",
  hintLevel: "show",
  adaptiveEnabled: true,
  soundEnabled: true,
  selectedCiv: "standard",
  checkedSettingsIds: [],
  excludedCommands: null,
  updatedAt: new Date(0).toISOString(),
};

export async function loadPreferences(): Promise<UserPreferences> {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const db = await getDb();
    const saved = await db.get("preferences", "prefs");
    return saved ? { ...DEFAULT_PREFERENCES, ...saved } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(
  prefs: Partial<UserPreferences>
): Promise<UserPreferences> {
  const current = await loadPreferences();
  const next: UserPreferences = {
    ...current,
    ...prefs,
    id: "prefs",
    updatedAt: new Date().toISOString(),
  };
  const db = await getDb();
  await db.put("preferences", next);
  return next;
}

export async function loadAllMastery(): Promise<Record<string, CommandMastery>> {
  if (typeof window === "undefined") return {};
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
  const db = await getDb();
  await db.put("mastery", record);
}

export async function resetAllMastery(): Promise<void> {
  const db = await getDb();
  await db.clear("mastery");
}
