import { createFileRoute } from "@tanstack/react-router";
import LegalDocumentPage from "@/components/pages/legal/LegalDocumentPage";

const title = "سياسة الخصوصية وحماية البيانات | العزب ارت — ALAZAB ART";
const description =
  "سياسة الخصوصية لمنصة العزب ارت (ALAZAB ART): جمع البيانات الهندسية والشخصية، أساس المعالجة، التوقيع الإلكتروني AZ-SIGN، وحقوق أصحاب البيانات.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://alazab.art/privacy" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/privacy" }],
  }),
  component: PrivacyRoute,
});

function PrivacyRoute() {
  return <LegalDocumentPage docKey="privacy" />;
}
