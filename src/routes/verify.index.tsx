import { createFileRoute } from "@tanstack/react-router";
import { SignVerifyPage } from "@/components/pages/sign/SignVerifyPage";

export const Route = createFileRoute("/verify/")({
  head: () => ({
    meta: [
      { title: "التحقق من مستند — AZ-SIGN | العزب للمقاولات" },
      {
        name: "description",
        content: "تحقق من أصالة المستندات الموقّعة إلكترونياً عبر رمز التحقق أو بصمة الملف SHA-256.",
      },
      { property: "og:title", content: "التحقق من مستند — AZ-SIGN" },
      { property: "og:description", content: "تحقق من أصالة المستندات الموقّعة إلكترونياً." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: VerifyIndexRoute,
});

function VerifyIndexRoute() {
  return <SignVerifyPage />;
}
