import type { ParsedRkpProfile, ProfileDiffEntry, ProfileDiffResult } from "./types";

const IGNORED_DIFF_GROUPS = new Set(["hud_replay", "hud_menu"]);

export function diffRkpProfiles(
  base: ParsedRkpProfile,
  target: ParsedRkpProfile
): ProfileDiffResult {
  const changed: ProfileDiffEntry[] = [];
  const added: ProfileDiffEntry[] = [];
  const removed: ProfileDiffEntry[] = [];

  const allCommands = new Set<string>([
    ...Object.keys(base.commandMap),
    ...Object.keys(target.commandMap),
  ]);

  for (const command of allCommands) {
    const b = base.commandMap[command];
    const t = target.commandMap[command];
    const group = t?.group ?? b?.group ?? "unknown";
    if (IGNORED_DIFF_GROUPS.has(group)) continue;

    const bSig = b?.primary?.signature ?? "";
    const tSig = t?.primary?.signature ?? "";
    if (bSig === tSig) continue;

    const bLabel = b?.primary?.shortLabel ?? "Chưa gán";
    const tLabel = t?.primary?.shortLabel ?? "Chưa gán";

    if (!bSig && tSig) {
      added.push({
        command,
        group,
        status: "added",
        baseCombo: bLabel,
        targetCombo: tLabel,
      });
    } else if (bSig && !tSig) {
      removed.push({
        command,
        group,
        status: "removed",
        baseCombo: bLabel,
        targetCombo: tLabel,
      });
    } else {
      changed.push({
        command,
        group,
        status: "changed",
        baseCombo: bLabel,
        targetCombo: tLabel,
      });
    }
  }

  return {
    baseName: base.name,
    targetName: target.name,
    changed,
    added,
    removed,
    totalDifferences: changed.length + added.length + removed.length,
  };
}
