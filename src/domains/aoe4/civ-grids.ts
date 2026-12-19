import type { CivDefinition, GridContextMeta, GridContextType, GridSlotItem } from "./types";

export const GRID_CONTEXTS: GridContextMeta[] = [
  {
    id: "build-age-1",
    nameVi: "Xây dựng — Thời tăm tối (I)",
    nameEn: "Build Menu — Dark Age (I)",
    descriptionVi: "Mở bảng xây Đời I (phím Q khi chọn Dân làng) rồi bấm phím lưới công trình.",
    icon: "/assets/aoe4/buildings/house.png",
    ageMenuKey: "Q",
  },
  {
    id: "build-age-2",
    nameVi: "Xây dựng — Thời phong kiến (II)",
    nameEn: "Build Menu — Feudal Age (II)",
    descriptionVi: "Mở bảng xây Đời II (phím W khi chọn Dân làng): Lò rèn, Chợ, TC 2, Trường bắn, Chuồng ngựa, Tường đá.",
    icon: "/assets/aoe4/buildings/archery-range.png",
    ageMenuKey: "W",
  },
  {
    id: "build-age-3",
    nameVi: "Xây dựng — Thời lâu đài (III)",
    nameEn: "Build Menu — Castle Age (III)",
    descriptionVi: "Mở bảng xây Đời III (phím E khi chọn Dân làng): Tu viện, Xưởng vũ khí công thành, Thành lũy.",
    icon: "/assets/aoe4/buildings/keep.png",
    ageMenuKey: "E",
  },
  {
    id: "build-age-4",
    nameVi: "Xây dựng — Thời đế quốc (IV)",
    nameEn: "Build Menu — Imperial Age (IV)",
    descriptionVi: "Mở bảng xây Đời IV (phím R khi chọn Dân làng): Đại học, Kỳ quan.",
    icon: "/assets/aoe4/buildings/university.png",
    ageMenuKey: "R",
  },
  {
    id: "town-center",
    nameVi: "Nhà chính (Town Center)",
    nameEn: "Town Center Production",
    descriptionVi: "Chọn TC (phím 5) rồi xin Dân làng, Lính do thám hoặc nâng cấp Dệt may.",
    icon: "/assets/aoe4/buildings/town-center.png",
    triggerCommand: "select_all_town_centers",
    triggerKeyFallback: "5",
  },
  {
    id: "barracks",
    nameVi: "Nhà lính (Barracks)",
    nameEn: "Barracks Production",
    descriptionVi: "Chọn Nhà lính (phím 6) rồi xin bộ binh cận chiến hoặc nâng cấp đời lính.",
    icon: "/assets/aoe4/buildings/barracks.png",
    triggerCommand: "pick_all_barracks",
    triggerKeyFallback: "6",
  },
  {
    id: "archery-range",
    nameVi: "Trường bắn (Archery Range)",
    nameEn: "Archery Range Production",
    descriptionVi: "Chọn Trường bắn (phím 7) rồi xin Cung thủ, Nỏ binh, Pháo thủ hoặc quân đặc trưng.",
    icon: "/assets/aoe4/buildings/archery-range.png",
    triggerCommand: "pick_all_archery_range",
    triggerKeyFallback: "7",
  },
  {
    id: "stable",
    nameVi: "Chuồng ngựa (Stable)",
    nameEn: "Stable Production",
    descriptionVi: "Chọn Chuồng ngựa (phím 8) rồi xin Kỵ sĩ, Hiệp sĩ, Lính do thám hoặc kỵ binh đặc trưng.",
    icon: "/assets/aoe4/buildings/stable.png",
    triggerCommand: "pick_all_stables",
    triggerKeyFallback: "8",
  },
  {
    id: "siege-workshop",
    nameVi: "Xưởng vũ khí công thành",
    nameEn: "Siege Workshop Production",
    descriptionVi: "Chọn Xưởng công thành (phím 9) rồi xin Máy phóng lao, Máy bắn đá, Máy lăng đá, Trục phá, Súng thần công.",
    icon: "/assets/aoe4/buildings/siege-workshop.png",
    triggerCommand: "pick_all_siege_workshop",
    triggerKeyFallback: "9",
  },
  {
    id: "blacksmith",
    nameVi: "Lò rèn (Blacksmith)",
    nameEn: "Blacksmith Upgrades",
    descriptionVi: "Bấm F3 (+ Tab) để nâng cấp công/giáp cận chiến, tầm xa và Kỹ thuật công thành.",
    icon: "/assets/aoe4/buildings/blacksmith.png",
    triggerCommand: "pick_all_research_buildings",
    triggerKeyFallback: "F3",
  },
  {
    id: "eco-upgrades",
    nameVi: "Nâng cấp Kinh tế (F2)",
    nameEn: "Economy Upgrades",
    descriptionVi: "Bấm F2 (+ Tab) để nâng cấp Xe đẩy tay, Nghề làm vườn, Rìu rộng bản, Cuốc chim chuyên dụng.",
    icon: "/assets/aoe4/buildings/mill.png",
    triggerCommand: "pick_all_economy_buildings",
    triggerKeyFallback: "F2",
  },
];

/**
 * Ground-truth Standard AOE4 Grid Layouts verified directly against Valdy.rkp
 * (`fullyRemappableBindingGroups`) and official Vietnamese names from LocaleVietnamese.sga.
 */
export const STANDARD_GRIDS: Record<GridContextType, GridSlotItem[]> = {
  "build-age-1": [
    { id: "house", rkpCommand: "build_house", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "Q", nameVi: "Nhà ở", nameEn: "House", icon: "/assets/aoe4/buildings/house.png", hintVi: "Tăng +10 giới hạn dân số", age: 1 },
    { id: "mill", rkpCommand: "build_mill", row: 0, col: 1, defaultKey: "W", menuPrefixKey: "Q", nameVi: "Nhà xay lương", nameEn: "Mill", icon: "/assets/aoe4/buildings/mill.png", hintVi: "Nơi nộp lương thực & nâng cấp Xe đẩy tay", age: 1 },
    { id: "lumber-camp", rkpCommand: "build_lumber_camp", row: 0, col: 2, defaultKey: "E", menuPrefixKey: "Q", nameVi: "Trại đốn gỗ", nameEn: "Lumber Camp", icon: "/assets/aoe4/buildings/lumber-camp.png", hintVi: "Nơi nộp gỗ & nâng cấp chặt gỗ", age: 1 },
    { id: "mining-camp", rkpCommand: "build_mining_camp", row: 0, col: 3, defaultKey: "R", menuPrefixKey: "Q", nameVi: "Trại khai thác", nameEn: "Mining Camp", icon: "/assets/aoe4/buildings/mining-camp.png", hintVi: "Nơi nộp vàng/đá & nâng cấp khai khoáng", age: 1 },
    { id: "farm", rkpCommand: "build_farm", row: 1, col: 0, defaultKey: "A", menuPrefixKey: "Q", nameVi: "Nông trại", nameEn: "Farm", icon: "/assets/aoe4/buildings/farm.png", hintVi: "Nguồn lương thực bền vững quanh Nhà xay lương / TC", age: 1 },
    { id: "barracks", rkpCommand: "build_barracks", row: 1, col: 1, defaultKey: "S", menuPrefixKey: "Q", nameVi: "Nhà lính", nameEn: "Barracks", icon: "/assets/aoe4/buildings/barracks.png", hintVi: "Huấn luyện Lính giáo, Quân binh", age: 1 },
    { id: "dock", rkpCommand: "build_dock", row: 1, col: 2, defaultKey: "D", menuPrefixKey: "Q", nameVi: "Bến tàu", nameEn: "Dock", icon: "/assets/aoe4/buildings/dock.png", hintVi: "Đóng tàu cá và chiến hạm trên biển/sông", age: 1 },
    { id: "outpost", rkpCommand: "build_outpost", row: 2, col: 0, defaultKey: "Z", menuPrefixKey: "Q", nameVi: "Tiền đồn", nameEn: "Outpost", icon: "/assets/aoe4/buildings/outpost.png", hintVi: "Mở tầm nhìn, trú ẩn 5 dân, nâng cấp Lỗ châu mai", age: 1 },
    { id: "palisade-wall", rkpCommand: "build_palisade", row: 2, col: 1, defaultKey: "X", menuPrefixKey: "Q", nameVi: "Tường rào", nameEn: "Palisade Wall", icon: "/assets/aoe4/buildings/palisade-wall.png", hintVi: "Chặn kỵ binh quấy rối đầu trận", age: 1 },
    { id: "palisade-gate", rkpCommand: "build_palisade_gate", row: 2, col: 2, defaultKey: "C", menuPrefixKey: "Q", nameVi: "Cổng rào", nameEn: "Palisade Gate", icon: "/assets/aoe4/buildings/palisade-gate.png", hintVi: "Cổng gỗ mở lối cho quân mình đi qua Tường rào", age: 1 },
  ],
  "build-age-2": [
    { id: "blacksmith", rkpCommand: "build_blacksmith", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "W", nameVi: "Lò rèn", nameEn: "Blacksmith", icon: "/assets/aoe4/buildings/blacksmith.png", hintVi: "Nâng cấp công/giáp & Kỹ thuật công thành", age: 2 },
    { id: "market", rkpCommand: "build_market", row: 0, col: 1, defaultKey: "W", menuPrefixKey: "W", nameVi: "Chợ", nameEn: "Market", icon: "/assets/aoe4/buildings/market.png", hintVi: "Mua bán tài nguyên & tạo Thương nhân", age: 2 },
    { id: "town-center", rkpCommand: "build_town_center", row: 0, col: 2, defaultKey: "E", menuPrefixKey: "W", nameVi: "Nhà chính", nameEn: "Town Center", icon: "/assets/aoe4/buildings/town-center.png", hintVi: "Mở rộng kinh tế 2TC / 3TC để bứt tốc dân số", age: 2 },
    { id: "archery-range", rkpCommand: "build_archery_range", row: 1, col: 0, defaultKey: "A", menuPrefixKey: "W", nameVi: "Trường bắn", nameEn: "Archery Range", icon: "/assets/aoe4/buildings/archery-range.png", hintVi: "Huấn luyện Cung thủ, Nỏ binh, Pháo thủ", age: 2 },
    { id: "stable", rkpCommand: "build_stable", row: 1, col: 1, defaultKey: "S", menuPrefixKey: "W", nameVi: "Chuồng ngựa", nameEn: "Stable", icon: "/assets/aoe4/buildings/stable.png", hintVi: "Huấn luyện Kỵ sĩ, Hiệp sĩ, Kỵ binh giáo", age: 2 },
    { id: "stone-wall-tower", rkpCommand: "build_wall_tower", row: 2, col: 0, defaultKey: "Z", menuPrefixKey: "W", nameVi: "Tháp tường đá", nameEn: "Stone Wall Tower", icon: "/assets/aoe4/buildings/stone-wall-tower.png", hintVi: "Tháp phòng thủ gắn trực tiếp trên Tường đá", age: 2 },
    { id: "stone-wall", rkpCommand: "build_wall", row: 2, col: 1, defaultKey: "X", menuPrefixKey: "W", nameVi: "Tường đá", nameEn: "Stone Wall", icon: "/assets/aoe4/buildings/stone-wall.png", hintVi: "Phòng tuyến vững chắc chỉ bị phá bởi công thành", age: 2 },
    { id: "stone-wall-gate", rkpCommand: "build_wall_gate", row: 2, col: 2, defaultKey: "C", menuPrefixKey: "W", nameVi: "Cổng tường đá", nameEn: "Stone Wall Gate", icon: "/assets/aoe4/buildings/stone-wall-gate.png", hintVi: "Cổng kiên cố trên Tường đá", age: 2 },
  ],
  "build-age-3": [
    { id: "monastery", rkpCommand: "build_monastery", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "E", nameVi: "Tu viện", nameEn: "Monastery", icon: "/assets/aoe4/buildings/monastery.png", hintVi: "Tạo Thầy tu đi nhặt Thánh tích & chiếm Địa điểm thiêng", age: 3 },
    { id: "siege-workshop", rkpCommand: "build_siege_workshop", row: 1, col: 0, defaultKey: "A", menuPrefixKey: "E", nameVi: "Xưởng vũ khí công thành", nameEn: "Siege Workshop", icon: "/assets/aoe4/buildings/siege-workshop.png", hintVi: "Sản xuất Máy phóng lao, Máy bắn đá, Máy lăng đá", age: 3 },
    { id: "keep", rkpCommand: "build_keep", row: 2, col: 0, defaultKey: "Z", menuPrefixKey: "E", nameVi: "Thành lũy", nameEn: "Keep", icon: "/assets/aoe4/buildings/keep.png", hintVi: "Pháo đài kiểm soát khu vực trọng yếu & bảo vệ mỏ vàng", age: 3 },
  ],
  "build-age-4": [
    { id: "university", rkpCommand: "build_university", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "R", nameVi: "Đại học", nameEn: "University", icon: "/assets/aoe4/buildings/university.png", hintVi: "Nghiên cứu Hóa học, Sinh vật học, Chiến thuật tinh nhuệ", age: 4 },
    { id: "wonder", rkpCommand: "build_wonder", row: 2, col: 0, defaultKey: "Z", menuPrefixKey: "R", nameVi: "Kỳ quan", nameEn: "Wonder", icon: "/assets/aoe4/buildings/wonder.png", hintVi: "Khởi động đếm ngược 15 phút chiến thắng Kỳ quan", age: 4 },
  ],
  "town-center": [
    { id: "tc-villager", rkpCommand: "train_villager", row: 0, col: 0, defaultKey: "Q", nameVi: "Dân làng", nameEn: "Villager", icon: "/assets/aoe4/units/villager.png", hintVi: "Bấm 5 → Q liên tục suốt trận — không bao giờ để TC đứng không!", age: 1 },
    { id: "tc-scout", rkpCommand: "train_scout", row: 0, col: 1, defaultKey: "W", nameVi: "Lính do thám", nameEn: "Scout", icon: "/assets/aoe4/units/scout.png", hintVi: "Đào tạo thêm Lính do thám gom cừu & dò nhà địch", age: 1 },
    { id: "tc-textiles", rkpCommand: "tech_textiles", row: 1, col: 0, defaultKey: "A", nameVi: "Dệt may", nameEn: "Textiles", icon: "/assets/aoe4/technologies/textiles.png", hintVi: "Tăng +25 máu cho toàn bộ Dân làng chống quấy rối", age: 2 },
  ],
  barracks: [
    { id: "bar-spearman", rkpCommand: "train_spearman", row: 0, col: 0, defaultKey: "Q", nameVi: "Lính giáo", nameEn: "Spearman", icon: "/assets/aoe4/units/spearman.png", hintVi: "Khắc tinh kỵ binh — giá rẻ, phòng thủ cực tốt", age: 1 },
    { id: "bar-maa", rkpCommand: "train_manatarms", row: 0, col: 1, defaultKey: "W", nameVi: "Quân binh", nameEn: "Man-at-Arms", icon: "/assets/aoe4/units/man-at-arms.png", hintVi: "Bộ binh giáp nặng chống Cung thủ & Lính giáo", age: 3 },
    { id: "bar-upg-spear", rkpCommand: "tech_upgrade_spearman", row: 1, col: 0, defaultKey: "A", nameVi: "Nâng cấp Lính giáo", nameEn: "Upgrade Spearman", icon: "/assets/aoe4/technologies/veteran-spearmen.png", hintVi: "Lên đời Lính giáo (Cứng cáp / Kỳ cựu / Tinh nhuệ)", age: 2 },
    { id: "bar-upg-maa", rkpCommand: "tech_upgrade_manatarms", row: 1, col: 1, defaultKey: "S", nameVi: "Nâng cấp Quân binh", nameEn: "Upgrade Man-at-Arms", icon: "/assets/aoe4/units/man-at-arms.png", hintVi: "Nâng cấp Quân binh lên Tinh nhuệ", age: 4 },
  ],
  "archery-range": [
    { id: "ar-archer", rkpCommand: "produce_archer", row: 0, col: 0, defaultKey: "Q", nameVi: "Cung thủ", nameEn: "Archer", icon: "/assets/aoe4/units/archer.png", hintVi: "Khắc chế Lính giáo & quân ít giáp", age: 2 },
    { id: "ar-xbow", rkpCommand: "produce_crossbowman", row: 0, col: 1, defaultKey: "W", nameVi: "Nỏ binh", nameEn: "Crossbowman", icon: "/assets/aoe4/units/crossbowman.png", hintVi: "Xuyên giáp hạng nặng — trị Quân binh & Hiệp sĩ", age: 3 },
    { id: "ar-hc", rkpCommand: "produce_handcannoneer", row: 0, col: 2, defaultKey: "E", nameVi: "Pháo thủ", nameEn: "Handcannoneer", icon: "/assets/aoe4/units/handcannoneer.png", hintVi: "Hỏa lực tầm xa cực đại Đời IV", age: 4 },
    { id: "ar-upg-archer", rkpCommand: "tech_upgrade_archer", row: 1, col: 0, defaultKey: "A", nameVi: "Nâng cấp Cung thủ", nameEn: "Upgrade Archer", icon: "/assets/aoe4/technologies/veteran-archers.png", hintVi: "Nâng cấp Cung thủ Kỳ cựu / Tinh nhuệ", age: 3 },
    { id: "ar-upg-xbow", rkpCommand: "tech_upgrade_crossbow", row: 1, col: 1, defaultKey: "S", nameVi: "Nâng cấp Nỏ binh", nameEn: "Upgrade Crossbowman", icon: "/assets/aoe4/units/crossbowman.png", hintVi: "Nâng cấp Nỏ binh Tinh nhuệ", age: 4 },
  ],
  stable: [
    { id: "st-horseman", rkpCommand: "produce_horseman", row: 0, col: 0, defaultKey: "Q", nameVi: "Kỵ sĩ", nameEn: "Horseman", icon: "/assets/aoe4/units/horseman.png", hintVi: "Kỵ nhẹ tốc độ cao — khắc tinh Cung thủ & Công thành", age: 2 },
    { id: "st-knight", rkpCommand: "produce_knight", row: 0, col: 1, defaultKey: "W", nameVi: "Hiệp sĩ", nameEn: "Knight", icon: "/assets/aoe4/units/knight.png", hintVi: "Kỵ binh giáp nặng — đột kích & quấy rối dân cực mạnh", age: 3 },
    { id: "st-scout", rkpCommand: "produce_scout", row: 0, col: 2, defaultKey: "E", nameVi: "Lính do thám", nameEn: "Scout", icon: "/assets/aoe4/units/scout.png", hintVi: "Xin nhanh Lính do thám mà không tốn hàng đợi TC", age: 2 },
    { id: "st-upg-horseman", rkpCommand: "tech_upgrade_horseman", row: 1, col: 0, defaultKey: "A", nameVi: "Nâng cấp Kỵ sĩ", nameEn: "Upgrade Horseman", icon: "/assets/aoe4/technologies/veteran-horsemen.png", hintVi: "Nâng cấp Kỵ sĩ Kỳ cựu / Tinh nhuệ", age: 3 },
    { id: "st-upg-knight", rkpCommand: "tech_upgrade_knight", row: 1, col: 1, defaultKey: "S", nameVi: "Nâng cấp Hiệp sĩ", nameEn: "Upgrade Knight", icon: "/assets/aoe4/units/knight.png", hintVi: "Nâng cấp Hiệp sĩ Tinh nhuệ", age: 4 },
  ],
  "siege-workshop": [
    { id: "sw-springald", rkpCommand: "produce_springald", row: 0, col: 0, defaultKey: "Q", nameVi: "Máy phóng lao", nameEn: "Springald", icon: "/assets/aoe4/units/springald.png", hintVi: "Bắn xuyên đội hình bộ binh & chống công thành", age: 3 },
    { id: "sw-mangonel", rkpCommand: "produce_mangonel", row: 0, col: 1, defaultKey: "W", nameVi: "Máy bắn đá", nameEn: "Mangonel", icon: "/assets/aoe4/units/mangonel.png", hintVi: "Sát thương lan diện rộng trị đám đông Cung thủ/Nỏ binh", age: 3 },
    { id: "sw-treb", rkpCommand: "produce_trebuchet", row: 0, col: 2, defaultKey: "E", nameVi: "Máy lăng đá có đối trọng", nameEn: "Counterweight Trebuchet", icon: "/assets/aoe4/units/counterweight-trebuchet.png", hintVi: "Tầm bắn siêu xa công phá Thành lũy & Tường đá", age: 3 },
    { id: "sw-ram", rkpCommand: "produce_ram", row: 0, col: 3, defaultKey: "R", nameVi: "Trục phá", nameEn: "Battering Ram", icon: "/assets/aoe4/units/battering-ram.png", hintVi: "Húc sập công trình & hút sát thương tên địch", age: 3 },
    { id: "sw-bombard", rkpCommand: "produce_bombard", row: 1, col: 0, defaultKey: "A", nameVi: "Súng thần công", nameEn: "Bombard", icon: "/assets/aoe4/units/bombard.png", hintVi: "Pháo hạng nặng Đời IV phá công trình cực nhanh", age: 4 },
    { id: "sw-ribauldequin", rkpCommand: "produce_ribauldequin", row: 1, col: 1, defaultKey: "S", nameVi: "Súng Ribauldequin", nameEn: "Ribauldequin", icon: "/assets/aoe4/units/ribauldequin.png", hintVi: "Loạt đạn cận chiến hủy diệt bộ binh giáp nặng", age: 4 },
  ],
  blacksmith: [
    { id: "bs-melee-atk", row: 0, col: 0, defaultKey: "Q", nameVi: "Lò tinh luyện (+Công cận chiến)", nameEn: "Bloomery (+Melee Damage)", icon: "/assets/aoe4/technologies/bloomery.png", hintVi: "Tăng +1 sát thương cận chiến (hàng Q nâng cấp công cận chiến)", age: 2 },
    { id: "bs-ranged-atk", row: 0, col: 1, defaultKey: "W", nameVi: "Mũi tên bọc thép (+Công tầm xa)", nameEn: "Steeled Arrow (+Ranged Damage)", icon: "/assets/aoe4/technologies/steeled-arrow.png", hintVi: "Tăng +1 sát thương tầm xa — ưu tiên cao cho Cung thủ", age: 2 },
    { id: "bs-melee-arm", row: 1, col: 0, defaultKey: "A", nameVi: "Đồ da khâu (+Giáp cận chiến)", nameEn: "Fitted Leatherwork (+Melee Armor)", icon: "/assets/aoe4/technologies/fitted-leatherwork.png", hintVi: "Tăng +1 giáp cận chiến cho toàn quân", age: 2 },
    { id: "bs-ranged-arm", row: 1, col: 1, defaultKey: "S", nameVi: "Tấm sắt lót dưới lưới (+Giáp tầm xa)", nameEn: "Iron Undermesh (+Ranged Armor)", icon: "/assets/aoe4/technologies/iron-undermesh.png", hintVi: "Tăng +1 giáp tầm xa — bắt buộc khi đối đầu Cung thủ / TC", age: 2 },
    { id: "bs-siege-eng", row: 2, col: 0, defaultKey: "Z", nameVi: "Kỹ thuật công thành", nameEn: "Siege Engineering", icon: "/assets/aoe4/technologies/siege-engineering.png", hintVi: "Cho phép bộ binh dựng Trục phá ngay ngoài chiến trường", age: 2 },
    { id: "bs-mil-acad", row: 2, col: 1, defaultKey: "X", nameVi: "Học viện quân sự", nameEn: "Military Academy", icon: "/assets/aoe4/technologies/military-academy.png", hintVi: "Tăng +33% tốc độ sản xuất quân tại mọi nhà quân", age: 3 },
  ],
  "eco-upgrades": [
    { id: "eco-wheelbarrow", row: 0, col: 0, defaultKey: "Q", nameVi: "Xe đẩy tay (Nhà xay lương)", nameEn: "Wheelbarrow", icon: "/assets/aoe4/technologies/wheelbarrow.png", hintVi: "Nâng cấp kinh tế quan trọng nhất đầu game: +5 sức chứa & +15% tốc độ dân", age: 1 },
    { id: "eco-survival", row: 0, col: 1, defaultKey: "W", nameVi: "Kỹ thuật sinh tồn (Nhà xay lương)", nameEn: "Survival Techniques", icon: "/assets/aoe4/technologies/survival-techniques.png", hintVi: "Tăng tốc độ săn hươu/lợn rừng & sức mang thịt", age: 1 },
    { id: "eco-horticulture", row: 1, col: 0, defaultKey: "A", nameVi: "Nghề làm vườn (Nhà xay lương)", nameEn: "Horticulture", icon: "/assets/aoe4/technologies/horticulture.png", hintVi: "Tăng +15% tốc độ thu thập lương thực", age: 2 },
    { id: "eco-broadax", row: 0, col: 2, defaultKey: "E", nameVi: "Rìu rộng bản hai lưỡi (Trại đốn gỗ)", nameEn: "Double Broadax", icon: "/assets/aoe4/technologies/double-broadax.png", hintVi: "F2 → Tab sang Trại đốn gỗ → Q: tăng +15% tốc độ chặt gỗ", age: 2 },
    { id: "eco-pick", row: 0, col: 3, defaultKey: "R", nameVi: "Cuốc chim chuyên dụng (Trại khai thác)", nameEn: "Specialized Pick", icon: "/assets/aoe4/technologies/specialized-pick.png", hintVi: "F2 → Tab sang Trại khai thác → Q: tăng +15% tốc độ đào vàng/đá", age: 2 },
  ],
};

export const CIVILIZATIONS: CivDefinition[] = [
  {
    code: "standard",
    nameVi: "Chuẩn chung (Tất cả nền văn minh)",
    nameEn: "Standard Grid (All Civs)",
    flag: "/assets/aoe4/civs/random.png",
    accentColor: "#d4a644",
    hotkeyTipVi: "Bố cục Grid chuẩn áp dụng làm nền tảng cho mọi nền văn minh trong Age of Empires IV.",
  },
  {
    code: "en",
    nameVi: "Anh",
    nameEn: "English",
    flag: "/assets/aoe4/civs/en.png",
    accentColor: "#dc2626",
    hotkeyTipVi: "Valdemar hay ví dụ quân Anh đẩy Trường cung binh: bấm Ctrl+F → Q → Z xây Tiền đồn giữ tốc độ bắn Network of Castles!",
    overrides: {
      "archery-range": [
        { id: "en-longbow", rkpCommand: "produce_archer", row: 0, col: 0, defaultKey: "Q", nameVi: "Trường cung binh", nameEn: "Longbowman", icon: "/assets/aoe4/units/longbowman.png", hintVi: "Cung tầm siêu xa đặc trưng của Anh (thay Cung thủ ở phím Q)", age: 2 },
      ],
    },
  },
  {
    code: "de",
    nameVi: "Vương quốc Hồi giáo Delhi",
    nameEn: "Delhi Sultanate",
    flag: "/assets/aoe4/civs/de.png",
    accentColor: "#10b981",
    hotkeyTipVi: "Combo đặc sản Valdemar: Ctrl+5 → Q xin dân từ Thành lũy (Pháo đài làng) & F5 xoay vòng Thánh đường Hồi giáo nhặt Thánh tích!",
    overrides: {
      "build-age-1": [
        { id: "de-mosque", rkpCommand: "build_mosque_sultanate", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Thánh đường Hồi giáo", nameEn: "Mosque", icon: "/assets/aoe4/buildings/mosque.png", hintVi: "Đặt phím F ngay Đời I — sản xuất Học giả tăng tốc nghiên cứu miễn phí!", age: 1 },
      ],
      "build-age-3": [
        { id: "de-mosque-3", rkpCommand: "build_monastery", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "E", nameVi: "Thánh đường Hồi giáo", nameEn: "Mosque", icon: "/assets/aoe4/buildings/mosque.png", hintVi: "Thay thế Tu viện ở phím Q Đời III", age: 3 },
      ],
      "archery-range": [
        { id: "de-tower-ele", rkpCommand: "produce_war_elephant_tower_sul", row: 0, col: 3, defaultKey: "R", nameVi: "Voi mang tháp", nameEn: "Tower Elephant", icon: "/assets/aoe4/units/tower-elephant.png", hintVi: "Voi mang cung thủ hạng nặng của Delhi ở phím R", age: 3 },
      ],
      stable: [
        { id: "de-war-ele", rkpCommand: "produce_war_elephant_sul", row: 0, col: 2, defaultKey: "E", nameVi: "Voi chiến", nameEn: "War Elephant", icon: "/assets/aoe4/units/war-elephant.png", hintVi: "Voi chiến cận chiến phá công trình ở phím E", age: 3 },
      ],
    },
    removedIds: { "build-age-3": ["monastery"] },
  },
  {
    code: "hr",
    nameVi: "Đế quốc La Mã Thần thánh",
    nameEn: "Holy Roman Empire",
    flag: "/assets/aoe4/civs/hr.png",
    accentColor: "#eab308",
    hotkeyTipVi: "Dùng Caps Lock gọi nhanh Giáo sĩ cấp cao (Prelate) nhặt Thánh tích mà màn hình KHÔNG giật về Nhà nguyện Aachen!",
    overrides: {
      "town-center": [
        { id: "hr-prelate", rkpCommand: "train_prelate", row: 0, col: 2, defaultKey: "E", nameVi: "Giáo sĩ cấp cao", nameEn: "Prelate", icon: "/assets/aoe4/units/prelate.png", hintVi: "Buff +40% tốc độ làm việc cho dân — xin ngay từ TC phím E!", age: 1 },
      ],
      barracks: [
        { id: "hr-landsknecht", rkpCommand: "train_landsknecht", row: 0, col: 2, defaultKey: "E", nameVi: "Landsknecht", nameEn: "Landsknecht", icon: "/assets/aoe4/units/landsknecht.png", hintVi: "Bộ binh đại kiếm chém lan diện rộng ở phím E", age: 3 },
      ],
    },
  },
  {
    code: "fr",
    nameVi: "Pháp",
    nameEn: "French",
    flag: "/assets/aoe4/civs/fr.png",
    accentColor: "#3b82f6",
    hotkeyTipVi: "Đặt Hiệp sĩ hoàng gia vào nhóm 4 (hoặc phím 4 kỵ binh) kết hợp Lính do thám nhóm 3 để quấy rối kinh tế từ Đời II!",
    overrides: {
      stable: [
        { id: "fr-rknight", rkpCommand: "produce_knight", row: 0, col: 1, defaultKey: "W", nameVi: "Hiệp sĩ hoàng gia", nameEn: "Royal Knight", icon: "/assets/aoe4/units/royal-knight.png", hintVi: "Kỵ binh xung kích cực mạnh ngay từ Đời II (phím W)", age: 2 },
      ],
      "archery-range": [
        { id: "fr-arbaletrier", rkpCommand: "produce_crossbowman", row: 0, col: 1, defaultKey: "W", nameVi: "Lính siêu nỏ", nameEn: "Arbalétrier", icon: "/assets/aoe4/units/arbaletrier.png", hintVi: "Nỏ binh có khiên Pavise chống tên ở phím W", age: 3 },
      ],
    },
    removedIds: { stable: ["st-knight"], "archery-range": ["ar-xbow"] },
  },
  {
    code: "ru",
    nameVi: "Rus",
    nameEn: "Rus",
    flag: "/assets/aoe4/civs/ru.png",
    accentColor: "#ef4444",
    hotkeyTipVi: "Đời I chú ý W là Nhà của thợ săn (thay Nhà xay lương) và Z là Pháo đài bằng gỗ (thay Tiền đồn) — mở rộng nhanh bằng Q → W / Q → Z!",
    overrides: {
      "build-age-1": [
        { id: "ru-hunting-cabin", rkpCommand: "build_hunting_cabin", row: 0, col: 1, defaultKey: "W", menuPrefixKey: "Q", nameVi: "Nhà của thợ săn", nameEn: "Hunting Cabin", icon: "/assets/aoe4/buildings/hunting-cabin.png", hintVi: "Thay Nhà xay lương ở phím W — tự sinh Vàng gần rừng & xin Lính do thám!", age: 1 },
        { id: "ru-wooden-fortress", rkpCommand: "build_wooden_fortress", row: 2, col: 0, defaultKey: "Z", menuPrefixKey: "Q", nameVi: "Pháo đài bằng gỗ", nameEn: "Wooden Fortress", icon: "/assets/aoe4/buildings/wooden-fortress.png", hintVi: "Thay Tiền đồn ở phím Z — tăng +20% sản lượng gỗ quanh bãi gỗ!", age: 1 },
      ],
      "archery-range": [
        { id: "ru-horsearcher", rkpCommand: "produce_horsearcher", row: 0, col: 3, defaultKey: "R", nameVi: "Kỵ xạ", nameEn: "Horse Archer", icon: "/assets/aoe4/units/horse-archer.png", hintVi: "Cung thủ cưỡi ngựa cơ động Đời III ở phím R", age: 3 },
        { id: "ru-streltsy", rkpCommand: "produce_handcannoneer", row: 0, col: 2, defaultKey: "E", nameVi: "Điểu thương thủ", nameEn: "Streltsy", icon: "/assets/aoe4/units/streletsy.png", hintVi: "Pháo thủ đứng yên tăng tốc bắn siêu mạnh của Rus ở phím E", age: 4 },
      ],
    },
    removedIds: { "build-age-1": ["mill", "outpost"], "archery-range": ["ar-hc"] },
  },
  {
    code: "mo",
    nameVi: "Mông Cổ",
    nameEn: "Mongols",
    flag: "/assets/aoe4/civs/mo.png",
    accentColor: "#06b6d4",
    hotkeyTipVi: "Bố cục Đời I đặc biệt nhất game: Q là Ụ thiêng (Ovoo), W là Lều tròn (Ger), A là Đồng cỏ, F là Chuồng ngựa Đời I!",
    overrides: {
      "build-age-1": [
        { id: "mo-ovoo", rkpCommand: "build_ovoo", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "Q", nameVi: "Ụ thiêng", nameEn: "Ovoo", icon: "/assets/aoe4/buildings/ovoo.png", hintVi: "Đặt lên bãi đá khai thác Đá tự động & nhân đôi sản xuất quân!", age: 1 },
        { id: "mo-ger", rkpCommand: "build_ger", row: 0, col: 1, defaultKey: "W", menuPrefixKey: "Q", nameVi: "Lều tròn", nameEn: "Ger", icon: "/assets/aoe4/buildings/ger.png", hintVi: "Thay cả Nhà xay lương, Trại gỗ & Trại khai thác — thu mọi tài nguyên!", age: 1 },
        { id: "mo-pasture", rkpCommand: "build_pasture", row: 1, col: 0, defaultKey: "A", menuPrefixKey: "Q", nameVi: "Đồng cỏ", nameEn: "Pasture", icon: "/assets/aoe4/buildings/pasture.png", hintVi: "Tự đẻ cừu liên tục thay cho Nông trại", age: 1 },
        { id: "mo-stable", rkpCommand: "build_stable_mongols", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Chuồng ngựa (Đời I)", nameEn: "Stable (Age I)", icon: "/assets/aoe4/buildings/stable.png", hintVi: "Mông Cổ xây Chuồng ngựa ngay Đời I ở phím F!", age: 1 },
      ],
      "archery-range": [
        { id: "mo-mangudai", rkpCommand: "produce_horsearcher", row: 0, col: 3, defaultKey: "R", nameVi: "Kỵ xạ Mông Cổ", nameEn: "Mangudai", icon: "/assets/aoe4/units/mangudai.png", hintVi: "Vừa chạy vừa bắn cực khó chịu ở phím R", age: 2 },
      ],
    },
    removedIds: {
      "build-age-1": ["house", "mill", "lumber-camp", "mining-camp", "farm", "palisade-wall", "palisade-gate"],
      "build-age-2": ["stone-wall", "stone-wall-tower", "stone-wall-gate"],
      "build-age-3": ["keep"],
    },
  },
  {
    code: "by",
    nameVi: "Đông La Mã",
    nameEn: "Byzantines",
    flag: "/assets/aoe4/civs/by.png",
    accentColor: "#a855f7",
    hotkeyTipVi: "Nhớ cụm phím Đời I độc đáo: A là Rừng ô liu, F là Bể chứa, V là Cầu máng; Đời II thêm D là Nhà lính đánh thuê!",
    overrides: {
      "build-age-1": [
        { id: "by-olive", rkpCommand: "build_olive_grove_byz", row: 1, col: 0, defaultKey: "A", menuPrefixKey: "Q", nameVi: "Rừng ô liu", nameEn: "Olive Grove", icon: "/assets/aoe4/buildings/olive-grove.png", hintVi: "Thay Nông trại ở phím A — vừa sinh Thực vừa sinh Dầu ô liu!", age: 1 },
        { id: "by-cistern", rkpCommand: "build_cistern_byz", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Bể chứa", nameEn: "Cistern", icon: "/assets/aoe4/buildings/cistern.png", hintVi: "Tăng tốc độ làm việc, nghiên cứu & sản xuất quân quanh vùng", age: 1 },
        { id: "by-aqueduct", rkpCommand: "build_aqueduct_byz", row: 2, col: 3, defaultKey: "V", menuPrefixKey: "Q", nameVi: "Cầu máng", nameEn: "Aqueduct", icon: "/assets/aoe4/buildings/aqueduct.png", hintVi: "Nối các Bể chứa để nâng cấp mức nước (Water Level)", age: 1 },
      ],
      "build-age-2": [
        { id: "by-merc", rkpCommand: "build_mercenary_house_byz", row: 1, col: 2, defaultKey: "D", menuPrefixKey: "W", nameVi: "Nhà lính đánh thuê", nameEn: "Mercenary House", icon: "/assets/aoe4/buildings/mercenary-house.png", hintVi: "Thuê lính ngoại quốc bằng Dầu ô liu ở phím D Đời II", age: 2 },
      ],
      barracks: [
        { id: "by-limitanei", rkpCommand: "train_spearman", row: 0, col: 0, defaultKey: "Q", nameVi: "Quân biên phòng", nameEn: "Limitanei", icon: "/assets/aoe4/units/limitanei.png", hintVi: "Lính giáo có tường khiên giảm sát thương tầm xa ở phím Q", age: 1 },
        { id: "by-varangian", rkpCommand: "train_manatarms", row: 0, col: 1, defaultKey: "W", nameVi: "Vệ binh Varangian", nameEn: "Varangian Guard", icon: "/assets/aoe4/units/varangian-guard.png", hintVi: "Bộ binh hạng nặng có kỹ năng Berserking ở phím W", age: 3 },
      ],
      stable: [
        { id: "by-cataphract", rkpCommand: "produce_cataphract_byz", row: 0, col: 1, defaultKey: "W", nameVi: "Thiết kỵ Cataphract", nameEn: "Cataphract", icon: "/assets/aoe4/units/cataphract.png", hintVi: "Siêu kỵ binh giẫm đạp đội hình ở phím W", age: 3 },
      ],
    },
    removedIds: { "build-age-1": ["farm"], barracks: ["bar-spearman", "bar-maa"], stable: ["st-knight"] },
  },
  {
    code: "ch",
    nameVi: "Trung Quốc",
    nameEn: "Chinese",
    flag: "/assets/aoe4/civs/ch.png",
    accentColor: "#f43f5e",
    hotkeyTipVi: "Đời I thêm F là Làng (nhà ở 40 dân), Đời II thêm D là Kho lương, TC có phím E xin Quan viên (Imperial Official)!",
    overrides: {
      "build-age-1": [
        { id: "ch-village", rkpCommand: "build_village", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Làng", nameEn: "Village", icon: "/assets/aoe4/buildings/village.png", hintVi: "Cung cấp +40 dân số và trú ẩn 8 dân (Triều đại Tống)", age: 1 },
      ],
      "build-age-2": [
        { id: "ch-granary", rkpCommand: "build_granary", row: 1, col: 2, defaultKey: "D", menuPrefixKey: "W", nameVi: "Kho lương", nameEn: "Granary", icon: "/assets/aoe4/buildings/granary.png", hintVi: "Buff năng suất Nông trại xung quanh (Triều đại Nguyên)", age: 2 },
      ],
      "build-age-3": [
        { id: "ch-pagoda", rkpCommand: "build_pagoda", row: 1, col: 1, defaultKey: "S", menuPrefixKey: "E", nameVi: "Chùa", nameEn: "Pagoda", icon: "/assets/aoe4/buildings/pagoda.png", hintVi: "Chứa Thánh tích tạo đủ 4 loại tài nguyên (Triều đại Minh)", age: 3 },
      ],
      "town-center": [
        { id: "ch-io", rkpCommand: "train_official", row: 0, col: 2, defaultKey: "E", nameVi: "Quan viên", nameEn: "Imperial Official", icon: "/assets/aoe4/units/imperial-official.png", hintVi: "Thu thuế & giám sát tăng +150% tốc độ sản xuất nhà quân!", age: 1 },
      ],
      "archery-range": [
        { id: "ch-zhugenu", rkpCommand: "produce_repeater_crossbowman_chi", row: 0, col: 3, defaultKey: "R", nameVi: "Liên nỏ binh", nameEn: "Zhuge Nu", icon: "/assets/aoe4/units/zhuge-nu.png", hintVi: "Bắn 3 phát liên thanh cực mạnh Đời II ở phím R", age: 2 },
        { id: "ch-grenadier", rkpCommand: "produce_grenadier_chi", row: 0, col: 4, defaultKey: "T", nameVi: "Lính ném lựu", nameEn: "Grenadier", icon: "/assets/aoe4/units/grenadier.png", hintVi: "Ném lựu đạn sát thương diện rộng ở phím T", age: 4 },
      ],
      stable: [
        { id: "ch-firelancer", rkpCommand: "produce_firelancer_chi", row: 0, col: 2, defaultKey: "E", nameVi: "Kỵ binh giáo lửa", nameEn: "Fire Lancer", icon: "/assets/aoe4/units/fire-lancer.png", hintVi: "Kỵ binh xung kích nổ lan & đốt công trình ở phím E", age: 3 },
      ],
    },
  },
  {
    code: "ab",
    nameVi: "Triều đại Abbasid",
    nameEn: "Abbasid Dynasty",
    flag: "/assets/aoe4/civs/ab.png",
    accentColor: "#6366f1",
    hotkeyTipVi: "Đời I phím F là Ngôi nhà Trí tuệ — dùng F4 truy cập tức thì để lên đời (chọn Cánh) mà không cần lia camera!",
    overrides: {
      "build-age-1": [
        { id: "ab-how", rkpCommand: "build_house_of_wisdom", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Ngôi nhà Trí tuệ", nameEn: "House of Wisdom", icon: "/assets/aoe4/buildings/house-of-wisdom.png", hintVi: "Trung tâm lên đời và kích hoạt Thời đại Hoàng kim", age: 1 },
      ],
      "archery-range": [
        { id: "ab-camel-archer", rkpCommand: "produce_camelarcher_abb", row: 0, col: 3, defaultKey: "R", nameVi: "Cung thủ cưỡi lạc đà", nameEn: "Camel Archer", icon: "/assets/aoe4/units/camel-archer.png", hintVi: "Giảm sát thương kỵ binh địch ở phím R", age: 2 },
      ],
      stable: [
        { id: "ab-camel-rider", rkpCommand: "produce_camelrider_abb", row: 0, col: 2, defaultKey: "E", nameVi: "Kỵ sĩ lạc đà", nameEn: "Camel Rider", icon: "/assets/aoe4/units/camel-rider.png", hintVi: "Khắc tinh số 1 của Kỵ binh hạng nặng ở phím E", age: 3 },
      ],
    },
  },
  {
    code: "ot",
    nameVi: "Ottoman",
    nameEn: "Ottomans",
    flag: "/assets/aoe4/civs/ot.png",
    accentColor: "#14b8a6",
    hotkeyTipVi: "Đời I phím F là Trường quân sự (tự đẻ quân miễn phí!) — bấm F1 vẫn gộp chung điểm tập kết cho toàn bộ Trường quân sự.",
    overrides: {
      "build-age-1": [
        { id: "ot-ms", rkpCommand: "build_military_school_ott", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Trường quân sự", nameEn: "Military School", icon: "/assets/aoe4/buildings/military-school.png", hintVi: "Tự động huấn luyện quân miễn phí liên tục!", age: 1 },
      ],
      "archery-range": [
        { id: "ot-janissary", rkpCommand: "produce_handcannoneer", row: 0, col: 2, defaultKey: "E", nameVi: "Janissary", nameEn: "Janissary", icon: "/assets/aoe4/units/janissary.png", hintVi: "Lính súng chống kỵ binh cực mạnh ngay Đời III ở phím E", age: 3 },
      ],
      stable: [
        { id: "ot-sipahi", rkpCommand: "produce_horseman", row: 0, col: 0, defaultKey: "Q", nameVi: "Sipahi", nameEn: "Sipahi", icon: "/assets/aoe4/units/sipahi.png", hintVi: "Kỵ binh đa năng thay thế Kỵ sĩ ở phím Q", age: 2 },
        { id: "ot-mehter", rkpCommand: "produce_mehter", row: 0, col: 3, defaultKey: "R", nameVi: "Mehter", nameEn: "Mehter", icon: "/assets/aoe4/units/mehter.png", hintVi: "Trống trận buff tốc đánh / giáp cho toàn quân ở phím R", age: 2 },
      ],
    },
    removedIds: { "archery-range": ["ar-hc"], stable: ["st-horseman"] },
  },
  {
    code: "ma",
    nameVi: "Mali",
    nameEn: "Malians",
    flag: "/assets/aoe4/civs/ma.png",
    accentColor: "#f59e0b",
    hotkeyTipVi: "Đời I phím F đặt Hầm mỏ lên bãi vàng (bao quanh bằng Nhà ở phím Q), Đời II phím D xây Nông trại gia súc!",
    overrides: {
      "build-age-1": [
        { id: "ma-pitmine", rkpCommand: "build_pit_mine_mal", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Hầm mỏ", nameEn: "Pit Mine", icon: "/assets/aoe4/buildings/pit-mine.png", hintVi: "Tự sinh Vàng thụ động trên mỏ vàng không tốn dân!", age: 1 },
      ],
      "build-age-2": [
        { id: "ma-ranch", rkpCommand: "build_ranch_mal", row: 1, col: 2, defaultKey: "D", menuPrefixKey: "W", nameVi: "Nông trại gia súc", nameEn: "Cattle Ranch", icon: "/assets/aoe4/buildings/cattle-ranch.png", hintVi: "Nuôi bò tạo Thực thụ động ở phím D Đời II", age: 2 },
      ],
      barracks: [
        { id: "ma-musofadi", rkpCommand: "train_musofadi_warrior", row: 0, col: 1, defaultKey: "W", nameVi: "Chiến binh Musofadi", nameEn: "Musofadi Warrior", icon: "/assets/aoe4/units/musofadi-warrior.png", hintVi: "Tàng hình & xuyên giáp hạng nặng ở phím W", age: 2 },
      ],
      "archery-range": [
        { id: "ma-javelin", rkpCommand: "produce_javelin_thrower", row: 0, col: 1, defaultKey: "W", nameVi: "Lính ném lao", nameEn: "Javelin Thrower", icon: "/assets/aoe4/units/javelin-thrower.png", hintVi: "Khắc tinh số 1 của Cung thủ & Nỏ binh địch ở phím W", age: 2 },
      ],
      stable: [
        { id: "ma-sofa", rkpCommand: "produce_knight", row: 0, col: 1, defaultKey: "W", nameVi: "Sofa", nameEn: "Sofa", icon: "/assets/aoe4/units/sofa.png", hintVi: "Kỵ binh giáp nhẹ giá rẻ tốc độ cao ở phím W", age: 2 },
      ],
    },
    removedIds: { barracks: ["bar-maa"], "archery-range": ["ar-xbow"], stable: ["st-knight"] },
  },
  {
    code: "ja",
    nameVi: "Nhật Bản",
    nameEn: "Japanese",
    flag: "/assets/aoe4/civs/ja.png",
    accentColor: "#ec4899",
    hotkeyTipVi: "Đời I W là Trang trại (kiêm Nhà ở + Nhà xay lương!), Đời II Q là Rèn (kiêm Trại khai thác + Lò rèn!), Đời IV A là Lâu đài!",
    overrides: {
      "build-age-1": [
        { id: "ja-farmhouse", rkpCommand: "build_mill", row: 0, col: 1, defaultKey: "W", menuPrefixKey: "Q", nameVi: "Trang trại", nameEn: "Farmhouse", icon: "/assets/aoe4/buildings/farmhouse.png", hintVi: "Vừa là Nhà ở (+10 dân) vừa là Nhà xay lương ở phím W!", age: 1 },
      ],
      "build-age-2": [
        { id: "ja-forge", rkpCommand: "build_blacksmith", row: 0, col: 0, defaultKey: "Q", menuPrefixKey: "W", nameVi: "Rèn", nameEn: "Forge", icon: "/assets/aoe4/buildings/forge.png", hintVi: "Kết hợp Lò rèn và Trại khai thác ở phím Q!", age: 2 },
      ],
      "build-age-4": [
        { id: "ja-castle", rkpCommand: "build_keep_jpn", row: 1, col: 0, defaultKey: "A", menuPrefixKey: "R", nameVi: "Lâu đài", nameEn: "Castle", icon: "/assets/aoe4/buildings/castle.png", hintVi: "Pháo đài đặc trưng của Nhật Bản ở phím A Đời IV", age: 4 },
      ],
      barracks: [
        { id: "ja-samurai", rkpCommand: "train_manatarms", row: 0, col: 1, defaultKey: "W", nameVi: "Samurai", nameEn: "Samurai", icon: "/assets/aoe4/units/samurai.png", hintVi: "Có giáp chặn đòn đánh đầu tiên (Deflective Armor) ở phím W", age: 1 },
        { id: "ja-onna", rkpCommand: "train_onna_bugeisha", row: 0, col: 2, defaultKey: "E", nameVi: "Nữ samurai", nameEn: "Onna-Bugeisha", icon: "/assets/aoe4/units/onna-bugeisha.png", hintVi: "Bộ binh giáo tốc độ cao đánh tầm gần xa hơn ở phím E", age: 2 },
      ],
      "archery-range": [
        { id: "ja-yumi", rkpCommand: "produce_archer", row: 0, col: 0, defaultKey: "Q", nameVi: "Cung bộ binh", nameEn: "Yumi Ashigaru", icon: "/assets/aoe4/units/yumi-ashigaru.png", hintVi: "Cung thủ tốc chạy cao giá rẻ ở phím Q", age: 2 },
      ],
      stable: [
        { id: "ja-msamurai", rkpCommand: "produce_knight", row: 0, col: 1, defaultKey: "W", nameVi: "Samurai cưỡi thú", nameEn: "Mounted Samurai", icon: "/assets/aoe4/units/mounted-samurai.png", hintVi: "Kỵ binh nặng có giáp chặn đòn đầu tiên ở phím W", age: 3 },
      ],
    },
    removedIds: { "build-age-1": ["house", "mill"], "build-age-2": ["blacksmith"], barracks: ["bar-maa"], "archery-range": ["ar-archer"], stable: ["st-knight"] },
  },
  {
    code: "ay",
    nameVi: "Người Ayyub",
    nameEn: "Ayyubids",
    flag: "/assets/aoe4/civs/ay.png",
    accentColor: "#f97316",
    hotkeyTipVi: "Giống Triều đại Abbasid với Ngôi nhà Trí tuệ ở phím F Đời I, thêm Lính đột kích sa mạc ở phím R Trường bắn/Chuồng ngựa!",
    overrides: {
      "build-age-1": [
        { id: "ay-how", rkpCommand: "build_house_of_wisdom", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Ngôi nhà Trí tuệ", nameEn: "House of Wisdom", icon: "/assets/aoe4/buildings/house-of-wisdom.png", hintVi: "Lên đời linh hoạt theo nhiều nhánh chiến thuật", age: 1 },
      ],
      "archery-range": [
        { id: "ay-desert", rkpCommand: "produce_desert_raider_abb_ha_01", row: 0, col: 3, defaultKey: "R", nameVi: "Lính đột kích sa mạc", nameEn: "Desert Raider", icon: "/assets/aoe4/units/desert-raider.png", hintVi: "Lạc đà đa năng chuyển đổi bắn cung / chém cận chiến ở phím R", age: 2 },
      ],
    },
  },
  {
    code: "zx",
    nameVi: "Di sản của Chu Hi",
    nameEn: "Zhu Xi's Legacy",
    flag: "/assets/aoe4/civs/zx.png",
    accentColor: "#0ea5e9",
    hotkeyTipVi: "Có sẵn Quan viên từ Đời I tại Nhà chính (phím E) và Liên nỏ binh cực sớm từ Trường bắn (phím R).",
    overrides: {
      "build-age-1": [
        { id: "zx-village", rkpCommand: "build_village", row: 1, col: 3, defaultKey: "F", menuPrefixKey: "Q", nameVi: "Làng", nameEn: "Village", icon: "/assets/aoe4/buildings/village.png", hintVi: "+40 dân số và phòng thủ tốt", age: 1 },
      ],
      "town-center": [
        { id: "zx-io", rkpCommand: "train_official", row: 0, col: 2, defaultKey: "E", nameVi: "Quan viên", nameEn: "Imperial Official", icon: "/assets/aoe4/units/imperial-official.png", hintVi: "Giám sát tăng tốc tài nguyên & ra quân sớm", age: 1 },
      ],
      "archery-range": [
        { id: "zx-zhugenu", rkpCommand: "produce_repeater_crossbowman_chi", row: 0, col: 3, defaultKey: "R", nameVi: "Liên nỏ binh", nameEn: "Zhuge Nu", icon: "/assets/aoe4/units/zhuge-nu.png", hintVi: "Bắn 3 phát liên thanh mạnh Đời II ở phím R", age: 2 },
      ],
    },
  },
  {
    code: "od",
    nameVi: "Hội long binh",
    nameEn: "Order of the Dragon",
    flag: "/assets/aoe4/civs/od.png",
    accentColor: "#b45309",
    hotkeyTipVi: "Dân làng & lính Mạ vàng (Gilded) đắt gấp đôi nhưng khỏe vượt trội — giữ phím 5 → Q đều và bảo vệ từng đơn vị bằng nhóm 1–4!",
    overrides: {
      barracks: [
        { id: "od-gspear", rkpCommand: "train_spearman", row: 0, col: 0, defaultKey: "Q", nameVi: "Lính giáo Mạ vàng", nameEn: "Gilded Spearman", icon: "/assets/aoe4/units/gilded-spearman.png", hintVi: "Lính giáo tinh nhuệ 2 dân số ở phím Q", age: 1 },
      ],
    },
    removedIds: { barracks: ["bar-spearman"] },
  },
  {
    code: "hl",
    nameVi: "Vương tộc Lancaster",
    nameEn: "House of Lancaster",
    flag: "/assets/aoe4/civs/hl.png",
    accentColor: "#e11d48",
    hotkeyTipVi: "Đời II thêm phím D xây Thái ấp (Manor) tạo thu nhập thụ động và phòng thủ cực chắc.",
    overrides: {
      "build-age-2": [
        { id: "hl-manor", rkpCommand: "build_manor_lan", row: 1, col: 2, defaultKey: "D", menuPrefixKey: "W", nameVi: "Thái ấp", nameEn: "Manor", icon: "/assets/aoe4/buildings/manor.png", hintVi: "Công trình kinh tế & phòng thủ đặc trưng Vương tộc Lancaster ở phím D", age: 2 },
      ],
    },
  },
  {
    code: "kt",
    nameVi: "Hiệp sĩ Đền thánh",
    nameEn: "Knights Templar",
    flag: "/assets/aoe4/civs/kt.png",
    accentColor: "#991b1b",
    hotkeyTipVi: "Đời II thêm phím D xây Pháo đài (Fortress) sớm để kiểm soát đường hành hương & bảo vệ bản đồ.",
    overrides: {
      "build-age-2": [
        { id: "kt-fortress", rkpCommand: "build_fortress_tem", row: 1, col: 2, defaultKey: "D", menuPrefixKey: "W", nameVi: "Pháo đài", nameEn: "Fortress", icon: "/assets/aoe4/buildings/fortress.png", hintVi: "Pháo đài sớm ngay Đời II ở phím D của Hiệp sĩ Đền thánh", age: 2 },
      ],
    },
  },
];

/**
 * Resolves the active 3x5 Grid slots for a chosen civilization + context.
 */
export function resolveGridForCiv(
  civCode: string,
  context: GridContextType
): GridSlotItem[] {
  const base = STANDARD_GRIDS[context] ?? [];
  const civ = CIVILIZATIONS.find((c) => c.code === civCode);
  if (!civ) return base;

  const removed = new Set(civ.removedIds?.[context] ?? []);
  const overrides = civ.overrides?.[context] ?? [];

  // Replace slots occupying the same (row, col) if overridden
  const occupied = new Set(overrides.map((o) => `${o.row}:${o.col}`));
  const filteredBase = base.filter(
    (item) => !removed.has(item.id) && !occupied.has(`${item.row}:${item.col}`)
  );

  return [...filteredBase, ...overrides].sort((a, b) =>
    a.row !== b.row ? a.row - b.row : a.col - b.col
  );
}
