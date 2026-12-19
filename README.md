# AOE IV Hotkey Master — Valdemar Edition

Ứng dụng web luyện phím tắt và combo thực chiến **Age of Empires IV** theo hệ thống **Valdemar** (`Valdy.rkp`). Giao diện sử dụng **Tiếng Việt chính thức trong game**, kèm icon công trình/đơn vị/công nghệ và hỗ trợ dùng **offline** trên cả máy tính, iPad và điện thoại.

## Tính năng chính

| Chế độ | Mô tả |
|---|---|
| **Học** (`/learn`) | Xem bản đồ phím tương tác, giáo trình **19 combo thực chiến** và danh sách cài đặt chuẩn theo Valdemar. |
| **Solo** (`/solo`) | Luyện phản xạ từng phím đơn lẻ (giao diện tập trung, thống kê tốc độ & độ chính xác). |
| **Combo** (`/combo`) | Luyện chuỗi phím theo từng tình huống trận đấu thật (macro không giật camera, đảo góc máy, proxy base, phản xạ cứu nhà...). |
| **Grid** (`/grid`) | Luyện lưới xây dựng & sản xuất **3×5 kiểu Aegis** cho Đời I–IV, nhà quân và **17 nền văn minh**. |
| **Hồ sơ** (`/profiles`) | Nhập file `.rkp` cá nhân, xem khác biệt so với bản mặc định và bật/tắt các phím muốn luyện. |

**Tiện ích đi kèm:**
- **Tìm kiếm nhanh (`Ctrl+K`)** bằng tên Tiếng Việt, Tiếng Anh hoặc tên gọi tắt (ví dụ: `tc`, `rax`, `idle`, `proxy`, `relic`).
- **Tự thích ứng thiết bị:** bàn phím + chuột trên PC, **Tactical Touch Pad** trên màn hình cảm ứng (iPad/điện thoại).
- **Hỗ trợ gõ tiếng Việt & phím đặc biệt:** tránh lỗi Unikey, nhận diện bấm đúp (`5 ×2`, `1 ×2`, `3 ×2`) và nút hông chuột (`Mouse 4/5`).
- **Cài đặt như app (PWA):** mở nhanh và luyện tập ngay cả khi không có mạng, tự cập nhật khi có phiên bản mới.

## Nguồn dữ liệu nền

- **Hồ sơ phím gốc:** `public/profiles/Valdy.rkp` *(Valdemar — dùng Modern Grid `Q–T / A–G / Z–Delete`, khóa phím `5` cho Nhà chính, chia đôi khu Quân `1–4` và Nhà sản xuất `6–0`)*.
- **Giáo trình & Combo:** `src/domains/curriculum/` (**19 combo**, 7 nhóm chiến thuật, checklist cài đặt Valdemar).
- **Danh mục lệnh & Lưới văn minh:** `src/domains/aoe4/` (tên Tiếng Việt trong game, icon và lưới **Chuẩn chung + 17 nền văn minh**).

## Chạy nhanh trên máy

```bash
npm install
npm run dev      # Chạy thử tại máy
npm run build    # Đóng gói bản chính thức
```

## Ghi chú cập nhật tiếp theo

Bộ **19 combo** hiện tại đã bao phủ tốt nền tảng **Macro, Unit Cycling, Kéo dân tài nguyên (`Ctrl+F/W/G/S`), Proxy Base (`Ctrl+6`) và phản xạ cơ bản**. Khi mở rộng giáo trình, có thể ưu tiên bổ sung theo thứ tự:

1. **Thực chiến mọi trận:** combo trú ẩn dân (`G` Seek Shelter), micro giao tranh (`A` Attack Move, `S` Stop, `V` Stand Ground), tách quân (`Ctrl+Backspace`) và dựng Ram ngoài trận.
2. **Nâng cao:** vị trí camera (`Camera Locations`), chọn quân trên màn hình (`On-Screen`) / cùng loại (`pick_all_of_current_types`), phím Bến tàu (`pick_all_dock`) và thói quen `Shift`-queue.
3. **Theo nền văn minh:** phím riêng cho Thương nhân, Quan lại (Trung Quốc/Chu Hi), Trường quân sự (Ottoman), Bể chứa (Đông La Mã), v.v.

