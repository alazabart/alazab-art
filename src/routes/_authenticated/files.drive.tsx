import { createFileRoute } from "@tanstack/react-router";
import DrivePage from "@/components/pages/files/DrivePage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/drive")({
  head: () =>
    privateHead("Google Drive", "تصفح وإدارة ورفع ملفات Google Drive داخل مساحة عمل العزب ارت."),
  component: DrivePage,
});
