import { createFileRoute } from "@tanstack/react-router";

const APP_VERSION = "1.0.0";

function buildHealthPayload() {
  return {
    status: "ok" as const,
    app: "alazab-art",
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    checks: {
      supabase: Boolean(
        process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_PUBLISHABLE_KEY"]?.trim(),
      ),
      supabaseAdmin: Boolean(
        process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
      ),
      aiGateway: Boolean(
        process.env["GEMINI_API_KEY"]?.trim() ||
        process.env["LOVABLE_API_KEY"]?.trim() ||
        (process.env["AZURE_AI_FOUNDRY_ENDPOINT"]?.trim() &&
          process.env["AZURE_AI_FOUNDRY_API_KEY"]?.trim()),
      ),
      whatsapp: Boolean(
        process.env["WHATSAPP_PHONE_NUMBER_ID"]?.trim() &&
        process.env["WHATSAPP_ACCESS_TOKEN"]?.trim(),
      ),
      daftra: Boolean(
        process.env["LOVABLE_API_KEY"]?.trim() && process.env["UDC_DAFTRA_API_KEY"]?.trim(),
      ),
    },
  };
}

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: () =>
        Response.json(buildHealthPayload(), {
          status: 200,
          headers: {
            "cache-control": "no-store, max-age=0",
          },
        }),
    },
  },
});
