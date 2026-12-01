import { createFileRoute } from "@tanstack/react-router";
import { SignEditorPage } from "@/components/pages/sign/SignEditorPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/sign/$docId/edit")({
  head: () =>
    privateHead(
      "تجهيز حقول التوقيع — AZ-SIGN",
      "وضع حقول التوقيع والختم والاعتماد وتعيين المستلمين وإرسال المستند.",
    ),
  component: SignEditorRoute,
});

function SignEditorRoute() {
  const { docId } = Route.useParams();
  return <SignEditorPage docId={docId} />;
}
