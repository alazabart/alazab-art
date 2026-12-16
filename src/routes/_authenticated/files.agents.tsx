import { createFileRoute } from "@tanstack/react-router";
import { FoundryAgentsPage } from "@/components/pages/foundry/FoundryAgentsPage";

export const Route = createFileRoute("/_authenticated/files/agents")({
  validateSearch: (search: Record<string, unknown>): { agent?: string } => {
    const agent = typeof search["agent"] === "string" ? search["agent"].trim() : undefined;
    return agent ? { agent } : {};
  },
  head: () => ({
    meta: [
      { title: "وكلاء الذكاء الاصطناعي (Foundry) | العزب ارت — ALAZAB ART" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: FoundryAgentsRoute,
});

function FoundryAgentsRoute() {
  const { agent } = Route.useSearch();
  return <FoundryAgentsPage initialAgentId={agent} />;
}
