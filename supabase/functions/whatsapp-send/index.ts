// WhatsApp Cloud API sender: authenticates the signed-in user, sends via Graph API
// and records the outbound message. Token comes from whatsapp_account_secrets or env.
import { adminClient, GRAPH } from "../_shared/wa.ts";
import { buildCorsHeaders, withCors } from "../_shared/cors.ts";

const ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";
const cors: Record<string, string> = {
  "Access-Control-Allow-Headers": ALLOW_HEADERS,
  "Cache-Control": "no-store",
  Vary: "Origin",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

interface SendBody {
  conversation_id?: string;
  content?: string;
  account_id?: string;
}

async function serve(req: Request): Promise<Response> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const userToken = authHeader.replace(/^Bearer\s+/i, "");
  if (!userToken) return json({ error: "غير مصرح" }, 401);

  const admin = adminClient();
  const { data: userData, error: userError } = await admin.auth.getUser(userToken);
  if (userError || !userData?.user) return json({ error: "جلسة غير صالحة" }, 401);
  const userId = userData.user.id;

  let body: SendBody;
  try {
    body = await req.json() as SendBody;
  } catch {
    return json({ error: "طلب غير صالح" }, 400);
  }
  if (!body.conversation_id || !body.content?.trim()) {
    return json({ error: "conversation_id ونص الرسالة مطلوبان" }, 400);
  }

  // Verify staff/admin role in user_roles so access matches the inbox RLS policies.
  const { data: roleRows } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  const isStaff = (roleRows ?? []).some((r: { role: string }) => r.role === "admin" || r.role === "staff");

  // Conversation must belong to the caller or be accessible to staff.
  const { data: conv } = await admin
    .from("conversations")
    .select("id, user_id, contact_id, account_id")
    .eq("id", body.conversation_id)
    .maybeSingle();
  if (!conv) return json({ error: "المحادثة غير موجودة" }, 404);
  if (conv.user_id !== userId && !isStaff) return json({ error: "غير مصرح بالوصول إلى المحادثة" }, 403);

  const accountId = body.account_id ?? conv.account_id;

  // Resolve the sending number and token (secrets remain strictly server-side).
  let phoneNumberId: string | null = null;
  let token: string | null = null;
  if (accountId) {
    const accountQuery = admin
      .from("whatsapp_accounts")
      .select("phone_number_id, user_id")
      .eq("id", accountId);
    const { data: account } = await (isStaff
      ? accountQuery.maybeSingle()
      : accountQuery.eq("user_id", userId).maybeSingle());
    phoneNumberId = account?.phone_number_id ?? null;
    if (phoneNumberId) {
      const { data: secret } = await admin
        .from("whatsapp_account_secrets")
        .select("access_token")
        .eq("account_id", accountId)
        .maybeSingle();
      token = secret?.access_token ?? null;
    }
  }
  phoneNumberId = phoneNumberId ?? Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ?? null;
  token = token ?? Deno.env.get("WHATSAPP_ACCESS_TOKEN") ?? null;

  if (!phoneNumberId || !token) {
    return json({ error: "لم يتم إعداد رقم واتساب مفعّل للإرسال" }, 400);
  }

  const { data: contact } = await admin.from("contacts").select("phone").eq("id", conv.contact_id).maybeSingle();
  if (!contact?.phone) return json({ error: "جهة الاتصال غير موجودة" }, 404);

  const res = await fetch(`${GRAPH}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: contact.phone,
      type: "text",
      text: { body: body.content.trim() },
    }),
  });

  const payload = await res.json().catch(() => ({})) as { messages?: { id: string }[]; error?: { message: string } };
  if (!res.ok) {
    console.error("send failed", res.status, payload);
    return json({ error: payload?.error?.message ?? "فشل الإرسال إلى واتساب" }, 502);
  }

  const waMessageId = payload.messages?.[0]?.id ?? null;
  const { data: inserted, error: insertError } = await admin
    .from("messages")
    .insert({
      user_id: conv.user_id,
      sent_by: userId,
      conversation_id: conv.id,
      account_id: accountId,
      direction: "outbound",
      content: body.content.trim(),
      status: "sent",
      wa_message_id: waMessageId,
    })
    .select("*")
    .single();
  if (insertError) console.error("record outbound failed", insertError);

  await admin.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conv.id);

  return json({ sent: true, wa_message_id: waMessageId, message: inserted });
}

Deno.serve(async (req: Request): Promise<Response> => {
  const reqCors = buildCorsHeaders(req, ALLOW_HEADERS, "POST, OPTIONS");
  if (req.method === "OPTIONS") return new Response("ok", { headers: reqCors });
  const res = await serve(req);
  return withCors(req, res, ALLOW_HEADERS, "POST, OPTIONS");
});
