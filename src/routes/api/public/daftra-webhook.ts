import { createFileRoute } from "@tanstack/react-router";

// Daftra webhook receiver (supports direct Daftra calls or forwarding from hooks.alazab.com):
//   Recommended:  send `x-webhook-token: <DAFTRA_WEBHOOK_SECRET>` header
//   Legacy fallback: https://alazab.art/api/public/daftra-webhook?token=<DAFTRA_WEBHOOK_SECRET>
// Without a document id in the payload (or for a scheduler) it re-syncs the newest documents.

function findId(v: unknown, depth = 0): string | null {
  if (!v || typeof v !== "object" || depth > 3) return null;
  const o = v as Record<string, unknown>;
  for (const k of ["id", "invoice_id", "estimate_id", "record_id"]) {
    const x = o[k];
    if ((typeof x === "string" || typeof x === "number") && /^\d{1,12}$/.test(String(x)))
      return String(x);
  }
  for (const k of ["Invoice", "Estimate", "data", "record", "payload"]) {
    const found = findId(o[k], depth + 1);
    if (found) return found;
  }
  return null;
}

function tokenOk(given: string | null, expected: string | undefined) {
  if (!expected || !given) return false;
  const maxLen = Math.max(given.length, expected.length);
  let diff = given.length ^ expected.length;
  for (let i = 0; i < maxLen; i++) {
    const a = i < given.length ? given.charCodeAt(i) : 0;
    const b = i < expected.length ? expected.charCodeAt(i) : 0;
    diff |= a ^ b;
  }
  return diff === 0;
}

async function handle(request: Request) {
  const url = new URL(request.url);
  const headerToken = request.headers.get("x-webhook-token")?.trim() || null;
  const queryToken = url.searchParams.get("token")?.trim() || null;
  const given = headerToken ?? queryToken;
  const { getRuntimeEnv } = await import("@/lib/config/env.server");
  const expectedSecret = await getRuntimeEnv("DAFTRA_WEBHOOK_SECRET");
  if (!tokenOk(given, expectedSecret)) {
    return new Response("Forbidden", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (!headerToken && queryToken) {
    console.warn(
      "[daftra-webhook] Token received via query string; prefer x-webhook-token header.",
    );
  }

  let payload: unknown = null;
  if (request.method === "POST") {
    const text = (await request.text()).slice(0, 200_000);
    try {
      payload = JSON.parse(text);
    } catch {
      payload = Object.fromEntries(new URLSearchParams(text));
    }
  }
  const sync = await import("@/lib/azdocs/sync.server");
  const text = JSON.stringify(payload ?? {}).toLowerCase();
  const kind =
    text.includes("estimate") || url.searchParams.get("kind") === "quote" ? "quote" : "invoice";
  const id = findId(payload) ?? url.searchParams.get("id");
  try {
    if (id && /^\d{1,12}$/.test(id)) {
      await sync.syncOne(kind, id);
      await sync.logRun("webhook", 1, 0, null);
      return Response.json({ ok: true, synced: 1 }, { headers: { "Cache-Control": "no-store" } });
    }
    const r = await sync.syncRecent("webhook-recent", 1);
    return Response.json(
      { ok: true, synced: r.processed, failed: r.failed },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await sync.logRun("webhook", 0, 1, msg).catch(() => {});
    return Response.json({ ok: false }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

export const Route = createFileRoute("/api/public/daftra-webhook")({
  server: {
    handlers: { POST: ({ request }) => handle(request), GET: ({ request }) => handle(request) },
  },
});
