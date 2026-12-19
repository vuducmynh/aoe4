import {
  COMMANDS_CATALOG,
  getCommandMeta,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import { INSPECTABLE_KEYS } from "./free-keys";
import { formatCodeForFeedback } from "./key-normalizer";
import { GLOBAL_BINDING_GROUPS, resolveCommandCombos } from "./parser";
import type {
  NormalizedKeyCombo,
  ParsedRkpProfile,
  RkpCommandBinding,
} from "./types";

export interface RelatedKeyBinding {
  commandId: string;
  shortVi: string;
  nameVi: string;
  nameEn: string;
  valdemarNoteVi: string;
  icon?: string;
  combo: NormalizedKeyCombo;
  group: string;
  inLearnPool: boolean;
  isGrid: boolean;
  isSystem: boolean;
  isExcluded: boolean;
}

export interface RelatedKeyReport {
  code: string;
  keyLabel: string;
  primaryBindings: RelatedKeyBinding[];
  systemBindings: RelatedKeyBinding[];
  systemCount: number;
  totalCount: number;
}

export interface RelatedKeyLookupParams {
  profile: ParsedRkpProfile;
  code: string;
  excludedSet: ReadonlySet<string>;
  includeSystem?: boolean;
}

const COMMAND_CARD_SLOT_RE = /^command_card_row0([1-3])_column0([1-5])$/;
const MODAL_CARD_SLOT_RE = /^modal_card_row\d+_column\d+$/;

const INSPECTABLE_KEY_LABEL_MAP: ReadonlyMap<string, string> = new Map(
  INSPECTABLE_KEYS.map((spec) => [spec.code, spec.label])
);

const MODIFIER_CODE_LABELS: Readonly<Record<string, string>> = {
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  AltLeft: "Alt",
  AltRight: "Alt",
};

const SYSTEM_COMMAND_METADATA: Readonly<
  Record<
    string,
    { shortVi: string; nameVi: string; nameEn: string; noteVi: string }
  >
> = {
  // Camera
  pan_up: {
    shortVi: "Lia camera lên",
    nameVi: "Di chuyển camera lên trên",
    nameEn: "Pan Camera Up",
    noteVi: "Phím điều khiển camera hệ thống của AOE4 (không ảnh hưởng tới phím lưới).",
  },
  pan_down: {
    shortVi: "Lia camera xuống",
    nameVi: "Di chuyển camera xuống dưới",
    nameEn: "Pan Camera Down",
    noteVi: "Phím điều khiển camera hệ thống của AOE4 (không ảnh hưởng tới phím lưới).",
  },
  pan_left: {
    shortVi: "Lia camera trái",
    nameVi: "Di chuyển camera sang trái",
    nameEn: "Pan Camera Left",
    noteVi: "Phím điều khiển camera hệ thống của AOE4 (không ảnh hưởng tới phím lưới).",
  },
  pan_right: {
    shortVi: "Lia camera phải",
    nameVi: "Di chuyển camera sang phải",
    nameEn: "Pan Camera Right",
    noteVi: "Phím điều khiển camera hệ thống của AOE4 (không ảnh hưởng tới phím lưới).",
  },
  pan: {
    shortVi: "Kéo camera (Chuột giữa)",
    nameVi: "Giữ chuột giữa để kéo camera",
    nameEn: "Pan Camera",
    noteVi: "Giữ nút chuột giữa và di chuyển chuột để kéo góc máy mượt trên bản đồ.",
  },
  orbit: {
    shortVi: "Xoay góc máy tự do",
    nameVi: "Giữ để xoay góc nhìn camera tự do",
    nameEn: "Orbit Camera",
    noteVi: "Giữ phím Alt kết hợp di chuột để xoay góc nhìn bản đồ tự do.",
  },
  rotate_cw_45: {
    shortVi: "Xoay camera phải 45°",
    nameVi: "Xoay góc máy theo chiều kim đồng hồ 45°",
    nameEn: "Rotate Camera Clockwise 45°",
    noteVi: "Phím xoay góc nhìn camera hệ thống 45° theo chiều kim đồng hồ.",
  },
  rotate_ccw_45: {
    shortVi: "Xoay camera trái 45°",
    nameVi: "Xoay góc máy ngược chiều kim đồng hồ 45°",
    nameEn: "Rotate Camera Counter-Clockwise 45°",
    noteVi: "Phím xoay góc nhìn camera hệ thống 45° ngược chiều kim đồng hồ.",
  },
  default: {
    shortVi: "Đặt lại góc máy mặc định",
    nameVi: "Đưa góc máy về hướng mặc định",
    nameEn: "Reset Camera to Default",
    noteVi: "Trả camera về góc xoay và độ nghiêng mặc định ban đầu của bản đồ.",
  },

  // HUD Game & Menu
  quick_save: {
    shortVi: "Lưu nhanh (Quick Save)",
    nameVi: "Lưu nhanh trận đấu",
    nameEn: "Quick Save",
    noteVi: "Lưu nhanh trạng thái ván đấu (chế độ chơi đơn / chiến dịch).",
  },
  quick_load: {
    shortVi: "Tải nhanh (Quick Load)",
    nameVi: "Tải nhanh bản lưu",
    nameEn: "Quick Load",
    noteVi: "Tải lại bản lưu nhanh gần nhất (chế độ chơi đơn / chiến dịch).",
  },
  pause_sim: {
    shortVi: "Tạm dừng trận đấu",
    nameVi: "Tạm dừng / tiếp tục trận đấu",
    nameEn: "Pause Game",
    noteVi: "Tạm dừng hoặc tiếp tục ván đấu hiện tại.",
  },
  pause_menu: {
    shortVi: "Mở Menu tạm dừng",
    nameVi: "Mở Menu hệ thống",
    nameEn: "Pause Menu",
    noteVi: "Mở bảng cài đặt và menu tạm dừng của trò chơi.",
  },
  toggle_time_display: {
    shortVi: "Bật/tắt đồng hồ",
    nameVi: "Hiện hoặc ẩn đồng hồ trận đấu",
    nameEn: "Toggle Game Timer",
    noteVi: "Hiển thị hoặc ẩn bộ đếm thời gian trận đấu góc màn hình.",
  },
  toggle_diplomacy_panel: {
    shortVi: "Mở bảng Ngoại giao",
    nameVi: "Mở bảng Ngoại giao / Cống nạp",
    nameEn: "Toggle Diplomacy Panel",
    noteVi: "Mở nhanh bảng Ngoại giao để gửi tài nguyên (cống nạp) cho đồng đội.",
  },
  skip_nis: {
    shortVi: "Bỏ qua cắt cảnh",
    nameVi: "Bỏ qua đoạn cắt cảnh",
    nameEn: "Skip Cutscene",
    noteVi: "Bỏ qua đoạn cắt cảnh chiến dịch.",
  },
  capture_tool: {
    shortVi: "Công cụ quay chụp",
    nameVi: "Bật công cụ quay chụp (Capture Tool)",
    nameEn: "Capture Tool",
    noteVi: "Phím hệ thống mở công cụ quay chụp trong AOE4.",
  },
  escape: {
    shortVi: "Hủy / Thoát chọn",
    nameVi: "Hủy thao tác hoặc bỏ chọn",
    nameEn: "Cancel / Escape",
    noteVi: "Hủy đặt công trình, thoát menu phụ hoặc mở menu chính.",
  },
  cycle_global_queue: {
    shortVi: "Duyệt hàng đợi toàn cục",
    nameVi: "Chuyển qua hàng đợi sản xuất toàn cục",
    nameEn: "Cycle Global Queue",
    noteVi: "Phím tiện ích hệ thống duyệt qua các mục trong hàng đợi toàn cục.",
  },
  exit_current_inline_menu: {
    shortVi: "Thoát menu xây dựng",
    nameVi: "Thoát khỏi bảng lệnh đang mở",
    nameEn: "Exit Current Inline Menu",
    noteVi: "Đóng bảng lệnh phụ hiện tại và quay lại bảng lệnh chính.",
  },

  // Classic / Chat
  enter: {
    shortVi: "Mở Chat đồng đội",
    nameVi: "Mở khung trò chuyện đồng đội",
    nameEn: "Open Team Chat",
    noteVi: "Gửi tin nhắn nhanh tới đồng đội trong trận.",
  },
  shift_enter: {
    shortVi: "Mở Chat tất cả",
    nameVi: "Mở khung trò chuyện tất cả",
    nameEn: "Open All Chat",
    noteVi: "Gửi tin nhắn tới tất cả người chơi trong trận.",
  },
  push_to_talk: {
    shortVi: "Nhấn để nói (Voice)",
    nameVi: "Giữ phím để nói chuyện thoại",
    nameEn: "Push to Talk",
    noteVi: "Giữ phím để bật micro nói chuyện trong phòng.",
  },
  toggle_self_mute: {
    shortVi: "Tắt/bật micro",
    nameVi: "Tắt hoặc bật micro thoại",
    nameEn: "Toggle Self Mute",
    noteVi: "Chuyển nhanh trạng thái tắt/bật micro.",
  },
  text_to_speech_chat: {
    shortVi: "Chat giọng nói (TTS)",
    nameVi: "Mở khung chat chuyển văn bản thành giọng nói",
    nameEn: "Text-to-Speech Chat",
    noteVi: "Mở khung nhập văn bản chuyển thành giọng nói hỗ trợ trợ năng.",
  },

  // Replay
  toggle_ui: {
    shortVi: "Ẩn/hiện giao diện (Replay)",
    nameVi: "Ẩn hoặc hiện giao diện khi xem Replay",
    nameEn: "Toggle UI (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  toggle_fow: {
    shortVi: "Sương mù (Replay)",
    nameVi: "Bật/tắt Sương mù chiến tranh (Replay)",
    nameEn: "Toggle Fog of War (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  toggle_camera: {
    shortVi: "Đổi góc máy (Replay)",
    nameVi: "Chuyển chế độ camera khi xem Replay",
    nameEn: "Toggle Camera (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  toggle_focus_statistics: {
    shortVi: "Thống kê (Replay)",
    nameVi: "Bật/tắt bảng thống kê tập trung (Replay)",
    nameEn: "Toggle Focus Statistics (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  flip_sides: {
    shortVi: "Đảo 2 bên (Replay)",
    nameVi: "Đảo vị trí hiển thị 2 người chơi (Replay)",
    nameEn: "Flip Sides (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  select_player_1: {
    shortVi: "Chọn người chơi 1 (Replay)",
    nameVi: "Chuyển góc nhìn sang người chơi 1 (Replay)",
    nameEn: "Select Player 1 (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  select_player_2: {
    shortVi: "Chọn người chơi 2 (Replay)",
    nameVi: "Chuyển góc nhìn sang người chơi 2 (Replay)",
    nameEn: "Select Player 2 (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  previous_player: {
    shortVi: "Người chơi trước (Replay)",
    nameVi: "Chuyển sang người chơi trước (Replay)",
    nameEn: "Previous Player (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  next_player: {
    shortVi: "Người chơi sau (Replay)",
    nameVi: "Chuyển sang người chơi tiếp theo (Replay)",
    nameEn: "Next Player (Replay)",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  faster: {
    shortVi: "Tăng tốc độ (Replay)",
    nameVi: "Tăng tốc độ phát lại Replay",
    nameEn: "Increase Replay Speed",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
  slower: {
    shortVi: "Giảm tốc độ (Replay)",
    nameVi: "Giảm tốc độ phát lại Replay",
    nameEn: "Decrease Replay Speed",
    noteVi: "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay).",
  },
};

export function getPhysicalKeyDisplayLabel(code: string): string {
  if (!code) return "";
  const known = INSPECTABLE_KEY_LABEL_MAP.get(code);
  if (known) return known;
  const modLabel = MODIFIER_CODE_LABELS[code];
  if (modLabel) return modLabel;
  return formatCodeForFeedback({ code });
}

function resolveBindingMetadata(
  commandId: string,
  group: string,
  keyLabel: string
): {
  shortVi: string;
  nameVi: string;
  nameEn: string;
  valdemarNoteVi: string;
  icon?: string;
} {
  const catalog = COMMANDS_CATALOG[commandId];
  if (catalog) {
    return {
      shortVi: catalog.shortVi,
      nameVi: catalog.nameVi,
      nameEn: catalog.nameEn,
      valdemarNoteVi: catalog.valdemarNoteVi,
      icon: catalog.icon,
    };
  }

  const cardMatch = COMMAND_CARD_SLOT_RE.exec(commandId);
  if (cardMatch) {
    const row = cardMatch[1];
    const col = cardMatch[2];
    return {
      shortVi: `Lưới 3×5 Ô ${keyLabel}`,
      nameVi: `Phím Lưới 3×5 Ô ${keyLabel} (Hàng ${row}, Cột ${col})`,
      nameEn: `Grid Command Card (Row ${row}, Col ${col})`,
      valdemarNoteVi: `Ô Hàng ${row}, Cột ${col} trên bảng lệnh Lưới 3×5 (xây nhà, xin quân, nâng cấp theo đơn vị đang chọn). Luyện chuyên sâu tại mục Lưới 3×5.`,
    };
  }

  const knownSystem = SYSTEM_COMMAND_METADATA[commandId];
  if (knownSystem) {
    return {
      shortVi: knownSystem.shortVi,
      nameVi: knownSystem.nameVi,
      nameEn: knownSystem.nameEn,
      valdemarNoteVi: knownSystem.noteVi,
    };
  }

  const saveCam = /^save_camera_location_(\d+)$/.exec(commandId);
  if (saveCam) {
    const n = saveCam[1];
    return {
      shortVi: `Lưu góc máy ${n}`,
      nameVi: `Lưu vị trí góc máy số ${n}`,
      nameEn: `Save Camera Location ${n}`,
      valdemarNoteVi: `Lưu vị trí camera số ${n} để nhảy tức thì về khu vực quan trọng trên bản đồ.`,
    };
  }

  const applyCam = /^apply_camera_location_(\d+)$/.exec(commandId);
  if (applyCam) {
    const n = applyCam[1];
    return {
      shortVi: `Nhảy góc máy ${n}`,
      nameVi: `Nhảy tới vị trí góc máy số ${n}`,
      nameEn: `Jump to Camera Location ${n}`,
      valdemarNoteVi: `Đưa góc máy nhảy thẳng tới vị trí camera số ${n} đã lưu trước đó.`,
    };
  }

  const globalAbility = /^global_ability_(\d+)$/.exec(commandId);
  if (globalAbility) {
    const n = globalAbility[1];
    return {
      shortVi: `Kỹ năng toàn cục ${n}`,
      nameVi: `Kích hoạt kỹ năng toàn cục ${n}`,
      nameEn: `Global Ability ${n}`,
      valdemarNoteVi: `Phím kích hoạt kỹ năng toàn cục số ${n} (áp dụng cho nền văn minh có kỹ năng toàn cục).`,
    };
  }

  const meta = getCommandMeta(commandId, group);
  return {
    shortVi: meta.shortVi,
    nameVi: meta.nameVi,
    nameEn: meta.nameEn,
    valdemarNoteVi:
      group === "hud_replay"
        ? "Phím chức năng chỉ hoạt động khi xem lại trận đấu (Replay)."
        : meta.valdemarNoteVi,
    icon: meta.icon,
  };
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
    if (
      GLOBAL_BINDING_GROUPS.has(groupName) ||
      groupName in profile.bindingGroups
    ) {
      scoped[groupName] = bindings;
    }
  }
  return scoped;
}

/**
 * Natural scanning order for modifiers on a single physical key:
 * bare -> bare ×2 -> Ctrl -> Ctrl ×2 -> Shift -> Shift ×2 -> Alt -> Alt ×2
 * -> Ctrl+Shift -> Ctrl+Alt -> Shift+Alt -> Ctrl+Shift+Alt.
 */
function getComboModifierRank(combo: NormalizedKeyCombo): number {
  const { ctrl, shift, alt, doubleTap } = combo;
  const tapOffset = doubleTap ? 1 : 0;
  if (!ctrl && !shift && !alt) return 0 + tapOffset;
  if (ctrl && !shift && !alt) return 2 + tapOffset;
  if (!ctrl && shift && !alt) return 4 + tapOffset;
  if (!ctrl && !shift && alt) return 6 + tapOffset;
  if (ctrl && shift && !alt) return 8 + tapOffset;
  if (ctrl && !shift && alt) return 10 + tapOffset;
  if (!ctrl && shift && alt) return 12 + tapOffset;
  return 14 + tapOffset;
}

function comparePrimaryBindings(
  a: RelatedKeyBinding,
  b: RelatedKeyBinding
): number {
  const tierA = a.inLearnPool && !a.isGrid ? 0 : 1;
  const tierB = b.inLearnPool && !b.isGrid ? 0 : 1;
  if (tierA !== tierB) return tierA - tierB;

  const modA = getComboModifierRank(a.combo);
  const modB = getComboModifierRank(b.combo);
  if (modA !== modB) return modA - modB;

  const prioA = COMMANDS_CATALOG[a.commandId]?.priority ?? 3;
  const prioB = COMMANDS_CATALOG[b.commandId]?.priority ?? 3;
  if (prioA !== prioB) return prioA - prioB;

  const viCmp = a.shortVi.localeCompare(b.shortVi, "vi");
  if (viCmp !== 0) return viCmp;
  return a.commandId.localeCompare(b.commandId);
}

function compareSystemBindings(
  a: RelatedKeyBinding,
  b: RelatedKeyBinding
): number {
  const replayA = a.group === "hud_replay" ? 1 : 0;
  const replayB = b.group === "hud_replay" ? 1 : 0;
  if (replayA !== replayB) return replayA - replayB;

  const sysA = a.isSystem ? 1 : 0;
  const sysB = b.isSystem ? 1 : 0;
  if (sysA !== sysB) return sysA - sysB;

  const modA = getComboModifierRank(a.combo);
  const modB = getComboModifierRank(b.combo);
  if (modA !== modB) return modA - modB;

  const prioA = COMMANDS_CATALOG[a.commandId]?.priority ?? 3;
  const prioB = COMMANDS_CATALOG[b.commandId]?.priority ?? 3;
  if (prioA !== prioB) return prioA - prioB;

  return a.commandId.localeCompare(b.commandId);
}

/**
 * Collects EVERY binding in the active `.rkp` profile that shares the exact
 * physical key `code` across all modifier combinations (bare, ×2, Ctrl+, Shift+,
 * Alt+, Ctrl+Shift+, Ctrl+Alt+, Grid 3×5).
 *
 * - Respects `profile.classicKeys` and `profile.fullyRemappable` using the same
 *   active gameplay scope as `free-keys.ts`.
 * - Ignores redundant `modal_card_row*` mirrors when `command_card_row*` exists.
 * - Excludes `hud_replay` unless `includeSystem` is true.
 * - Separates active gameplay / Grid bindings (`primaryBindings`) from excluded &
 *   system bindings (`systemBindings`) so default UI stays clean and scannable.
 */
export function getRelatedBindingsForPhysicalKey({
  profile,
  code,
  excludedSet,
  includeSystem = false,
}: RelatedKeyLookupParams): RelatedKeyReport {
  const keyLabel = getPhysicalKeyDisplayLabel(code);
  if (!code) {
    return {
      code: "",
      keyLabel: "",
      primaryBindings: [],
      systemBindings: [],
      systemCount: 0,
      totalCount: 0,
    };
  }

  const primaryBindings: RelatedKeyBinding[] = [];
  const systemBindings: RelatedKeyBinding[] = [];
  const seen = new Set<string>();

  const pushBinding = (item: RelatedKeyBinding, bucket: "primary" | "system") => {
    const dedupKey = `${item.commandId}::${item.combo.signature}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    if (bucket === "primary") {
      primaryBindings.push(item);
    } else {
      systemBindings.push(item);
    }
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
      if (!includeSystem) continue;
      for (const binding of bindings) {
        for (const combo of binding.combos) {
          if (combo.code !== code) continue;
          const meta = resolveBindingMetadata(
            binding.command,
            groupName,
            keyLabel
          );
          pushBinding(
            {
              commandId: binding.command,
              ...meta,
              combo,
              group: groupName,
              inLearnPool: false,
              isGrid: false,
              isSystem: true,
              isExcluded: excludedSet.has(binding.command),
            },
            "system"
          );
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

      const isGrid =
        groupName === "hud_dynamic_modern" &&
        COMMAND_CARD_SLOT_RE.test(binding.command);
      const isSystem = !isGrid && isSystemNoiseCommand(binding.command, groupName);
      const isExcluded = excludedSet.has(binding.command);
      const inLearnPool =
        !isGrid &&
        !isExcluded &&
        resolveCommandCombos(profile, binding.command).length > 0;

      for (const combo of binding.combos) {
        if (combo.code !== code) continue;
        const meta = resolveBindingMetadata(
          binding.command,
          groupName,
          keyLabel
        );
        const entry: RelatedKeyBinding = {
          commandId: binding.command,
          ...meta,
          combo,
          group: groupName,
          inLearnPool,
          isGrid,
          isSystem,
          isExcluded,
        };
        pushBinding(entry, inLearnPool || isGrid ? "primary" : "system");
      }
    }
  }

  // Contextual per-building / per-unit card bindings in `fullyRemappable = true` profiles
  if (profile.fullyRemappable && contextualGroupEntries.length > 0) {
    const bySignature = new Map<
      string,
      Array<{ commandId: string; group: string; combo: NormalizedKeyCombo }>
    >();
    const seenContextual = new Set<string>();

    for (const [groupName, bindings] of contextualGroupEntries) {
      for (const binding of bindings) {
        for (const combo of binding.combos) {
          if (combo.code !== code) continue;
          const ctxKey = `${binding.command}::${combo.signature}`;
          if (seenContextual.has(ctxKey)) continue;
          seenContextual.add(ctxKey);
          const arr = bySignature.get(combo.signature) ?? [];
          arr.push({ commandId: binding.command, group: groupName, combo });
          bySignature.set(combo.signature, arr);
        }
      }
    }

    for (const [sig, matches] of bySignature.entries()) {
      if (matches.length <= 3) {
        for (const item of matches) {
          const meta = resolveBindingMetadata(
            item.commandId,
            item.group,
            keyLabel
          );
          pushBinding(
            {
              commandId: item.commandId,
              ...meta,
              combo: item.combo,
              group: item.group,
              inLearnPool: false,
              isGrid: true,
              isSystem: false,
              isExcluded: excludedSet.has(item.commandId),
            },
            "primary"
          );
        }
      } else {
        const sampleLabels = matches
          .slice(0, 3)
          .map(
            (m) => resolveBindingMetadata(m.commandId, m.group, keyLabel).shortVi
          )
          .join(", ");
        pushBinding(
          {
            commandId: `remappable_card:${code}:${sig}`,
            shortVi: `Lưới lệnh (${matches.length} lệnh)`,
            nameVi: `Thẻ lệnh nhà/quân (${matches.length} lệnh, VD: ${sampleLabels})`,
            nameEn: `Command Card (${matches.length} contextual bindings)`,
            valdemarNoteVi: `Chế độ tùy biến toàn phần: tổ hợp này kích hoạt ${matches.length} lệnh xây dựng/xin quân tùy công trình hoặc đơn vị đang chọn.`,
            combo: matches[0].combo,
            group: "fully_remappable_card",
            inLearnPool: false,
            isGrid: true,
            isSystem: false,
            isExcluded: false,
          },
          "primary"
        );
      }
    }
  }

  primaryBindings.sort(comparePrimaryBindings);
  systemBindings.sort(compareSystemBindings);

  return {
    code,
    keyLabel,
    primaryBindings,
    systemBindings,
    systemCount: systemBindings.length,
    totalCount: primaryBindings.length + systemBindings.length,
  };
}
