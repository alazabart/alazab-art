import { createFileRoute } from "@tanstack/react-router";
import { SignPortalPage } from "@/components/pages/sign/SignPortalPage";

export const Route = createFileRoute("/sign/$token")({
  head: () => ({
    meta: [
      { title: "توقيع مستند — AZ-SIGN | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content: "بوابة التوقيع الإلكتروني الآمنة لمستندات العزب ارت (شركة العزب للمقاولات).",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "توقيع مستند — AZ-SIGN | العزب ارت — ALAZAB ART" },
      { property: "og:description", content: "بوابة التوقيع الإلكتروني لمستندات العزب ارت." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: SignPortalRoute,
});

function SignPortalRoute() {
  const { token } = Route.useParams();
  return <SignPortalPage token={token} />;
}
