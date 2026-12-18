import { createFileRoute } from "@tanstack/react-router";
import Tasks from "@/components/pages/Tasks";

export const Route = createFileRoute("/tasks")({
  head: () => ({
    meta: [
      { title: "مهام جوجل | العزب ارت — ALAZAB ART" },
      {
        name: "description",
        content:
          "ربط مباشر مع Google Tasks لإدارة قوائم المهام ومتابعة مواعيد التنفيذ داخل منصة العزب ارت (ALAZAB ART).",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "مهام جوجل | العزب ارت — ALAZAB ART" },
      {
        property: "og:description",
        content: "متابعة وإدارة مهام جوجل وقوائم الأعمال المرتبطة بمنصة العزب ارت.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tasks,
});
