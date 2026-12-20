import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getRuntimeEnv } from "@/lib/config/env.server";
import {
  DEFAULT_NOTIFICATION_RULES,
  createDefaultNotificationSettings,
  getEventMeta,
  normalizeWhatsAppPhone,
  renderNotificationMessage,
  type WAConnectionStatus,
  type WADeliveryMode,
  type WANotificationEvent,
  type WANotificationLog,
  type WANotificationSettings,
} from "./notifications";

const GRAPH_VERSION = "v22.0";
const BUCKET = "project-files";
const STORAGE_PREFIX = "_wanotify";
const LOCAL_BASE_DIR = path.resolve(process.cwd(), ".azsign-data", "wanotify");
const SETTINGS_FILE = "settings.json";
const LOGS_FILE = "logs.json";
const MAX_LOGS = 200;
const PHONE_ID_RE = /^\d{5,30}$/;
const TEMPLATE_NAME_RE = /^[a-z0-9_]{1,128}$/;
const TEMPLATE_LANG_RE = /^[a-z]{2}(_[A-Z]{2})?$/;

function hasSupabaseStorage(): boolean {
  return Boolean(
    process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
  );
}

function resolveSafeLocalPath(relPath: string): string {
  const cleaned = relPath.replace(/^\/+/, "");
  const resolved = path.resolve(LOCAL_BASE_DIR, cleaned);
  if (!resolved.startsWith(LOCAL_BASE_DIR + path.sep)) {
    throw new Error("Invalid notification storage path");
  }
  return resolved;
}

async function readJson<T>(relPath: string): Promise<T | null> {
  if (hasSupabaseStorage()) {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .download(`${STORAGE_PREFIX}/${relPath}`);
    if (error || !data) return null;
    try {
      return JSON.parse(await data.text()) as T;
    } catch {
      return null;
    }
  }
  try {
    const raw = await readFile(resolveSafeLocalPath(relPath), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJson(relPath: string, value: unknown): Promise<void> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  if (hasSupabaseStorage()) {
    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(`${STORAGE_PREFIX}/${relPath}`, bytes, {
        contentType: "application/json",
        upsert: true,
      });
    if (error) throw new Error(`Notification storage write failed: ${error.message}`);
    return;
  }
  const full = resolveSafeLocalPath(relPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

function maskPhoneNumberId(id: string | null): string | null {
  if (!id) return null;
  if (id.length <= 6) return "••••••";
  return `${id.slice(0, 3)}••••${id.slice(-3)}`;
}

interface ResolvedCredentials {
  phoneNumberId: string | null;
  accessToken: string | null;
  accountId: string | null;
  displayName: string | null;
  displayPhone: string | null;
  source: "database" | "env" | "none";
}

async function resolveWhatsAppCredentials(
  preferredAccountId?: string | null,
): Promise<ResolvedCredentials> {
  if (hasSupabaseStorage()) {
    try {
      let query = supabaseAdmin
        .from("whatsapp_accounts")
        .select("id, display_name, display_phone, phone_number_id, is_active")
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(10);

      if (preferredAccountId) {
        query = supabaseAdmin
          .from("whatsapp_accounts")
          .select("id, display_name, display_phone, phone_number_id, is_active")
          .eq("id", preferredAccountId)
          .limit(1);
      }

      const { data: accounts } = await query;
      const chosen = accounts?.[0];
      if (chosen?.phone_number_id) {
        const { data: secret } = await supabaseAdmin
          .from("whatsapp_account_secrets")
          .select("access_token")
          .eq("account_id", chosen.id)
          .maybeSingle();

        const fallbackToken = await getRuntimeEnv("WHATSAPP_ACCESS_TOKEN");
        const token = secret?.access_token?.trim() || fallbackToken || null;
        if (token) {
          return {
            phoneNumberId: chosen.phone_number_id.trim(),
            accessToken: token,
            accountId: chosen.id,
            displayName: chosen.display_name,
            displayPhone: chosen.display_phone,
            source: "database",
          };
        }
      }
    } catch {
      // Fall through to env variables
    }
  }

  const [envPhoneId, envToken] = await Promise.all([
    getRuntimeEnv("WHATSAPP_PHONE_NUMBER_ID"),
    getRuntimeEnv("WHATSAPP_ACCESS_TOKEN"),
  ]);
  if (envPhoneId && envToken) {
    return {
      phoneNumberId: envPhoneId,
      accessToken: envToken,
      accountId: null,
      displayName: "ALAZAB WhatsApp Cloud API",
      displayPhone: null,
      source: "env",
    };
  }

  return {
    phoneNumberId: null,
    accessToken: null,
    accountId: null,
    displayName: null,
    displayPhone: null,
    source: "none",
  };
}

export async function getNotificationSettingsServer(): Promise<WANotificationSettings> {
  const saved = await readJson<Partial<WANotificationSettings>>(SETTINGS_FILE);
  const defaults = createDefaultNotificationSettings();
  if (!saved) return defaults;

  const mergedRules = { ...defaults.rules };
  if (saved.rules && typeof saved.rules === "object") {
    for (const key of Object.keys(DEFAULT_NOTIFICATION_RULES) as WANotificationEvent[]) {
      const incoming = saved.rules[key];
      if (incoming) {
        mergedRules[key] = {
          enabled:
            typeof incoming.enabled === "boolean" ? incoming.enabled : defaults.rules[key].enabled,
          mode: incoming.mode === "template" ? "template" : "text",
          templateName:
            typeof incoming.templateName === "string"
              ? incoming.templateName.trim().slice(0, 128)
              : defaults.rules[key].templateName,
          templateLanguage:
            typeof incoming.templateLanguage === "string" &&
            TEMPLATE_LANG_RE.test(incoming.templateLanguage)
              ? incoming.templateLanguage
              : defaults.rules[key].templateLanguage,
          messageTemplate:
            typeof incoming.messageTemplate === "string" && incoming.messageTemplate.trim()
              ? incoming.messageTemplate.slice(0, 1500)
              : defaults.rules[key].messageTemplate,
        };
      }
    }
  }

  return {
    enabled: typeof saved.enabled === "boolean" ? saved.enabled : defaults.enabled,
    accountId:
      typeof saved.accountId === "string" && saved.accountId.trim() ? saved.accountId : null,
    defaultAdminPhone:
      typeof saved.defaultAdminPhone === "string"
        ? saved.defaultAdminPhone.trim().slice(0, 32)
        : "",
    rules: mergedRules,
    updatedAt: typeof saved.updatedAt === "string" ? saved.updatedAt : defaults.updatedAt,
  };
}

export async function saveNotificationSettingsServer(
  next: Omit<WANotificationSettings, "updatedAt">,
): Promise<WANotificationSettings> {
  const sanitized: WANotificationSettings = {
    enabled: Boolean(next.enabled),
    accountId: next.accountId?.trim() || null,
    defaultAdminPhone: next.defaultAdminPhone.trim().slice(0, 32),
    rules: { ...createDefaultNotificationSettings().rules },
    updatedAt: new Date().toISOString(),
  };

  for (const key of Object.keys(DEFAULT_NOTIFICATION_RULES) as WANotificationEvent[]) {
    const incoming = next.rules[key];
    if (!incoming) continue;
    sanitized.rules[key] = {
      enabled: Boolean(incoming.enabled),
      mode: incoming.mode === "template" ? "template" : "text",
      templateName: incoming.templateName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 128),
      templateLanguage: TEMPLATE_LANG_RE.test(incoming.templateLanguage.trim())
        ? incoming.templateLanguage.trim()
        : "ar",
      messageTemplate:
        incoming.messageTemplate.trim().slice(0, 1500) ||
        DEFAULT_NOTIFICATION_RULES[key].messageTemplate,
    };
  }

  await writeJson(SETTINGS_FILE, sanitized);
  return sanitized;
}

export async function getNotificationLogsServer(): Promise<WANotificationLog[]> {
  const logs = await readJson<WANotificationLog[]>(LOGS_FILE);
  return Array.isArray(logs) ? logs : [];
}

async function appendNotificationLog(entry: WANotificationLog): Promise<void> {
  try {
    const existing = await getNotificationLogsServer();
    const updated = [entry, ...existing].slice(0, MAX_LOGS);
    await writeJson(LOGS_FILE, updated);
  } catch (err) {
    console.error("[wa-notify] failed to persist delivery log:", err);
  }
}

export async function getNotificationStatusServer(): Promise<{
  settings: WANotificationSettings;
  connection: WAConnectionStatus;
  logs: WANotificationLog[];
}> {
  const settings = await getNotificationSettingsServer();
  const [creds, logs] = await Promise.all([
    resolveWhatsAppCredentials(settings.accountId),
    getNotificationLogsServer(),
  ]);

  return {
    settings,
    connection: {
      configured: Boolean(creds.phoneNumberId && creds.accessToken),
      source: creds.source,
      accountId: creds.accountId,
      displayName: creds.displayName,
      displayPhone: creds.displayPhone,
      phoneNumberIdMasked: maskPhoneNumberId(creds.phoneNumberId),
    },
    logs,
  };
}

async function recordInWhatsAppInbox(opts: {
  actingUserId?: string | null | undefined;
  accountId: string | null;
  phone: string;
  recipientName: string | null;
  content: string;
  waMessageId: string | null;
}) {
  if (!hasSupabaseStorage() || !opts.actingUserId) return;
  try {
    let contactId: string | null = null;
    const { data: existingContact } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("user_id", opts.actingUserId)
      .eq("phone", opts.phone)
      .maybeSingle();

    if (existingContact?.id) {
      contactId = existingContact.id;
    } else {
      const { data: createdContact } = await supabaseAdmin
        .from("contacts")
        .insert({
          user_id: opts.actingUserId,
          account_id: opts.accountId,
          phone: opts.phone,
          display_name: opts.recipientName || opts.phone,
        })
        .select("id")
        .single();
      contactId = createdContact?.id ?? null;
    }

    if (!contactId) return;

    let conversationId: string | null = null;
    const { data: existingConv } = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("user_id", opts.actingUserId)
      .eq("contact_id", contactId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingConv?.id) {
      conversationId = existingConv.id;
    } else {
      const { data: createdConv } = await supabaseAdmin
        .from("conversations")
        .insert({
          user_id: opts.actingUserId,
          contact_id: contactId,
          account_id: opts.accountId,
          status: "active",
        })
        .select("id")
        .single();
      conversationId = createdConv?.id ?? null;
    }

    if (!conversationId) return;

    await supabaseAdmin.from("messages").insert({
      user_id: opts.actingUserId,
      conversation_id: conversationId,
      account_id: opts.accountId,
      direction: "outbound",
      content: opts.content,
      status: "sent",
      wa_message_id: opts.waMessageId,
    });

    await supabaseAdmin
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversationId);
  } catch (err) {
    console.error("[wa-notify] inbox sync skipped:", err);
  }
}

export interface SendNotificationInput {
  event: WANotificationEvent;
  phone: string;
  recipientName?: string | null | undefined;
  variables?: Record<string, string | null | undefined> | undefined;
  customMessage?: string | null | undefined;
  modeOverride?: WADeliveryMode | undefined;
  trigger: "auto" | "manual" | "test";
  actorUserId?: string | null | undefined;
  actorName?: string | null | undefined;
  refId?: string | null | undefined;
}

export async function sendWhatsAppNotificationServer(
  input: SendNotificationInput,
): Promise<WANotificationLog> {
  const settings = await getNotificationSettingsServer();
  const rule = settings.rules[input.event] ?? DEFAULT_NOTIFICATION_RULES[input.event];
  const normalizedPhone = normalizeWhatsAppPhone(input.phone);
  const vars = input.variables ?? {};
  const renderedText = input.customMessage?.trim()
    ? input.customMessage.trim().slice(0, 2000)
    : renderNotificationMessage(rule.messageTemplate, vars);

  const chosenMode: WADeliveryMode =
    input.modeOverride ??
    (rule.mode === "template" && TEMPLATE_NAME_RE.test(rule.templateName) ? "template" : "text");

  const baseLog: Omit<WANotificationLog, "status" | "waMessageId" | "error"> = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    event: input.event,
    recipientName: input.recipientName?.trim().slice(0, 120) || null,
    phone: normalizedPhone ?? input.phone.trim().slice(0, 32),
    mode: chosenMode,
    templateName: chosenMode === "template" ? rule.templateName : null,
    preview: renderedText.slice(0, 280),
    trigger: input.trigger,
    actorName: input.actorName?.trim().slice(0, 120) || null,
    refId: input.refId?.trim().slice(0, 80) || null,
  };

  if (input.trigger === "auto" && (!settings.enabled || !rule.enabled)) {
    const skipped: WANotificationLog = {
      ...baseLog,
      status: "skipped",
      waMessageId: null,
      error: "الإشعار التلقائي لهذا الحدث متوقف من الإعدادات",
    };
    await appendNotificationLog(skipped);
    return skipped;
  }

  if (!normalizedPhone) {
    const failed: WANotificationLog = {
      ...baseLog,
      status: "failed",
      waMessageId: null,
      error: "رقم الهاتف غير صالح — استخدم الصيغة الدولية مثل 2010XXXXXXXX أو 9665XXXXXXXX",
    };
    await appendNotificationLog(failed);
    return failed;
  }

  const creds = await resolveWhatsAppCredentials(settings.accountId);
  if (!creds.phoneNumberId || !creds.accessToken || !PHONE_ID_RE.test(creds.phoneNumberId)) {
    const failed: WANotificationLog = {
      ...baseLog,
      status: "failed",
      waMessageId: null,
      error:
        "لم يتم ربط حساب WhatsApp Cloud API بعد (أضف حساباً نشطاً في واتساب أو اضبط WHATSAPP_PHONE_NUMBER_ID و WHATSAPP_ACCESS_TOKEN).",
    };
    await appendNotificationLog(failed);
    return failed;
  }

  const meta = getEventMeta(input.event);
  let graphBody: Record<string, unknown>;

  if (chosenMode === "template" && TEMPLATE_NAME_RE.test(rule.templateName)) {
    const bodyParams = meta.templateParamOrder.map((k) => ({
      type: "text",
      text: (vars[k]?.trim() || "—").slice(0, 1000),
    }));
    graphBody = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizedPhone,
      type: "template",
      template: {
        name: rule.templateName,
        language: { code: rule.templateLanguage || "ar" },
        ...(bodyParams.length > 0
          ? { components: [{ type: "body", parameters: bodyParams }] }
          : {}),
      },
    };
  } else {
    graphBody = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizedPhone,
      type: "text",
      text: {
        preview_url: true,
        body: renderedText,
      },
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(creds.phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(graphBody),
      },
    );

    const payload = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string; code?: number };
    };

    if (!res.ok) {
      const errMsg = payload.error?.message
        ? `Meta API (${res.status}): ${payload.error.message}`
        : `فشل الإرسال إلى WhatsApp Cloud API (HTTP ${res.status})`;
      const failed: WANotificationLog = {
        ...baseLog,
        status: "failed",
        waMessageId: null,
        error: errMsg.slice(0, 300),
      };
      await appendNotificationLog(failed);
      return failed;
    }

    const waMessageId = payload.messages?.[0]?.id ?? null;
    const sent: WANotificationLog = {
      ...baseLog,
      status: "sent",
      waMessageId,
      error: null,
    };
    await appendNotificationLog(sent);
    await recordInWhatsAppInbox({
      actingUserId: input.actorUserId,
      accountId: creds.accountId,
      phone: normalizedPhone,
      recipientName: baseLog.recipientName,
      content: renderedText,
      waMessageId,
    });
    return sent;
  } catch (err) {
    const failed: WANotificationLog = {
      ...baseLog,
      status: "failed",
      waMessageId: null,
      error: err instanceof Error ? err.message.slice(0, 300) : "تعذر الاتصال بخادم Meta",
    };
    await appendNotificationLog(failed);
    return failed;
  }
}

/**
 * Non-throwing fire-and-log helper for automated lifecycle hooks (e.g. AZ-SIGN).
 */
export async function triggerAutomatedWhatsAppEvent(
  input: Omit<SendNotificationInput, "trigger" | "phone"> & { phone?: string | null },
): Promise<void> {
  try {
    const settings = await getNotificationSettingsServer();
    if (!settings.enabled || !settings.rules[input.event]?.enabled) return;

    const targetPhone = input.phone?.trim() || settings.defaultAdminPhone.trim();
    if (!targetPhone) return;

    await sendWhatsAppNotificationServer({
      ...input,
      phone: targetPhone,
      trigger: "auto",
    });
  } catch (err) {
    console.error("[wa-notify] automated dispatch error:", err);
  }
}
