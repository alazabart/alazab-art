import { createFileRoute } from "@tanstack/react-router";
import { DocumentCenterPage } from "@/components/pages/documents/DocumentCenterPage";

export const Route = createFileRoute("/_authenticated/files/docs/")({
  head: () => ({
    meta: [
      { title: "مركز المستندات | العزب ارت — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: DocumentCenterPage,
});
