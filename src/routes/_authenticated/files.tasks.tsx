import { createFileRoute } from "@tanstack/react-router";
import TasksPage from "@/components/pages/files/TasksPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/tasks")({
  head: () =>
    privateHead("Google Tasks", "إدارة ومتابعة قوائم مهام Google Tasks داخل مساحة عمل العزب ارت."),
  component: TasksPage,
});
