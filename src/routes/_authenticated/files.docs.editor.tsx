import { createFileRoute } from "@tanstack/react-router";
import { TemplateEditorPage } from "@/components/pages/documents/TemplateEditorPage";

interface TemplateEditorSearch {
  template?: string;
}

export const Route = createFileRoute("/_authenticated/files/docs/editor")({
  validateSearch: (search: Record<string, unknown>): TemplateEditorSearch => ({
    ...(typeof search["template"] === "string" && search["template"]
      ? { template: search["template"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "محرر القوالب | العزب ارت — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TemplateEditorRoute,
});

function TemplateEditorRoute() {
  const { template } = Route.useSearch();
  return <TemplateEditorPage initialTemplateId={template} />;
}
