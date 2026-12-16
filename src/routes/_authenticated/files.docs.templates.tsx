import { createFileRoute } from "@tanstack/react-router";
import { TemplateLibraryPage } from "@/components/pages/documents/TemplateLibraryPage";

export const Route = createFileRoute("/_authenticated/files/docs/templates")({
  head: () => ({
    meta: [
      { title: "مكتبة القوالب | العزب ارت — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TemplateLibraryPage,
});
