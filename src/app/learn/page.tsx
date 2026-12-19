import type { Metadata } from "next";
import { LearnHubView } from "@/features/learn/LearnHubView";

export const metadata: Metadata = {
  title: "Học Phím & Cài Đặt Valdemar",
  description:
    "Bản đồ phím tắt trực quan, luyện từng bước 19 Combo Valdemar và checklist cài đặt chuẩn trong game AOE4.",
};

export default function LearnPage() {
  return <LearnHubView />;
}
