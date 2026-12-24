import { createFileRoute } from "@tanstack/react-router";
import EstimatePage from "@/components/pages/EstimatePage";

export const Route = createFileRoute("/estimate")({
  head: () => ({
    meta: [
      { title: "حاسبة تكلفة التشطيب واستوديو التخطيط | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content:
          "احسب تكلفة ومدة تشطيب وحدتك أو فيلتك، قارن نتائج قبل وبعد التنفيذ، واختر طرازك المعماري مع إمكانية حجز معاينة هندسية مجانية.",
      },
      { property: "og:title", content: "حاسبة تكلفة التشطيب ومقارنة قبل وبعد | العزب ارت" },
      {
        property: "og:description",
        content:
          "أداة تفاعلية لتخطيط المشاريع المعمارية وحساب التكلفة الاسترشادية حسب المساحة ونوع الوحدة ومستوى التشطيب.",
      },
      { property: "og:url", content: "https://alazab.art/estimate" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/estimate" }],
  }),
  component: EstimatePage,
});
