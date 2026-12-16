import { createFileRoute } from "@tanstack/react-router";
import PortfolioPage from "@/components/pages/PortfolioPage";

export const Route = createFileRoute("/portfolio")({
  head: () => ({
    meta: [
      { title: "معرض الأعمال والنماذج ثلاثية الأبعاد | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content:
          "استعرض أكثر من 2,600 صورة لمشاريع العزب ارت المنفذة و156 مجسمًا ثلاثي الأبعاد تفاعليًا بزاوية 360° مباشرة من متصفحك.",
      },
      { property: "og:title", content: "معرض الأعمال والنماذج 3D | العزب ارت — ALAZAB ART" },
      {
        property: "og:description",
        content: "معرض تفاعلي لصور المشاريع المنفذة ومجسمات التصميم ثلاثية الأبعاد.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PortfolioPage,
});
