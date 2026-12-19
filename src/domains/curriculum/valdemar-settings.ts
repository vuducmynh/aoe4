import type { ValdemarSettingItem } from "./types";

export const VALDEMAR_SETTINGS_GUIDE: ValdemarSettingItem[] = [
  // === ĐIỀU KHIỂN (CONTROLS) ===
  {
    id: "ctrl-find-buildings-select-only",
    section: "controls",
    sectionTitleVi: "Điều khiển (Controls)",
    settingNameVi: "Hành vi tìm Công trình / Nhà chính / Đơn vị (Tất cả mục ngoại trừ Dân nhàn rỗi)",
    settingNameEn: "Find & Cycle Selection Behavior (Buildings / Town Centers / Military)",
    recommendedValueVi: "Chỉ chọn",
    recommendedValueEn: "Select Only",
    defaultNoteVi: "Mặc định game hay kéo giật camera về nhà",
    whyVi:
      "Cốt lõi triết lý Valdemar: bạn tự kiểm soát góc máy hoàn toàn. Khi đang điều quân ngoài mặt trận, bấm 5 → Q xin dân hoặc 6 → Q xả lính mà camera KHÔNG bị giật ngược về nhà!",
    critical: true,
  },
  {
    id: "ctrl-idle-villager-center",
    section: "controls",
    sectionTitleVi: "Điều khiển (Controls)",
    settingNameVi: "Tìm đơn vị kinh tế nhàn rỗi (Dân làng nhàn rỗi)",
    settingNameEn: "Find Idle Villager",
    recommendedValueVi: "Chọn và định tâm camera",
    recommendedValueEn: "Select and Center Camera",
    whyVi:
      "Ngoại lệ DUY NHẤT để tự định tâm: mỗi khi bấm phím ` (ngay trên Tab), camera nhảy thẳng tới con dân đứng chơi để bạn giao việc trong tích tắc.",
    critical: true,
  },
  {
    id: "ctrl-sticky-selection",
    section: "controls",
    sectionTitleVi: "Điều khiển (Controls)",
    settingNameVi: "Phần chọn dính",
    settingNameEn: "Sticky Selection",
    recommendedValueVi: "Tắt (Off)",
    recommendedValueEn: "Off",
    whyVi:
      "Tắt để bạn có thể bấm chuột trái ra đất trống bỏ chọn ngay — điều kiện bắt buộc để làm mẹo gỡ ghi đè nhóm điều khiển (click đất trống + Ctrl+6 cho Proxy Base)!",
    critical: true,
  },
  {
    id: "ctrl-exclusive-groups",
    section: "controls",
    sectionTitleVi: "Điều khiển (Controls)",
    settingNameVi: "Nhóm điều khiển độc quyền",
    settingNameEn: "Exclusive Control Groups",
    recommendedValueVi: "Tắt (Off)",
    recommendedValueEn: "Off",
    whyVi:
      "Cho phép 1 đơn vị nằm chung ở nhiều nhóm: ví dụ Lính do thám vừa ở phím 3 vừa nằm chung nhóm 4 với Kỵ binh để soi đường trước khi kỵ binh lao vào.",
    critical: true,
  },
  {
    id: "ctrl-swap-shift-alt",
    section: "controls",
    sectionTitleVi: "Điều khiển (Controls)",
    settingNameVi: "Đổi phím Shift / Alt",
    settingNameEn: "Swap Shift / Alt",
    recommendedValueVi: "Tắt (Off)",
    recommendedValueEn: "Off",
    whyVi:
      "Giữ nguyên chuẩn Shift để xếp hàng lệnh (queue orders) và thêm quân vào nhóm điều khiển (Shift+1..9).",
    critical: false,
  },

  // === MÁY ẢNH (CAMERA) ===
  {
    id: "cam-pan-accel",
    section: "camera",
    sectionTitleVi: "Máy ảnh (Camera)",
    settingNameVi: "Gia tốc lia màn hình",
    settingNameEn: "Pan Acceleration",
    recommendedValueVi: "Tắt (Off)",
    recommendedValueEn: "Off",
    whyVi:
      "Tránh tốc độ cuộn màn hình bị nhanh/chậm thất thường mỗi khi lia chuột, giúp trí nhớ cơ bắp tay chuột ổn định 100%.",
    critical: true,
  },
  {
    id: "cam-mouse-pan-speed",
    section: "camera",
    sectionTitleVi: "Máy ảnh (Camera)",
    settingNameVi: "Tốc độ lia bằng chuột",
    settingNameEn: "Mouse Pan Speed",
    recommendedValueVi: "80% (tùy màn hình & DPI chuột)",
    recommendedValueEn: "80%",
    whyVi:
      "Đủ nhanh để chỉnh nhẹ góc nhìn sau khi đã Đảo góc máy bằng phím đúp (Unit Cycling) mà không bị quá tay.",
    critical: false,
  },
  {
    id: "cam-mode-panoramic",
    section: "camera",
    sectionTitleVi: "Máy ảnh (Camera)",
    settingNameVi: "Chế độ máy ảnh",
    settingNameEn: "Camera Mode",
    recommendedValueVi: "Toàn cảnh",
    recommendedValueEn: "Panoramic",
    whyVi:
      "Cho góc nhìn rộng hơn để quan sát toàn cục giao tranh và phát hiện kỵ binh bọc hậu sớm hơn (màn hình rất lớn có thể dùng Cổ điển).",
    critical: false,
  },

  // === TRÒ CHƠI (GAME) ===
  {
    id: "game-team-colors",
    section: "game",
    sectionTitleVi: "Trò chơi (Game)",
    settingNameVi: "Màu người chơi",
    settingNameEn: "Player Colors",
    recommendedValueVi: "Theo đội",
    recommendedValueEn: "Team-Based",
    whyVi:
      "Cố định màu xanh dương (mình) – đỏ (địch) ở MỌI trận đấu và trên bản đồ mini, tránh lính địch màu xanh lá bị tàng hình lẫn vào bụi cây!",
    critical: true,
  },
  {
    id: "game-box-select",
    section: "game",
    sectionTitleVi: "Trò chơi (Game)",
    settingNameVi: "Kéo khung chọn",
    settingNameEn: "Drag Box Selection",
    recommendedValueVi: "Thông minh",
    recommendedValueEn: "Smart",
    whyVi:
      "Khi quét chuột hỗn hợp cả quân lẫn dân, game tự ưu tiên chọn quân sự để bạn điều giao tranh không bị lôi nhầm dân đi chết.",
    critical: false,
  },
  {
    id: "game-attack-move-legacy",
    section: "game",
    sectionTitleVi: "Trò chơi (Game)",
    settingNameVi: "Hành vi Di chuyển và tấn công",
    settingNameEn: "Attack Move Behavior",
    recommendedValueVi: "Di sản (Cổ điển)",
    recommendedValueEn: "Legacy",
    whyVi:
      "Cho phép bấm Attack Move thẳng lên mục tiêu để tận dụng bắn tập trung (target fire) khi vừa bắn vừa lùi (stutter-stepping) với Cung thủ.",
    critical: true,
  },

  // === GIAO DIỆN (UI) ===
  {
    id: "ui-health-bars",
    section: "ui",
    sectionTitleVi: "Giao diện (UI)",
    settingNameVi: "Thanh máu",
    settingNameEn: "Health Bars",
    recommendedValueVi: "Luôn bật",
    recommendedValueEn: "Always On",
    whyVi:
      "Chế độ 'Thông minh' hay ẩn thanh máu kể cả khi lính đã mất máu. Bật 'Luôn bật' để nhìn phát biết ngay số lượng lính & đơn vị gần chết để quyết định đánh hay rút.",
    critical: true,
  },
  {
    id: "ui-construction-bars",
    section: "ui",
    sectionTitleVi: "Giao diện (UI)",
    settingNameVi: "Thanh tiến độ xây dựng",
    settingNameEn: "Construction Progress Bars",
    recommendedValueVi: "Luôn bật",
    recommendedValueEn: "Always On",
    whyVi:
      "Quan sát tức thì tiến độ Cột mốc lên đời, Tiền đồn hay Thành lũy để canh thời điểm bảo vệ hoặc tập kích.",
    critical: false,
  },
  {
    id: "ui-global-queue",
    section: "ui",
    sectionTitleVi: "Giao diện (UI)",
    settingNameVi: "Hàng đợi xây dựng chung",
    settingNameEn: "Global Build Queue",
    recommendedValueVi: "Hiển thị tất cả",
    recommendedValueEn: "Show All",
    whyVi:
      "Liếc góc trên bên trái là biết ngay Nhà chính có đang bị đứt quãng xin dân không, các nhà quân và nâng cấp có đang chạy đều không!",
    critical: true,
  },
];
