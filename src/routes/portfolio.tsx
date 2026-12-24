import { createFileRoute } from "@tanstack/react-router";
import PortfolioPage from "@/components/pages/PortfolioPage";

export const Route = createFileRoute("/portfolio")({
  head: () => ({
    meta: [
      { title: "معرض الأعمال والنماذج ثلاثية الأبعاد | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content:
          "استعرض 4,962 صورة و308 مجسمات ثلاثية الأبعاد تفاعلية بزاوية 360° مصنفة حسب مجلدات Cloudinary الكاملة لمشاريع العزب ارت.",
      },
      { property: "og:title", content: "معرض الأعمال والنماذج 3D | العزب ارت — ALAZAB ART" },
      {
        property: "og:description",
        content:
          "معرض تفاعلي لصور المشاريع المنفذة ومجسمات التصميم ثلاثية الأبعاد مع قوائم اختيارات قابلة للمشاركة.",
      },
      { property: "og:url", content: "https://alazab.art/portfolio" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/portfolio" }],
  }),
  component: PortfolioPage,
});
