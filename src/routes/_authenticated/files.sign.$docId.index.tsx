import { createFileRoute } from "@tanstack/react-router";
import { SignDocumentDetailPage } from "@/components/pages/sign/SignDocumentDetailPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/sign/$docId/")({
  head: () =>
    privateHead(
      "تفاصيل مستند التوقيع — AZ-SIGN",
      "متابعة حالة التوقيع والمستلمين وسجل المراجعة والتحقق.",
    ),
  component: SignDocumentDetailRoute,
});

function SignDocumentDetailRoute() {
  const { docId } = Route.useParams();
  return <SignDocumentDetailPage docId={docId} />;
}
