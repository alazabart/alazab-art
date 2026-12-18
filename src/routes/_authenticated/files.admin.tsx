import { createFileRoute } from "@tanstack/react-router";
import AdminConsolePage from "@/components/pages/files/AdminConsolePage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/admin")({
  head: () =>
    privateHead(
      "الإدارة التنفيذية",
      "لوحة إدارة المنصة، الصلاحيات، المشروعات، سجل التدقيق والمالية.",
    ),
  component: AdminConsolePage,
});
