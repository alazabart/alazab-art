import { createFileRoute } from "@tanstack/react-router";
import Docs from "@/components/pages/Docs";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "مستندات جوجل | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content:
          "ربط مباشر مع Google Docs لإنشاء ومراجعة وتحرير المستندات عبر منصة العزب ارت (ALAZAB ART).",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "مستندات جوجل | العزب ارت — ALAZAB ART" },
      {
        property: "og:description",
        content: "قراءة وإنشاء وتحرير مستندات Google Docs داخل منصة العزب ارت.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Docs,
});
