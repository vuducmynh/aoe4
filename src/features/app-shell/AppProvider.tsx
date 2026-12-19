"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

interface AppContextValue {
  hydrated: boolean;
  defaultProfile: ParsedRkpProfile;
  activeProfile: ParsedRkpProfile;
  isCustomProfile: boolean;
  customUploadedAt: string | null;
  resolvedCombos: ResolvedComboLesson[];
  excludedSet: Set<string>;
  preferences: UserPreferences;
  masteryMap: Record<string, CommandMastery>;
  pwa: PwaController;

  // Actions
  importCustomRkp: (fileName: string, rawContent: string) => Promise<ParsedRkpProfile>;
  resetToDefaultValdy: () => Promise<void>;
  toggleExcludeCommand: (commandId: string) => Promise<void>;
  setExcludedCommands: (commands: string[]) => Promise<void>;
  resetExclusionsToDefault: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  toggleSettingChecked: (settingId: string) => Promise<void>;
  recordAttempt: (id: string, correct: boolean, reactionMs: number) => Promise<void>;
  clearMastery: () => Promise<void>;
  setHintLevel: (level: HintLevel) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const defaultProfile = useMemo(() => getDefaultValdyProfile(), []);
  const [activeProfile, setActiveProfile] = useState<ParsedRkpProfile>(defaultProfile);
  const [isCustomProfile, setIsCustomProfile] = useState(false);
  const [customUploadedAt, setCustomUploadedAt] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [masteryMap, setMasteryMap] = useState<Record<string, CommandMastery>>({});
  const [hydrated, setHydrated] = useState(false);
  const pwa = usePwaUpdater();

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const [customRec, prefs, mastery] = await Promise.all([
        loadCustomProfile(),
        loadPreferences(),
        loadAllMastery(),
      ]);
      if (!mounted) return;

      if (customRec) {
        try {
          const parsed = parseRkpFile(customRec.rawContent, customRec.fileName);
          setActiveProfile(parsed);
          setIsCustomProfile(true);
          setCustomUploadedAt(customRec.uploadedAt);
        } catch {
          setActiveProfile(defaultProfile);
          setIsCustomProfile(false);
        }
      }
      setPreferences(prefs);
      setMasteryMap(mastery);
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

  const excludedSet = useMemo(() => {
    if (preferences.excludedCommands === null) {
      // Default: exclude everything not marked defaultIncluded in catalog
      const defaults = new Set<string>(getDefaultExcludedCommands());
      for (const cmd of Object.keys(activeProfile.commandMap)) {
        if (!COMMANDS_CATALOG[cmd]) {
          defaults.add(cmd);
        }
      }
      return defaults;
    }
    return new Set(preferences.excludedCommands);
  }, [preferences.excludedCommands, activeProfile.commandMap]);

  const importCustomRkp = useCallback(
    async (fileName: string, rawContent: string) => {
      const parsed = parseRkpFile(rawContent, fileName);
      const saved = await saveCustomProfile(fileName, rawContent);
      setActiveProfile(parsed);
      setIsCustomProfile(true);
      setCustomUploadedAt(saved.uploadedAt);
      return parsed;
    },
    []
  );

  const resetToDefaultValdy = useCallback(async () => {
    await clearCustomProfile();
    setActiveProfile(defaultProfile);
    setIsCustomProfile(false);
    setCustomUploadedAt(null);
  }, [defaultProfile]);

  const setExcludedCommands = useCallback(async (commands: string[]) => {
    const next = await savePreferences({ excludedCommands: commands });
    setPreferences(next);
  }, []);

  const toggleExcludeCommand = useCallback(
    async (commandId: string) => {
      const nextSet = new Set(excludedSet);
      if (nextSet.has(commandId)) {
        nextSet.delete(commandId);
      } else {
        nextSet.add(commandId);
      }
      await setExcludedCommands([...nextSet]);
    },
    [excludedSet, setExcludedCommands]
  );

  const resetExclusionsToDefault = useCallback(async () => {
    const next = await savePreferences({ excludedCommands: null });
    setPreferences(next);
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = await savePreferences(patch);
      setPreferences(next);
    },
    []
  );

  const setHintLevel = useCallback(
    async (level: HintLevel) => {
      await updatePreferences({ hintLevel: level });
    },
    [updatePreferences]
  );

  const toggleSettingChecked = useCallback(
    async (settingId: string) => {
      const set = new Set(preferences.checkedSettingsIds);
      if (set.has(settingId)) set.delete(settingId);
      else set.add(settingId);
      await updatePreferences({ checkedSettingsIds: [...set] });
    },
    [preferences.checkedSettingsIds, updatePreferences]
  );

  const recordAttempt = useCallback(
    async (id: string, correct: boolean, reactionMs: number) => {
      setMasteryMap((prev) => {
        const updated = updateMasteryStats(prev[id], id, correct, reactionMs);
        void saveMasteryRecord(updated);
        return { ...prev, [id]: updated };
      });
    },
    []
  );

  const clearMastery = useCallback(async () => {
    await resetAllMastery();
    setMasteryMap({});
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      defaultProfile,
      activeProfile,
      isCustomProfile,
      customUploadedAt,
      resolvedCombos,
      excludedSet,
      preferences,
      masteryMap,
      pwa,
      importCustomRkp,
      resetToDefaultValdy,
      toggleExcludeCommand,
      setExcludedCommands,
      resetExclusionsToDefault,
      updatePreferences,
      toggleSettingChecked,
      recordAttempt,
      clearMastery,
      setHintLevel,
    }),
    [
      hydrated,
      defaultProfile,
      activeProfile,
      isCustomProfile,
      customUploadedAt,
      resolvedCombos,
      excludedSet,
      preferences,
      masteryMap,
      pwa,
      importCustomRkp,
      resetToDefaultValdy,
      toggleExcludeCommand,
      setExcludedCommands,
      resetExclusionsToDefault,
      updatePreferences,
      toggleSettingChecked,
      recordAttempt,
      clearMastery,
      setHintLevel,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
