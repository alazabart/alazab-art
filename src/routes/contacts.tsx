import { createFileRoute } from "@tanstack/react-router";
import Contacts from "@/components/pages/Contacts";

export const Route = createFileRoute("/contacts")({
  head: () => ({
    meta: [
      { title: "جهات اتصال جوجل | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content:
          "ربط مباشر مع Google Contacts لإدارة دليل العملاء والشركاء داخل منصة العزب ارت (ALAZAB ART).",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "جهات اتصال جوجل | العزب ارت — ALAZAB ART" },
      {
        property: "og:description",
        content: "دليل جهات اتصال جوجل المرتبط بمنصة العزب ارت.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contacts,
});
