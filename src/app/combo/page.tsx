import type { Metadata } from "next";
import { ComboPracticeView } from "@/features/combo-practice/ComboPracticeView";

export const metadata: Metadata = {
  title: "Luyện Combo Thực Chiến",
  description:
    "Luyện tốc độ 19 chuỗi combo thực chiến Age of Empires IV của Valdemar với bấm giờ và kỷ lục cá nhân.",
};

export default function ComboPage() {
  return <ComboPracticeView />;
}
