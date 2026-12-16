import { createFileRoute } from "@tanstack/react-router";
import SharePage from "@/components/pages/files/SharePage";
import { resolveShare } from "@/lib/share.functions";

export const Route = createFileRoute("/share/$token")({
  loader: ({ params }) => resolveShare({ data: { token: params.token } }),
  staleTime: Infinity,
  head: () => ({
    meta: [
      { title: "مستند مُشارك | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content: "مستند مُشارك من منصة العزب ارت (ALAZAB ART) برابط محدود المدة.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "مستند مُشارك | العزب ارت — ALAZAB ART" },
      { property: "og:description", content: "مستند مُشارك من منصة العزب ارت (ALAZAB ART)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SharePage,
});
