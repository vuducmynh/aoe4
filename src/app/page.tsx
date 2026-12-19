import type { Metadata } from "next";
import { SoloPracticeView } from "@/features/solo-practice/SoloPracticeView";

export const metadata: Metadata = {
  title: "Luyện Phím Đơn",
  description:
    "Luyện phản xạ phím tắt Age of Empires IV chuẩn Valdemar theo lượt 20 câu hoặc vô tận, có thích nghi phím yếu.",
};

export default function HomePage() {
  return <SoloPracticeView />;
}
