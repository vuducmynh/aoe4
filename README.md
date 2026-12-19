# AOE IV Hotkey Master — Valdemar Edition

Ứng dụng web **PWA Offline-first** luyện phím tắt và combo thực chiến **Age of Empires IV** xây dựng theo hệ thống phím tắt của **Valdemar** (`Valdy.rkp`), sử dụng **100% chuỗi Tiếng Việt chính thức trích xuất từ game AOE4** cùng bộ icon công trình/đơn vị/công nghệ và cờ 17 nền văn minh đóng gói offline hoàn toàn.

## Công nghệ & Kiến trúc
- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript Strict
- **Styling & UI:** Tailwind CSS v4 + HeroUI v3 (`@heroui/react`, `@heroui/styles`) + Hugeicons (`@hugeicons/react`, `@hugeicons/core-free-icons`)
- **Offline & PWA Versioning:** Serwist (`serwist` + `@serwist/build`) + IndexedDB (`idb`) + `public/version.json` sinh `buildHash` mới ở mỗi lần build, tự xóa cache cũ và cập nhật tức thì khi deploy bản mới
- **Kiến trúc:** Domain-based (`src/domains/*`) kết hợp Feature-based (`src/features/*`)

```text
src/
├── domains/
│   ├── rkp/         # Parser file .rkp (Relic Lua-table), chuẩn hóa phím vật lý, diff hồ sơ
│   ├── aoe4/        # Danh mục lệnh Tiếng Việt chính thức, lưới Grid 3×5 của 17 nền văn minh
│   ├── curriculum/  # Checklist cài đặt Valdemar, 7 nhóm phím chiến thuật, 14 combo động theo commandId
│   ├── practice/    # Bộ nhận diện phím vật lý (không lỗi Unikey), double-tap, Mouse 4/5, Keyboard Lock API
│   ├── storage/     # Lưu trữ IndexedDB offline (custom .rkp, loại trừ phím, thống kê phản xạ)
│   └── pwa/         # Quản lý vòng đời Service Worker & kiểm tra phiên bản chống kẹt cache cũ
└── features/
    ├── app-shell/       # Context trạng thái toàn cục & khung điều hướng Sáng/Tối
    ├── keyboard/        # Bàn phím cơ 75% + Chuột Gaming tương tác & Thẻ lệnh 3×5 AOE4
    ├── learn/           # Chế độ Học (Bản đồ phím tương tác, Giáo trình Combo, Cài đặt Valdemar)
    ├── solo-practice/   # Cấp độ 1: Luyện phím đơn lẻ
    ├── combo-practice/  # Cấp độ 2: Luyện 14 Combo thực chiến Valdemar
    ├── grid-practice/   # Luyện lưới Grid kiểu Aegis (Đời I–IV & Nhà quân, 17 nền văn minh)
    ├── profile-manager/ # Kéo thả .rkp mới, so sánh diff, bật/tắt loại trừ phím & điều khiển PWA
    └── pwa-updater/     # Nút cài PWA & thông báo cập nhật tức thì khi có build mới
```

## Lệnh phát triển
```bash
npm install
npm run dev          # Chạy local development
npm run typecheck    # Kiểm tra TypeScript strict
npm run test:domains # Chạy unit test tầng domain (.rkp parser, combo resolver, matcher)
npm run build        # Stamp version.json + Next.js build + đóng gói public/sw.js precache offline
npm run start        # Chạy production server
```
