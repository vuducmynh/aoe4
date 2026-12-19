import type { Metadata } from "next";
import { GridPracticeView } from "@/features/grid-practice/GridPracticeView";

export const metadata: Metadata = {
  title: "Luyện Lưới Grid 3×5",
  description:
    "Luyện lưới thẻ lệnh Grid 3×5 xây dựng Đời I–IV và huấn luyện quân cho 17 nền văn minh Age of Empires IV.",
};

export default function GridPage() {
  return <GridPracticeView />;
}
