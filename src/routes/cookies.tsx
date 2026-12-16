import { createFileRoute } from "@tanstack/react-router";
import LegalDocumentPage from "@/components/pages/legal/LegalDocumentPage";

const title = "سياسة ملفات الارتباط (الكوكيز) | العزب ارت — ALAZAB ART";
const description =
  "تعرف على ملفات الارتباط والتخزين المحلي المستخدمة في منصة العزب ارت (ALAZAB ART) وأدر تفضيلات المتصفح بوضوح كامل.";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://alazab.art/cookies" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/cookies" }],
  }),
  component: CookiesRoute,
});

function CookiesRoute() {
  return <LegalDocumentPage docKey="cookies" />;
}
