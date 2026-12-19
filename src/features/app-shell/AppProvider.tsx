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
  analyzeProfileCompatibility,
  getDefaultValdyProfile,
  parseRkpFile,
  type ParsedRkpProfile,
  type ProfileCompatibilityMode,
  type ProfileCompatibilityReport,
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
  buildExcludedCommandsPatch,
  createCustomProfileId,
  DEFAULT_PREFERENCES,
  deleteCustomProfileEntry,
  getExcludedCommandsForProfile,
  loadAllCustomProfiles,
  loadAllMastery,
  loadPreferences,
  resetAllMastery,
  saveCustomProfileEntry,
  saveMasteryRecord,
  savePreferences,
  VALDY_DEFAULT_PROFILE_ID,
  type StoredCustomProfile,
  type UserPreferences,
} from "@/domains/storage";
import {
  usePwaUpdater,
  type PwaController,
} from "@/features/pwa-updater/usePwaUpdater";
import { setSoundMuted } from "@/shared/ui/SoundEngine";

export interface SavedProfileSummary {
  id: string;
  name: string;
  fileName: string;
  uploadedAt: string;
  isDefault: boolean;
  mode: ProfileCompatibilityMode;
}

export interface ProfileDownloadInfo {
  fileName: string;
  href?: string;
  rawContent?: string;
}

export interface ProfileContextValue {
  hydrated: boolean;
  defaultProfile: ParsedRkpProfile;
  activeProfile: ParsedRkpProfile;
  activeProfileId: string;
  isCustomProfile: boolean;
  customUploadedAt: string | null;
  /** Saved custom profiles in IndexedDB (excluding Valdy default, sorted newest first) */
  customProfiles: SavedProfileSummary[];
  /** All available profiles with immutable Valdy pinned first */
  savedProfiles: SavedProfileSummary[];
  compatibilityReport: ProfileCompatibilityReport;
  resolvedCombos: ResolvedComboLesson[];
  excludedSet: Set<string>;
  importCustomRkp: (fileName: string, rawContent: string) => Promise<ParsedRkpProfile>;
  switchProfile: (profileId: string) => Promise<boolean>;
  deleteCustomProfile: (profileId: string) => Promise<void>;
  getProfileDownloadInfo: (profileId: string) => ProfileDownloadInfo | null;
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

function detectModeFromParsed(profile: ParsedRkpProfile): ProfileCompatibilityMode {
  if (profile.fullyRemappable) return "fully-remappable";
  if (profile.classicKeys) return "grid-classic";
  return "grid-modern";
}

function detectModeFromRawRkp(rawContent: string): ProfileCompatibilityMode {
  const stripped = rawContent
    .replace(/--\[\[[\s\S]*?\]\]/g, "")
    .replace(/--[^\n]*/g, "");
  if (/\bfullyRemappable\s*=\s*true\b/.test(stripped)) {
    return "fully-remappable";
  }
  if (/\bclassicKeys\s*=\s*true\b/.test(stripped)) {
    return "grid-classic";
  }
  return "grid-modern";
}

function sortEntriesNewestFirst(
  entries: StoredCustomProfile[]
): StoredCustomProfile[] {
  return [...entries].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const defaultProfile = useMemo(() => getDefaultValdyProfile(), []);
  const [activeProfile, setActiveProfile] =
    useState<ParsedRkpProfile>(defaultProfile);
  const [activeProfileId, setActiveProfileId] = useState<string>(
    VALDY_DEFAULT_PROFILE_ID
  );
  const [customEntries, setCustomEntries] = useState<StoredCustomProfile[]>([]);
  const [customModesById, setCustomModesById] = useState<
    Record<string, ProfileCompatibilityMode>
  >({});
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
  const activeProfileIdRef = useRef<string>(VALDY_DEFAULT_PROFILE_ID);
  const customEntriesRef = useRef<StoredCustomProfile[]>([]);
  const preferencesRef = useRef<UserPreferences>(DEFAULT_PREFERENCES);
  const masteryRef = useRef<Record<string, CommandMastery>>({});
  const dirtyPrefKeysRef = useRef<Set<keyof UserPreferences>>(new Set());
  const profileDirtyRef = useRef(false);
  const importedProfileIdsRef = useRef<Set<string>>(new Set());
  const deletedProfileIdsRef = useRef<Set<string>>(new Set());
  const masteryClearedRef = useRef(false);

  const isCustomProfile = activeProfileId !== VALDY_DEFAULT_PROFILE_ID;

  useEffect(() => {
    setSoundMuted(!preferences.soundEnabled);
  }, [preferences.soundEnabled]);

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const [loadedEntries, prefs, mastery] = await Promise.all([
        loadAllCustomProfiles(),
        loadPreferences(),
        loadAllMastery(),
      ]);
      if (!mounted) return;

      // Merge any custom profile imports/deletions that occurred before hydration finished
      const keptLoaded = loadedEntries.filter(
        (entry) =>
          !deletedProfileIdsRef.current.has(entry.id) &&
          !importedProfileIdsRef.current.has(entry.id)
      );
      const localImported = customEntriesRef.current.filter((entry) =>
        importedProfileIdsRef.current.has(entry.id)
      );
      const mergedEntries = sortEntriesNewestFirst([
        ...localImported,
        ...keptLoaded,
      ]);
      customEntriesRef.current = mergedEntries;
      setCustomEntries(mergedEntries);

      // Preserve any preference toggled by the user before IndexedDB hydration finished
      let mergedPrefs = prefs;
      if (dirtyPrefKeysRef.current.size > 0) {
        const overrides: Partial<UserPreferences> = {};
        const assignPref = <K extends keyof UserPreferences>(key: K) => {
          if (key === "excludedCommandsByProfile") {
            overrides.excludedCommandsByProfile = {
              ...prefs.excludedCommandsByProfile,
              ...preferencesRef.current.excludedCommandsByProfile,
            };
            return;
          }
          overrides[key] = preferencesRef.current[key];
        };
        for (const key of dirtyPrefKeysRef.current) {
          assignPref(key);
        }
        mergedPrefs = { ...prefs, ...overrides, id: "prefs" };
      }

      // Restore persisted active profile unless user already switched/imported during boot
      if (!profileDirtyRef.current) {
        const targetId = mergedPrefs.activeProfileId || VALDY_DEFAULT_PROFILE_ID;
        if (targetId !== VALDY_DEFAULT_PROFILE_ID) {
          const targetEntry = mergedEntries.find((e) => e.id === targetId);
          if (targetEntry) {
            try {
              const parsed = parseRkpFile(
                targetEntry.rawContent,
                targetEntry.fileName
              );
              activeProfileRef.current = parsed;
              activeProfileIdRef.current = targetEntry.id;
              setActiveProfile(parsed);
              setActiveProfileId(targetEntry.id);
              setCustomUploadedAt(targetEntry.uploadedAt);
              setCustomModesById((prev) => ({
                ...prev,
                [targetEntry.id]: detectModeFromParsed(parsed),
              }));
            } catch {
              // Corrupt stored profile: safely fall back to immutable Valdy default
              activeProfileRef.current = defaultProfile;
              activeProfileIdRef.current = VALDY_DEFAULT_PROFILE_ID;
              setActiveProfile(defaultProfile);
              setActiveProfileId(VALDY_DEFAULT_PROFILE_ID);
              setCustomUploadedAt(null);
              mergedPrefs = {
                ...mergedPrefs,
                activeProfileId: VALDY_DEFAULT_PROFILE_ID,
              };
              void savePreferences({ activeProfileId: VALDY_DEFAULT_PROFILE_ID });
            }
          } else {
            activeProfileRef.current = defaultProfile;
            activeProfileIdRef.current = VALDY_DEFAULT_PROFILE_ID;
            setActiveProfile(defaultProfile);
            setActiveProfileId(VALDY_DEFAULT_PROFILE_ID);
            setCustomUploadedAt(null);
            mergedPrefs = {
              ...mergedPrefs,
              activeProfileId: VALDY_DEFAULT_PROFILE_ID,
            };
            void savePreferences({ activeProfileId: VALDY_DEFAULT_PROFILE_ID });
          }
        }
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

  const customProfiles = useMemo<SavedProfileSummary[]>(
    () =>
      customEntries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        fileName: entry.fileName,
        uploadedAt: entry.uploadedAt,
        isDefault: false,
        mode: customModesById[entry.id] ?? detectModeFromRawRkp(entry.rawContent),
      })),
    [customEntries, customModesById]
  );

  const savedProfiles = useMemo<SavedProfileSummary[]>(
    () => [
      {
        id: VALDY_DEFAULT_PROFILE_ID,
        name: defaultProfile.name,
        fileName: defaultProfile.fileName,
        uploadedAt: defaultProfile.parsedAt,
        isDefault: true,
        mode: detectModeFromParsed(defaultProfile),
      },
      ...customProfiles,
    ],
    [customProfiles, defaultProfile]
  );

  const resolvedCombos = useMemo(
    () => resolveComboLessons(activeProfile),
    [activeProfile]
  );

  const compatibilityReport = useMemo<ProfileCompatibilityReport>(
    () => analyzeProfileCompatibility(activeProfile, defaultProfile, resolvedCombos),
    [activeProfile, defaultProfile, resolvedCombos]
  );

  const activeExcludedCommands = useMemo(
    () => getExcludedCommandsForProfile(preferences, activeProfileId),
    [preferences, activeProfileId]
  );

  const excludedSet = useMemo(
    () => computeExcludedSet(activeExcludedCommands, activeProfile.commandMap),
    [activeExcludedCommands, activeProfile.commandMap]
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

      await savePreferences(updater);
    },
    []
  );

  const switchProfile = useCallback(
    async (profileId: string): Promise<boolean> => {
      profileDirtyRef.current = true;

      if (!profileId || profileId === VALDY_DEFAULT_PROFILE_ID) {
        activeProfileRef.current = defaultProfile;
        activeProfileIdRef.current = VALDY_DEFAULT_PROFILE_ID;
        setActiveProfile(defaultProfile);
        setActiveProfileId(VALDY_DEFAULT_PROFILE_ID);
        setCustomUploadedAt(null);
        await applyPreferencePatch(() => ({
          activeProfileId: VALDY_DEFAULT_PROFILE_ID,
        }));
        return true;
      }

      const targetEntry = customEntriesRef.current.find(
        (entry) => entry.id === profileId
      );
      if (!targetEntry) {
        activeProfileRef.current = defaultProfile;
        activeProfileIdRef.current = VALDY_DEFAULT_PROFILE_ID;
        setActiveProfile(defaultProfile);
        setActiveProfileId(VALDY_DEFAULT_PROFILE_ID);
        setCustomUploadedAt(null);
        await applyPreferencePatch(() => ({
          activeProfileId: VALDY_DEFAULT_PROFILE_ID,
        }));
        return false;
      }

      try {
        const parsed = parseRkpFile(targetEntry.rawContent, targetEntry.fileName);
        activeProfileRef.current = parsed;
        activeProfileIdRef.current = targetEntry.id;
        setActiveProfile(parsed);
        setActiveProfileId(targetEntry.id);
        setCustomUploadedAt(targetEntry.uploadedAt);
        setCustomModesById((prev) => ({
          ...prev,
          [targetEntry.id]: detectModeFromParsed(parsed),
        }));
        await applyPreferencePatch(() => ({
          activeProfileId: targetEntry.id,
        }));
        return true;
      } catch {
        // Corrupt stored profile: safely fall back to Valdy default
        activeProfileRef.current = defaultProfile;
        activeProfileIdRef.current = VALDY_DEFAULT_PROFILE_ID;
        setActiveProfile(defaultProfile);
        setActiveProfileId(VALDY_DEFAULT_PROFILE_ID);
        setCustomUploadedAt(null);
        await applyPreferencePatch(() => ({
          activeProfileId: VALDY_DEFAULT_PROFILE_ID,
        }));
        return false;
      }
    },
    [applyPreferencePatch, defaultProfile]
  );

  const importCustomRkp = useCallback(
    async (fileName: string, rawContent: string): Promise<ParsedRkpProfile> => {
      // Validate & parse first — throws clear Vietnamese error without mutating active state if invalid
      const parsed = parseRkpFile(rawContent, fileName);
      const normalizedFileName = fileName.trim();
      const existing = customEntriesRef.current.find(
        (entry) =>
          entry.fileName.toLowerCase() === normalizedFileName.toLowerCase()
      );
      const entryId = existing ? existing.id : createCustomProfileId();
      const entry: StoredCustomProfile = {
        id: entryId,
        name: parsed.name,
        fileName: normalizedFileName,
        rawContent,
        uploadedAt: new Date().toISOString(),
      };

      profileDirtyRef.current = true;
      importedProfileIdsRef.current.add(entry.id);
      deletedProfileIdsRef.current.delete(entry.id);

      const saved = await saveCustomProfileEntry(entry);
      const nextEntries = sortEntriesNewestFirst([
        saved,
        ...customEntriesRef.current.filter((e) => e.id !== saved.id),
      ]);
      customEntriesRef.current = nextEntries;
      setCustomEntries(nextEntries);
      setCustomModesById((prev) => ({
        ...prev,
        [saved.id]: detectModeFromParsed(parsed),
      }));

      activeProfileRef.current = parsed;
      activeProfileIdRef.current = saved.id;
      setActiveProfile(parsed);
      setActiveProfileId(saved.id);
      setCustomUploadedAt(saved.uploadedAt);

      await applyPreferencePatch(() => ({ activeProfileId: saved.id }));
      return parsed;
    },
    [applyPreferencePatch]
  );

  const deleteCustomProfile = useCallback(
    async (profileId: string): Promise<void> => {
      if (!profileId || profileId === VALDY_DEFAULT_PROFILE_ID) return;

      profileDirtyRef.current = true;
      deletedProfileIdsRef.current.add(profileId);
      importedProfileIdsRef.current.delete(profileId);

      const nextEntries = customEntriesRef.current.filter(
        (entry) => entry.id !== profileId
      );
      customEntriesRef.current = nextEntries;
      setCustomEntries(nextEntries);
      setCustomModesById((prev) => {
        if (!(profileId in prev)) return prev;
        const next = { ...prev };
        delete next[profileId];
        return next;
      });

      const deletingActive = activeProfileIdRef.current === profileId;
      if (deletingActive) {
        activeProfileRef.current = defaultProfile;
        activeProfileIdRef.current = VALDY_DEFAULT_PROFILE_ID;
        setActiveProfile(defaultProfile);
        setActiveProfileId(VALDY_DEFAULT_PROFILE_ID);
        setCustomUploadedAt(null);
      }

      await deleteCustomProfileEntry(profileId);
      await applyPreferencePatch((prev) => {
        const patch: Partial<UserPreferences> = {};
        if (deletingActive || prev.activeProfileId === profileId) {
          patch.activeProfileId = VALDY_DEFAULT_PROFILE_ID;
        }
        if (profileId in prev.excludedCommandsByProfile) {
          const nextByProfile = { ...prev.excludedCommandsByProfile };
          delete nextByProfile[profileId];
          patch.excludedCommandsByProfile = nextByProfile;
        }
        return patch;
      });
    },
    [applyPreferencePatch, defaultProfile]
  );

  const getProfileDownloadInfo = useCallback(
    (profileId: string): ProfileDownloadInfo | null => {
      if (profileId === VALDY_DEFAULT_PROFILE_ID) {
        return {
          fileName: defaultProfile.fileName,
          href: "/profiles/Valdy.rkp",
        };
      }
      const entry = customEntriesRef.current.find((e) => e.id === profileId);
      if (!entry) return null;
      return {
        fileName: entry.fileName,
        rawContent: entry.rawContent,
      };
    },
    [defaultProfile.fileName]
  );

  const resetToDefaultValdy = useCallback(async () => {
    await switchProfile(VALDY_DEFAULT_PROFILE_ID);
  }, [switchProfile]);

  const setExcludedCommands = useCallback(
    async (commands: string[]) => {
      const targetProfileId = activeProfileIdRef.current;
      await applyPreferencePatch((prev) =>
        buildExcludedCommandsPatch(prev, targetProfileId, commands)
      );
    },
    [applyPreferencePatch]
  );

  const toggleExcludeCommand = useCallback(
    async (commandId: string) => {
      const targetProfileId = activeProfileIdRef.current;
      const commandMapSnapshot = activeProfileRef.current.commandMap;
      await applyPreferencePatch((prev) => {
        const currentExcluded = getExcludedCommandsForProfile(
          prev,
          targetProfileId
        );
        const nextSet = computeExcludedSet(currentExcluded, commandMapSnapshot);
        if (nextSet.has(commandId)) {
          nextSet.delete(commandId);
        } else {
          nextSet.add(commandId);
        }
        return buildExcludedCommandsPatch(prev, targetProfileId, [...nextSet]);
      });
    },
    [applyPreferencePatch]
  );

  const resetExclusionsToDefault = useCallback(async () => {
    const targetProfileId = activeProfileIdRef.current;
    await applyPreferencePatch((prev) =>
      buildExcludedCommandsPatch(prev, targetProfileId, null)
    );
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
      activeProfileId,
      isCustomProfile,
      customUploadedAt,
      customProfiles,
      savedProfiles,
      compatibilityReport,
      resolvedCombos,
      excludedSet,
      importCustomRkp,
      switchProfile,
      deleteCustomProfile,
      getProfileDownloadInfo,
      resetToDefaultValdy,
      toggleExcludeCommand,
      setExcludedCommands,
      resetExclusionsToDefault,
    }),
    [
      hydrated,
      defaultProfile,
      activeProfile,
      activeProfileId,
      isCustomProfile,
      customUploadedAt,
      customProfiles,
      savedProfiles,
      compatibilityReport,
      resolvedCombos,
      excludedSet,
      importCustomRkp,
      switchProfile,
      deleteCustomProfile,
      getProfileDownloadInfo,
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
