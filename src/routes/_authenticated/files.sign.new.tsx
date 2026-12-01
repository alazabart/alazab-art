import { createFileRoute } from "@tanstack/react-router";
import { SignNewDocumentPage } from "@/components/pages/sign/SignNewDocumentPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/sign/new")({
  head: () =>
    privateHead("مستند توقيع جديد — AZ-SIGN", "رفع ملف PDF وتجهيز مستند جديد للتوقيع الإلكتروني."),
  component: SignNewDocumentPage,
});
