import { createFileRoute } from "@tanstack/react-router";
import GoogleDocsPage from "@/components/pages/files/GoogleDocsPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/gdocs")({
  head: () =>
    privateHead("Google Docs", "قراءة وإنشاء وتحرير مستندات Google Docs داخل مساحة عمل العزب ارت."),
  component: GoogleDocsPage,
});
