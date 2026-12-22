import {
  COMMANDS_CATALOG,
  getCommandMeta,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import type { ResolvedComboLesson } from "@/domains/curriculum";
import { GLOBAL_BINDING_GROUPS, resolveCommandCombos } from "./parser";
import { INSPECTABLE_KEYS } from "./free-keys";
import type {
  KeyboardOverlayZone,
  NormalizedKeyCombo,
  ParsedRkpProfile,
  ProfileCompatibilityMode,
  ProfileCompatibilityReport,
  ProfileConflictGroup,
  ProfileKeyboardOverlay,
  ProfileKeyOverlayEntry,
  RkpCommandBinding,
} from "./types";

const COMMAND_CARD_SLOT_RE = /^command_card_row0([1-3])_column0([1-5])$/;
const MODAL_CARD_SLOT_RE = /^modal_card_row\d+_column\d+$/;
const INSPECTABLE_CODE_SET: ReadonlySet<string> = new Set(
  INSPECTABLE_KEYS.map((k) => k.code)
);

/**
 * Concise 1–2 word Vietnamese keycap hints for curated AOE4 commands so custom `.rkp`
 * profiles render clean, crisp keycap labels on whichever physical key they are bound to.
 */
const COMPACT_KEYCAP_HINTS: Readonly<Record<string, string>> = {
  select_all_town_centers: "Nhà chính",
  select_focus_capital: "Thủ đô",
  pick_next_idle_worker: "Dân rỗi",
  pick_all_idle_villagers_in_radius: "Dân rỗi",
  pick_all_keep: "Thành lũy",
  pick_all_market: "Chợ",
  return_villagers_to_work: "Trả dân",
  pick_next_food_gatherer: "Dân thực",
  pick_next_wood_gatherer: "Dân gỗ",
  pick_next_gold_gatherer: "Dân vàng",
  pick_next_stone_gatherer: "Dân đá",
  pick_all_barracks: "Nhà lính",
  pick_all_archery_range: "Trường bắn",
  pick_all_stables: "Chuồng ngựa",
  pick_all_siege_workshop: "Xưởng CT",
  pick_all_military_buildings: "Nhà quân",
  pick_all_economy_buildings: "Kinh tế",
  pick_all_research_buildings: "Công nghệ",
  pick_all_special_buildings: "Cột mốc",
  pick_next_monastery: "Tu viện",
  pick_next_keep: "Thành lũy",
  pick_all_infantry: "Cận chiến",
  pick_all_archers: "Tầm xa",
  pick_all_siege: "Công thành",
  pick_all_cavalry: "Kỵ binh",
  pick_all_naval_military: "Hải quân",
  pick_all_military: "Toàn quân",
  pick_all_idle_military: "Quân rỗi",
  pick_next_monk: "Thầy tu",
  pick_next_scout: "Do thám",
  focus_event_cue: "Báo động",
  cancel_last_production_item: "Hủy 1",
  cancel_all_production_items: "Hủy hết",
  subselect_next: "Đổi tab",
  subselect_previous: "Lùi tab",
  minimap_cycle_zoom_level: "Minimap",
  access_secondary_ui_panel: "Bảng phụ",
  focus_selected: "Định tâm",
  select_all: "Tất cả",
  pick_next_idle_military: "Quân rỗi",
  toggle_team_colours: "Màu đội",
  ping_attack: "Ping công",
  ping_defend: "Ping thủ",
  ping_question: "Ping báo",
  // Common extra commands players bind in custom .rkp files
  pick_all_docks: "Bến tàu",
  pick_next_dock: "Bến tàu",
  pick_next_town: "Nhà chính",
  pick_next_barracks: "Nhà lính",
  pick_next_archery_range: "Trường bắn",
  pick_next_stables: "Chuồng ngựa",
  pick_next_siege_workshop: "Xưởng CT",
  pick_next_market: "Chợ",
  pick_all_monasteries: "Tu viện",
  pick_all_blacksmiths: "Lò rèn",
  pick_all_universities: "Đại học",
  pick_next_naval_military: "Hải quân",
  pick_all_idle_workers: "Dân rỗi",
  pick_next_trader: "Thương nhân",
  pick_all_traders: "Thương nhân",
  pick_next_fishing_boat: "Thuyền cá",
  pick_all_fishing_boats: "Thuyền cá",
};

function getActiveGlobalBindings(
  profile: ParsedRkpProfile
): Record<string, RkpCommandBinding[]> {
  if (!profile.fullyRemappable) {
    return Object.keys(profile.bindingGroups).length > 0
      ? profile.bindingGroups
      : profile.fullyRemappableBindingGroups;
  }

  const scoped: Record<string, RkpCommandBinding[]> = {
    ...profile.bindingGroups,
  };
  for (const [groupName, bindings] of Object.entries(
    profile.fullyRemappableBindingGroups
  )) {
    if (GLOBAL_BINDING_GROUPS.has(groupName) || groupName in profile.bindingGroups) {
      scoped[groupName] = bindings;
    }
  }
  return scoped;
}

function resolveProfileMode(profile: ParsedRkpProfile): ProfileCompatibilityMode {
  if (profile.fullyRemappable) return "fully-remappable";
  if (profile.classicKeys) return "grid-classic";
  return "grid-modern";
}

function mapZoneToOverlayZone(
  metaZone: string,
  requiresCtrl: boolean,
  isOnActiveGrid: boolean
): KeyboardOverlayZone {
  if (requiresCtrl && isOnActiveGrid) {
    return "grid-core";
  }
  switch (metaZone) {
    case "left-army":
    case "center-tc":
    case "right-prod":
    case "top-fkeys":
    case "left-ctrl":
    case "thumb-utility":
      return metaZone;
    default:
      return "neutral";
  }
}

function makeShortHint(commandId: string, group: string): string {
  const curated = COMPACT_KEYCAP_HINTS[commandId];
  if (curated) return curated;

  const meta = getCommandMeta(commandId, group);
  const raw = meta.shortVi.trim();
  if (raw.length <= 12) return raw;
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const compactTwo = `${words[0]} ${words[1]}`;
    if (compactTwo.length <= 12) return compactTwo;
  }
  return `${raw.slice(0, 11).trim()}…`;
}

/**
 * Computes a structured compatibility report comparing an imported or active `.rkp` profile
 * against the curated AOE4 command catalog, default Valdy profile, and resolved combo lessons.
 */
export function analyzeProfileCompatibility(
  profile: ParsedRkpProfile,
  defaultProfile: ParsedRkpProfile,
  resolvedCombos: readonly ResolvedComboLesson[] = []
): ProfileCompatibilityReport {
  const mode = resolveProfileMode(profile);
  const activeGroups = getActiveGlobalBindings(profile);

  let totalBoundCommands = 0;
  let extraCommandCount = 0;

  const sigToCommands = new Map<
    string,
    { label: string; commands: Set<string> }
  >();

  const seenBoundCommandIds = new Set<string>();

  for (const [groupName, bindings] of Object.entries(activeGroups)) {
    if (groupName === "hud_replay") continue;
    if (groupName === "hud_dynamic_classic" && !profile.classicKeys) continue;
    if (
      groupName === "hud_dynamic_modern" &&
      (profile.classicKeys || profile.fullyRemappable)
    ) {
      continue;
    }

    const hasCardSlots =
      groupName === "hud_dynamic_modern" &&
      bindings.some((b) => COMMAND_CARD_SLOT_RE.test(b.command));

    for (const binding of bindings) {
      if (hasCardSlots && MODAL_CARD_SLOT_RE.test(binding.command)) continue;
      if (binding.combos.length === 0) continue;

      if (!seenBoundCommandIds.has(binding.command)) {
        seenBoundCommandIds.add(binding.command);
        totalBoundCommands++;

        const isNoise = isSystemNoiseCommand(binding.command, groupName);
        if (!isNoise) {
          const inCatalog = Boolean(COMMANDS_CATALOG[binding.command]);
          const boundInDefault =
            (defaultProfile.commandMap[binding.command]?.combos.length ?? 0) > 0;
          if (!inCatalog || (!COMMANDS_CATALOG[binding.command]?.defaultIncluded && !boundInDefault)) {
            extraCommandCount++;
          }
        }
      }

      // Conflict detection: only among active non-system, non-grid gameplay commands
      if (
        groupName === "hud_menu" ||
        groupName === "hud_dynamic_modern" ||
        groupName === "hud_dynamic_classic" ||
        isSystemNoiseCommand(binding.command, groupName)
      ) {
        continue;
      }

      for (const combo of binding.combos) {
        const entry = sigToCommands.get(combo.signature) ?? {
          label: combo.shortLabel,
          commands: new Set<string>(),
        };
        entry.commands.add(binding.command);
        sigToCommands.set(combo.signature, entry);
      }
    }
  }

  const catalogDefaultCommands = Object.values(COMMANDS_CATALOG).filter(
    (c) => c.defaultIncluded
  );
  const catalogTotalCount = catalogDefaultCommands.length;
  let catalogBoundCount = 0;
  const missingCoreCommands: string[] = [];

  for (const meta of catalogDefaultCommands) {
    const combos = resolveCommandCombos(profile, meta.command);
    if (combos.length > 0) {
      catalogBoundCount++;
    } else if (meta.priority === 1) {
      missingCoreCommands.push(meta.command);
    }
  }
  missingCoreCommands.sort();

  const totalComboCount = resolvedCombos.length;
  const unboundComboCount = resolvedCombos.filter((c) => c.hasUnboundStep).length;
  const playableComboCount = totalComboCount - unboundComboCount;

  const conflictGroups: ProfileConflictGroup[] = [];
  for (const [signature, entry] of sigToCommands.entries()) {
    if (entry.commands.size > 1) {
      conflictGroups.push({
        signature,
        label: entry.label,
        commands: Array.from(entry.commands).sort(),
      });
    }
  }
  conflictGroups.sort((a, b) => a.signature.localeCompare(b.signature));

  const unknownKeyTokens = [...profile.unknownKeyTokens];
  const warnings: string[] = [...profile.parseWarnings];

  if (missingCoreCommands.length > 0) {
    warnings.push(
      `Thiếu ${missingCoreCommands.length} phím cốt lõi chưa gán trong hồ sơ.`
    );
  }
  if (unboundComboCount > 0) {
    warnings.push(
      `${unboundComboCount}/${totalComboCount} bài combo có bước chưa được gán phím.`
    );
  }
  if (conflictGroups.length > 0) {
    warnings.push(
      `Phát hiện ${conflictGroups.length} tổ hợp phím trùng giữa các lệnh chính.`
    );
  }

  return {
    mode,
    totalBoundCommands,
    catalogBoundCount,
    catalogTotalCount,
    extraCommandCount,
    missingCoreCommands,
    unboundComboCount,
    playableComboCount,
    totalComboCount,
    unknownKeyTokens,
    conflictGroups,
    warnings,
  };
}

interface OverlayCandidate {
  tier: number;
  priority: number;
  commandId: string;
  group: string;
  combo: NormalizedKeyCombo;
  isGridSlot: boolean;
}

/**
 * Derives a per-physical-key overlay for `InteractiveKeyboard` so ANY custom `.rkp`
 * dynamically displays accurate keycap hints, Ctrl dots, zone colors, mouse labels,
 * and hover tooltips.
 *
 * Returns `null` when `isCustomProfile === false` so the default Valdy profile keeps
 * its 100% curated static layout & hints with zero regression.
 */
export function deriveProfileKeyboardOverlay(
  profile: ParsedRkpProfile,
  isCustomProfile: boolean
): ProfileKeyboardOverlay | null {
  if (!isCustomProfile) {
    return null;
  }

  const activeGroups = getActiveGlobalBindings(profile);
  const activeGridCodes = new Set<string>();
  const candidatesByCode = new Map<string, OverlayCandidate[]>();

  const pushCandidate = (code: string, candidate: OverlayCandidate) => {
    if (!INSPECTABLE_CODE_SET.has(code)) return;
    const list = candidatesByCode.get(code) ?? [];
    list.push(candidate);
    candidatesByCode.set(code, list);
  };

  for (const [groupName, bindings] of Object.entries(activeGroups)) {
    if (groupName === "hud_replay" || groupName === "hud_menu") continue;
    if (groupName === "hud_dynamic_classic" && !profile.classicKeys) continue;
    if (
      groupName === "hud_dynamic_modern" &&
      (profile.classicKeys || profile.fullyRemappable)
    ) {
      continue;
    }

    const hasCardSlots =
      groupName === "hud_dynamic_modern" &&
      bindings.some((b) => COMMAND_CARD_SLOT_RE.test(b.command));

    for (const binding of bindings) {
      if (hasCardSlots && MODAL_CARD_SLOT_RE.test(binding.command)) continue;
      if (binding.combos.length === 0) continue;

      const isGridSlot =
        groupName === "hud_dynamic_modern" &&
        COMMAND_CARD_SLOT_RE.test(binding.command);

      for (const combo of binding.combos) {
        if (!INSPECTABLE_CODE_SET.has(combo.code)) continue;
        // Keycap overlays represent bare or Ctrl+<key> bindings cleanly (never Shift/Alt clutter)
        if (combo.shift || combo.alt) continue;

        if (isGridSlot && !combo.ctrl && !combo.doubleTap) {
          activeGridCodes.add(combo.code);
          pushCandidate(combo.code, {
            tier: 7,
            priority: 3,
            commandId: binding.command,
            group: groupName,
            combo,
            isGridSlot: true,
          });
          continue;
        }

        if (groupName === "camera") {
          if (binding.command === "pan" && combo.code === "MouseMiddle" && !combo.ctrl) {
            pushCandidate(combo.code, {
              tier: 6,
              priority: 3,
              commandId: binding.command,
              group: groupName,
              combo,
              isGridSlot: false,
            });
          }
          continue;
        }

        const catalogMeta = COMMANDS_CATALOG[binding.command];
        const isNoise = isSystemNoiseCommand(binding.command, groupName);
        const isHkGroup = binding.command.startsWith("hkgroup_");

        let tier: number | null = null;
        if (catalogMeta?.defaultIncluded && !isHkGroup) {
          if (!combo.doubleTap) {
            tier = combo.ctrl ? 1 : 0;
          } else {
            tier = 5;
          }
        } else if (catalogMeta && !isHkGroup && !combo.doubleTap) {
          tier = combo.ctrl ? 4 : 2;
        } else if (!isNoise && !isHkGroup && !combo.doubleTap) {
          tier = combo.ctrl ? 4 : 3;
        }

        if (tier !== null) {
          pushCandidate(combo.code, {
            tier,
            priority: catalogMeta?.priority ?? 3,
            commandId: binding.command,
            group: groupName,
            combo,
            isGridSlot: false,
          });
        }
      }
    }
  }

  const overlay: ProfileKeyboardOverlay = {};

  for (const [code, candidates] of candidatesByCode.entries()) {
    candidates.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.commandId.localeCompare(b.commandId);
    });

    const best = candidates[0];
    if (!best) continue;

    if (best.isGridSlot) {
      const cardMatch = COMMAND_CARD_SLOT_RE.exec(best.commandId);
      const row = cardMatch?.[1] ?? "?";
      const col = cardMatch?.[2] ?? "?";
      overlay[code] = {
        commandId: best.commandId,
        shortHint: "",
        comboLabel: best.combo.shortLabel,
        requiresCtrl: false,
        zone: "grid-core",
        nameVi: `Thẻ lệnh Lưới 3×5 — Hàng ${row}, Cột ${col}`,
        nameEn: `Grid Command Card (${row}, ${col})`,
      };
      continue;
    }

    if (best.group === "camera" && best.commandId === "pan") {
      overlay[code] = {
        commandId: best.commandId,
        shortHint: "Kéo cam",
        comboLabel: best.combo.shortLabel,
        requiresCtrl: false,
        zone: "neutral",
        nameVi: "Giữ chuột giữa để kéo camera",
        nameEn: "Pan Camera",
      };
      continue;
    }

    const meta = getCommandMeta(best.commandId, best.group);
    const requiresCtrl = best.combo.ctrl;
    const entry: ProfileKeyOverlayEntry = {
      commandId: best.commandId,
      shortHint: makeShortHint(best.commandId, best.group),
      comboLabel: best.combo.shortLabel,
      requiresCtrl,
      zone: mapZoneToOverlayZone(meta.zone, requiresCtrl, activeGridCodes.has(code)),
      nameVi: meta.nameVi,
      nameEn: meta.nameEn,
    };
    overlay[code] = entry;
  }

  return overlay;
}
