import type { HotkeyCommandMeta, TacticalCategoryId } from "./types";

export const COMMANDS_CATALOG: Record<string, HotkeyCommandMeta> = {
  // === 1. NHÀ CHÍNH & KINH TẾ CỐT LÕI (CENTER TC & ECO) ===
  select_all_town_centers: {
    command: "select_all_town_centers",
    nameVi: "Chọn tất cả các Nhà chính",
    shortVi: "Chọn tất cả Nhà chính (TC)",
    nameEn: "Select all Town Centers",
    category: "tc-eco",
    icon: "/assets/aoe4/buildings/town-center.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Khóa cứng ở giữa bàn phím, chia đôi khu Quân và Nhà sản xuất; kết hợp camera 'Chỉ chọn' để xin dân liên tục không giật màn hình.",
    zone: "center-tc",
    priority: 1,
  },
  select_focus_capital: {
    command: "select_focus_capital",
    nameVi: "Tập trung vào Nhà chính ở Kinh đô",
    shortVi: "Nhảy camera về Nhà chính Thủ đô",
    nameEn: "Focus on Capital Town Center",
    category: "tc-eco",
    icon: "/assets/aoe4/buildings/capital-town-center.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Kéo góc máy tức thì về Nhà chính Thủ đô trong kỹ thuật Đảo góc máy (Unit Cycling) đầu trận.",
    zone: "center-tc",
    priority: 1,
  },
  pick_next_idle_worker: {
    command: "pick_next_idle_worker",
    nameVi: "Chuyển đổi giữa các đơn vị kinh tế nhàn rỗi",
    shortVi: "Chọn Dân làng nhàn rỗi",
    nameEn: "Cycle through idle economic units",
    category: "tc-eco",
    icon: "/assets/aoe4/hud/idle-villager.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Mục duy nhất Valdemar để 'Chọn và định tâm camera' để nhảy thẳng tới giao việc ngay.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_all_idle_villagers_in_radius: {
    command: "pick_all_idle_villagers_in_radius",
    nameVi: "Chọn các Dân làng nhàn rỗi trong bán kính",
    shortVi: "Chọn Dân làng rỗi trong màn",
    nameEn: "Select Idle Villagers in radius",
    category: "tc-eco",
    icon: "/assets/aoe4/hud/idle-villager.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gom nhanh toàn bộ Dân làng nhàn rỗi trong tầm nhìn/bán kính hiện tại để giao việc cùng lúc.",
    zone: "left-ctrl",
    priority: 1,
    aliases: ["ctrl+d", "ctrl d", "dan roi trong man", "trong ban kinh", "radius", "screen"],
  },
  pick_all_keep: {
    command: "pick_all_keep",
    nameVi: "Chọn tất cả các Thành lũy",
    shortVi: "Chọn tất cả Thành lũy (Delhi TC)",
    nameEn: "Select all Keeps",
    category: "tc-eco",
    icon: "/assets/aoe4/buildings/keep.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Dành riêng cho Delhi có công nghệ 'Pháo đài làng' để xin dân từ Thành lũy theo cùng trí nhớ cơ bắp TC.",
    zone: "center-tc",
    priority: 2,
  },
  pick_all_market: {
    command: "pick_all_market",
    nameVi: "Chọn tất cả các Chợ",
    shortVi: "Chọn tất cả Chợ",
    nameEn: "Select all Markets",
    category: "tc-eco",
    icon: "/assets/aoe4/buildings/market.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Mua/bán tài nguyên khẩn cấp hoặc xin Thương nhân không cần lia camera về nhà.",
    zone: "right-prod",
    priority: 2,
  },
  return_villagers_to_work: {
    command: "return_villagers_to_work",
    nameVi: "Đưa tất cả Dân làng trở lại làm việc (từ chế độ Tìm chỗ trú ẩn)",
    shortVi: "Đưa tất cả Dân làng trở lại làm việc",
    nameEn: "Return all Villagers to work (from Seek Shelter)",
    category: "tc-eco",
    icon: "/assets/aoe4/abilities/return-all-to-work.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Thả toàn bộ dân đang trú ẩn quay đúng về bãi tài nguyên cũ sau khi địch rút lui.",
    zone: "thumb-utility",
    priority: 2,
  },

  // === 2. KÉO DÂN THEO TÀI NGUYÊN KHÔNG QUAY CAMERA (RESOURCE PULL) ===
  pick_next_food_gatherer: {
    command: "pick_next_food_gatherer",
    nameVi: "Chuyển đổi giữa các dân làng thu thập lương thực",
    shortVi: "Gọi 1 dân làm Lương thực",
    nameEn: "Cycle through Villagers gathering Food",
    category: "resource-pull",
    icon: "/assets/aoe4/resources/food.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Rút nhanh 1 dân lương thực lên xây Tiền đồn ngoài mặt trận mà không cần lia camera về nhà.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_next_wood_gatherer: {
    command: "pick_next_wood_gatherer",
    nameVi: "Chuyển đổi giữa các dân làng thu thập gỗ",
    shortVi: "Gọi 1 dân chặt Gỗ",
    nameEn: "Cycle through Villagers gathering Wood",
    category: "resource-pull",
    icon: "/assets/aoe4/resources/wood.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Rút nhanh 1 dân gỗ ra xây Nhà ở, nhà quân hoặc Trại đốn gỗ không cần quay camera.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_next_gold_gatherer: {
    command: "pick_next_gold_gatherer",
    nameVi: "Chuyển đổi giữa các dân làng thu thập vàng",
    shortVi: "Gọi 1 dân đào Vàng",
    nameEn: "Cycle through Villagers gathering Gold",
    category: "resource-pull",
    icon: "/assets/aoe4/resources/gold.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi nhanh 1 dân vàng chuyển mỏ hoặc xây công trình lên đời không cần kéo màn hình về bãi vàng.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_next_stone_gatherer: {
    command: "pick_next_stone_gatherer",
    nameVi: "Chuyển đổi giữa các dân làng thu thập đá",
    shortVi: "Gọi 1 dân khai thác Đá",
    nameEn: "Cycle through Villagers gathering Stone",
    category: "resource-pull",
    icon: "/assets/aoe4/resources/stone.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi ngay 1 dân đào đá đi xây Nhà chính thứ 2, Tường đá hoặc Thành lũy không cần quay camera.",
    zone: "left-ctrl",
    priority: 1,
  },

  // === 3. NHÀ SẢN XUẤT QUÂN SỰ (PRODUCTION 6–9) ===
  pick_all_barracks: {
    command: "pick_all_barracks",
    nameVi: "Chọn tất cả các Nhà lính",
    shortVi: "Chọn tất cả Nhà lính",
    nameEn: "Select all Barracks",
    category: "production",
    icon: "/assets/aoe4/buildings/barracks.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Chọn toàn bộ Nhà lính không giật camera; khi đánh Proxy Base, gán nhóm 6 ghi đè chỉ xin quân tiền tuyến.",
    zone: "right-prod",
    priority: 1,
  },
  pick_all_archery_range: {
    command: "pick_all_archery_range",
    nameVi: "Chọn tất cả các Trường bắn",
    shortVi: "Chọn tất cả Trường bắn",
    nameEn: "Select all Archery Ranges",
    category: "production",
    icon: "/assets/aoe4/buildings/archery-range.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Xả quân tầm xa giữa giao tranh không giật camera; hỗ trợ gán nhóm 7 ghi đè cho nhà tiền phương.",
    zone: "right-prod",
    priority: 1,
  },
  pick_all_stables: {
    command: "pick_all_stables",
    nameVi: "Chọn tất cả các Chuồng ngựa",
    shortVi: "Chọn tất cả Chuồng ngựa",
    nameEn: "Select all Stables",
    category: "production",
    icon: "/assets/aoe4/buildings/stable.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Ra Kỵ sĩ / Hiệp sĩ tức thì không giật camera; hỗ trợ gán nhóm 8 ghi đè cho chuồng tiền phương.",
    zone: "right-prod",
    priority: 1,
  },
  pick_all_siege_workshop: {
    command: "pick_all_siege_workshop",
    nameVi: "Chọn tất cả các Xưởng vũ khí công thành",
    shortVi: "Chọn tất cả Xưởng công thành",
    nameEn: "Select all Siege Workshops",
    category: "production",
    icon: "/assets/aoe4/buildings/siege-workshop.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Xả máy công thành ngay giữa giao tranh không giật camera.",
    zone: "right-prod",
    priority: 1,
  },

  // === 4. CỤM F-KEYS VĨ MÔ (MACRO F1–F6) ===
  pick_all_military_buildings: {
    command: "pick_all_military_buildings",
    nameVi: "Chọn tất cả các công trình sản xuất quân sự",
    shortVi: "Tất cả nhà quân (Cắm Rally Point)",
    nameEn: "Select all military production buildings",
    category: "macro-fkeys",
    icon: "/assets/aoe4/hud/military-buildings.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Cắm chung Điểm tập kết (Rally Point) cho mọi nhà quân cùng lúc bằng chuột phải.",
    zone: "top-fkeys",
    priority: 1,
  },
  pick_all_economy_buildings: {
    command: "pick_all_economy_buildings",
    nameVi: "Chọn tất cả các công trình kinh tế",
    shortVi: "Tất cả công trình kinh tế (Nâng cấp)",
    nameEn: "Select all economy buildings",
    category: "macro-fkeys",
    icon: "/assets/aoe4/hud/economy-buildings.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Kết hợp Tab duyệt nhanh Nhà xay lương, Trại đốn gỗ, Trại khai thác để nâng cấp không cần quay camera.",
    zone: "top-fkeys",
    priority: 1,
  },
  pick_all_research_buildings: {
    command: "pick_all_research_buildings",
    nameVi: "Chọn tất cả các công trình công nghệ",
    shortVi: "Tất cả công trình công nghệ (Lò rèn/Đại học)",
    nameEn: "Select all technology buildings",
    category: "macro-fkeys",
    icon: "/assets/aoe4/buildings/university.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Kết hợp Tab duyệt nhanh Lò rèn, Đại học để bấm nâng cấp công/giáp tức thì giữa trận.",
    zone: "top-fkeys",
    priority: 1,
  },
  pick_all_special_buildings: {
    command: "pick_all_special_buildings",
    nameVi: "Chọn tất cả các Cột mốc / Kỳ quan / Nhà chính ở Thủ đô",
    shortVi: "Tất cả Cột mốc / Kỳ quan / Nhà chính Thủ đô",
    nameEn: "Select all Landmarks / Wonders / Capital Town Centers",
    category: "macro-fkeys",
    icon: "/assets/aoe4/buildings/wonder.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Chọn nhanh Cột mốc, Kỳ quan và Nhà chính Thủ đô — hữu ích tùy nền văn minh.",
    zone: "top-fkeys",
    priority: 2,
  },
  pick_next_monastery: {
    command: "pick_next_monastery",
    nameVi: "Chuyển đổi giữa các Công trình tôn giáo riêng lẻ",
    shortVi: "Xoay vòng từng Tu viện / Thánh đường",
    nameEn: "Cycle through individual Religious Buildings",
    category: "macro-fkeys",
    icon: "/assets/aoe4/buildings/monastery.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Để chế độ xoay vòng riêng lẻ để cắm điểm ra Thánh tích khác nhau cho từng Tu viện/Thánh đường.",
    zone: "top-fkeys",
    priority: 1,
  },
  pick_next_keep: {
    command: "pick_next_keep",
    nameVi: "Chuyển đổi giữa các Thành lũy",
    shortVi: "Xoay vòng từng Thành lũy",
    nameEn: "Cycle through individual Keeps",
    category: "macro-fkeys",
    icon: "/assets/aoe4/buildings/keep.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Xoay vòng qua từng Thành lũy riêng lẻ (khác với chọn tất cả Thành lũy cùng lúc).",
    zone: "top-fkeys",
    priority: 2,
  },

  // === 5. CHỌN QUÂN & ĐẶC CHỦNG (ARMY & SPECIAL UNITS) ===
  pick_all_infantry: {
    command: "pick_all_infantry",
    nameVi: "Chọn tất cả bộ binh cận chiến",
    shortVi: "Tất cả bộ binh cận chiến (Nhóm 1)",
    nameEn: "Select all melee infantry",
    category: "army-select",
    icon: "/assets/aoe4/units/spearman.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Khi nhóm 1 trống sẽ gọi toàn bộ Lính giáo & Quân binh; cần tách quân thì gán nhóm 1 để ghi đè.",
    zone: "left-army",
    priority: 1,
  },
  pick_all_archers: {
    command: "pick_all_archers",
    nameVi: "Chọn tất cả bộ binh tầm xa",
    shortVi: "Tất cả bộ binh tầm xa (Nhóm 2)",
    nameEn: "Select all ranged infantry",
    category: "army-select",
    icon: "/assets/aoe4/units/archer.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi toàn bộ quân đánh xa khi nhóm 2 trống — tiện tách tuyến sau bắn tập trung hoặc vừa bắn vừa lùi.",
    zone: "left-army",
    priority: 1,
  },
  pick_all_siege: {
    command: "pick_all_siege",
    nameVi: "Chọn tất cả đơn vị công thành",
    shortVi: "Tất cả vũ khí công thành (Nhóm 3)",
    nameEn: "Select all siege",
    category: "army-select",
    icon: "/assets/aoe4/units/mangonel.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi toàn bộ công thành khi nhóm 3 trống (đầu trận hay gán tạm nhóm 3 cho Trinh sát, giữa trận gỡ ra).",
    zone: "left-army",
    priority: 1,
  },
  pick_all_cavalry: {
    command: "pick_all_cavalry",
    nameVi: "Chọn tất cả kỵ binh",
    shortVi: "Tất cả kỵ binh (Nhóm 4)",
    nameEn: "Select all cavalry",
    category: "army-select",
    icon: "/assets/aoe4/units/knight.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi toàn bộ Kỵ binh khi nhóm 4 trống; có thể ghép thêm Trinh sát mở tầm nhìn khi lao vào.",
    zone: "left-army",
    priority: 1,
  },
  pick_all_naval_military: {
    command: "pick_all_naval_military",
    nameVi: "Chọn tất cả các đơn vị quân sự hải quân",
    shortVi: "Tất cả Hải quân",
    nameEn: "Select all naval military units",
    category: "army-select",
    icon: "/assets/aoe4/hud/all-naval-military.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi toàn bộ tàu chiến nhanh ở đầu cột trái quân sự.",
    zone: "left-ctrl",
    priority: 2,
  },
  pick_all_military: {
    command: "pick_all_military",
    nameVi: "Chọn tất cả các đơn vị quân sự",
    shortVi: "Chọn toàn bộ quân đội",
    nameEn: "Select all military units",
    category: "army-select",
    icon: "/assets/aoe4/hud/all-military.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi tức thì toàn bộ quân đội khi dồn tổng lực hoặc phòng thủ khẩn.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_all_idle_military: {
    command: "pick_all_idle_military",
    nameVi: "Chọn tất cả các đơn vị quân sự nhàn rỗi",
    shortVi: "Chọn toàn bộ quân nhàn rỗi",
    nameEn: "Select all idle military units",
    category: "army-select",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gom sạch lính đang đứng không để kéo thẳng ra chiến tuyến.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_next_monk: {
    command: "pick_next_monk",
    nameVi: "Chuyển đổi giữa các đơn vị tôn giáo",
    shortVi: "Chọn Thầy tu / Giáo sĩ / Học giả",
    nameEn: "Cycle through individual religious units",
    category: "army-select",
    icon: "/assets/aoe4/units/monk.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gọi nhanh Thầy tu / Giáo sĩ nhặt Thánh tích hoặc chiếm Địa điểm thiêng mà không bị giật màn hình về Nhà nguyện Aachen.",
    zone: "left-ctrl",
    priority: 1,
  },
  pick_next_scout: {
    command: "pick_next_scout",
    nameVi: "Chuyển đổi giữa các đơn vị Lính do thám",
    shortVi: "Chọn Lính do thám (Scout)",
    nameEn: "Cycle through individual Scout units",
    category: "army-select",
    icon: "/assets/aoe4/units/scout.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Xoay nhanh sang Lính do thám mà không tốn nhóm phím số.",
    zone: "mouse",
    priority: 2,
  },

  // === 6. HÀNG ĐỢI, CẢNH BÁO & NHÓM ĐIỀU KHIỂN (QUEUE, ALERTS & GROUPS) ===
  focus_event_cue: {
    command: "focus_event_cue",
    nameVi: "Tập trung vào thông báo tấn công gần nhất",
    shortVi: "Nhảy tới báo động bị tấn công",
    nameEn: "Focus on last attack notification",
    category: "queue-reaction",
    icon: "/assets/aoe4/hud/event-alert.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Nghe tiếng kèn báo bị tập kích thì nhảy thẳng camera tới hiện trường.",
    zone: "thumb-utility",
    priority: 1,
  },
  cancel_last_production_item: {
    command: "cancel_last_production_item",
    nameVi: "Hủy mục cuối cùng trong hàng đợi sản xuất",
    shortVi: "Hủy 1 mục cuối hàng đợi",
    nameEn: "Cancel last item in production queue",
    category: "queue-reaction",
    icon: "/assets/aoe4/abilities/cancel.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Rút bớt 1 dân/lính cuối hàng đợi để lấy lại tài nguyên tối ưu lên đời.",
    zone: "thumb-utility",
    priority: 1,
  },
  cancel_all_production_items: {
    command: "cancel_all_production_items",
    nameVi: "Hủy tất cả các mục trong mọi hàng đợi sản xuất của các công trình được chọn",
    shortVi: "Hủy toàn bộ hàng đợi sản xuất",
    nameEn: "Cancel all items in all production queues of selected buildings",
    category: "queue-reaction",
    icon: "/assets/aoe4/abilities/cancel.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Hủy sạch hàng đợi của toàn bộ công trình đang chọn.",
    zone: "thumb-utility",
    priority: 1,
  },
  subselect_next: {
    command: "subselect_next",
    nameVi: "Chuyển đổi giữa các binh chủng được chọn (tiến lên)",
    shortVi: "Xoay vòng loại quân/nhà đang chọn (Tiến)",
    nameEn: "Cycle through selected unit types (forward)",
    category: "queue-reaction",
    defaultIncluded: true,
    valdemarNoteVi:
      "Phối hợp cùng nhóm nhà kinh tế/công nghệ hoặc tách lệnh khi đang chọn nhiều loại quân.",
    zone: "left-ctrl",
    priority: 1,
  },
  subselect_previous: {
    command: "subselect_previous",
    nameVi: "Chuyển đổi giữa các binh chủng được chọn (lùi ngược)",
    shortVi: "Xoay vòng loại quân/nhà đang chọn (Lùi)",
    nameEn: "Cycle through selected unit types (reverse)",
    category: "queue-reaction",
    defaultIncluded: true,
    valdemarNoteVi:
      "Lùi lại nhóm công trình/binh chủng trước đó khi chuyển quá tay.",
    zone: "left-ctrl",
    priority: 2,
  },
  minimap_cycle_zoom_level: {
    command: "minimap_cycle_zoom_level",
    nameVi: "Thay đổi kích thước bản đồ thu nhỏ",
    shortVi: "Đổi kích thước Bản đồ mini",
    nameEn: "Change Minimap Size",
    category: "queue-reaction",
    icon: "/assets/aoe4/hud/minimap-zoom.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Phóng to/thu nhỏ minimap nhanh khi đánh bản đồ rộng.",
    zone: "thumb-utility",
    priority: 3,
  },
  access_secondary_ui_panel: {
    command: "access_secondary_ui_panel",
    nameVi: "Mở bảng lệnh phụ",
    shortVi: "Bảng phụ (Công thành / Nâng cấp)",
    nameEn: "Access Secondary UI Panel",
    category: "queue-reaction",
    defaultIncluded: true,
    valdemarNoteVi:
      "Mở bảng lệnh phụ: bộ binh dựng công thành thực địa (Trục phá), nâng cấp Xưởng công thành và Bến tàu.",
    zone: "other",
    priority: 1,
    aliases: ["y", "secondary", "bang phu", "field siege", "ram", "truc pha", "siege engineering"],
  },

  // === 7. NHÓM ĐIỀU KHIỂN & MẸO GHI ĐÈ (CONTROL GROUPS & OVERRIDE) ===
  hkgroup_set1: {
    command: "hkgroup_set1",
    nameVi: "Đặt nhóm điều khiển 1 cho đơn vị đã chọn",
    shortVi: "Gán nhóm điều khiển 1",
    nameEn: "Set control group 1",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi:
      "Gán quân vào nhóm 1 (ghi đè phím sẵn). Click đất trống + Ctrl+1 để gỡ nhóm, trả phím 1 về chọn toàn bộ bộ binh cận chiến.",
    zone: "left-army",
    priority: 1,
    aliases: ["control group", "nhom 1", "ctrl 1"],
  },
  hkgroup_set3: {
    command: "hkgroup_set3",
    nameVi: "Đặt nhóm điều khiển 3 cho đơn vị đã chọn",
    shortVi: "Gán nhóm 3 (Lính do thám)",
    nameEn: "Set control group 3",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi:
      "Đầu trận gán Lính do thám vào nhóm 3 để đảo góc máy nhanh; về sau gỡ nhóm (click đất trống + Ctrl+3) để phím 3 gọi vũ khí công thành.",
    zone: "left-army",
    priority: 2,
    aliases: ["scout", "trinh sat", "nhom 3"],
  },
  hkgroup_focus1: {
    command: "hkgroup_focus1",
    nameVi: "Tập trung vào nhóm điều khiển 1",
    shortVi: "Nhảy camera tới nhóm 1",
    nameEn: "Focus on control group 1",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi:
      "Kỹ thuật Đảo góc máy (Unit Cycling): bấm đúp 1 để camera nhảy thẳng tới nhóm 1 mà không cần dò minimap.",
    zone: "left-army",
    priority: 1,
    aliases: ["unit cycling", "dao goc may", "focus 1"],
  },
  hkgroup_focus3: {
    command: "hkgroup_focus3",
    nameVi: "Tập trung vào nhóm điều khiển 3",
    shortVi: "Nhảy camera tới nhóm 3",
    nameEn: "Focus on control group 3",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi: "Đảo 3 ×2 ↔ 5 ×2 giữa Lính do thám và Nhà chính không cần chạm minimap.",
    zone: "left-army",
    priority: 1,
    aliases: ["scout", "trinh sat", "unit cycling"],
  },
  hkgroup_add1: {
    command: "hkgroup_add1",
    nameVi: "Thêm đơn vị đã chọn vào nhóm điều khiển 1",
    shortVi: "Thêm quân vào nhóm 1",
    nameEn: "Add selected unit(s) to control group 1",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi:
      "Cộng thêm tiếp viện vào nhóm 1 mà không mất lính cũ.",
    zone: "left-army",
    priority: 2,
    aliases: ["shift 1", "them quan"],
  },
  hkgroup_add4: {
    command: "hkgroup_add4",
    nameVi: "Thêm đơn vị đã chọn vào nhóm điều khiển 4",
    shortVi: "Thêm quân vào nhóm 4",
    nameEn: "Add selected unit(s) to control group 4",
    category: "control-groups",
    defaultIncluded: false,
    valdemarNoteVi: "Nhờ tắt Nhóm độc quyền, thêm Lính do thám chung vào nhóm 4 Kỵ binh để soi đường trước khi lao vào.",
    zone: "left-army",
    priority: 2,
    aliases: ["shift 4", "cavalry", "ky binh"],
  },
  hkgroup_set6: {
    command: "hkgroup_set6",
    nameVi: "Đặt / Xóa nhóm điều khiển 6 (Proxy Nhà lính)",
    shortVi: "Ghi đè / Gỡ nhóm 6 (Proxy)",
    nameEn: "Set / Clear control group 6",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi: "Gán Ctrl+6 cho Nhà lính tiền phương; click đất trống + Ctrl+6 để quay lại chọn tất cả Nhà lính.",
    zone: "right-prod",
    priority: 1,
    aliases: ["proxy", "barracks", "ghi de", "tien phuong"],
  },
  hkgroup_remove_all: {
    command: "hkgroup_remove_all",
    nameVi: "Loại bỏ các đơn vị đã chọn khỏi tất cả các nhóm điều khiển",
    shortVi: "Gỡ đơn vị khỏi mọi nhóm điều khiển",
    nameEn: "Remove selected units from all control groups",
    category: "control-groups",
    defaultIncluded: true,
    valdemarNoteVi: "Rút nhanh nhóm quân tách lẻ khỏi toàn bộ nhóm điều khiển cũ.",
    zone: "other",
    priority: 2,
    aliases: ["ctrl bksp", "ctrl backspace", "go nhom", "xoa nhom", "remove"],
  },

  // === 8. PHÍM TIỆN ÍCH ĐƠN LẺ & PHÍM LOẠI TRỪ MẶC ĐỊNH ===
  focus_selected: {
    command: "focus_selected",
    nameVi: "Tập trung vào (các) đơn vị được chọn",
    shortVi: "Căn giữa đơn vị đang chọn",
    nameEn: "Focus on Selected Unit(s)",
    category: "queue-reaction",
    defaultIncluded: true,
    valdemarNoteVi:
      "Căn giữa camera ngay vào đơn vị đang chọn mà không cần nhấp đúp nhóm.",
    zone: "mouse",
    priority: 2,
    aliases: ["m4", "mouse 4", "dinh tam", "can giua", "focus"],
  },
  select_all: {
    command: "select_all",
    nameVi: "Chọn tất cả đơn vị",
    shortVi: "Chọn tất cả đơn vị",
    nameEn: "Select all units",
    category: "army-select",
    defaultIncluded: true,
    valdemarNoteVi:
      "Chọn toàn bộ đơn vị trên bản đồ — đặt xa tránh bấm nhầm, hữu ích đầu trận Du mục (Nomad).",
    zone: "other",
    priority: 2,
    aliases: ["end", "nomad", "tat ca don vi", "select all"],
  },
  pick_next_idle_military: {
    command: "pick_next_idle_military",
    nameVi: "Chuyển đổi giữa các đơn vị quân sự nhàn rỗi",
    shortVi: "Xoay vòng từng quân nhàn rỗi",
    nameEn: "Cycle through idle military units",
    category: "army-select",
    defaultIncluded: true,
    valdemarNoteVi:
      "Xoay vòng từng đơn vị quân nhàn rỗi một khi không muốn gom toàn bộ quân nhàn rỗi.",
    zone: "other",
    priority: 2,
    aliases: [",", "comma", "phay", "quan roi", "idle military"],
  },
  toggle_team_colours: {
    command: "toggle_team_colours",
    nameVi: "Chuyển đổi giữa màu sắc riêng biệt của người chơi và màu sắc theo đội",
    shortVi: "Đổi chế độ màu theo đội",
    nameEn: "Toggle team-based or unique player colors",
    category: "queue-reaction",
    icon: "/assets/aoe4/hud/team-colors.png",
    defaultIncluded: true,
    valdemarNoteVi:
      "Chuyển nhanh giữa màu riêng từng người chơi và màu Theo đội (Xanh/Đỏ).",
    zone: "other",
    priority: 2,
    aliases: ["pgup", "page up", "mau doi", "team color"],
  },
  ping_attack: {
    command: "ping_attack",
    nameVi: "Ping tấn công",
    shortVi: "Ping tấn công",
    nameEn: "Attack Ping",
    category: "utility-excluded",
    defaultIncluded: false,
    valdemarNoteVi: "Gửi dấu ping tấn công cho đồng đội — loại trừ mặc định để tập trung vào macro/micro.",
    zone: "other",
    priority: 3,
  },
  ping_defend: {
    command: "ping_defend",
    nameVi: "Ping phòng thủ",
    shortVi: "Ping phòng thủ",
    nameEn: "Defend Ping",
    category: "utility-excluded",
    defaultIncluded: false,
    valdemarNoteVi: "Gửi dấu ping phòng thủ cho đồng đội — loại trừ mặc định khỏi bài luyện.",
    zone: "other",
    priority: 3,
  },
  ping_question: {
    command: "ping_question",
    nameVi: "Ping thông báo",
    shortVi: "Ping thông báo",
    nameEn: "Notify Ping",
    category: "utility-excluded",
    defaultIncluded: false,
    valdemarNoteVi: "Gửi dấu ping thông báo cho đồng đội — loại trừ mặc định khỏi bài luyện.",
    zone: "other",
    priority: 3,
  },
};

// Auto-generate metadata for remaining hkgroup_select/set/add/focus/remove/add_exclusively 0..9 cleanly
for (let n = 0; n <= 9; n++) {
  const groupZone = n >= 1 && n <= 4 ? "left-army" : n === 5 ? "center-tc" : "right-prod";
  const selectId = `hkgroup_select${n}`;
  if (!COMMANDS_CATALOG[selectId]) {
    COMMANDS_CATALOG[selectId] = {
      command: selectId,
      nameVi: `Chọn nhóm điều khiển ${n}`,
      shortVi: `Chọn nhóm ${n}`,
      nameEn: `Select control group ${n}`,
      category: "utility-excluded",
      defaultIncluded: false,
      valdemarNoteVi:
        n === 5
          ? "Valdemar để trống hoàn toàn nhóm 5 để khóa cứng phím 5 độc quyền cho Nhà chính (TC)."
          : `Nhóm điều khiển ${n} — khi chưa gán sẽ tự lùi về phím gán sẵn tương ứng.`,
      zone: groupZone,
      priority: 3,
    };
  }
  const setId = `hkgroup_set${n}`;
  if (!COMMANDS_CATALOG[setId]) {
    COMMANDS_CATALOG[setId] = {
      command: setId,
      nameVi: `Đặt nhóm điều khiển ${n} cho đơn vị đã chọn`,
      shortVi: `Gán nhóm ${n}`,
      nameEn: `Set control group ${n}`,
      category: "utility-excluded",
      defaultIncluded: false,
      valdemarNoteVi:
        n === 5
          ? "Valdemar bỏ gán tạo nhóm 5 để khóa cứng phím 5 cho Nhà chính (Ctrl+5 được dùng chọn tất cả Thành lũy)."
          : `Đặt nhóm điều khiển ${n} (click đất trống rồi bấm Ctrl+${n} để xóa ghi đè).`,
      zone: groupZone,
      priority: 3,
    };
  }
  const focusId = `hkgroup_focus${n}`;
  if (!COMMANDS_CATALOG[focusId]) {
    COMMANDS_CATALOG[focusId] = {
      command: focusId,
      nameVi: `Tập trung vào nhóm điều khiển ${n}`,
      shortVi: `Định tâm nhóm ${n}`,
      nameEn: `Focus on control group ${n}`,
      category: "utility-excluded",
      defaultIncluded: false,
      valdemarNoteVi:
        n === 5
          ? "Valdemar bỏ gán bấm đúp nhóm 5 — bấm đúp phím 5 dành riêng để nhảy camera về Nhà chính Thủ đô."
          : `Bấm đúp ${n} để nhảy camera về nhóm điều khiển ${n}.`,
      zone: groupZone,
      priority: 3,
    };
  }
  const addId = `hkgroup_add${n}`;
  if (!COMMANDS_CATALOG[addId]) {
    COMMANDS_CATALOG[addId] = {
      command: addId,
      nameVi: `Thêm đơn vị đã chọn vào nhóm điều khiển ${n}`,
      shortVi: `Thêm vào nhóm ${n}`,
      nameEn: `Add to control group ${n}`,
      category: "utility-excluded",
      defaultIncluded: false,
      valdemarNoteVi:
        n === 5
          ? "Valdemar bỏ gán thêm vào nhóm 5 để không bao giờ vô tình ghi đè phím Nhà chính (5)."
          : `Giữ Shift+${n} để cộng thêm quân/nhà vào nhóm ${n}.`,
      zone: groupZone,
      priority: 3,
    };
  }
  const removeId = `hkgroup_remove${n}`;
  if (!COMMANDS_CATALOG[removeId]) {
    COMMANDS_CATALOG[removeId] = {
      command: removeId,
      nameVi: `Loại bỏ đơn vị đã chọn khỏi nhóm điều khiển ${n}`,
      shortVi: `Gỡ khỏi nhóm ${n}`,
      nameEn: `Remove selected unit(s) from control group ${n}`,
      category: "utility-excluded",
      defaultIncluded: false,
      valdemarNoteVi:
        n === 5
          ? "Nhóm 5 được Valdemar bỏ trống hoàn toàn để khóa cứng phím 5 cho Nhà chính."
          : `Giữ Ctrl+Alt+${n} để rút các đơn vị đang chọn ra khỏi nhóm điều khiển ${n}.`,
      zone: groupZone,
      priority: 3,
    };
  }
  const addExclId = `hkgroup_add_exclusively${n}`;
  if (!COMMANDS_CATALOG[addExclId]) {
    COMMANDS_CATALOG[addExclId] = {
      command: addExclId,
      nameVi: `Chuyển độc quyền đơn vị đã chọn vào nhóm điều khiển ${n}`,
      shortVi: `Chuyển riêng vào nhóm ${n}`,
      nameEn: `Add selected unit(s) exclusively to control group ${n}`,
      category: "utility-excluded",
      defaultIncluded: false,
      valdemarNoteVi:
        n === 5
          ? "Nhóm 5 được Valdemar bỏ trống hoàn toàn để khóa cứng phím 5 cho Nhà chính."
          : `Giữ Ctrl+Shift+${n} để thêm đơn vị vào nhóm ${n} đồng thời gỡ khỏi mọi nhóm khác.`,
      zone: groupZone,
      priority: 3,
    };
  }
}

const SYSTEM_NOISE_GROUPS = new Set([
  "camera",
  "hud_replay",
  "hud_menu",
  "hud_dynamic_classic",
  "hud_dynamic_modern",
]);

const SYSTEM_NOISE_COMMANDS = new Set([
  "quick_save",
  "quick_load",
  "pause_sim",
  "pause_menu",
  "toggle_time_display",
  "toggle_diplomacy_panel",
  "escape",
  "cycle_global_queue",
  "exit_current_inline_menu",
  "inverse_attack_move",
]);

const CURATED_CONTROL_GROUP_COMMANDS = new Set([
  "hkgroup_set1",
  "hkgroup_set3",
  "hkgroup_set6",
  "hkgroup_focus1",
  "hkgroup_focus3",
  "hkgroup_add1",
  "hkgroup_add4",
  "hkgroup_remove_all",
]);

/**
 * Automatically identifies engine/camera/replay/chat/repetitive control-group bindings
 * that the app manages silently so users are never bombarded with irrelevant system commands.
 */
export function isSystemNoiseCommand(command: string, rkpGroup?: string): boolean {
  if (rkpGroup && SYSTEM_NOISE_GROUPS.has(rkpGroup)) return true;
  if (SYSTEM_NOISE_COMMANDS.has(command)) return true;
  if (command.startsWith("global_ability_")) return true;
  if (command.startsWith("hkgroup_") && !CURATED_CONTROL_GROUP_COMMANDS.has(command)) {
    return true;
  }
  return false;
}

/**
 * Future-proof metadata resolver: if AOE4 adds a brand-new command in a future patch
 * or user uploads an `.rkp` with unlisted bindings, never crash — synthesize clean metadata!
 */
export function getCommandMeta(command: string, rkpGroup?: string): HotkeyCommandMeta {
  const known = COMMANDS_CATALOG[command];
  if (known) return known;
  void rkpGroup;

  const prettyEn = command
    .replace(/^pick_all_/, "Select all ")
    .replace(/^pick_next_/, "Cycle through ")
    .replace(/^hkgroup_/, "Control Group ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const category: TacticalCategoryId = "utility-excluded";

  return {
    command,
    nameVi: prettyEn,
    shortVi: prettyEn,
    nameEn: prettyEn,
    category,
    defaultIncluded: false,
    valdemarNoteVi: "Phím tùy chọn thêm từ file .rkp.",
    zone: "other",
    priority: 3,
  };
}

export function getDefaultExcludedCommands(): string[] {
  return Object.values(COMMANDS_CATALOG)
    .filter((c) => !c.defaultIncluded)
    .map((c) => c.command);
}

/**
 * Extra AOE4 slang & bilingual aliases so searching "tc", "rax", "idle", "proxy", "relic", "ram"...
 * immediately matches the right Vietnamese command.
 */
const SLANG_ALIASES: Record<string, string[]> = {
  select_all_town_centers: ["tc", "town center", "nha chinh", "xin dan", "5"],
  select_focus_capital: ["tc", "capital", "thu do", "kinh do", "5x2", "unit cycling"],
  pick_next_idle_worker: ["idle", "vil", "villager", "dan ranh", "dan nhan roi", "`", "~"],
  pick_all_idle_villagers_in_radius: [
    "idle",
    "vil",
    "villager",
    "dan roi",
    "dan ranh",
    "trong man",
    "tren man hinh",
    "trong ban kinh",
    "radius",
    "screen",
    "ctrl+d",
    "ctrl d",
  ],
  pick_all_keep: ["keep", "delhi", "thanh luy", "phao dai", "village fortress", "ctrl+5"],
  pick_all_market: ["market", "cho", "trade", "buon ban", "0"],
  return_villagers_to_work: ["return", "shelter", "chuong", "garrison", "pgdn"],
  pick_next_food_gatherer: ["food", "thuc", "luong thuc", "ctrl+f", "mill"],
  pick_next_wood_gatherer: ["wood", "go", "chat go", "ctrl+w", "lumber"],
  pick_next_gold_gatherer: ["gold", "vang", "dao vang", "ctrl+g", "mine"],
  pick_next_stone_gatherer: ["stone", "da", "khai thac da", "ctrl+s"],
  pick_all_barracks: ["rax", "barracks", "nha linh", "trai linh", "spear", "maa", "6"],
  pick_all_archery_range: ["range", "archery", "truong ban", "cung", "xbow", "7"],
  pick_all_stables: ["stable", "chuong ngua", "ky binh", "knight", "horseman", "8"],
  pick_all_siege_workshop: ["siege", "xuong cong thanh", "ram", "mango", "treb", "springald", "9"],
  pick_all_military_buildings: ["rally", "f1", "nha quan", "production", "diem tap ket"],
  pick_all_economy_buildings: ["eco", "f2", "kinh te", "wheelbarrow", "upgrade"],
  pick_all_research_buildings: ["tech", "f3", "blacksmith", "lo ren", "university", "dai hoc"],
  pick_all_special_buildings: ["landmark", "wonder", "f4", "cot moc", "ky quan", "dia danh"],
  pick_next_monastery: ["monastery", "mosque", "f5", "tu vien", "thanh duong", "relic"],
  pick_next_keep: ["keep", "f6", "thanh luy", "xoay vong"],
  pick_all_infantry: ["melee", "infantry", "bo binh", "can chien", "1"],
  pick_all_archers: ["ranged", "archer", "tam xa", "cung thu", "2"],
  pick_all_siege: ["siege", "cong thanh", "mangonel", "3"],
  pick_all_cavalry: ["cav", "cavalry", "ky binh", "knight", "4"],
  pick_all_naval_military: ["navy", "naval", "ship", "hai quan", "tau", "ctrl+q"],
  pick_all_military: ["army", "all military", "toan quan", "ctrl+a"],
  pick_all_idle_military: ["idle army", "idle military", "quan ranh", "quan nhan roi", "ctrl+z"],
  pick_next_monk: ["monk", "prelate", "scholar", "imam", "thay tu", "tu si", "relic", "caps"],
  pick_next_scout: ["scout", "trinh sat", "do tham", "m5", "mouse 5"],
  focus_event_cue: ["alert", "attack", "bao dong", "space", "cach"],
  cancel_last_production_item: ["cancel", "huy 1", "hang doi", "b"],
  cancel_all_production_items: ["cancel all", "huy het", "hang doi", "n"],
  subselect_next: ["tab", "cycle", "chuyen tab", "xoay vong"],
  subselect_previous: ["ctrl+tab", "lui tab"],
  minimap_cycle_zoom_level: ["minimap", "ban do", "m"],
  access_secondary_ui_panel: ["y", "secondary", "bang phu", "ram", "truc pha", "cong thanh", "nang cap", "field siege"],
  hkgroup_set6: ["proxy", "override", "ghi de", "ctrl+6", "tien phuong"],
};

export function getCommandSearchFields(
  meta: HotkeyCommandMeta,
  keyLabel?: string | null
): string[] {
  return [
    meta.shortVi,
    meta.nameVi,
    meta.nameEn,
    keyLabel ?? "",
    ...(meta.aliases ?? []),
    ...(SLANG_ALIASES[meta.command] ?? []),
  ];
}
