/**
 * Shared origin-allowlisted CORS helper for Supabase Edge Functions.
 * Restricts browser cross-origin requests to official ALAZAB domains and
 * optional comma-separated ALLOWED_ORIGINS env overrides while leaving
 * non-browser server-to-server callers (MCP, webhooks, curl) unaffected.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  "https://alazab.art",
  "https://www.alazab.art",
  "https://alazab.cloud",
  "http://localhost:3000",
  "http://localhost:4100",
];

function getAllowedOrigins(): Set<string> {
  const configured = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured]);
}

export function buildCorsHeaders(
  request: Request | null,
  allowHeaders: string,
  allowMethods = "POST, GET, OPTIONS",
  exposeHeaders?: string,
): Record<string, string> {
  const allowed = getAllowedOrigins();
  const origin = request?.headers.get("origin")?.trim().replace(/\/+$/, "") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": allowMethods,
    "Access-Control-Allow-Headers": allowHeaders,
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  if (exposeHeaders) {
    headers["Access-Control-Expose-Headers"] = exposeHeaders;
  }
  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  } else if (!origin) {
    headers["Access-Control-Allow-Origin"] = "https://alazab.art";
  }
  return headers;
}

export function withCors(
  request: Request,
  res: Response,
  allowHeaders: string,
  allowMethods = "POST, GET, OPTIONS",
  exposeHeaders?: string,
): Response {
  const headers = new Headers(res.headers);
  headers.delete("Access-Control-Allow-Origin");
  const cors = buildCorsHeaders(request, allowHeaders, allowMethods, exposeHeaders);
  for (const [k, v] of Object.entries(cors)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}
