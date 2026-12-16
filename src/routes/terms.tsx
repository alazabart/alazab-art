import { createFileRoute } from "@tanstack/react-router";
import LegalDocumentPage from "@/components/pages/legal/LegalDocumentPage";

const title = "الشروط والأحكام | العزب ارت — ALAZAB ART";
const description =
  "الشروط والأحكام المنظمة لاستخدام بوابة العزب ارت (ALAZAB ART)، ومعرض الأعمال ثلاثي الأبعاد، وعروض الأسعار، والتوقيع الإلكتروني AZ-SIGN.";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://alazab.art/terms" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/terms" }],
  }),
  component: TermsRoute,
});

function TermsRoute() {
  return <LegalDocumentPage docKey="terms" />;
}
