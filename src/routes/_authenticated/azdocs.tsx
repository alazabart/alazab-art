import { createFileRoute } from "@tanstack/react-router";
import { AzDocsPage } from "@/components/pages/documents/AzDocsPage";

export const Route = createFileRoute("/_authenticated/azdocs")({
  head: () => ({
    meta: [
      { title: "الفواتير وعروض الأسعار | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content: "فواتير وعروض أسعار دفترة بقالب العزب ارت (ALAZAB ART) الرسمي للطباعة A4.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "الفواتير وعروض الأسعار | العزب ارت — ALAZAB ART" },
      { property: "og:description", content: "مستندات المبيعات من دفترة بقالب الطباعة الرسمي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AzDocsPage,
});
