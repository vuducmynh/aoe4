import type { HotkeyCategoryGroup } from "./types";

export const HOTKEY_CATEGORY_GROUPS: HotkeyCategoryGroup[] = [
  {
    id: "tc-eco",
    titleVi: "Trung tâm Nhà chính & Kinh tế",
    subtitleVi: "Phím 5 (khóa cứng), 5 ×2, Ctrl+5, `, Ctrl+D, 0, PgDn",
    valdemarPrincipleVi:
      "Phím 5 đứng trung lập chia đôi bàn phím (không bao giờ bị nhóm điều khiển ghi đè). Bấm 1 lần chọn tất cả TC để xin dân không giật camera; bấm đúp 5 nhảy góc máy về Kinh đô; phím ` trên Tab nhảy thẳng tới Dân làng nhàn rỗi.",
    accent: "gold",
    iconPath: "/assets/aoe4/buildings/town-center.png",
  },
  {
    id: "army-select",
    titleVi: "Chọn Quân & Bộ ba Cột trái Ctrl",
    subtitleVi: "Phím 1–4, Ctrl+Q/A/Z, Caps Lock, Mouse 5, Phẩy (,), End",
    valdemarPrincipleVi:
      "Từ phím 5 sang TRÁI là quân sự (1 Cận chiến, 2 Tầm xa, 3 Công thành, 4 Kỵ binh). Cột trái ngón út giữ Ctrl thẳng hàng: Ctrl+Q (Hải quân), Ctrl+A (Toàn quân), Ctrl+Z (Quân nhàn rỗi). Caps Lock gọi Thầy tu, Mouse 5 gọi Lính do thám.",
    accent: "sky",
    iconPath: "/assets/aoe4/units/knight.png",
  },
  {
    id: "production",
    titleVi: "Nhà Sản Xuất Quân Sự (6–9)",
    subtitleVi: "6 Nhà lính, 7 Trường bắn, 8 Chuồng ngựa, 9 Xưởng công thành",
    valdemarPrincipleVi:
      "Từ phím 5 sang PHẢI là toàn bộ nhà sản xuất (6–0). Kết hợp camera 'Chỉ chọn', bạn xả quân liên tục không cần gán nhóm; khi xây Proxy Base tiền phương, gán Ctrl+6/7/8 để ghi đè chỉ xin quân ở tiền tuyến!",
    accent: "amber",
    iconPath: "/assets/aoe4/buildings/barracks.png",
  },
  {
    id: "resource-pull",
    titleVi: "Kéo Dân Tài Nguyên Không Quay Camera",
    subtitleVi: "Ctrl+F (Thực), Ctrl+W (Gỗ), Ctrl+G (Vàng), Ctrl+S (Đá)",
    valdemarPrincipleVi:
      "Kỹ năng đẳng cấp giúp cắt bỏ việc lia camera về nhà: gọi trực tiếp 1 dân theo đúng chữ cái đầu tiếng Anh (Food, Wood, Gold, Stone) rồi đặt nhà/Tiền đồn ngay tại mặt trận.",
    accent: "emerald",
    iconPath: "/assets/aoe4/resources/food.png",
  },
  {
    id: "macro-fkeys",
    titleVi: "Hàng F1–F6: Rally Point & Nâng Cấp",
    subtitleVi: "F1 Nhà quân, F2 Kinh tế, F3 Công nghệ, F4 Cột mốc, F5 Tu viện, F6 Thành lũy",
    valdemarPrincipleVi:
      "F1 chỉ dùng để cắm chung Rally Point cho mọi nhà quân. F2 và F3 kết hợp Tab để bấm sạch nâng cấp Kinh tế & Lò rèn. F5 để XOAY VÒNG từng Tu viện cắm Thánh tích khác nhau.",
    accent: "violet",
    iconPath: "/assets/aoe4/buildings/blacksmith.png",
  },
  {
    id: "queue-reaction",
    titleVi: "Ngón Cái: Cảnh Báo, Hủy Hàng Đợi & Tab",
    subtitleVi: "Space, B, N, Tab, Ctrl+Tab, M, Mouse 4, PgUp",
    valdemarPrincipleVi:
      "Ngón cái đặt trên Space (nhảy tới báo động bị đánh), đầu ngón cái chạm ngay B (hủy 1 mục cuối) rồi lướt sang N (hủy sạch hàng đợi). Tab/Ctrl+Tab xoay vòng loại quân & nhà.",
    accent: "rose",
    iconPath: "/assets/aoe4/buildings/outpost.png",
  },
  {
    id: "control-groups",
    titleVi: "Nhóm Điều Khiển, Đảo Góc Máy & Proxy Base",
    subtitleVi: "Ctrl+1, Shift+1, 1 ×2, 3 ×2, Ctrl+6, Ctrl+Bksp",
    valdemarPrincipleVi:
      "Bấm đúp nhóm (1 ×2, 3 ×2) kết hợp 5 ×2 để Đảo góc máy (Unit Cycling) siêu nhanh không cần nhìn minimap. Ctrl+6 ghi đè Proxy Nhà lính, click đất trống + Ctrl+6 để gỡ!",
    accent: "gold",
    iconPath: "/assets/aoe4/units/scout.png",
  },
];
