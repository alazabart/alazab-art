import { createFileRoute } from "@tanstack/react-router";
import { BotAgentsPage } from "@/components/pages/bot/BotAgentsPage";

export const Route = createFileRoute("/_authenticated/files/agents")({
  validateSearch: (search: Record<string, unknown>): { agent?: string } => {
    const agent = typeof search["agent"] === "string" ? search["agent"].trim() : undefined;
    return agent ? { agent } : {};
  },
  head: () => ({
    meta: [
      { title: "البوت الذكي والمساعدون | العزب ارت — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: BotAgentsRoute,
});

function BotAgentsRoute() {
  const { agent } = Route.useSearch();
  return <BotAgentsPage initialAgentId={agent} />;
}
