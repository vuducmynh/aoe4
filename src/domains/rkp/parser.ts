import { normalizeAoe4Combo } from "./key-normalizer";
import type {
  NormalizedKeyCombo,
  ParsedRkpProfile,
  RawKeyComboEntry,
  RkpCommandBinding,
} from "./types";

type RkpSectionKey = "bindingGroups" | "fullyRemappableBindingGroups";

/**
 * Global non-card binding groups shared between standard (`bindingGroups`) and
 * fully-remappable (`fullyRemappableBindingGroups`) modes.
 * Building/unit-specific command-card groups live in `gridCommandMap` so uploading
 * a `fullyRemappable = true` profile never floods global command lists or diffs.
 */
const GLOBAL_BINDING_GROUPS = new Set([
  "camera",
  "hud_control_groups",
  "hud_dynamic_classic",
  "hud_dynamic_modern",
  "hud_game",
  "hud_menu",
  "hud_replay",
  "hud_selection_orders",
  "hud_unit_control",
]);

type RkpToken =
  | { kind: "punct"; value: "{" | "}" | "=" }
  | { kind: "string"; value: string }
  | { kind: "word"; value: string };

function createRkpTokenizer(content: string): { next: () => RkpToken | null } {
  const len = content.length;
  let pos = 0;

  return {
    next(): RkpToken | null {
      while (pos < len) {
        const ch = content[pos];

        // Skip whitespace and separators
        if (
          ch === " " ||
          ch === "\t" ||
          ch === "\r" ||
          ch === "\n" ||
          ch === "," ||
          ch === ";"
        ) {
          pos++;
          continue;
        }

        // Skip Lua line comments (-- ...)
        if (ch === "-" && pos + 1 < len && content[pos + 1] === "-") {
          pos += 2;
          while (pos < len && content[pos] !== "\n") {
            pos++;
          }
          continue;
        }

        if (ch === "{" || ch === "}" || ch === "=") {
          pos++;
          return { kind: "punct", value: ch };
        }

        if (ch === '"') {
          pos++;
          let out = "";
          while (pos < len) {
            const c = content[pos];
            if (c === "\\" && pos + 1 < len) {
              out += content[pos + 1];
              pos += 2;
              continue;
            }
            if (c === '"') {
              pos++;
              break;
            }
            out += c;
            pos++;
          }
          return { kind: "string", value: out };
        }

        if (
          (ch >= "a" && ch <= "z") ||
          (ch >= "A" && ch <= "Z") ||
          (ch >= "0" && ch <= "9") ||
          ch === "_" ||
          ch === "-"
        ) {
          const start = pos;
          pos++;
          while (pos < len) {
            const c = content[pos];
            if (
              (c >= "a" && c <= "z") ||
              (c >= "A" && c <= "Z") ||
              (c >= "0" && c <= "9") ||
              c === "_" ||
              c === "-" ||
              c === "."
            ) {
              pos++;
            } else {
              break;
            }
          }
          return { kind: "word", value: content.slice(start, pos) };
        }

        // Skip unrecognized byte/character safely (e.g. UTF-8 BOM)
        pos++;
      }
      return null;
    },
  };
}

function finalizeCommandBinding(
  group: string,
  command: string,
  rawCombos: RawKeyComboEntry[]
): RkpCommandBinding {
  const combos: NormalizedKeyCombo[] = [];
  let primary: NormalizedKeyCombo | null = null;

  for (const rawEntry of rawCombos) {
    if (!rawEntry.combo) continue;
    const normalized = normalizeAoe4Combo(rawEntry.combo, rawEntry.repeatCount);
    if (normalized) {
      combos.push(normalized);
      if (!primary) {
        primary = normalized;
      }
    }
  }

  return {
    group,
    command,
    rawCombos,
    combos,
    primary,
  };
}

function buildFlatCommandMap(
  groups: Record<string, RkpCommandBinding[]>
): Record<string, RkpCommandBinding> {
  const map: Record<string, RkpCommandBinding> = {};
  for (const bindings of Object.values(groups)) {
    for (const binding of bindings) {
      const existing = map[binding.command];
      if (!existing) {
        map[binding.command] = binding;
      } else if (
        existing.group === "hud_replay" &&
        binding.group !== "hud_replay"
      ) {
        map[binding.command] = binding;
      } else if (
        binding.group !== "hud_replay" &&
        !existing.primary &&
        binding.primary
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
 * Whitespace-, indentation-, brace-placement-, and property-order-tolerant.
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

  const tokenizer = createRkpTokenizer(content);

  // Locate `profile = {`
  let foundProfileRoot = false;
  let tok = tokenizer.next();
  while (tok) {
    if (tok.kind === "word" && tok.value === "profile") {
      const eq = tokenizer.next();
      if (eq?.kind === "punct" && eq.value === "=") {
        const open = tokenizer.next();
        if (open?.kind === "punct" && open.value === "{") {
          foundProfileRoot = true;
          break;
        }
        tok = open;
        continue;
      }
      tok = eq;
      continue;
    }
    tok = tokenizer.next();
  }

  if (!foundProfileRoot) {
    throw new Error(
      "File không đúng định dạng .rkp của Age of Empires IV (thiếu cấu trúc profile)."
    );
  }

  let name = fileName.replace(/\.rkp$/i, "");
  let classicKeys = false;
  let fullyRemappable = false;
  let warnConflicts = true;
  let warnUnremapped = false;

  const sections: Record<RkpSectionKey, Record<string, RkpCommandBinding[]>> = {
    bindingGroups: {},
    fullyRemappableBindingGroups: {},
  };

  let depth = 1; // Inside `profile = { ... }`
  let activeSection: RkpSectionKey | null = null;
  let currentGroup: string | null = null;
  let cmdName: string | null = null;
  let cmdRawCombos: RawKeyComboEntry[] = [];
  let inKeycombos = false;
  let entryCombo: string | null = null;
  let entryEvent = "";
  let entryRepeatCount = -1;

  const handleOpenBrace = (ownerKey: string | null) => {
    depth++;
    if (depth === 2) {
      activeSection =
        ownerKey === "bindingGroups" || ownerKey === "fullyRemappableBindingGroups"
          ? ownerKey
          : null;
      currentGroup = null;
    } else if (depth === 3 && activeSection) {
      currentGroup = ownerKey;
      if (currentGroup && !sections[activeSection][currentGroup]) {
        sections[activeSection][currentGroup] = [];
      }
    } else if (depth === 4 && activeSection && currentGroup) {
      cmdName = null;
      cmdRawCombos = [];
      inKeycombos = false;
    } else if (depth === 5 && activeSection && currentGroup) {
      inKeycombos = ownerKey === "keycombos";
    } else if (depth === 6 && inKeycombos) {
      entryCombo = null;
      entryEvent = "";
      entryRepeatCount = -1;
    }
  };

  const handleCloseBrace = () => {
    if (depth === 6 && inKeycombos) {
      if (entryCombo !== null) {
        cmdRawCombos.push({
          combo: entryCombo,
          event: entryEvent,
          repeatCount: entryRepeatCount,
        });
      }
      entryCombo = null;
      entryEvent = "";
      entryRepeatCount = -1;
    } else if (depth === 5) {
      inKeycombos = false;
    } else if (depth === 4 && activeSection && currentGroup) {
      if (cmdName) {
        sections[activeSection][currentGroup].push(
          finalizeCommandBinding(currentGroup, cmdName, cmdRawCombos)
        );
      }
      cmdName = null;
      cmdRawCombos = [];
    } else if (depth === 3) {
      currentGroup = null;
    } else if (depth === 2) {
      activeSection = null;
    }
    depth--;
  };

  const handleScalarAssignment = (key: string, val: RkpToken) => {
    if (depth === 1) {
      if (key === "name" && val.kind === "string" && val.value) {
        name = val.value;
      } else if (key === "classicKeys" && val.kind === "word") {
        classicKeys = val.value === "true";
      } else if (key === "fullyRemappable" && val.kind === "word") {
        fullyRemappable = val.value === "true";
      } else if (key === "warnConflicts" && val.kind === "word") {
        warnConflicts = val.value === "true";
      } else if (key === "warnUnremapped" && val.kind === "word") {
        warnUnremapped = val.value === "true";
      }
      return;
    }

    if (depth === 4 && activeSection && currentGroup) {
      if (key === "command" && val.kind === "string" && val.value) {
        cmdName = val.value;
      }
      return;
    }

    if (depth === 6 && inKeycombos) {
      if (key === "combo" && val.kind === "string") {
        entryCombo = val.value;
      } else if (key === "event" && val.kind === "string") {
        entryEvent = val.value;
      } else if (key === "repeatCount" && val.kind === "word") {
        const parsedRepeat = Number(val.value);
        if (Number.isFinite(parsedRepeat)) {
          entryRepeatCount = parsedRepeat;
        }
      }
    }
  };

  let pushedBack: RkpToken | null = null;
  const readNext = (): RkpToken | null => {
    if (pushedBack) {
      const t = pushedBack;
      pushedBack = null;
      return t;
    }
    return tokenizer.next();
  };

  while (depth > 0) {
    const token = readNext();
    if (!token) break;

    if (token.kind === "punct") {
      if (token.value === "{") {
        handleOpenBrace(null);
      } else if (token.value === "}") {
        handleCloseBrace();
      }
      continue;
    }

    if (token.kind === "word") {
      const next = readNext();
      if (next?.kind === "punct" && next.value === "=") {
        const val = readNext();
        if (!val) break;
        if (val.kind === "punct" && val.value === "{") {
          handleOpenBrace(token.value);
        } else if (val.kind === "punct" && val.value === "}") {
          handleCloseBrace();
        } else {
          handleScalarAssignment(token.value, val);
        }
      } else if (next) {
        pushedBack = next;
      }
    }
  }

  const { bindingGroups, fullyRemappableBindingGroups } = sections;

  if (
    Object.keys(bindingGroups).length === 0 &&
    Object.keys(fullyRemappableBindingGroups).length === 0
  ) {
    throw new Error(
      "Không tìm thấy nhóm phím tắt (bindingGroups) nào hợp lệ trong file .rkp."
    );
  }

  let activeSource: Record<string, RkpCommandBinding[]>;
  if (fullyRemappable) {
    // Preserve global/non-grid groups from fullyRemappableBindingGroups (falling back to
    // bindingGroups for groups absent in fullyRemappable, like hud_dynamic_modern).
    // Command-card building/unit groups stay exclusively in gridCommandMap.
    const scoped: Record<string, RkpCommandBinding[]> = { ...bindingGroups };
    for (const [groupName, bindings] of Object.entries(
      fullyRemappableBindingGroups
    )) {
      if (GLOBAL_BINDING_GROUPS.has(groupName) || groupName in bindingGroups) {
        scoped[groupName] = bindings;
      }
    }
    activeSource =
      Object.keys(scoped).length > 0 ? scoped : fullyRemappableBindingGroups;
  } else {
    activeSource = bindingGroups;
  }

  const commandMap = buildFlatCommandMap(activeSource);
  const gridCommandMap = buildFlatCommandMap(fullyRemappableBindingGroups);

  const hasAnyBoundCommand =
    Object.values(commandMap).some((b) => b.combos.length > 0) ||
    Object.values(gridCommandMap).some((b) => b.combos.length > 0);
  if (!hasAnyBoundCommand) {
    throw new Error("Tệp .rkp không chứa phím tắt hợp lệ.");
  }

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
 * Respects explicit unbinds (`combos: []`) in `commandMap` without leaking
 * defaults from inactive `fullyRemappableBindingGroups`, while still resolving
 * grid-only building/unit commands (e.g. `build_outpost`, `train_villager`)
 * via `gridCommandMap`.
 */
export function resolveCommandCombos(
  profile: ParsedRkpProfile,
  commandId: string
): NormalizedKeyCombo[] {
  const direct = profile.commandMap[commandId];
  if (direct) {
    return direct.combos;
  }
  const grid = profile.gridCommandMap[commandId];
  if (grid) {
    return grid.combos;
  }
  return [];
}
