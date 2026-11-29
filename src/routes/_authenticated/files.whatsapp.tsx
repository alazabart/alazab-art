import { createFileRoute } from "@tanstack/react-router";
import { WhatsAppInboxPage } from "@/components/pages/whatsapp/WhatsAppInboxPage";

export const Route = createFileRoute("/_authenticated/files/whatsapp")({
  head: () => ({
    meta: [
      { title: "محادثات واتساب — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: WhatsAppInboxPage,
});
