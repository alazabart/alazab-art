// Direct server-only Daftra API2 client.
// Connects directly to https://<DAFTRA_SUBDOMAIN>.daftra.com/api2 using DAFTRA_API_KEY.

import { ensureRuntimeEnvLoaded, getRuntimeEnvSync } from "@/lib/config/env.server";

const DEFAULT_DAFTRA_SUBDOMAIN = "alazab-co";
const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export class DaftraError extends Error {
  constructor(
    public code: "not_configured" | "unauthorized" | "not_found" | "rate_limited" | "upstream",
    message: string,
  ) {
    super(message);
  }
}

export function resolveDaftraSubdomain(raw?: string): string {
  const candidate = (raw ?? getRuntimeEnvSync("DAFTRA_SUBDOMAIN") ?? DEFAULT_DAFTRA_SUBDOMAIN)
    .trim()
    .toLowerCase();
  if (!SUBDOMAIN_RE.test(candidate)) {
    throw new DaftraError("not_configured", "Invalid DAFTRA_SUBDOMAIN format.");
  }
  return candidate;
}

export function buildDaftraApiUrl(
  path: string,
  query: Record<string, string | number | undefined> = {},
  subdomainOverride?: string,
): string {
  if (!path.startsWith("/") || path.includes("..") || path.includes("://")) {
    throw new DaftraError("upstream", "Invalid Daftra API endpoint path.");
  }
  const subdomain = resolveDaftraSubdomain(subdomainOverride);
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== "") params.set(k, String(v));
  }
  const qs = params.size ? `?${params}` : "";
  return `https://${subdomain}.daftra.com/api2${path}${qs}`;
}

export function daftraConfigured(): boolean {
  const apiKey = getRuntimeEnvSync("DAFTRA_API_KEY");
  if (!apiKey) return false;
  try {
    resolveDaftraSubdomain();
    return true;
  } catch {
    return false;
  }
}

/** GET a direct Daftra api2 endpoint such as `/invoices.json`. */
export async function daftraGet(
  path: string,
  query: Record<string, string | number | undefined> = {},
): Promise<Record<string, unknown>> {
  await ensureRuntimeEnvLoaded();
  const apiKey = getRuntimeEnvSync("DAFTRA_API_KEY");
  if (!apiKey) {
    throw new DaftraError(
      "not_configured",
      "Daftra is not connected yet (missing DAFTRA_API_KEY).",
    );
  }

  const url = buildDaftraApiUrl(path, query);

  const res = await fetch(url, {
    headers: {
      APIKEY: apiKey,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`Daftra request failed [${res.status}] ${path}: ${body.slice(0, 500)}`);
    if (res.status === 401 || res.status === 403)
      throw new DaftraError("unauthorized", `Daftra refused the request [${res.status}].`);
    if (res.status === 404) throw new DaftraError("not_found", "Document not found in Daftra.");
    if (res.status === 429)
      throw new DaftraError("rate_limited", "Daftra rate limit reached, try again in a minute.");
    throw new DaftraError("upstream", `Daftra error [${res.status}].`);
  }

  const body = (await res.json()) as Record<string, unknown>;
  if (body["result"] === "failed") {
    console.error(`Daftra reported failure ${path}: ${JSON.stringify(body).slice(0, 500)}`);
    if (Number(body["code"]) === 404)
      throw new DaftraError("not_found", "Document not found in Daftra.");
    throw new DaftraError("upstream", String(body["message"] ?? "Daftra request failed."));
  }
  return body;
}
