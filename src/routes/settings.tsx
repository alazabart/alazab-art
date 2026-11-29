import { createFileRoute } from "@tanstack/react-router";
import Settings from "@/components/pages/Settings";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "إعدادات البوابة والنطاق | ALAZAB ART" },
      {
        name: "description",
        content: "إدارة دليل خدمات ALAZAB ART وإعدادات الإطلاق والنطاق الرسمي alazab.art.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "إعدادات البوابة والنطاق | ALAZAB ART" },
      { property: "og:description", content: "إدارة دليل خدمات وإعدادات ALAZAB ART." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Settings,
});
