"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getDefaultValdyProfile,
  parseRkpFile,
  type ParsedRkpProfile,
} from "@/domains/rkp";
import {
  COMMANDS_CATALOG,
  getDefaultExcludedCommands,
} from "@/domains/aoe4";
import {
  resolveComboLessons,
  type ResolvedComboLesson,
} from "@/domains/curriculum";
import {
  updateMasteryStats,
  type CommandMastery,
  type HintLevel,
} from "@/domains/practice";
import {
  clearCustomProfile,
  DEFAULT_PREFERENCES,
  loadAllMastery,
  loadCustomProfile,
  loadPreferences,
  resetAllMastery,
  saveCustomProfile,
  saveMasteryRecord,
  savePreferences,
  type UserPreferences,
} from "@/domains/storage";
import {
  usePwaUpdater,
  type PwaController,
} from "@/features/pwa-updater/usePwaUpdater";
import { setSoundMuted } from "@/shared/ui/SoundEngine";

export interface ProfileContextValue {
  hydrated: boolean;
  defaultProfile: ParsedRkpProfile;
  activeProfile: ParsedRkpProfile;
  isCustomProfile: boolean;
  customUploadedAt: string | null;
  resolvedCombos: ResolvedComboLesson[];
  excludedSet: Set<string>;
  importCustomRkp: (fileName: string, rawContent: string) => Promise<ParsedRkpProfile>;
  resetToDefaultValdy: () => Promise<void>;
  toggleExcludeCommand: (commandId: string) => Promise<void>;
  setExcludedCommands: (commands: string[]) => Promise<void>;
  resetExclusionsToDefault: () => Promise<void>;
}

export interface PreferencesContextValue {
  hydrated: boolean;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  setHintLevel: (level: HintLevel) => Promise<void>;
  toggleSettingChecked: (settingId: string) => Promise<void>;
}

export interface MasteryActionsContextValue {
  recordAttempt: (id: string, correct: boolean, reactionMs: number) => Promise<void>;
  clearMastery: () => Promise<void>;
  getMasterySnapshot: () => Record<string, CommandMastery>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);
const PreferencesContext = createContext<PreferencesContextValue | null>(null);
const MasteryStateContext = createContext<Record<string, CommandMastery> | null>(
  null
);
const MasteryActionsContext = createContext<MasteryActionsContextValue | null>(
  null
);
const PwaContext = createContext<PwaController | null>(null);

function computeExcludedSet(
  excludedCommands: string[] | null,
  commandMap: ParsedRkpProfile["commandMap"]
): Set<string> {
  if (excludedCommands === null) {
    const defaults = new Set<string>(getDefaultExcludedCommands());
    for (const cmd of Object.keys(commandMap)) {
      if (!COMMANDS_CATALOG[cmd]) {
        defaults.add(cmd);
      }
    }
    return defaults;
  }
  return new Set(excludedCommands);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const defaultProfile = useMemo(() => getDefaultValdyProfile(), []);
  const [activeProfile, setActiveProfile] =
    useState<ParsedRkpProfile>(defaultProfile);
  const [isCustomProfile, setIsCustomProfile] = useState(false);
  const [customUploadedAt, setCustomUploadedAt] = useState<string | null>(null);
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [masteryMap, setMasteryMap] = useState<Record<string, CommandMastery>>(
    {}
  );
  const [hydrated, setHydrated] = useState(false);
  const pwa = usePwaUpdater();

  // Synchronous mirrors mutated ONLY in callbacks/effects (zero render-phase writes)
  const activeProfileRef = useRef<ParsedRkpProfile>(defaultProfile);
  const preferencesRef = useRef<UserPreferences>(DEFAULT_PREFERENCES);
  const masteryRef = useRef<Record<string, CommandMastery>>({});
  const dirtyPrefKeysRef = useRef<Set<keyof UserPreferences>>(new Set());
  const profileDirtyRef = useRef(false);
  const masteryClearedRef = useRef(false);

  useEffect(() => {
    setSoundMuted(!preferences.soundEnabled);
  }, [preferences.soundEnabled]);

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const [customRec, prefs, mastery] = await Promise.all([
        loadCustomProfile(),
        loadPreferences(),
        loadAllMastery(),
      ]);
      if (!mounted) return;

      if (!profileDirtyRef.current && customRec) {
        try {
          const parsed = parseRkpFile(customRec.rawContent, customRec.fileName);
          activeProfileRef.current = parsed;
          setActiveProfile(parsed);
          setIsCustomProfile(true);
          setCustomUploadedAt(customRec.uploadedAt);
        } catch {
          activeProfileRef.current = defaultProfile;
          setActiveProfile(defaultProfile);
          setIsCustomProfile(false);
        }
      }

      // Preserve any preference toggled by the user before IndexedDB hydration finished
      let mergedPrefs = prefs;
      if (dirtyPrefKeysRef.current.size > 0) {
        const overrides: Partial<UserPreferences> = {};
        const assignPref = <K extends keyof UserPreferences>(key: K) => {
          overrides[key] = preferencesRef.current[key];
        };
        for (const key of dirtyPrefKeysRef.current) {
          assignPref(key);
        }
        mergedPrefs = { ...prefs, ...overrides, id: "prefs" };
      }
      preferencesRef.current = mergedPrefs;
      setPreferences(mergedPrefs);
      setSoundMuted(!mergedPrefs.soundEnabled);

      // Preserve any attempts recorded before IndexedDB hydration finished
      const mergedMastery = masteryClearedRef.current
        ? { ...masteryRef.current }
        : { ...mastery, ...masteryRef.current };
      masteryRef.current = mergedMastery;
      setMasteryMap(mergedMastery);

      setHydrated(true);
    }
    void hydrate();
    return () => {
      mounted = false;
    };
  }, [defaultProfile]);

  const resolvedCombos = useMemo(
    () => resolveComboLessons(activeProfile),
    [activeProfile]
  );

  const excludedSet = useMemo(
    () => computeExcludedSet(preferences.excludedCommands, activeProfile.commandMap),
    [preferences.excludedCommands, activeProfile.commandMap]
  );

  const applyPreferencePatch = useCallback(
    async (
      updater: (prev: UserPreferences) => Partial<UserPreferences>
    ): Promise<void> => {
      const patch = updater(preferencesRef.current);
      for (const key of Object.keys(patch) as Array<keyof UserPreferences>) {
        dirtyPrefKeysRef.current.add(key);
      }
      const optimistic: UserPreferences = {
        ...preferencesRef.current,
        ...patch,
        id: "prefs",
        updatedAt: new Date().toISOString(),
      };
      preferencesRef.current = optimistic;
      setPreferences(optimistic);

      if (patch.soundEnabled !== undefined) {
        setSoundMuted(!patch.soundEnabled);
      }

      await savePreferences(patch);
    },
    []
  );

  const importCustomRkp = useCallback(
    async (fileName: string, rawContent: string) => {
      const parsed = parseRkpFile(rawContent, fileName);
      profileDirtyRef.current = true;
      activeProfileRef.current = parsed;
      setActiveProfile(parsed);
      setIsCustomProfile(true);
      const saved = await saveCustomProfile(fileName, rawContent);
      setCustomUploadedAt(saved.uploadedAt);
      return parsed;
    },
    []
  );

  const resetToDefaultValdy = useCallback(async () => {
    profileDirtyRef.current = true;
    activeProfileRef.current = defaultProfile;
    setActiveProfile(defaultProfile);
    setIsCustomProfile(false);
    setCustomUploadedAt(null);
    await clearCustomProfile();
  }, [defaultProfile]);

  const setExcludedCommands = useCallback(
    async (commands: string[]) => {
      await applyPreferencePatch(() => ({ excludedCommands: commands }));
    },
    [applyPreferencePatch]
  );

  const toggleExcludeCommand = useCallback(
    async (commandId: string) => {
      await applyPreferencePatch((prev) => {
        const nextSet = computeExcludedSet(
          prev.excludedCommands,
          activeProfileRef.current.commandMap
        );
        if (nextSet.has(commandId)) {
          nextSet.delete(commandId);
        } else {
          nextSet.add(commandId);
        }
        return { excludedCommands: [...nextSet] };
      });
    },
    [applyPreferencePatch]
  );

  const resetExclusionsToDefault = useCallback(async () => {
    await applyPreferencePatch(() => ({ excludedCommands: null }));
  }, [applyPreferencePatch]);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      await applyPreferencePatch(() => patch);
    },
    [applyPreferencePatch]
  );

  const setHintLevel = useCallback(
    async (level: HintLevel) => {
      await applyPreferencePatch(() => ({ hintLevel: level }));
    },
    [applyPreferencePatch]
  );

  const toggleSettingChecked = useCallback(
    async (settingId: string) => {
      await applyPreferencePatch((prev) => {
        const set = new Set(prev.checkedSettingsIds);
        if (set.has(settingId)) set.delete(settingId);
        else set.add(settingId);
        return { checkedSettingsIds: [...set] };
      });
    },
    [applyPreferencePatch]
  );

  const recordAttempt = useCallback(
    async (id: string, correct: boolean, reactionMs: number) => {
      const prev = masteryRef.current;
      const updated = updateMasteryStats(prev[id], id, correct, reactionMs);
      const next = { ...prev, [id]: updated };
      masteryRef.current = next;
      setMasteryMap(next);
      await saveMasteryRecord(updated);
    },
    []
  );

  const clearMastery = useCallback(async () => {
    masteryClearedRef.current = true;
    masteryRef.current = {};
    setMasteryMap({});
    await resetAllMastery();
  }, []);

  const getMasterySnapshot = useCallback(() => masteryRef.current, []);

  const profileValue = useMemo<ProfileContextValue>(
    () => ({
      hydrated,
      defaultProfile,
      activeProfile,
      isCustomProfile,
      customUploadedAt,
      resolvedCombos,
      excludedSet,
      importCustomRkp,
      resetToDefaultValdy,
      toggleExcludeCommand,
      setExcludedCommands,
      resetExclusionsToDefault,
    }),
    [
      hydrated,
      defaultProfile,
      activeProfile,
      isCustomProfile,
      customUploadedAt,
      resolvedCombos,
      excludedSet,
      importCustomRkp,
      resetToDefaultValdy,
      toggleExcludeCommand,
      setExcludedCommands,
      resetExclusionsToDefault,
    ]
  );

  const preferencesValue = useMemo<PreferencesContextValue>(
    () => ({
      hydrated,
      preferences,
      updatePreferences,
      setHintLevel,
      toggleSettingChecked,
    }),
    [
      hydrated,
      preferences,
      updatePreferences,
      setHintLevel,
      toggleSettingChecked,
    ]
  );

  const masteryActionsValue = useMemo<MasteryActionsContextValue>(
    () => ({
      recordAttempt,
      clearMastery,
      getMasterySnapshot,
    }),
    [recordAttempt, clearMastery, getMasterySnapshot]
  );

  return (
    <ProfileContext value={profileValue}>
      <PreferencesContext value={preferencesValue}>
        <MasteryActionsContext value={masteryActionsValue}>
          <MasteryStateContext value={masteryMap}>
            <PwaContext value={pwa}>{children}</PwaContext>
          </MasteryStateContext>
        </MasteryActionsContext>
      </PreferencesContext>
    </ProfileContext>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = use(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside AppProvider");
  return ctx;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = use(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used inside AppProvider");
  return ctx;
}

export function useMastery(): Record<string, CommandMastery> {
  const ctx = use(MasteryStateContext);
  if (!ctx) throw new Error("useMastery must be used inside AppProvider");
  return ctx;
}

export function useMasteryActions(): MasteryActionsContextValue {
  const ctx = use(MasteryActionsContext);
  if (!ctx) throw new Error("useMasteryActions must be used inside AppProvider");
  return ctx;
}

export function usePwa(): PwaController {
  const ctx = use(PwaContext);
  if (!ctx) throw new Error("usePwa must be used inside AppProvider");
  return ctx;
}
