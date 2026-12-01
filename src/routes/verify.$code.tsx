import { createFileRoute } from "@tanstack/react-router";
import { SignVerifyPage } from "@/components/pages/sign/SignVerifyPage";

export const Route = createFileRoute("/verify/$code")({
  head: () => ({
    meta: [
      { title: "نتيجة التحقق من مستند — AZ-SIGN | العزب للمقاولات" },
      { name: "description", content: "التحقق الفوري من أصالة وسلامة مستند موقّع عبر AZ-SIGN." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "نتيجة التحقق من مستند — AZ-SIGN" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: VerifyCodeRoute,
});

function VerifyCodeRoute() {
  const { code } = Route.useParams();
  return <SignVerifyPage code={code} />;
}
