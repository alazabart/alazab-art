import { createFileRoute } from "@tanstack/react-router";

const APP_VERSION = "1.0.0";

function isLoopbackDiagnosticRequest(request: Request): boolean {
  if (process.env["NODE_ENV"] !== "production") return true;
  // Requests proxied through Nginx carry x-forwarded-for / x-real-ip from public clients.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded && forwarded !== "127.0.0.1" && forwarded !== "::1") {
    return false;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp !== "127.0.0.1" && realIp !== "::1") {
    return false;
  }
  try {
    const hostname = new URL(request.url).hostname.toLowerCase();
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1";
  } catch {
    return false;
  }
}

export function buildHealthPayload(includeDetailedChecks: boolean) {
  const base = {
    status: "ok" as const,
    app: "alazab-art",
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
  };

  if (!includeDetailedChecks) {
    return base;
  }

  return {
    ...base,
    checks: {
      supabase: Boolean(
        process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_PUBLISHABLE_KEY"]?.trim(),
      ),
      supabaseAdmin: Boolean(
        process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
      ),
      aiEngine: Boolean(
        process.env["GEMINI_API_KEY"]?.trim() ||
        (process.env["AZURE_AI_FOUNDRY_ENDPOINT"]?.trim() &&
          process.env["AZURE_AI_FOUNDRY_API_KEY"]?.trim()),
      ),
      whatsapp: Boolean(
        process.env["WHATSAPP_PHONE_NUMBER_ID"]?.trim() &&
        process.env["WHATSAPP_ACCESS_TOKEN"]?.trim(),
      ),
      daftra: Boolean(process.env["DAFTRA_API_KEY"]?.trim()),
      daftraWebhook: Boolean(process.env["DAFTRA_WEBHOOK_SECRET"]?.trim()),
    },
  };
}

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: ({ request }) =>
        Response.json(buildHealthPayload(isLoopbackDiagnosticRequest(request)), {
          status: 200,
          headers: {
            "cache-control": "no-store, max-age=0",
          },
        }),
    },
  },
});
