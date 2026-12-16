import { createFileRoute } from "@tanstack/react-router";
import LegalDocumentPage from "@/components/pages/legal/LegalDocumentPage";

const title = "الإشعار القانوني والملكية الفكرية | العزب ارت — ALAZAB ART";
const description =
  "الإفصاح المؤسسي والبيانات الضريبية الرسمية، وحقوق الملكية الفكرية، وضوابط الاستخدام والامتثال لمنصة العزب ارت (ALAZAB ART).";

export const Route = createFileRoute("/legal")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://alazab.art/legal" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/legal" }],
  }),
  component: LegalRoute,
});

function LegalRoute() {
  return <LegalDocumentPage docKey="legal" />;
}
