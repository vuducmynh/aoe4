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
export const GLOBAL_BINDING_GROUPS: ReadonlySet<string> = new Set([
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
  | { kind: "punct"; value: "{" | "}" | "=" | "[" | "]" }
  | { kind: "string"; value: string }
  | { kind: "word"; value: string };

interface RkpTokenizer {
  next: () => RkpToken | null;
  hasUnclosedString: () => boolean;
  hasUnterminatedBlockComment: () => boolean;
}

function detectBinaryOrUtf16(content: string): string | null {
  if (content.charCodeAt(0) === 0xfffe || content.includes("\u0000")) {
    return "File không phải tệp văn bản .rkp hợp lệ (phát hiện dữ liệu nhị phân hoặc mã hóa UTF-16). Hãy dùng file .rkp gốc từ thư mục keyBindingProfiles của Age of Empires IV.";
  }

  const sampleLen = Math.min(content.length, 4096);
  let suspiciousChars = 0;
  for (let i = 0; i < sampleLen; i++) {
    const code = content.charCodeAt(i);
    if (
      code === 0xfffd ||
      (code < 32 && code !== 9 && code !== 10 && code !== 13)
    ) {
      suspiciousChars++;
    }
  }
  if (suspiciousChars > 3 && suspiciousChars / Math.max(1, sampleLen) > 0.01) {
    return "File chứa dữ liệu nhị phân hoặc bị hỏng mã hóa — không phải file .rkp văn bản của Age of Empires IV.";
  }
  return null;
}

function createRkpTokenizer(content: string): RkpTokenizer {
  const len = content.length;
  let pos = 0;
  let unclosedString = false;
  let unterminatedBlockComment = false;

  return {
    hasUnclosedString: () => unclosedString,
    hasUnterminatedBlockComment: () => unterminatedBlockComment,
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

        // Skip Lua comments: block comments (--[[ ... ]] / --[=[ ... ]=]) and line comments (-- ...)
        if (ch === "-" && pos + 1 < len && content[pos + 1] === "-") {
          pos += 2;
          if (pos < len && content[pos] === "[") {
            let eqCount = 0;
            let probe = pos + 1;
            while (probe < len && content[probe] === "=") {
              eqCount++;
              probe++;
            }
            if (probe < len && content[probe] === "[") {
              pos = probe + 1;
              const closing = `]${"=".repeat(eqCount)}]`;
              const closeIdx = content.indexOf(closing, pos);
              if (closeIdx === -1) {
                unterminatedBlockComment = true;
                pos = len;
              } else {
                pos = closeIdx + closing.length;
              }
              continue;
            }
          }
          while (pos < len && content[pos] !== "\n") {
            pos++;
          }
          continue;
        }

        if (ch === "{" || ch === "}" || ch === "=" || ch === "[" || ch === "]") {
          pos++;
          return { kind: "punct", value: ch };
        }

        if (ch === '"' || ch === "'") {
          const quote = ch;
          pos++;
          let out = "";
          let closed = false;
          while (pos < len) {
            const c = content[pos];
            if (c === "\\" && pos + 1 < len) {
              out += content[pos + 1];
              pos += 2;
              continue;
            }
            if (c === quote) {
              pos++;
              closed = true;
              break;
            }
            out += c;
            pos++;
          }
          if (!closed) {
            unclosedString = true;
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

        // Skip unrecognized non-syntax character safely
        pos++;
      }
      return null;
    },
  };
}

function finalizeCommandBinding(
  group: string,
  command: string,
  rawCombos: RawKeyComboEntry[],
  unknownTokensOut: Set<string>
): RkpCommandBinding {
  const combos: NormalizedKeyCombo[] = [];
  let primary: NormalizedKeyCombo | null = null;

  for (const rawEntry of rawCombos) {
    if (!rawEntry.combo) continue;
    const normalized = normalizeAoe4Combo(rawEntry.combo, rawEntry.repeatCount);
    if (normalized) {
      if (normalized.isUnknownToken && normalized.unknownToken) {
        unknownTokensOut.add(normalized.unknownToken);
      }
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
 * Hardened against UTF-8 BOM, UTF-16/binary files, Lua `--[[ ... ]]` block comments,
 * truncated/unclosed files, reordered fields, and arbitrary future-version nested tables.
 */
export function parseRkpFile(
  content: string,
  fileName = "custom.rkp"
): ParsedRkpProfile {
  if (typeof content !== "string") {
    throw new Error("File .rkp trống hoặc không có nội dung.");
  }

  // Strip UTF-8 BOM if present
  const cleanContent = content.startsWith("\uFEFF") ? content.slice(1) : content;

  if (cleanContent.trim().length === 0) {
    throw new Error("File .rkp trống hoặc không có nội dung.");
  }

  const binaryError = detectBinaryOrUtf16(cleanContent);
  if (binaryError) {
    throw new Error(binaryError);
  }

  if (!cleanContent.includes("profile")) {
    throw new Error(
      "File không đúng định dạng .rkp của Age of Empires IV (thiếu cấu trúc profile)."
    );
  }

  const tokenizer = createRkpTokenizer(cleanContent);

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

  if (tokenizer.hasUnclosedString()) {
    throw new Error(
      "File .rkp bị lỗi cú pháp: chuỗi ký tự chưa đóng dấu ngoặc kép."
    );
  }

  if (tokenizer.hasUnterminatedBlockComment()) {
    throw new Error(
      "File .rkp bị lỗi cú pháp: chú thích khối --[[ ... ]] chưa được đóng."
    );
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
  let profileVersion: string | undefined;

  const sections: Record<RkpSectionKey, Record<string, RkpCommandBinding[]>> = {
    bindingGroups: {},
    fullyRemappableBindingGroups: {},
  };
  const unknownTokensSet = new Set<string>();
  const parseWarnings: string[] = [];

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
        ownerKey === "bindingGroups" ||
        ownerKey === "fullyRemappableBindingGroups"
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
    // Depth >= 7 or depth inside unknown tables is safely ignored while tracking exact brace balance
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
          finalizeCommandBinding(
            currentGroup,
            cmdName,
            cmdRawCombos,
            unknownTokensSet
          )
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
      } else if (
        (key === "version" || key === "profileVersion") &&
        (val.kind === "string" || val.kind === "word") &&
        val.value
      ) {
        profileVersion = val.value;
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
      } else if (token.value === "[") {
        // Support Lua bracketed table keys: ["group_name"] = { ... } or [1] = { ... }
        const keyTok = readNext();
        const closeBracket = readNext();
        if (
          keyTok &&
          (keyTok.kind === "string" || keyTok.kind === "word") &&
          closeBracket?.kind === "punct" &&
          closeBracket.value === "]"
        ) {
          const eq = readNext();
          if (eq?.kind === "punct" && eq.value === "=") {
            const val = readNext();
            if (!val) break;
            if (val.kind === "punct" && val.value === "{") {
              handleOpenBrace(keyTok.value);
            } else if (val.kind === "punct" && val.value === "}") {
              handleCloseBrace();
            } else {
              handleScalarAssignment(keyTok.value, val);
            }
          } else if (eq) {
            pushedBack = eq;
          }
        }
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

  if (tokenizer.hasUnclosedString()) {
    throw new Error(
      "File .rkp bị lỗi cú pháp: chuỗi ký tự chưa đóng dấu ngoặc kép."
    );
  }

  if (tokenizer.hasUnterminatedBlockComment()) {
    throw new Error(
      "File .rkp bị lỗi cú pháp: chú thích khối --[[ ... ]] chưa được đóng."
    );
  }

  if (depth > 0) {
    throw new Error(
      "File .rkp không hoàn chỉnh hoặc bị cắt cụt (thiếu dấu ngoặc đóng '}')."
    );
  }

  const { bindingGroups, fullyRemappableBindingGroups } = sections;
  const hasBindingGroups = Object.keys(bindingGroups).length > 0;
  const hasFullyRemappableGroups =
    Object.keys(fullyRemappableBindingGroups).length > 0;

  if (!hasBindingGroups && !hasFullyRemappableGroups) {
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
  } else if (hasBindingGroups) {
    activeSource = bindingGroups;
  } else {
    activeSource = fullyRemappableBindingGroups;
    parseWarnings.push(
      "File thiếu nhóm bindingGroups chuẩn, đã tự động đọc từ fullyRemappableBindingGroups."
    );
  }

  const commandMap = buildFlatCommandMap(activeSource);
  const gridCommandMap = buildFlatCommandMap(fullyRemappableBindingGroups);

  const hasAnyBoundCommand =
    Object.values(commandMap).some((b) => b.combos.length > 0) ||
    Object.values(gridCommandMap).some((b) => b.combos.length > 0);
  if (!hasAnyBoundCommand) {
    throw new Error("Tệp .rkp không chứa phím tắt hợp lệ.");
  }

  const unknownKeyTokens = Array.from(unknownTokensSet).sort();
  if (unknownKeyTokens.length > 0) {
    const preview = unknownKeyTokens.slice(0, 5).join(", ");
    const suffix = unknownKeyTokens.length > 5 ? "..." : "";
    parseWarnings.push(
      `Phát hiện ${unknownKeyTokens.length} mã phím chưa chuẩn hóa (${preview}${suffix}).`
    );
  }

  return {
    name,
    fileName,
    classicKeys,
    fullyRemappable,
    warnConflicts,
    warnUnremapped,
    ...(profileVersion ? { profileVersion } : {}),
    bindingGroups,
    fullyRemappableBindingGroups,
    commandMap,
    gridCommandMap,
    parseWarnings,
    unknownKeyTokens,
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
