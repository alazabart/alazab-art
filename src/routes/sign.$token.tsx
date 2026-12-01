import { createFileRoute } from "@tanstack/react-router";
import { SignPortalPage } from "@/components/pages/sign/SignPortalPage";

export const Route = createFileRoute("/sign/$token")({
  head: () => ({
    meta: [
      { title: "توقيع مستند — AZ-SIGN | العزب للمقاولات" },
      {
        name: "description",
        content: "بوابة التوقيع الإلكتروني الآمنة لمستندات شركة العزب للمقاولات.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "توقيع مستند — AZ-SIGN" },
      { property: "og:description", content: "بوابة التوقيع الإلكتروني لمستندات العزب." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: SignPortalRoute,
});

function SignPortalRoute() {
  const { token } = Route.useParams();
  return <SignPortalPage token={token} />;
}
