import {
  COMMANDS_CATALOG,
  getCommandMeta,
  getCommandSearchFields,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import {
  filterAndSortFuzzy,
  normalizeSearchText,
} from "@/shared/utils/fuzzy-search";
import { GLOBAL_BINDING_GROUPS } from "./parser";
import type {
  KeyOccupancyEntry,
  KeyOccupantInfo,
  ModifierFlags,
  NormalizedKeyCombo,
  ParsedRkpProfile,
  ProfileKeyOccupancyReport,
  RkpCommandBinding,
} from "./types";

export interface InspectableKeySpec {
  code: string;
  label: string;
  isMouse: boolean;
  aliases: readonly string[];
}

export interface FreeKeysAnalysisOptions {
  /** Include `hud_replay` bindings when determining free vs bound status (default: false) */
  includeReplay?: boolean;
}

const COMMAND_CARD_SLOT_RE = /^command_card_row0([1-3])_column0([1-5])$/;
const MODAL_CARD_SLOT_RE = /^modal_card_row\d+_column\d+$/;

/**
 * Complete inventory of all 78 standard ANSI TKL bindable keys + 3 Mouse buttons (81 total).
 * Pure modifiers (`ControlLeft/Right`, `ShiftLeft/Right`, `AltLeft/Right`, `MetaLeft/Right`)
 * and non-bindable hardware keys (`__fn`, `ContextMenu`) are intentionally excluded.
 */
export const INSPECTABLE_KEYS: readonly InspectableKeySpec[] = [
  // Row 0: Function Row (13)
  { code: "Escape", label: "Esc", isMouse: false, aliases: ["esc", "escape"] },
  { code: "F1", label: "F1", isMouse: false, aliases: ["f1"] },
  { code: "F2", label: "F2", isMouse: false, aliases: ["f2"] },
  { code: "F3", label: "F3", isMouse: false, aliases: ["f3"] },
  { code: "F4", label: "F4", isMouse: false, aliases: ["f4"] },
  { code: "F5", label: "F5", isMouse: false, aliases: ["f5"] },
  { code: "F6", label: "F6", isMouse: false, aliases: ["f6"] },
  { code: "F7", label: "F7", isMouse: false, aliases: ["f7"] },
  { code: "F8", label: "F8", isMouse: false, aliases: ["f8"] },
  { code: "F9", label: "F9", isMouse: false, aliases: ["f9"] },
  { code: "F10", label: "F10", isMouse: false, aliases: ["f10"] },
  { code: "F11", label: "F11", isMouse: false, aliases: ["f11"] },
  { code: "F12", label: "F12", isMouse: false, aliases: ["f12"] },

  // Row 1: Number Row (14)
  {
    code: "Backquote",
    label: "`",
    isMouse: false,
    aliases: ["`", "~", "grave", "tilde", "backquote"],
  },
  { code: "Digit1", label: "1", isMouse: false, aliases: ["1"] },
  { code: "Digit2", label: "2", isMouse: false, aliases: ["2"] },
  { code: "Digit3", label: "3", isMouse: false, aliases: ["3"] },
  { code: "Digit4", label: "4", isMouse: false, aliases: ["4"] },
  { code: "Digit5", label: "5", isMouse: false, aliases: ["5"] },
  { code: "Digit6", label: "6", isMouse: false, aliases: ["6"] },
  { code: "Digit7", label: "7", isMouse: false, aliases: ["7"] },
  { code: "Digit8", label: "8", isMouse: false, aliases: ["8"] },
  { code: "Digit9", label: "9", isMouse: false, aliases: ["9"] },
  { code: "Digit0", label: "0", isMouse: false, aliases: ["0"] },
  { code: "Minus", label: "-", isMouse: false, aliases: ["-", "minus", "dau tru"] },
  { code: "Equal", label: "=", isMouse: false, aliases: ["=", "equal", "plus", "dau bang"] },
  {
    code: "Backspace",
    label: "Bksp",
    isMouse: false,
    aliases: ["bksp", "backspace", "back", "xoa lui"],
  },

  // Row 2: QWERTY Row (14)
  { code: "Tab", label: "Tab", isMouse: false, aliases: ["tab"] },
  { code: "KeyQ", label: "Q", isMouse: false, aliases: ["q"] },
  { code: "KeyW", label: "W", isMouse: false, aliases: ["w"] },
  { code: "KeyE", label: "E", isMouse: false, aliases: ["e"] },
  { code: "KeyR", label: "R", isMouse: false, aliases: ["r"] },
  { code: "KeyT", label: "T", isMouse: false, aliases: ["t"] },
  { code: "KeyY", label: "Y", isMouse: false, aliases: ["y"] },
  { code: "KeyU", label: "U", isMouse: false, aliases: ["u"] },
  { code: "KeyI", label: "I", isMouse: false, aliases: ["i"] },
  { code: "KeyO", label: "O", isMouse: false, aliases: ["o"] },
  { code: "KeyP", label: "P", isMouse: false, aliases: ["p"] },
  { code: "BracketLeft", label: "[", isMouse: false, aliases: ["[", "lbracket", "ngoac vuong trai"] },
  { code: "BracketRight", label: "]", isMouse: false, aliases: ["]", "rbracket", "ngoac vuong phai"] },
  { code: "Backslash", label: "\\", isMouse: false, aliases: ["\\", "backslash", "gach cheo nguoc"] },

  // Row 3: ASDFG Row (13)
  {
    code: "CapsLock",
    label: "Caps",
    isMouse: false,
    aliases: ["caps", "capslock", "caps lock"],
  },
  { code: "KeyA", label: "A", isMouse: false, aliases: ["a"] },
  { code: "KeyS", label: "S", isMouse: false, aliases: ["s"] },
  { code: "KeyD", label: "D", isMouse: false, aliases: ["d"] },
  { code: "KeyF", label: "F", isMouse: false, aliases: ["f"] },
  { code: "KeyG", label: "G", isMouse: false, aliases: ["g"] },
  { code: "KeyH", label: "H", isMouse: false, aliases: ["h"] },
  { code: "KeyJ", label: "J", isMouse: false, aliases: ["j"] },
  { code: "KeyK", label: "K", isMouse: false, aliases: ["k"] },
  { code: "KeyL", label: "L", isMouse: false, aliases: ["l"] },
  { code: "Semicolon", label: ";", isMouse: false, aliases: [";", "semicolon", "cham phay"] },
  { code: "Quote", label: "'", isMouse: false, aliases: ["'", "quote", "apostrophe", "nhay don"] },
  { code: "Enter", label: "Enter", isMouse: false, aliases: ["enter", "return"] },

  // Row 4: ZXCV Row (10)
  { code: "KeyZ", label: "Z", isMouse: false, aliases: ["z"] },
  { code: "KeyX", label: "X", isMouse: false, aliases: ["x"] },
  { code: "KeyC", label: "C", isMouse: false, aliases: ["c"] },
  { code: "KeyV", label: "V", isMouse: false, aliases: ["v"] },
  { code: "KeyB", label: "B", isMouse: false, aliases: ["b"] },
  { code: "KeyN", label: "N", isMouse: false, aliases: ["n"] },
  { code: "KeyM", label: "M", isMouse: false, aliases: ["m"] },
  { code: "Comma", label: ",", isMouse: false, aliases: [",", "comma", "dau phay"] },
  { code: "Period", label: ".", isMouse: false, aliases: [".", "period", "dot", "dau cham"] },
  { code: "Slash", label: "/", isMouse: false, aliases: ["/", "slash", "gach cheo"] },

  // Row 5: Space (1)
  {
    code: "Space",
    label: "Space",
    isMouse: false,
    aliases: ["space", "spacebar", "phim cach", "cach"],
  },

  // Nav Cluster (9)
  {
    code: "PrintScreen",
    label: "PrtSc",
    isMouse: false,
    aliases: ["prtsc", "printscreen", "print screen", "snapshot"],
  },
  {
    code: "ScrollLock",
    label: "ScrLk",
    isMouse: false,
    aliases: ["scrlk", "scrolllock", "scroll lock"],
  },
  { code: "Pause", label: "Pause", isMouse: false, aliases: ["pause", "break"] },
  { code: "Insert", label: "Ins", isMouse: false, aliases: ["ins", "insert"] },
  { code: "Home", label: "Home", isMouse: false, aliases: ["home"] },
  {
    code: "PageUp",
    label: "PgUp",
    isMouse: false,
    aliases: ["pgup", "pageup", "page up", "prior"],
  },
  { code: "Delete", label: "Del", isMouse: false, aliases: ["del", "delete"] },
  { code: "End", label: "End", isMouse: false, aliases: ["end"] },
  {
    code: "PageDown",
    label: "PgDn",
    isMouse: false,
    aliases: ["pgdn", "pagedown", "page down", "next"],
  },

  // Arrow Cluster (4)
  {
    code: "ArrowUp",
    label: "↑",
    isMouse: false,
    aliases: ["up", "arrow up", "arrowup", "mui ten len"],
  },
  {
    code: "ArrowLeft",
    label: "←",
    isMouse: false,
    aliases: ["left", "arrow left", "arrowleft", "mui ten trai"],
  },
  {
    code: "ArrowDown",
    label: "↓",
    isMouse: false,
    aliases: ["down", "arrow down", "arrowdown", "mui ten xuong"],
  },
  {
    code: "ArrowRight",
    label: "→",
    isMouse: false,
    aliases: ["right", "arrow right", "arrowright", "mui ten phai"],
  },

  // Mouse Buttons (3)
  {
    code: "MouseX2",
    label: "M5",
    isMouse: true,
    aliases: ["m5", "mouse 5", "mouse5", "mousex2", "chuot 5", "hong tren"],
  },
  {
    code: "MouseX1",
    label: "M4",
    isMouse: true,
    aliases: ["m4", "mouse 4", "mouse4", "mousex1", "chuot 4", "hong duoi"],
  },
  {
    code: "MouseMiddle",
    label: "M3",
    isMouse: true,
    aliases: ["m3", "mouse 3", "mouse3", "mousemiddle", "chuot giua", "middle"],
  },
];

const INSPECTABLE_KEY_MAP: ReadonlyMap<string, InspectableKeySpec> = new Map(
  INSPECTABLE_KEYS.map((spec) => [spec.code, spec])
);

const SYSTEM_COMMAND_LABELS: Readonly<
  Record<string, { shortVi: string; nameVi: string; nameEn: string }>
> = {
  // Camera
  pan_up: { shortVi: "Lia camera lên", nameVi: "Di chuyển camera lên trên", nameEn: "Pan Camera Up" },
  pan_down: { shortVi: "Lia camera xuống", nameVi: "Di chuyển camera xuống dưới", nameEn: "Pan Camera Down" },
  pan_left: { shortVi: "Lia camera trái", nameVi: "Di chuyển camera sang trái", nameEn: "Pan Camera Left" },
  pan_right: { shortVi: "Lia camera phải", nameVi: "Di chuyển camera sang phải", nameEn: "Pan Camera Right" },
  pan: { shortVi: "Kéo camera (Chuột giữa)", nameVi: "Giữ chuột giữa để kéo camera", nameEn: "Pan Camera" },
  rotate_cw_45: { shortVi: "Xoay camera phải 45°", nameVi: "Xoay góc máy theo chiều kim đồng hồ 45°", nameEn: "Rotate Camera Clockwise 45°" },
  rotate_ccw_45: { shortVi: "Xoay camera trái 45°", nameVi: "Xoay góc máy ngược chiều kim đồng hồ 45°", nameEn: "Rotate Camera Counter-Clockwise 45°" },
  default: { shortVi: "Đặt lại góc máy mặc định", nameVi: "Đưa góc máy về hướng mặc định", nameEn: "Reset Camera to Default" },

  // HUD Game & Menu
  quick_save: { shortVi: "Lưu nhanh (Quick Save)", nameVi: "Lưu nhanh trận đấu", nameEn: "Quick Save" },
  quick_load: { shortVi: "Tải nhanh (Quick Load)", nameVi: "Tải nhanh bản lưu", nameEn: "Quick Load" },
  pause_sim: { shortVi: "Tạm dừng trận đấu", nameVi: "Tạm dừng / tiếp tục trận đấu", nameEn: "Pause Game" },
  pause_menu: { shortVi: "Mở Menu tạm dừng", nameVi: "Mở Menu hệ thống", nameEn: "Pause Menu" },
  toggle_time_display: { shortVi: "Bật/tắt đồng hồ", nameVi: "Hiện hoặc ẩn đồng hồ trận đấu", nameEn: "Toggle Game Timer" },
  toggle_diplomacy_panel: { shortVi: "Mở bảng Ngoại giao", nameVi: "Mở bảng Ngoại giao / Cống nạp", nameEn: "Toggle Diplomacy Panel" },
  skip_nis: { shortVi: "Bỏ qua cắt cảnh", nameVi: "Bỏ qua đoạn cắt cảnh", nameEn: "Skip Cutscene" },
  capture_tool: { shortVi: "Công cụ quay chụp", nameVi: "Bật công cụ quay chụp (Capture Tool)", nameEn: "Capture Tool" },
  escape: { shortVi: "Hủy / Thoát chọn", nameVi: "Hủy thao tác hoặc bỏ chọn", nameEn: "Cancel / Escape" },

  // Classic / Chat
  enter: { shortVi: "Mở Chat đồng đội", nameVi: "Mở khung trò chuyện đồng đội", nameEn: "Open Team Chat" },
  shift_enter: { shortVi: "Mở Chat tất cả", nameVi: "Mở khung trò chuyện tất cả", nameEn: "Open All Chat" },
  push_to_talk: { shortVi: "Nhấn để nói (Voice)", nameVi: "Giữ phím để nói chuyện thoại", nameEn: "Push to Talk" },
  toggle_self_mute: { shortVi: "Tắt/bật micro", nameVi: "Tắt hoặc bật micro thoại", nameEn: "Toggle Self Mute" },
  text_to_speech_chat: { shortVi: "Chat giọng nói (TTS)", nameVi: "Mở khung chat chuyển văn bản thành giọng nói", nameEn: "Text-to-Speech Chat" },

  // Replay
  toggle_ui: { shortVi: "Ẩn/hiện giao diện (Replay)", nameVi: "Ẩn hoặc hiện giao diện khi xem Replay", nameEn: "Toggle UI (Replay)" },
  toggle_fow: { shortVi: "Sương mù (Replay)", nameVi: "Bật/tắt Sương mù chiến tranh (Replay)", nameEn: "Toggle Fog of War (Replay)" },
  toggle_camera: { shortVi: "Đổi góc máy (Replay)", nameVi: "Chuyển chế độ camera khi xem Replay", nameEn: "Toggle Camera (Replay)" },
  toggle_focus_statistics: { shortVi: "Thống kê (Replay)", nameVi: "Bật/tắt bảng thống kê tập trung (Replay)", nameEn: "Toggle Focus Statistics (Replay)" },
  flip_sides: { shortVi: "Đảo 2 bên (Replay)", nameVi: "Đảo vị trí hiển thị 2 người chơi (Replay)", nameEn: "Flip Sides (Replay)" },
  select_player_1: { shortVi: "Chọn người chơi 1 (Replay)", nameVi: "Chuyển góc nhìn sang người chơi 1 (Replay)", nameEn: "Select Player 1 (Replay)" },
  select_player_2: { shortVi: "Chọn người chơi 2 (Replay)", nameVi: "Chuyển góc nhìn sang người chơi 2 (Replay)", nameEn: "Select Player 2 (Replay)" },
  previous_player: { shortVi: "Người chơi trước (Replay)", nameVi: "Chuyển sang người chơi trước (Replay)", nameEn: "Previous Player (Replay)" },
  next_player: { shortVi: "Người chơi sau (Replay)", nameVi: "Chuyển sang người chơi tiếp theo (Replay)", nameEn: "Next Player (Replay)" },
  faster: { shortVi: "Tăng tốc độ (Replay)", nameVi: "Tăng tốc độ phát lại Replay", nameEn: "Increase Replay Speed" },
  slower: { shortVi: "Giảm tốc độ (Replay)", nameVi: "Giảm tốc độ phát lại Replay", nameEn: "Decrease Replay Speed" },
};

function resolveOccupantLabels(
  commandId: string,
  group: string
): { shortVi: string; nameVi: string; nameEn: string } {
  const catalog = COMMANDS_CATALOG[commandId];
  if (catalog) {
    return {
      shortVi: catalog.shortVi,
      nameVi: catalog.nameVi,
      nameEn: catalog.nameEn,
    };
  }

  const cardMatch = COMMAND_CARD_SLOT_RE.exec(commandId);
  if (cardMatch) {
    const row = cardMatch[1];
    const col = cardMatch[2];
    return {
      shortVi: `Lưới 3×5 (Hàng ${row}, Cột ${col})`,
      nameVi: `Thẻ lệnh Lưới 3×5 — Hàng ${row}, Cột ${col}`,
      nameEn: `Grid Command Card (Row ${row}, Col ${col})`,
    };
  }

  const knownSystem = SYSTEM_COMMAND_LABELS[commandId];
  if (knownSystem) {
    return knownSystem;
  }

  const saveCam = /^save_camera_location_(\d+)$/.exec(commandId);
  if (saveCam) {
    const n = saveCam[1];
    return {
      shortVi: `Lưu góc máy ${n}`,
      nameVi: `Lưu vị trí góc máy số ${n}`,
      nameEn: `Save Camera Location ${n}`,
    };
  }

  const applyCam = /^apply_camera_location_(\d+)$/.exec(commandId);
  if (applyCam) {
    const n = applyCam[1];
    return {
      shortVi: `Nhảy góc máy ${n}`,
      nameVi: `Nhảy tới vị trí góc máy số ${n}`,
      nameEn: `Jump to Camera Location ${n}`,
    };
  }

  const globalAbility = /^global_ability_(\d+)$/.exec(commandId);
  if (globalAbility) {
    const n = globalAbility[1];
    return {
      shortVi: `Kỹ năng toàn cục ${n}`,
      nameVi: `Kích hoạt kỹ năng toàn cục ${n}`,
      nameEn: `Global Ability ${n}`,
    };
  }

  const meta = getCommandMeta(commandId, group);
  return {
    shortVi: meta.shortVi,
    nameVi: meta.nameVi,
    nameEn: meta.nameEn,
  };
}

export function formatModifierComboLabel(
  keyLabel: string,
  modifiers: ModifierFlags
): string {
  const parts: string[] = [];
  if (modifiers.ctrl) parts.push("Ctrl");
  if (modifiers.shift) parts.push("Shift");
  if (modifiers.alt) parts.push("Alt");
  parts.push(keyLabel);
  return parts.join(" + ");
}

function getOccupantSortRank(occ: KeyOccupantInfo): [number, number, string] {
  if (occ.isReplay) return [4, 9, occ.commandId];
  const cat = COMMANDS_CATALOG[occ.commandId];
  if (cat && cat.defaultIncluded && !occ.isSystem && !occ.isGrid) {
    return [0, cat.priority, occ.commandId];
  }
  if (!occ.isSystem && !occ.isGrid) {
    return [1, cat?.priority ?? 3, occ.commandId];
  }
  if (occ.isGrid) {
    return [2, 2, occ.commandId];
  }
  return [3, cat?.priority ?? 3, occ.commandId];
}

function sortOccupants(list: KeyOccupantInfo[]): KeyOccupantInfo[] {
  return [...list].sort((a, b) => {
    const [ta, pa, ia] = getOccupantSortRank(a);
    const [tb, pb, ib] = getOccupantSortRank(b);
    if (ta !== tb) return ta - tb;
    if (pa !== pb) return pa - pb;
    return ia.localeCompare(ib);
  });
}

function buildActiveGlobalGroups(
  profile: ParsedRkpProfile
): Record<string, RkpCommandBinding[]> {
  if (!profile.fullyRemappable) {
    if (Object.keys(profile.bindingGroups).length > 0) {
      return profile.bindingGroups;
    }
    return profile.fullyRemappableBindingGroups;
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

/**
 * Analyzes EVERY standard ANSI TKL physical key (78 keys) + Mouse buttons (M5/M4/M3)
 * against the active `.rkp` profile for the requested modifier combination (`Ctrl`, `Shift`, `Alt`).
 *
 * - Respects `profile.fullyRemappable` and `profile.classicKeys` accurately.
 * - Excludes `hud_dynamic_classic` when `!profile.classicKeys` and `hud_dynamic_modern` when `profile.classicKeys`.
 * - Ignores redundant `modal_card_row*` mirrors when `command_card_row*` is present.
 * - Tracks `hud_replay` separately in `replayOccupants` (included in bound status only when `includeReplay: true`).
 * - Inspects ALL combos in `binding.combos` (primary, secondary, and double-tap slots).
 * - Cleanly ignores standalone modifiers (`AltLeft`, etc.), `MouseWheel*`, and non-TKL keys.
 */
export function analyzeProfileKeyOccupancy(
  profile: ParsedRkpProfile,
  modifiers: ModifierFlags,
  options?: FreeKeysAnalysisOptions
): ProfileKeyOccupancyReport {
  const includeReplay = Boolean(options?.includeReplay);
  const modCtrl = Boolean(modifiers.ctrl);
  const modShift = Boolean(modifiers.shift);
  const modAlt = Boolean(modifiers.alt);

  const gameplayByCode = new Map<string, KeyOccupantInfo[]>();
  const replayByCode = new Map<string, KeyOccupantInfo[]>();
  const seenKey = new Set<string>();

  for (const spec of INSPECTABLE_KEYS) {
    gameplayByCode.set(spec.code, []);
    replayByCode.set(spec.code, []);
  }

  const pushOccupant = (
    targetMap: Map<string, KeyOccupantInfo[]>,
    code: string,
    occ: KeyOccupantInfo
  ) => {
    const dedup = `${occ.isReplay ? "R" : "G"}:${code}:${occ.group}:${occ.commandId}:${occ.combo.signature}`;
    if (seenKey.has(dedup)) return;
    seenKey.add(dedup);
    targetMap.get(code)?.push(occ);
  };

  const contextualGroupEntries: Array<[string, RkpCommandBinding[]]> =
    profile.fullyRemappable
      ? Object.entries(profile.fullyRemappableBindingGroups).filter(
          ([groupName]) => !GLOBAL_BINDING_GROUPS.has(groupName)
        )
      : [];

  const activeGlobalGroups = buildActiveGlobalGroups(profile);

  for (const [groupName, bindings] of Object.entries(activeGlobalGroups)) {
    if (groupName === "hud_replay") {
      for (const binding of bindings) {
        for (const combo of binding.combos) {
          if (
            !INSPECTABLE_KEY_MAP.has(combo.code) ||
            combo.ctrl !== modCtrl ||
            combo.shift !== modShift ||
            combo.alt !== modAlt
          ) {
            continue;
          }
          const labels = resolveOccupantLabels(binding.command, groupName);
          pushOccupant(replayByCode, combo.code, {
            commandId: binding.command,
            group: groupName,
            ...labels,
            combo,
            isGrid: false,
            isSystem: true,
            isReplay: true,
          });
        }
      }
      continue;
    }

    if (groupName === "hud_dynamic_classic" && !profile.classicKeys) {
      continue;
    }

    if (
      groupName === "hud_dynamic_modern" &&
      (profile.classicKeys ||
        (profile.fullyRemappable && contextualGroupEntries.length > 0))
    ) {
      continue;
    }

    const hasCommandCardSlots =
      groupName === "hud_dynamic_modern" &&
      bindings.some((b) => COMMAND_CARD_SLOT_RE.test(b.command));

    for (const binding of bindings) {
      if (hasCommandCardSlots && MODAL_CARD_SLOT_RE.test(binding.command)) {
        continue;
      }

      const isGridSlot =
        groupName === "hud_dynamic_modern" &&
        COMMAND_CARD_SLOT_RE.test(binding.command);
      const isSystem = !isGridSlot && isSystemNoiseCommand(binding.command, groupName);

      for (const combo of binding.combos) {
        if (
          !INSPECTABLE_KEY_MAP.has(combo.code) ||
          combo.ctrl !== modCtrl ||
          combo.shift !== modShift ||
          combo.alt !== modAlt
        ) {
          continue;
        }
        const labels = resolveOccupantLabels(binding.command, groupName);
        pushOccupant(gameplayByCode, combo.code, {
          commandId: binding.command,
          group: groupName,
          ...labels,
          combo,
          isGrid: isGridSlot,
          isSystem,
          isReplay: false,
        });
      }
    }
  }

  // When fullyRemappable = true, also inspect contextual building/unit card bindings
  if (profile.fullyRemappable && contextualGroupEntries.length > 0) {
    const contextualByCode = new Map<
      string,
      Array<{ commandId: string; group: string; combo: NormalizedKeyCombo }>
    >();
    const seenContextual = new Set<string>();

    for (const [groupName, bindings] of contextualGroupEntries) {
      for (const binding of bindings) {
        for (const combo of binding.combos) {
          if (
            !INSPECTABLE_KEY_MAP.has(combo.code) ||
            combo.ctrl !== modCtrl ||
            combo.shift !== modShift ||
            combo.alt !== modAlt
          ) {
            continue;
          }
          const key = `${combo.code}:${binding.command}`;
          if (seenContextual.has(key)) continue;
          seenContextual.add(key);
          const arr = contextualByCode.get(combo.code) ?? [];
          arr.push({ commandId: binding.command, group: groupName, combo });
          contextualByCode.set(combo.code, arr);
        }
      }
    }

    for (const [code, matches] of contextualByCode.entries()) {
      if (matches.length <= 3) {
        for (const item of matches) {
          const labels = resolveOccupantLabels(item.commandId, item.group);
          pushOccupant(gameplayByCode, code, {
            commandId: item.commandId,
            group: item.group,
            ...labels,
            combo: item.combo,
            isGrid: true,
            isSystem: false,
            isReplay: false,
          });
        }
      } else {
        const sampleLabels = matches
          .slice(0, 3)
          .map((m) => resolveOccupantLabels(m.commandId, m.group).shortVi)
          .join(", ");
        pushOccupant(gameplayByCode, code, {
          commandId: `remappable_card:${code}`,
          group: "fully_remappable_card",
          shortVi: `Thẻ lệnh (${matches.length} lệnh nhà/quân)`,
          nameVi: `Thẻ lệnh nhà/quân (${matches.length} lệnh, VD: ${sampleLabels})`,
          nameEn: `Command Card (${matches.length} contextual bindings)`,
          combo: matches[0].combo,
          isGrid: true,
          isSystem: false,
          isReplay: false,
          contextualCount: matches.length,
        });
      }
    }
  }

  const byCode: Record<string, KeyOccupancyEntry> = {};
  const freeKeys: KeyOccupancyEntry[] = [];
  const boundKeys: KeyOccupancyEntry[] = [];

  for (const spec of INSPECTABLE_KEYS) {
    const gameplay = sortOccupants(gameplayByCode.get(spec.code) ?? []);
    const replay = sortOccupants(replayByCode.get(spec.code) ?? []);
    const occupants = includeReplay ? [...gameplay, ...replay] : gameplay;
    const status: "free" | "bound" = occupants.length === 0 ? "free" : "bound";

    const entry: KeyOccupancyEntry = {
      code: spec.code,
      label: spec.label,
      isMouse: spec.isMouse,
      status,
      occupants,
      replayOccupants: replay,
      comboLabel: formatModifierComboLabel(spec.label, {
        ctrl: modCtrl,
        shift: modShift,
        alt: modAlt,
      }),
    };

    byCode[spec.code] = entry;
    if (status === "free") {
      freeKeys.push(entry);
    } else {
      boundKeys.push(entry);
    }
  }

  return {
    modifiers: { ctrl: modCtrl, shift: modShift, alt: modAlt },
    includeReplay,
    byCode,
    freeKeys,
    boundKeys,
    totalKeys: INSPECTABLE_KEYS.length,
    freeCount: freeKeys.length,
    boundCount: boundKeys.length,
  };
}

function buildEntrySearchFields(entry: KeyOccupancyEntry): string[] {
  const spec = INSPECTABLE_KEY_MAP.get(entry.code);
  const compactCombo = entry.comboLabel.replace(/\s+/g, "");
  const fields: string[] = [
    entry.label,
    entry.comboLabel,
    compactCombo,
    ...(spec?.aliases ?? []),
  ];

  const allOccupants = [
    ...entry.occupants,
    ...entry.replayOccupants.filter(
      (r) => !entry.occupants.some((o) => o.commandId === r.commandId)
    ),
  ];

  for (const occ of allOccupants) {
    fields.push(occ.shortVi, occ.nameVi, occ.nameEn, occ.commandId, occ.combo.shortLabel);
    const catalogMeta = COMMANDS_CATALOG[occ.commandId];
    if (catalogMeta) {
      fields.push(...getCommandSearchFields(catalogMeta, occ.combo.shortLabel));
    }
  }

  return fields;
}

/**
 * Fuzzy Vietnamese / English / key-label filter for free or bound key occupancy entries.
 * Supports single-char exact key queries (`u`, `j`, `` ` ``, `-`) as well as multi-char
 * key/combo/command searches (`f7`, `pgup`, `m4`, `ctrl+u`, `nha linh`, `scout`, etc.).
 */
export function filterFreeKeyEntries(
  entries: readonly KeyOccupancyEntry[],
  query: string
): KeyOccupancyEntry[] {
  const trimmed = query.trim();
  if (!trimmed) return [...entries];

  // Single-character queries (e.g. "u", "j", "5", "`", "-") match exact key labels/aliases first
  // so typing "u" does not pull unrelated keys like "Mouse" or "Pause".
  if (trimmed.length === 1) {
    const qLower = trimmed.toLowerCase();
    const qNorm = normalizeSearchText(trimmed);
    const exactMatches = entries.filter((entry) => {
      if (entry.label.toLowerCase() === qLower) return true;
      const spec = INSPECTABLE_KEY_MAP.get(entry.code);
      if (spec?.aliases.some((alias) => alias.toLowerCase() === qLower)) {
        return true;
      }
      if (qNorm && entry.label.toLowerCase() === qNorm) return true;
      return false;
    });
    if (exactMatches.length > 0) {
      return exactMatches;
    }
  }

  return filterAndSortFuzzy([...entries], trimmed, buildEntrySearchFields);
}
