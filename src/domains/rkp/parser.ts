import { normalizeAoe4Combo } from "./key-normalizer";
import type {
  NormalizedKeyCombo,
  ParsedRkpProfile,
  RawKeyComboEntry,
  RkpCommandBinding,
} from "./types";

function parseGroupsFromLines(
  lines: string[],
  sectionKey: "bindingGroups" | "fullyRemappableBindingGroups"
): Record<string, RkpCommandBinding[]> {
  const groups: Record<string, RkpCommandBinding[]> = {};
  let inSection = false;
  let currentGroup: string | null = null;
  let currentCommand: RkpCommandBinding | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Top-level key inside profile = { ... } (indented with 1 tab or 2-4 spaces)
    const topMatch = line.match(/^(?:\t|  )([a-zA-Z0-9_]+)\s*=/);
    if (topMatch && !line.startsWith("\t\t") && !line.startsWith("    ")) {
      inSection = topMatch[1] === sectionKey;
      currentGroup = null;
      currentCommand = null;
      continue;
    }

    if (!inSection) continue;

    // Group name (indented 2 tabs)
    const groupMatch = line.match(/^\t\t([a-zA-Z0-9_]+)\s*=\s*$/);
    if (groupMatch) {
      currentGroup = groupMatch[1];
      if (!groups[currentGroup]) {
        groups[currentGroup] = [];
      }
      currentCommand = null;
      continue;
    }

    // Command entry
    const cmdMatch = line.match(/command\s*=\s*"([^"]+)"/);
    if (cmdMatch && currentGroup) {
      currentCommand = {
        group: currentGroup,
        command: cmdMatch[1],
        rawCombos: [],
        combos: [],
        primary: null,
      };
      groups[currentGroup].push(currentCommand);
      continue;
    }

    // Combo block inside keycombos
    const comboMatch = line.match(/combo\s*=\s*"([^"]*)"/);
    if (comboMatch && currentCommand) {
      const eventLine = lines[i + 1] ?? "";
      const repeatLine = lines[i + 2] ?? "";
      const eventMatch = eventLine.match(/event\s*=\s*"([^"]*)"/);
      const repeatMatch = repeatLine.match(/repeatCount\s*=\s*(-?\d+)/);

      const rawEntry: RawKeyComboEntry = {
        combo: comboMatch[1],
        event: eventMatch ? eventMatch[1] : "",
        repeatCount: repeatMatch ? Number(repeatMatch[1]) : -1,
      };
      currentCommand.rawCombos.push(rawEntry);

      if (rawEntry.combo) {
        const normalized = normalizeAoe4Combo(rawEntry.combo, rawEntry.repeatCount);
        if (normalized) {
          currentCommand.combos.push(normalized);
          if (!currentCommand.primary) {
            currentCommand.primary = normalized;
          }
        }
      }
    }
  }

  return groups;
}

function buildFlatCommandMap(
  groups: Record<string, RkpCommandBinding[]>
): Record<string, RkpCommandBinding> {
  const map: Record<string, RkpCommandBinding> = {};
  for (const bindings of Object.values(groups)) {
    for (const binding of bindings) {
      // If duplicate command appears across groups, prefer non-empty or non-replay group
      const existing = map[binding.command];
      if (
        !existing ||
        (!existing.primary && binding.primary) ||
        (existing.group === "hud_replay" && binding.group !== "hud_replay")
      ) {
        map[binding.command] = binding;
      }
    }
  }
  return map;
}

/**
 * Parses an Age of Empires IV `.rkp` profile text (Relic Lua-table format)
 * completely offline without eval or external parser dependencies.
 */
export function parseRkpFile(
  content: string,
  fileName = "custom.rkp"
): ParsedRkpProfile {
  if (!content || !content.includes("profile")) {
    throw new Error(
      "File không đúng định dạng .rkp của Age of Empires IV (thiếu cấu trúc profile)."
    );
  }

  const lines = content.split(/\r?\n/);

  let name = fileName.replace(/\.rkp$/i, "");
  let classicKeys = false;
  let fullyRemappable = false;
  let warnConflicts = true;
  let warnUnremapped = false;

  for (const line of lines) {
    const nameMatch = line.match(/^\tname\s*=\s*"([^"]*)"/);
    if (nameMatch && nameMatch[1]) name = nameMatch[1];

    const classicMatch = line.match(/^\tclassicKeys\s*=\s*(true|false)/);
    if (classicMatch) classicKeys = classicMatch[1] === "true";

    const fullMatch = line.match(/^\tfullyRemappable\s*=\s*(true|false)/);
    if (fullMatch) fullyRemappable = fullMatch[1] === "true";

    const conflictMatch = line.match(/^\twarnConflicts\s*=\s*(true|false)/);
    if (conflictMatch) warnConflicts = conflictMatch[1] === "true";

    const unremappedMatch = line.match(/^\twarnUnremapped\s*=\s*(true|false)/);
    if (unremappedMatch) warnUnremapped = unremappedMatch[1] === "true";
  }

  const bindingGroups = parseGroupsFromLines(lines, "bindingGroups");
  const fullyRemappableBindingGroups = parseGroupsFromLines(
    lines,
    "fullyRemappableBindingGroups"
  );

  if (
    Object.keys(bindingGroups).length === 0 &&
    Object.keys(fullyRemappableBindingGroups).length === 0
  ) {
    throw new Error(
      "Không tìm thấy nhóm phím tắt (bindingGroups) nào hợp lệ trong file .rkp."
    );
  }

  const activeSource = fullyRemappable
    ? { ...bindingGroups, ...fullyRemappableBindingGroups }
    : bindingGroups;

  const commandMap = buildFlatCommandMap(activeSource);
  const gridCommandMap = buildFlatCommandMap(fullyRemappableBindingGroups);

  return {
    name,
    fileName,
    classicKeys,
    fullyRemappable,
    warnConflicts,
    warnUnremapped,
    bindingGroups,
    fullyRemappableBindingGroups,
    commandMap,
    gridCommandMap,
    parsedAt: new Date().toISOString(),
  };
}

/**
 * Resolves the active key combo(s) for any commandId from the parsed profile.
 * Supports both global commands (e.g. "select_all_town_centers") and
 * grid/building commands (e.g. "build_outpost", "train_villager").
 */
export function resolveCommandCombos(
  profile: ParsedRkpProfile,
  commandId: string
): NormalizedKeyCombo[] {
  const direct = profile.commandMap[commandId];
  if (direct && direct.combos.length > 0) {
    return direct.combos;
  }
  const grid = profile.gridCommandMap[commandId];
  if (grid && grid.combos.length > 0) {
    return grid.combos;
  }
  return [];
}
