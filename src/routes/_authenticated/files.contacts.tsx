import { createFileRoute } from "@tanstack/react-router";
import ContactsPage from "@/components/pages/files/ContactsPage";
import { privateHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/files/contacts")({
  head: () =>
    privateHead(
      "Google Contacts",
      "إدارة وتصفح جهات اتصال Google ودليل المؤسسة داخل مساحة عمل العزب ارت.",
    ),
  component: ContactsPage,
});
