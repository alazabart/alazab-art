import { createFileRoute } from "@tanstack/react-router";
import AuthPage from "@/components/pages/files/AuthPage";

type AuthSearch = { redirect?: string };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  head: () => ({
    meta: [
      { title: "تسجيل الدخول | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content: "دخول موظفي وعملاء العزب ارت إلى منصة مستندات وملفات مشروعات ALAZAB ART.",
      },
      { property: "og:title", content: "تسجيل الدخول | العزب ارت — ALAZAB ART" },
      { property: "og:description", content: "دخول موظفي وعملاء العزب ارت إلى منصة ALAZAB ART." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});
