import type { Metadata } from "next";
import { LiveInspectorView } from "@/features/live-inspector/LiveInspectorView";

export const metadata: Metadata = {
  title: "Kiểm Tra Phím Trực Tiếp",
  description:
    "Bấm bất kỳ phím, tổ hợp (Ctrl+F), nhấp đúp (5 ×2), nút hông chuột (M4/M5) hoặc chuỗi combo để kiểm tra chức năng ngay theo hồ sơ .rkp của bạn.",
};

export default function InspectPage() {
  return <LiveInspectorView />;
}
