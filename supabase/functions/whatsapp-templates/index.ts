// Submit WhatsApp message templates to Meta for approval, sync statuses, delete.
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildCorsHeaders, withCors } from "../_shared/cors.ts";

const GRAPH = "https://graph.facebook.com/v21.0";
const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function serve(req: Request): Promise<Response> {
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const tokenJwt = auth.slice(7).trim();
    const { data: userData, error: userErr } = await admin.auth.getUser(tokenJwt);
    if (userErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);
    const userId = userData.user.id;

    const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", userId);
    const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
    const isAdmin = roles.includes("admin");
    const isStaff = isAdmin || roles.includes("staff");
    if (!isStaff) return json({ error: "Forbidden" }, 403);

    const body = (await req.json().catch(() => ({}))) as {
      action?: unknown;
      template_id?: unknown;
      account_id?: unknown;
    };
    const action = String(body.action ?? "");
    const templateId = typeof body.template_id === "string" ? body.template_id : null;
    const accountId = typeof body.account_id === "string" ? body.account_id : null;
    if (!["submit", "sync", "delete"].includes(action)) return json({ error: "invalid action" }, 400);

    let tpl: Record<string, unknown> | null = null;
    if (templateId) {
      const tplQuery = admin.from("message_templates").select("*").eq("id", templateId);
      const { data } = await (isAdmin
        ? tplQuery.maybeSingle()
        : tplQuery.eq("user_id", userId).maybeSingle());
      if (!data) return json({ error: "القالب غير موجود" }, 404);
      tpl = data as Record<string, unknown>;
    }
    const accId = (typeof tpl?.account_id === "string" ? tpl.account_id : null) ?? accountId;
    if (!accId) return json({ error: "اختر رقم واتساب مرتبطاً بالقالب" }, 400);
    const { data: acc } = await admin.from("whatsapp_accounts").select("id,waba_id").eq("id", accId).maybeSingle();
    if (!acc) return json({ error: "الرقم غير موجود" }, 404);
    if (!acc.waba_id) return json({ error: "أضف معرّف حساب واتساب للأعمال (WABA ID) لهذا الرقم" }, 400);
    const { data: sec } = await admin.from("whatsapp_account_secrets").select("access_token").eq("account_id", acc.id).maybeSingle();
    const token = sec?.access_token ?? Deno.env.get("WHATSAPP_ACCESS_TOKEN");
    if (!token) return json({ error: "توكن ميتا غير مُعد على الخادم" }, 400);
    const H = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

    if (action === "submit") {
      if (!tpl) return json({ error: "template_id مطلوب" }, 400);
      const res = await fetch(`${GRAPH}/${acc.waba_id}/message_templates`, {
        method: "POST", headers: H,
        body: JSON.stringify({ name: tpl.name, language: tpl.language, category: tpl.category, components: tpl.components }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = out?.error?.error_user_msg ?? out?.error?.message ?? "رفضت ميتا الطلب";
        await admin.from("message_templates").update({ status: "ERROR", rejection_reason: msg }).eq("id", tpl.id);
        return json({ error: msg, status: res.status, details: out }, 400);
      }
      await admin.from("message_templates").update({
        status: out.status ?? "PENDING", meta_template_id: out.id, rejection_reason: null, submitted_at: new Date().toISOString(),
      }).eq("id", tpl.id);
      return json({ ok: true, status: out.status ?? "PENDING" });
    }

    if (action === "sync") {
      const res = await fetch(`${GRAPH}/${acc.waba_id}/message_templates?fields=id,name,language,status,rejected_reason&limit=200`, { headers: H });
      const out = (await res.json().catch(() => ({}))) as {
        data?: Array<{ id?: string; name?: string; language?: string; status?: string; rejected_reason?: string }>;
        error?: { message?: string };
      };
      if (!res.ok) return json({ error: out?.error?.message ?? "تعذرت المزامنة", details: out }, 400);
      const { data: local } = await admin.from("message_templates").select("id,name,language").eq("account_id", acc.id);
      let updated = 0;
      for (const t of local ?? []) {
        const remote = (out.data ?? []).find((r) => r.name === t.name && r.language === t.language);
        if (!remote) continue;
        await admin.from("message_templates").update({
          status: remote.status, meta_template_id: remote.id,
          rejection_reason: remote.rejected_reason && remote.rejected_reason !== "NONE" ? remote.rejected_reason : null,
        }).eq("id", t.id);
        updated++;
      }
      return json({ ok: true, updated });
    }

    // delete
    if (!tpl) return json({ error: "template_id مطلوب" }, 400);
    if (tpl.meta_template_id) {
      const res = await fetch(`${GRAPH}/${acc.waba_id}/message_templates?name=${encodeURIComponent(tpl.name)}`, { method: "DELETE", headers: H });
      if (!res.ok) { const out = await res.json().catch(() => ({})); return json({ error: out?.error?.message ?? "تعذر الحذف من ميتا" }, 400); }
    }
    await admin.from("message_templates").delete().eq("id", tpl.id);
    return json({ ok: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "خطأ غير متوقع" }, 500);
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  const reqCors = buildCorsHeaders(req, ALLOW_HEADERS, "POST, OPTIONS");
  if (req.method === "OPTIONS") return new Response("ok", { headers: reqCors });
  const res = await serve(req);
  return withCors(req, res, ALLOW_HEADERS, "POST, OPTIONS");
});
