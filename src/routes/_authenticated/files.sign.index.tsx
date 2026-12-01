import { createFileRoute } from "@tanstack/react-router";
import { SignDashboardPage } from "@/components/pages/sign/SignDashboardPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/sign/")({
  head: () =>
    privateHead(
      "توقيع المستندات — AZ-SIGN",
      "إدارة مستندات التوقيع الإلكتروني وحالاتها وتوقيعك المحفوظ.",
    ),
  component: SignDashboardPage,
});
