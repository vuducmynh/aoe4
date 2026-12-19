import {
  createComboFromSpec,
  resolveCommandCombos,
  type ParsedRkpProfile,
} from "@/domains/rkp";
import type { ComboLessonSpec, ResolvedComboLesson } from "./types";

export const VALDEMAR_COMBO_LESSONS: ComboLessonSpec[] = [
  {
    id: "macro-no-look-villager",
    titleVi: "Xin dân không giật camera",
    subtitleVi: "Vòng lặp kinh tế nền tảng nhất của toàn game AOE4",
    difficulty: "basic",
    category: "macro",
    timestampRef: "02:50 – 10:07",
    scenarioVi:
      "Bạn đang quan sát mặt trận hoặc điều Lính do thám gom cừu. Nhờ để Nhà chính ở 'Chỉ chọn', hãy chọn toàn bộ TC và xếp hàng xin Dân làng mà KHÔNG kéo màn hình về nhà.",
    proTipVi:
      "Kết hợp cài đặt 'Chỉ chọn' để bấm 5 → Q xin dân liên tục (mỗi ~20s) mà không giật camera về nhà; liếc góc trái Hàng đợi chung để tránh quên xin dân.",
    heroIcon: "/assets/aoe4/buildings/town-center.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "select_all_town_centers",
        fallbackCombo: "5",
        labelVi: "Chọn tất cả các Nhà chính",
        actionContextVi: "Chọn toàn bộ TC mà giữ nguyên góc máy tại mặt trận",
        icon: "/assets/aoe4/buildings/town-center.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        commandId: "train_villager",
        fallbackCombo: "Q",
        labelVi: "Huấn luyện Dân làng",
        actionContextVi: "Xếp hàng xin Dân làng ngay lập tức từ toàn bộ TC",
        icon: "/assets/aoe4/units/villager.png",
      },
    ],
  },
  {
    id: "micro-macro-snapback",
    titleVi: "Điều quân + Xin dân + Bật lại mặt trận",
    subtitleVi: "Vừa micro giao tranh vừa giữ kinh tế chạy đều",
    difficulty: "basic",
    category: "micro",
    timestampRef: "02:56 – 13:16",
    scenarioVi:
      "Đang điều khiển nhóm quân chủ lực (Nhóm 1), bạn tranh thủ xin thêm Dân làng rồi giật camera bám sát lại ngay đội hình nhóm 1.",
    proTipVi:
      "Đang micro nhóm 1 vẫn bấm 5 → Q xin dân không giật góc máy, rồi bấm đúp 1 để bám sát lại đội hình mà không cần chạm minimap.",
    heroIcon: "/assets/aoe4/units/man-at-arms.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_infantry",
        fallbackCombo: "1",
        labelVi: "Chọn nhóm quân chủ lực (Nhóm 1)",
        actionContextVi: "Ra lệnh di chuyển / tấn công cho nhóm quân 1",
        icon: "/assets/aoe4/units/spearman.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "select_all_town_centers",
        fallbackCombo: "5",
        labelVi: "Chọn tất cả các Nhà chính",
        actionContextVi: "Chuyển chọn sang toàn bộ TC (camera giữ nguyên)",
        icon: "/assets/aoe4/buildings/town-center.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "train_villager",
        fallbackCombo: "Q",
        labelVi: "Xin Dân làng",
        actionContextVi: "Bổ sung dân vào hàng đợi",
        icon: "/assets/aoe4/units/villager.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "hkgroup_focus1",
        fallbackCombo: "1",
        doubleTap: true,
        labelVi: "Tập trung vào nhóm điều khiển 1",
        actionContextVi: "Bấm đúp 1 để bám chặt góc máy theo nhóm quân chủ lực",
        icon: "/assets/aoe4/units/man-at-arms.png",
      },
    ],
  },
  {
    id: "early-unit-cycling",
    titleVi: "Đảo góc máy đầu trận (Unit Cycling)",
    subtitleVi: "Kỹ thuật đảo qua lại giữa Lính do thám, Nhà chính và Dân nhàn rỗi",
    difficulty: "intermediate",
    category: "micro",
    timestampRef: "12:44 – 13:44",
    scenarioVi:
      "Phút 0–5 đầu trận: đảo góc máy ra Lính do thám (nhóm 3) dò cừu, giật về Nhà chính Thủ đô, xin dân, rồi nhảy thẳng tới con dân nhàn rỗi vừa xây xong nhà.",
    proTipVi:
      "Bấm đúp 3 ↔ 5 để đảo liên tục giữa Trinh sát và Nhà chính không cần dò minimap — mới tập hơi chóng mặt nhưng cắt tối đa thời gian di chuyển.",
    heroIcon: "/assets/aoe4/units/scout.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "hkgroup_focus3",
        fallbackCombo: "3",
        doubleTap: true,
        labelVi: "Nhảy camera ra Lính do thám (Nhóm 3)",
        actionContextVi: "Bấm đúp 3 để nhảy thẳng tới Lính do thám dẫn cừu",
        icon: "/assets/aoe4/units/scout.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "select_focus_capital",
        fallbackCombo: "5",
        doubleTap: true,
        labelVi: "Tập trung vào Nhà chính ở Kinh đô",
        actionContextVi: "Bấm đúp 5 giật camera về kiểm tra cừu & bãi gỗ quanh nhà",
        icon: "/assets/aoe4/buildings/capital-town-center.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "train_villager",
        fallbackCombo: "Q",
        labelVi: "Xin Dân làng",
        actionContextVi: "Xếp hàng dân tiếp theo ngay khi về nhà",
        icon: "/assets/aoe4/units/villager.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "pick_next_idle_worker",
        fallbackCombo: "Grave",
        labelVi: "Nhảy tới Dân làng nhàn rỗi",
        actionContextVi: "Camera tự định tâm thẳng tới dân đang đứng chơi để giao việc",
        icon: "/assets/aoe4/units/villager.png",
      },
    ],
  },
  {
    id: "pull-food-build-outpost",
    titleVi: "Kéo dân thực xây Tiền đồn tiền phương",
    subtitleVi: "Ví dụ kinh điển của Valdemar khi chơi quân Anh đẩy Trường cung binh",
    difficulty: "intermediate",
    category: "macro",
    timestampRef: "08:24 – 08:49",
    scenarioVi:
      "Đang đẩy Trường cung binh sát nhà địch và cần dựng gấp 1 Tiền đồn (Outpost) lấy buff tốc bắn — gọi ngay 1 dân làm thực lên xây mà KHÔNG quay camera về nhà!",
    proTipVi:
      "Ví dụ thực chiến của Valdemar (quân Anh đẩy Cung dài): bấm Ctrl+F gọi 1 dân thực lên xây Tiền đồn (Q → Z) mà không cần lia camera về nhà.",
    heroIcon: "/assets/aoe4/buildings/outpost.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_next_food_gatherer",
        fallbackCombo: "Control+F",
        labelVi: "Gọi 1 dân thu thập Lương thực",
        actionContextVi: "Chọn 1 dân đang làm thực mà vẫn giữ camera tại mặt trận",
        icon: "/assets/aoe4/resources/food.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        fallbackCombo: "Q",
        labelVi: "Mở bảng xây Thời tăm tối (I)",
        actionContextVi: "Mở lưới công trình Đời I của Dân làng",
        icon: "/assets/aoe4/abilities/age-1.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "build_outpost",
        fallbackCombo: "Z",
        labelVi: "Đặt Tiền đồn (Outpost)",
        actionContextVi: "Chọn Tiền đồn và đặt ngay tại tiền tuyến rồi chuột trái!",
        icon: "/assets/aoe4/buildings/outpost.png",
      },
    ],
  },
  {
    id: "pull-wood-build-house",
    titleVi: "Kéo dân gỗ dựng nhanh Nhà ở (Chống kẹt dân)",
    subtitleVi: "Gọi dân gỗ dựng Nhà ở tức thì chỉ trong 3 phím",
    difficulty: "basic",
    category: "macro",
    timestampRef: "08:24 – 08:44",
    scenarioVi:
      "Phát hiện sắp đầy giới hạn dân số (pop-capped) trong lúc đang bận điều quân: rút nhanh 1 dân chặt gỗ dựng ngay Nhà ở.",
    proTipVi:
      "Gọi nhanh 1 dân gỗ (Ctrl+W) dựng Nhà ở (Q → Q) chống kẹt dân số mà không cần lia camera về nhà (bật Toàn màn hình để Ctrl+W không đóng tab).",
    heroIcon: "/assets/aoe4/buildings/house.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_next_wood_gatherer",
        fallbackCombo: "Control+W",
        labelVi: "Gọi 1 dân thu thập Gỗ",
        actionContextVi: "Chọn 1 dân chặt gỗ mà không cần lia camera tìm",
        icon: "/assets/aoe4/resources/wood.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        fallbackCombo: "Q",
        labelVi: "Mở bảng xây Thời tăm tối (I)",
        actionContextVi: "Mở lưới xây dựng Đời I",
        icon: "/assets/aoe4/abilities/age-1.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "build_house",
        fallbackCombo: "Q",
        labelVi: "Đặt Nhà ở (House)",
        actionContextVi: "Dựng ngay Nhà ở (+10 dân số) để không đứt mạch sản xuất",
        icon: "/assets/aoe4/buildings/house.png",
      },
    ],
  },
  {
    id: "pull-gold-expand-mining",
    titleVi: "Kéo dân vàng mở Trại khai thác mỏ mới",
    subtitleVi: "Phản xạ mở rộng bãi vàng kế tiếp cực nhanh",
    difficulty: "basic",
    category: "macro",
    timestampRef: "08:24 – 08:44",
    scenarioVi:
      "Bãi vàng cũ sắp cạn: kéo nhanh 1 dân vàng đặt Trại khai thác ở bãi vàng mới gần tiền tuyến.",
    proTipVi:
      "Mẹo giữ Ctrl + chữ cái đầu: F (Thực), W (Gỗ), G (Vàng), S (Đá) — gọi ngay 1 dân đào vàng mở mỏ mới mà không cần quay camera về nhà.",
    heroIcon: "/assets/aoe4/buildings/mining-camp.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_next_gold_gatherer",
        fallbackCombo: "Control+G",
        labelVi: "Gọi 1 dân thu thập Vàng",
        actionContextVi: "Chọn nhanh 1 dân đào vàng mà không cần quay camera",
        icon: "/assets/aoe4/resources/gold.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        fallbackCombo: "Q",
        labelVi: "Mở bảng xây Thời tăm tối (I)",
        actionContextVi: "Mở lưới công trình Đời I",
        icon: "/assets/aoe4/abilities/age-1.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "build_mining_camp",
        fallbackCombo: "R",
        labelVi: "Đặt Trại khai thác (Mining Camp)",
        actionContextVi: "Đặt Trại khai thác mới ở phím R",
        icon: "/assets/aoe4/buildings/mining-camp.png",
      },
    ],
  },
  {
    id: "multi-building-army-rally",
    titleVi: "Xả quân đa chủng & Gộp điểm tập kết (F1)",
    subtitleVi: "Vòng lặp macro quân sự chuẩn pro: 6 → 7 → 8 → F1",
    difficulty: "intermediate",
    category: "macro",
    timestampRef: "08:49 – 12:06",
    scenarioVi:
      "Giữa giao tranh Đời III: lần lượt xả Lính giáo từ tất cả Nhà lính (6), Cung thủ từ Trường bắn (7), Kỵ sĩ từ Chuồng ngựa (8), rồi chọn tất cả nhà quân (F1) cắm chung điểm tập kết ra tiền tuyến.",
    proTipVi:
      "Xả quân trực tiếp từ 6–7–8 không giật camera, rồi bấm F1 + chuột phải đặt chung một điểm tập kết (rally point) cho mọi nhà quân.",
    heroIcon: "/assets/aoe4/buildings/barracks.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_barracks",
        fallbackCombo: "6",
        labelVi: "Chọn tất cả các Nhà lính",
        actionContextVi: "Truy cập mọi Nhà lính không giật camera",
        icon: "/assets/aoe4/buildings/barracks.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        commandId: "train_spearman",
        fallbackCombo: "Q",
        labelVi: "Xin Lính giáo",
        actionContextVi: "Xếp hàng Lính giáo đều ở mọi Nhà lính",
        icon: "/assets/aoe4/units/spearman.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_all_archery_range",
        fallbackCombo: "7",
        labelVi: "Chọn tất cả các Trường bắn",
        actionContextVi: "Chuyển sang toàn bộ Trường bắn",
        icon: "/assets/aoe4/buildings/archery-range.png",
      },
      {
        id: "s4",
        kind: "grid-key",
        commandId: "produce_archer",
        fallbackCombo: "Q",
        labelVi: "Xin Cung thủ",
        actionContextVi: "Xếp hàng Cung thủ đều ở mọi Trường bắn",
        icon: "/assets/aoe4/units/archer.png",
      },
      {
        id: "s5",
        kind: "rkp-command",
        commandId: "pick_all_stables",
        fallbackCombo: "8",
        labelVi: "Chọn tất cả các Chuồng ngựa",
        actionContextVi: "Chuyển sang toàn bộ Chuồng ngựa",
        icon: "/assets/aoe4/buildings/stable.png",
      },
      {
        id: "s6",
        kind: "grid-key",
        commandId: "produce_horseman",
        fallbackCombo: "Q",
        labelVi: "Xin Kỵ sĩ",
        actionContextVi: "Xếp hàng Kỵ sĩ đều ở mọi Chuồng ngựa",
        icon: "/assets/aoe4/units/horseman.png",
      },
      {
        id: "s7",
        kind: "rkp-command",
        commandId: "pick_all_military_buildings",
        fallbackCombo: "F1",
        labelVi: "Chọn tất cả công trình sản xuất quân sự",
        actionContextVi: "Cắm chung 1 điểm tập kết (Rally Point) cho mọi nhà quân",
      },
    ],
  },
  {
    id: "eco-upgrades-tab-cycle",
    titleVi: "Duyệt nâng cấp Kinh tế bằng F2 + Tab",
    subtitleVi: "Bấm nâng cấp Nhà xay lương & Trại đốn gỗ không cần nhìn về nhà",
    difficulty: "intermediate",
    category: "macro",
    timestampRef: "09:01 – 09:07",
    scenarioVi:
      "Vừa lên Thời phong kiến (II): dùng F2 chọn toàn bộ công trình kinh tế, bấm nâng cấp Xe đẩy tay tại Nhà xay lương, rồi bấm Tab sang Trại đốn gỗ nâng cấp chặt gỗ mà không cần quay về nhà.",
    proTipVi:
      "F2 chọn toàn bộ công trình kinh tế rồi bấm Tab chuyển từng loại nhà — bấm sạch nâng cấp mà không cần đi tìm từng nhà trên bản đồ.",
    heroIcon: "/assets/aoe4/technologies/wheelbarrow.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_economy_buildings",
        fallbackCombo: "F2",
        labelVi: "Chọn tất cả các công trình kinh tế",
        actionContextVi: "Gom Nhà xay lương, Trại đốn gỗ, Trại khai thác vào 1 khung chọn",
        icon: "/assets/aoe4/buildings/mill.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        commandId: "tech_wheelbarrow",
        fallbackCombo: "W",
        labelVi: "Nâng cấp Xe đẩy tay (W)",
        actionContextVi: "Nghiên cứu Xe đẩy tay tại Nhà xay lương (Q là Nghề làm vườn, W là Xe đẩy tay)",
        icon: "/assets/aoe4/technologies/wheelbarrow.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "subselect_next",
        fallbackCombo: "Tab",
        labelVi: "Chuyển sang loại công trình kế tiếp (Tab)",
        actionContextVi: "Nhảy sang tab Trại đốn gỗ",
        icon: "/assets/aoe4/buildings/lumber-camp.png",
      },
      {
        id: "s4",
        kind: "grid-key",
        commandId: "tech_wood_gather_technology",
        fallbackCombo: "W",
        labelVi: "Nâng cấp Rìu rộng bản hai lưỡi (W)",
        actionContextVi: "Nghiên cứu tăng tốc độ chặt gỗ tại Trại đốn gỗ (Q là Lâm nghiệp, W là Rìu rộng bản hai lưỡi)",
        icon: "/assets/aoe4/technologies/double-broadax.png",
      },
    ],
  },
  {
    id: "tech-blacksmith-cycle",
    titleVi: "Nâng cấp Lò rèn & Công nghệ bằng F3",
    subtitleVi: "Lên công tầm xa & giáp tầm xa giữa trận đấu",
    difficulty: "basic",
    category: "macro",
    timestampRef: "09:01 – 09:07",
    scenarioVi:
      "Chuẩn bị mở giao tranh Cung thủ: bấm F3 gọi Lò rèn, nâng cấp ngay Mũi tên bọc thép (W) và Tấm sắt lót dưới lưới (S), sau đó Tab sang Đại học nếu đã lên Đời IV.",
    proTipVi:
      "F3 + Tab duyệt nhanh Lò rèn và Đại học không cần quay về nhà. Mẹo Lò rèn: cột Q/A là cận chiến, cột W/S là tầm xa.",
    heroIcon: "/assets/aoe4/buildings/blacksmith.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_research_buildings",
        fallbackCombo: "F3",
        labelVi: "Chọn tất cả các công trình công nghệ",
        actionContextVi: "Gọi Lò rèn / Đại học mà không rời mắt khỏi chiến trường",
        icon: "/assets/aoe4/buildings/blacksmith.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        fallbackCombo: "W",
        labelVi: "Nâng cấp Mũi tên bọc thép (+Công tầm xa)",
        actionContextVi: "Bấm W nâng cấp sát thương tầm xa",
        icon: "/assets/aoe4/technologies/steeled-arrow.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        fallbackCombo: "S",
        labelVi: "Nâng cấp Tấm sắt lót dưới lưới (+Giáp tầm xa)",
        actionContextVi: "Bấm S nâng cấp giáp chống cung & tên TC",
        icon: "/assets/aoe4/technologies/iron-undermesh.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "subselect_next",
        fallbackCombo: "Tab",
        labelVi: "Tab duyệt công trình công nghệ tiếp theo",
        actionContextVi: "Chuyển sang Đại học để kiểm tra Hóa học / Sinh vật học",
        icon: "/assets/aoe4/buildings/university.png",
      },
    ],
  },
  {
    id: "queue-cancel-ageup",
    titleVi: "Hủy hàng đợi tối ưu thời điểm lên đời (B / N)",
    subtitleVi: "Động tác lướt ngón cái B → N từ phím Space của Valdemar",
    difficulty: "basic",
    category: "macro",
    timestampRef: "05:42 – 06:08",
    scenarioVi:
      "Chỉ thiếu 50 Lương thực để bấm lên Thời lâu đài (III): chọn TC hủy bớt 1 dân đang xếp hàng bằng phím B, rồi chọn Nhà lính hủy sạch hàng đợi lính bằng phím N để gom tài nguyên!",
    proTipVi:
      "Ngón cái đặt trên Space: chạm B hủy 1 mục cuối (lấy lại thực tối ưu lên đời), lướt sang N hủy toàn bộ hàng đợi của các nhà đang chọn.",
    heroIcon: "/assets/aoe4/buildings/town-center.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "select_all_town_centers",
        fallbackCombo: "5",
        labelVi: "Chọn tất cả các Nhà chính",
        actionContextVi: "Mở hàng đợi đang xếp dân tại TC",
        icon: "/assets/aoe4/buildings/town-center.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "cancel_last_production_item",
        fallbackCombo: "B",
        labelVi: "Hủy mục cuối cùng trong hàng đợi (B)",
        actionContextVi: "Rút lại 50 Lương thực từ 1 dân đang chờ",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_all_barracks",
        fallbackCombo: "6",
        labelVi: "Chọn tất cả các Nhà lính",
        actionContextVi: "Chuyển sang Nhà lính đang xếp hàng dư",
        icon: "/assets/aoe4/buildings/barracks.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "cancel_all_production_items",
        fallbackCombo: "N",
        labelVi: "Hủy tất cả hàng đợi sản xuất (N)",
        actionContextVi: "Thu hồi toàn bộ tài nguyên từ hàng đợi Nhà lính",
      },
    ],
  },
  {
    id: "proxy-base-override",
    titleVi: "Ghi đè & Gỡ ghi đè căn cứ tiền phương (Proxy Base)",
    subtitleVi: "Mẹo cực dị và hiệu quả nhất trong video Valdemar!",
    difficulty: "pro",
    category: "proxy-override",
    timestampRef: "12:06 – 12:30",
    scenarioVi:
      "Bạn dựng 4 Nhà lính sát nhà địch và KHÔNG muốn đẻ quân từ nhà ở hậu phương: gán Ctrl+6 ghi đè phím 6, xả quân ở tiền phương, rồi khi xong trận click đất trống + Ctrl+6 để trả phím 6 về chọn TẤT CẢ Nhà lính!",
    proTipVi:
      "Gán Ctrl+6 cho Nhà lính tiền phương để ghi đè phím 6; khi cần xả lại toàn bộ Nhà lính, click đất trống + Ctrl+6 để gỡ ghi đè (cần tắt Chọn cố định).",
    heroIcon: "/assets/aoe4/buildings/barracks.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "hkgroup_set6",
        fallbackCombo: "Control+6",
        labelVi: "Ghi đè nhóm 6 bằng Nhà lính tiền phương",
        actionContextVi: "Quét chọn các Nhà lính Proxy rồi bấm Ctrl+6 để ghi đè phím 6",
        icon: "/assets/aoe4/buildings/barracks.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "pick_all_barracks",
        fallbackCombo: "6",
        labelVi: "Bấm phím 6 (Giờ chỉ chọn Nhà lính Proxy!)",
        actionContextVi: "Chỉ các Nhà lính tiền phương được chọn nhờ nhóm 6 đang ghi đè",
        icon: "/assets/aoe4/buildings/barracks.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "train_spearman",
        fallbackCombo: "Q",
        labelVi: "Xả quân ngay sát mặt trận",
        actionContextVi: "Lính đẻ ra trực tiếp từ căn cứ tiền phương",
        icon: "/assets/aoe4/units/spearman.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "hkgroup_set6",
        fallbackCombo: "Control+6",
        labelVi: "Gỡ ghi đè (Click đất trống + Ctrl+6)",
        actionContextVi: "Xóa nhóm 6 rỗng để phím 6 tự khôi phục về 'Chọn tất cả Nhà lính'",
        icon: "/assets/aoe4/buildings/barracks.png",
      },
      {
        id: "s5",
        kind: "rkp-command",
        commandId: "pick_all_barracks",
        fallbackCombo: "6",
        labelVi: "Bấm phím 6 kiểm tra lại toàn bộ Nhà lính",
        actionContextVi: "Phím 6 đã tự động quay lại chọn TẤT CẢ Nhà lính trên bản đồ!",
        icon: "/assets/aoe4/buildings/barracks.png",
      },
    ],
  },
  {
    id: "alert-emergency-defense",
    titleVi: "Phản xạ cứu nhà bị tập kích & Gom quân",
    subtitleVi: "Nghe kèn báo động → Space → Ctrl+Z / Ctrl+A",
    difficulty: "basic",
    category: "reaction",
    timestampRef: "06:08 – 07:38",
    scenarioVi:
      "Kỵ binh địch đột kích bãi gỗ! Gõ Space nhảy thẳng camera tới điểm bị đánh, kéo ngay quân nhàn rỗi (Ctrl+Z) ra chặn; nếu địch đông, gọi tổng lực (Ctrl+A) ứng cứu.",
    proTipVi:
      "Gõ Space (ngón cái) nhảy thẳng tới thông báo bị tấn công, rồi bấm Ctrl+Z gom quân nhàn rỗi hoặc Ctrl+A gọi toàn quân ứng cứu.",
    heroIcon: "/assets/aoe4/units/horseman.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "focus_event_cue",
        fallbackCombo: "Space",
        labelVi: "Nhảy tới thông báo tấn công gần nhất",
        actionContextVi: "Camera nhảy ngay tới bãi tài nguyên đang bị tập kích",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "pick_all_idle_military",
        fallbackCombo: "Control+Z",
        labelVi: "Chọn toàn bộ quân sự nhàn rỗi",
        actionContextVi: "Kéo toàn bộ lính đang đứng chờ ở nhà ra đánh chặn",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_all_military",
        fallbackCombo: "Control+A",
        labelVi: "Chọn tất cả đơn vị quân sự (Khi cần tổng lực)",
        actionContextVi: "Điều động toàn quân về bảo vệ kinh tế",
      },
    ],
  },
  {
    id: "monk-mosque-relic-cycling",
    titleVi: "Xoay vòng Tu viện & Thầy tu nhặt Thánh tích",
    subtitleVi: "Dùng F5 tách điểm tập kết từng Tu viện + Caps Lock gọi Thầy tu",
    difficulty: "intermediate",
    category: "civ-special",
    timestampRef: "08:04 – 10:23",
    scenarioVi:
      "Vừa lên Thời lâu đài (III) với 2 Tu viện / Thánh đường: bấm F5 chọn nhà 1 xin Thầy tu cắm ra Thánh tích 1, bấm F5 lần nữa sang nhà 2 cắm ra Thánh tích 2, rồi bấm Caps Lock điều Thầy tu ngoài bản đồ không giật camera!",
    proTipVi:
      "Valdemar để F5 xoay vòng để tách điểm tập kết từng Tu viện/Nhà thờ ra các Thánh tích khác nhau; Caps Lock 'Chỉ chọn' gọi Giám mục không giật về Nhà nguyện Aachen.",
    heroIcon: "/assets/aoe4/units/monk.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_next_monastery",
        fallbackCombo: "F5",
        labelVi: "Chọn Công trình tôn giáo thứ 1 (F5)",
        actionContextVi: "Chọn Tu viện 1 rồi chuột phải cắm điểm ra Thánh tích cánh trái",
        icon: "/assets/aoe4/buildings/monastery.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        fallbackCombo: "Q",
        labelVi: "Huấn luyện Thầy tu / Học giả",
        actionContextVi: "Xếp hàng xin Thầy tu tại Tu viện 1",
        icon: "/assets/aoe4/units/monk.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_next_monastery",
        fallbackCombo: "F5",
        labelVi: "Xoay sang Công trình tôn giáo thứ 2 (F5)",
        actionContextVi: "Nhảy sang Tu viện 2 cắm điểm ra Thánh tích cánh phải",
        icon: "/assets/aoe4/buildings/monastery.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "pick_next_monk",
        fallbackCombo: "CapsLock",
        labelVi: "Gọi Thầy tu / Giáo sĩ đi nhặt Thánh tích",
        actionContextVi: "Chọn Thầy tu không giật camera, chuột phải nhặt ngay Thánh tích!",
        icon: "/assets/aoe4/units/monk.png",
      },
    ],
  },
  {
    id: "delhi-village-fortress",
    titleVi: "Delhi Pháo đài làng — Xin dân TC + Thành lũy",
    subtitleVi: "Tận dụng trí nhớ cơ bắp phím 5 cho cả Nhà chính lẫn Thành lũy",
    difficulty: "pro",
    category: "civ-special",
    timestampRef: "10:41 – 11:22",
    scenarioVi:
      "Chơi Vương quốc Hồi giáo Delhi đã nghiên cứu 'Pháo đài làng' (Village Fortresses): xin dân từ toàn bộ Nhà chính (5 → Q), sau đó giữ thêm Ctrl (Ctrl+5 → Q) để xin dân từ toàn bộ Thành lũy!",
    proTipVi:
      "Chơi Delhi có công nghệ 'Pháo đài làng', giữ thêm Ctrl bấm đúng phím 5 (Ctrl+5 → Q) để xin dân từ Thành lũy theo cùng trí nhớ cơ bắp TC (thử F6/F7 đều không quen bằng).",
    heroIcon: "/assets/aoe4/buildings/keep.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "select_all_town_centers",
        fallbackCombo: "5",
        labelVi: "Chọn tất cả các Nhà chính",
        actionContextVi: "Mở hàng đợi mọi Nhà chính",
        icon: "/assets/aoe4/buildings/town-center.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        commandId: "train_villager",
        fallbackCombo: "Q",
        labelVi: "Xin Dân làng từ Nhà chính",
        actionContextVi: "Xếp hàng dân tại TC",
        icon: "/assets/aoe4/units/villager.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_all_keep",
        fallbackCombo: "Control+5",
        labelVi: "Chọn tất cả các Thành lũy (Ctrl+5)",
        actionContextVi: "Giữ thêm Ctrl bấm đúng phím 5 để chọn toàn bộ Thành lũy",
        icon: "/assets/aoe4/buildings/keep.png",
      },
      {
        id: "s4",
        kind: "grid-key",
        commandId: "train_villager",
        fallbackCombo: "Q",
        labelVi: "Xin Dân làng từ Thành lũy (Pháo đài làng)",
        actionContextVi: "Bấm Q để xả dân từ mọi Thành lũy",
        icon: "/assets/aoe4/units/villager.png",
      },
    ],
  },
  {
    id: "pull-stone-build-2tc",
    titleVi: "Kéo dân đá dựng Nhà chính thứ 2 (2TC)",
    subtitleVi: "Đủ 350 Đá là gọi thẳng dân đá xây TC 2 không cần quay về mỏ đá",
    difficulty: "intermediate",
    category: "macro",
    timestampRef: "08:24 – 08:44",
    scenarioVi:
      "Vừa gom đủ Đá ở Thời phong kiến (II): kéo ngay dân đang đào đá mở bảng Đời II và đặt Nhà chính thứ 2.",
    proTipVi:
      "Bấm Ctrl+S gọi 1 dân đào đá không cần quay camera về nhà, rồi W → E đặt ngay Nhà chính thứ 2 (2TC).",
    heroIcon: "/assets/aoe4/buildings/town-center.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_next_stone_gatherer",
        fallbackCombo: "Control+S",
        labelVi: "Gọi 1 dân khai thác Đá",
        actionContextVi: "Chọn nhanh 1 dân đang ở mỏ đá mà không giật camera",
        icon: "/assets/aoe4/resources/stone.png",
      },
      {
        id: "s2",
        kind: "grid-key",
        fallbackCombo: "W",
        labelVi: "Mở bảng xây Thời phong kiến (II)",
        actionContextVi: "Mở lưới công trình Đời II",
        icon: "/assets/aoe4/abilities/age-2.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "build_town_center",
        fallbackCombo: "E",
        labelVi: "Đặt Nhà chính (Town Center)",
        actionContextVi: "Đặt Nhà chính thứ 2 cạnh mỏ vàng hoặc bãi hươu",
        icon: "/assets/aoe4/buildings/town-center.png",
      },
    ],
  },
  {
    id: "scout-cavalry-shared-group",
    titleVi: "Lính do thám chung nhóm Kỵ binh (Tắt Độc quyền)",
    subtitleVi: "Kỹ thuật cho Lính do thám ở cả nhóm 3 và nhóm 4 từ video Valdemar",
    difficulty: "pro",
    category: "micro",
    timestampRef: "03:26 – 03:44",
    scenarioVi:
      "Gán Lính do thám vào phím 3, thêm chung vào nhóm 4 Kỵ binh, đẩy Lính do thám soi đường trước rồi cho Kỵ binh lao vào.",
    proTipVi:
      "Tắt 'Nhóm điều khiển độc quyền' để Trinh sát nằm chung cả nhóm 3 và nhóm 4 Kỵ binh: đẩy phím 3 soi đường trước, thấy an toàn mới bấm 4 cho Kỵ binh lao vào.",
    heroIcon: "/assets/aoe4/units/knight.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "hkgroup_set3",
        fallbackCombo: "Control+3",
        labelVi: "Gán Lính do thám vào nhóm 3",
        actionContextVi: "Đặt nhóm 3 riêng cho Lính do thám",
        icon: "/assets/aoe4/units/scout.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "hkgroup_add4",
        fallbackCombo: "Shift+4",
        labelVi: "Thêm Lính do thám vào nhóm 4 (Kỵ binh)",
        actionContextVi: "Cho Lính do thám đi chung đội hình Kỵ binh",
        icon: "/assets/aoe4/units/knight.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "hkgroup_select3",
        fallbackCombo: "3",
        labelVi: "Chọn nhóm 3 đẩy Lính do thám soi trước",
        actionContextVi: "Mở tầm nhìn kiểm tra lính giáo địch",
        icon: "/assets/aoe4/units/scout.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "pick_all_cavalry",
        fallbackCombo: "4",
        labelVi: "Chọn phím 4 cho Kỵ binh lao vào",
        actionContextVi: "Thấy an toàn là dốc toàn bộ Kỵ binh tập kích",
        icon: "/assets/aoe4/units/knight.png",
      },
    ],
  },
  {
    id: "army-4-group-micro",
    titleVi: "Điều quân 4 chủng loại (1 → 2 → 3 → 4)",
    subtitleVi: "Vận hành trọn vẹn nửa trái bàn phím trong giao tranh tổng lực",
    difficulty: "intermediate",
    category: "micro",
    timestampRef: "07:38 – 08:04",
    scenarioVi:
      "Giao tranh tổng lực Đời III: đẩy bộ binh cận chiến chắn tuyến (1), cung thủ bắn tập trung (2), công thành xả đạn (3), kỵ binh vòng sườn (4).",
    proTipVi:
      "Nửa trái phím 5 gán sẵn 1 Cận chiến · 2 Tầm xa · 3 Công thành · 4 Kỵ binh — chỉ cần gỡ nhóm điều khiển là gọi thẳng từng chủng quân ngay lập tức.",
    heroIcon: "/assets/aoe4/units/mangonel.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_infantry",
        fallbackCombo: "1",
        labelVi: "Chọn bộ binh cận chiến (1)",
        actionContextVi: "Đẩy Lính giáo & Quân binh giữ tuyến trước",
        icon: "/assets/aoe4/units/spearman.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "pick_all_archers",
        fallbackCombo: "2",
        labelVi: "Chọn bộ binh tầm xa (2)",
        actionContextVi: "Bắn tập trung (target-fire) tiêu diệt tuyến địch",
        icon: "/assets/aoe4/units/archer.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_all_siege",
        fallbackCombo: "3",
        labelVi: "Chọn vũ khí công thành (3)",
        actionContextVi: "Xả Máy bắn đá & bảo vệ công thành",
        icon: "/assets/aoe4/units/mangonel.png",
      },
      {
        id: "s4",
        kind: "rkp-command",
        commandId: "pick_all_cavalry",
        fallbackCombo: "4",
        labelVi: "Chọn kỵ binh (4)",
        actionContextVi: "Bọc hậu đánh thẳng vào công thành và cung địch",
        icon: "/assets/aoe4/units/knight.png",
      },
    ],
  },
  {
    id: "left-column-ctrl-trio",
    titleVi: "Bộ ba cột trái ngón út (Ctrl+Q → Ctrl+A → Ctrl+Z)",
    subtitleVi: "Một chuyển động thẳng hàng từ video Valdemar: Hải quân – Toàn quân – Quân nhàn rỗi",
    difficulty: "basic",
    category: "reaction",
    timestampRef: "07:12 – 07:38",
    scenarioVi:
      "Luyện trọn động tác giữ Ctrl bằng ngón út đi thẳng cột trái: gọi Hải quân (Ctrl+Q), gọi Toàn quân (Ctrl+A), gom Quân nhàn rỗi (Ctrl+Z).",
    proTipVi:
      "Ba tổ hợp Hải quân (Ctrl+Q), Toàn quân (Ctrl+A) và Quân nhàn rỗi (Ctrl+Z) nằm thẳng 1 cột bên trái — giữ Ctrl bấm cực tự nhiên.",
    heroIcon: "/assets/aoe4/units/galley.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_naval_military",
        fallbackCombo: "Control+Q",
        labelVi: "Chọn tất cả Hải quân",
        actionContextVi: "Điều động tàu chiến kiểm soát mặt nước",
        icon: "/assets/aoe4/units/galley.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "pick_all_military",
        fallbackCombo: "Control+A",
        labelVi: "Chọn toàn bộ quân đội",
        actionContextVi: "Gọi toàn lực quân bộ trên bản đồ",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_all_idle_military",
        fallbackCombo: "Control+Z",
        labelVi: "Chọn toàn bộ quân nhàn rỗi",
        actionContextVi: "Gom lính đứng không kéo ra tiền tuyến",
      },
    ],
  },
  {
    id: "siege-and-return-villagers",
    titleVi: "Báo động, trả dân về làm việc & gom dân rỗi",
    subtitleVi: "Phục hồi kinh tế tức thì sau đợt tập kích bằng Space → PgDn → `",
    difficulty: "intermediate",
    category: "reaction",
    timestampRef: "06:08 – 07:07 (kết hợp Valdy.rkp)",
    scenarioVi:
      "Địch vừa rút khỏi bãi tài nguyên: bấm Space kiểm tra hiện trường, bấm PgDn thả toàn bộ dân đang trú ẩn quay lại việc cũ, rồi bấm ` gọi nốt dân còn nhàn rỗi.",
    proTipVi:
      "Sau đợt tập kích: bấm Space kiểm tra hiện trường, bấm PgDn trả toàn bộ dân trú ẩn về bãi tài nguyên cũ, rồi bấm ` nhảy tới con dân nhàn rỗi còn sót.",
    heroIcon: "/assets/aoe4/units/villager.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "focus_event_cue",
        fallbackCombo: "Space",
        labelVi: "Nhảy tới điểm vừa bị tấn công",
        actionContextVi: "Kiểm tra địch đã rút an toàn chưa",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "return_villagers_to_work",
        fallbackCombo: "PageDown",
        labelVi: "Đưa tất cả Dân làng trở lại làm việc",
        actionContextVi: "Thả toàn bộ dân đang trú ẩn về đúng mỏ tài nguyên cũ",
        icon: "/assets/aoe4/abilities/return-all-to-work.png",
      },
      {
        id: "s3",
        kind: "rkp-command",
        commandId: "pick_next_idle_worker",
        fallbackCombo: "Grave",
        labelVi: "Kiểm tra Dân làng nhàn rỗi còn sót",
        actionContextVi: "Định tâm tới con dân cuối cùng chưa có việc",
        icon: "/assets/aoe4/units/villager.png",
      },
    ],
  },
  {
    id: "infantry-field-ram",
    titleVi: "Bộ binh dựng Trục phá ngoài thực địa (1 → Y → Q)",
    subtitleVi: "Mở bảng phụ Công thành bằng phím Y sau khi nghiên cứu Kỹ thuật công thành",
    difficulty: "intermediate",
    category: "micro",
    timestampRef: "Thực chiến AOE4",
    scenarioVi:
      "Đang áp sát căn cứ địch ở Thời phong kiến (II) sau khi đã nghiên cứu Kỹ thuật công thành (E tại Lò rèn): chọn bộ binh cận chiến (1), mở bảng phụ Công thành (Y), rồi bấm Q đặt ngay Trục phá phá Tiền đồn & Nhà chính!",
    proTipVi:
      "Phím Y mở bảng phụ Công thành thực địa cho bộ binh (sau khi nâng cấp Kỹ thuật công thành) — Mông Cổ & Abbasid còn dựng được cả Máy phóng lao và Máy bắn đá ngay tại mặt trận.",
    heroIcon: "/assets/aoe4/units/battering-ram.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_infantry",
        fallbackCombo: "1",
        labelVi: "Chọn bộ binh cận chiến (1)",
        actionContextVi: "Chọn Lính giáo / Quân binh đang đứng sát tuyến địch",
        icon: "/assets/aoe4/units/spearman.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "access_secondary_ui_panel",
        fallbackCombo: "Y",
        labelVi: "Mở bảng phụ Công thành (Y)",
        actionContextVi: "Mở bảng chế tạo công thành thực địa của bộ binh",
        icon: "/assets/aoe4/buildings/siege-workshop.png",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "ability_build_battering_ram",
        fallbackCombo: "Q",
        labelVi: "Dựng Trục phá trên chiến trường (Q)",
        actionContextVi: "Đặt khung Trục phá ngay tiền tuyến và chuột trái để bộ binh tự đóng!",
        icon: "/assets/aoe4/units/battering-ram.png",
      },
    ],
  },
  {
    id: "siege-workshop-upgrades",
    titleVi: "Nâng cấp Xưởng công thành qua bảng phụ (9 → Y → Q)",
    subtitleVi: "Chuyển nhanh sang tab công nghệ Xưởng công thành không cần chuột",
    difficulty: "pro",
    category: "macro",
    timestampRef: "Thực chiến AOE4",
    scenarioVi:
      "Bước vào Thời đế quốc (IV) khi công thành quyết định cục diện: chọn tất cả Xưởng vũ khí công thành (9), bấm Y mở bảng nâng cấp công thành, rồi bấm Q nghiên cứu Lẫy cửa sập cuốn được!",
    proTipVi:
      "Xưởng công thành (9 → Y) và Bến tàu đều đặt công nghệ nâng cấp trong bảng lệnh phụ (Y) — bấm 9 → Y → Q/W/E/R để nâng cấp công thành nhanh giữa trận.",
    heroIcon: "/assets/aoe4/technologies/roller-shutter-triggers.png",
    steps: [
      {
        id: "s1",
        kind: "rkp-command",
        commandId: "pick_all_siege_workshop",
        fallbackCombo: "9",
        labelVi: "Chọn tất cả các Xưởng vũ khí công thành (9)",
        actionContextVi: "Chọn toàn bộ Xưởng công thành không giật camera",
        icon: "/assets/aoe4/buildings/siege-workshop.png",
      },
      {
        id: "s2",
        kind: "rkp-command",
        commandId: "access_secondary_ui_panel",
        fallbackCombo: "Y",
        labelVi: "Mở bảng nâng cấp Xưởng công thành (Y)",
        actionContextVi: "Mở bảng lệnh phụ chứa các công nghệ công thành",
      },
      {
        id: "s3",
        kind: "grid-key",
        commandId: "tech_upgrade_roller_shutter_triggers",
        fallbackCombo: "Q",
        labelVi: "Nghiên cứu Lẫy cửa sập cuốn được (Q)",
        actionContextVi: "Bấm Q để nghiên cứu nâng cấp công thành đầu tiên trong bảng phụ",
        icon: "/assets/aoe4/technologies/roller-shutter-triggers.png",
      },
    ],
  },
];

/**
 * Dynamically resolves every combo lesson against ANY active `.rkp` profile!
 * Changing a binding in `.rkp` immediately updates all combo steps without breaking anything.
 */
export function resolveComboLessons(
  profile: ParsedRkpProfile
): ResolvedComboLesson[] {
  return VALDEMAR_COMBO_LESSONS.map((lesson) => {
    const steps = lesson.steps.map((step) => {
      if (step.kind === "rkp-command" && step.commandId) {
        const fromProfile = resolveCommandCombos(profile, step.commandId);
        // If step explicitly exists in profile (even if unbound), respect profile!
        const existsInProfile = Boolean(
          profile.commandMap[step.commandId] || profile.gridCommandMap[step.commandId]
        );
        if (fromProfile.length > 0) {
          return {
            ...step,
            combos: fromProfile,
            primary: fromProfile[0],
            isUnbound: false,
          };
        }
        if (existsInProfile) {
          return {
            ...step,
            combos: [],
            primary: null,
            isUnbound: true,
          };
        }
      }

      // Grid key: if profile uses fullyRemappable AND defines commandId, use custom grid key; else standard grid fallback
      if (
        step.kind === "grid-key" &&
        profile.fullyRemappable &&
        step.commandId
      ) {
        const fromGrid = resolveCommandCombos(profile, step.commandId);
        if (fromGrid.length > 0) {
          return {
            ...step,
            combos: fromGrid,
            primary: fromGrid[0],
            isUnbound: false,
          };
        }
      }

      if (step.fallbackCombo) {
        const fb = createComboFromSpec(step.fallbackCombo, Boolean(step.doubleTap));
        return {
          ...step,
          combos: [fb],
          primary: fb,
          isUnbound: false,
        };
      }

      return {
        ...step,
        combos: [],
        primary: null,
        isUnbound: true,
      };
    });

    return {
      ...lesson,
      steps,
      hasUnboundStep: steps.some((s) => s.isUnbound),
    };
  });
}

/**
 * Canonical fuzzy-search fields for any resolved Valdemar combo lesson.
 */
export function getComboSearchFields(combo: ResolvedComboLesson): string[] {
  return [
    combo.titleVi,
    combo.subtitleVi,
    combo.category,
    ...combo.steps.map((s) => s.labelVi),
    ...combo.steps.map((s) => s.primary?.shortLabel ?? ""),
  ];
}
