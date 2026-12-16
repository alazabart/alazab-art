import { createFileRoute } from "@tanstack/react-router";
import { CreateDocumentPage } from "@/components/pages/documents/CreateDocumentPage";

interface CreateDocSearch {
  template?: string;
  project?: string;
  edit?: string;
}

export const Route = createFileRoute("/_authenticated/files/docs/create")({
  validateSearch: (search: Record<string, unknown>): CreateDocSearch => ({
    ...(typeof search["template"] === "string" && search["template"]
      ? { template: search["template"] }
      : {}),
    ...(typeof search["project"] === "string" && search["project"]
      ? { project: search["project"] }
      : {}),
    ...(typeof search["edit"] === "string" && search["edit"] ? { edit: search["edit"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "إنشاء مستند | العزب ارت — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CreateDocumentRoute,
});

function CreateDocumentRoute() {
  const { template, project, edit } = Route.useSearch();
  return (
    <CreateDocumentPage
      initialTemplateId={template}
      initialProjectId={project}
      editDocumentId={edit}
    />
  );
}
