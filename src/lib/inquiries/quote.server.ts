import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { COMPANY } from "@/lib/azdocs/company";
import { sendWhatsAppNotificationServer } from "@/lib/whatsapp/notifications.server";
import { ensureRuntimeEnvLoaded, getRuntimeEnvSync } from "@/lib/config/env.server";

const BUCKET = "project-files";
const STORAGE_PATH = "_inquiries/quotes.json";
const LOCAL_BASE_DIR = path.resolve(process.cwd(), ".azsign-data", "inquiries");
const MAX_STORED_QUOTES = 500;

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const quoteRateBuckets = new Map<string, number[]>();

export interface QuoteInquiryRecord {
  ref: string;
  source: "homepage" | "portfolio";
  service: string;
  name: string;
  contact: string;
  notes: string;
  lang: "ar" | "en";
  createdAt: string;
  whatsappNotified: boolean;
}

export type QuoteInquiryResult =
  | {
      ok: true;
      ref: string;
      whatsappNotified: boolean;
      whatsappFollowUpUrl: string;
    }
  | {
      ok: false;
      code: "rate_limited" | "validation_error" | "server_error";
      message: string;
    };

function hasSupabaseStorage(): boolean {
  return Boolean(
    process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
  );
}

function resolveSafeLocalPath(fileName: string): string {
  const cleaned = fileName.replace(/^\/+/, "");
  const resolved = path.resolve(LOCAL_BASE_DIR, cleaned);
  if (!resolved.startsWith(LOCAL_BASE_DIR + path.sep)) {
    throw new Error("Invalid inquiry storage path");
  }
  return resolved;
}

function extractClientIp(request?: Request): string {
  if (!request) return "unknown";
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  return (forwarded || realIp || "unknown").slice(0, 80);
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (quoteRateBuckets.get(clientKey) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_MAX_REQUESTS) {
    quoteRateBuckets.set(clientKey, recent);
    return false;
  }
  recent.push(now);
  quoteRateBuckets.set(clientKey, recent);
  if (quoteRateBuckets.size > 500) {
    for (const [k, list] of quoteRateBuckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) quoteRateBuckets.delete(k);
      else quoteRateBuckets.set(k, fresh);
    }
  }
  return true;
}

async function readQuotes(): Promise<QuoteInquiryRecord[]> {
  if (hasSupabaseStorage()) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(STORAGE_PATH);
    if (error || !data) return [];
    try {
      const parsed = JSON.parse(await data.text());
      return Array.isArray(parsed) ? (parsed as QuoteInquiryRecord[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const raw = await readFile(resolveSafeLocalPath("quotes.json"), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QuoteInquiryRecord[]) : [];
  } catch {
    return [];
  }
}

async function persistQuote(record: QuoteInquiryRecord): Promise<void> {
  const existing = await readQuotes();
  const updated = [record, ...existing].slice(0, MAX_STORED_QUOTES);
  const bytes = new TextEncoder().encode(JSON.stringify(updated, null, 2));

  if (hasSupabaseStorage()) {
    const { error } = await supabaseAdmin.storage.from(BUCKET).upload(STORAGE_PATH, bytes, {
      contentType: "application/json",
      upsert: true,
    });
    if (!error) return;
    console.error(
      "[quote-inquiry] Supabase storage write failed, falling back to local disk:",
      error.message,
    );
  }

  const fullPath = resolveSafeLocalPath("quotes.json");
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
}

export function buildSalesWhatsAppFollowUpUrl(opts: {
  ref: string;
  source: "homepage" | "portfolio";
  service: string;
  name: string;
  contact: string;
  notes: string;
  lang: "ar" | "en";
}): string {
  const salesDigits = (getRuntimeEnvSync("WHATSAPP_SALES_TO") || COMPANY.phone).replace(
    /[^\d]/g,
    "",
  );
  const lines =
    opts.lang === "ar"
      ? [
          `مرحبًا شركة العزب للمقاولات، أتابع طلب عرض السعر رقم: ${opts.ref}`,
          `الخدمة: ${opts.service}`,
          `الاسم: ${opts.name}`,
          `التواصل: ${opts.contact}`,
          ...(opts.notes ? [`التفاصيل: ${opts.notes.slice(0, 400)}`] : []),
        ]
      : [
          `Hello Alazab Contracting, following up on quote request: ${opts.ref}`,
          `Service: ${opts.service}`,
          `Name: ${opts.name}`,
          `Contact: ${opts.contact}`,
          ...(opts.notes ? [`Notes: ${opts.notes.slice(0, 400)}`] : []),
        ];
  return `https://wa.me/${salesDigits}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export async function createQuoteInquiryServer(opts: {
  request?: Request;
  source: "homepage" | "portfolio";
  service: string;
  name: string;
  contact: string;
  notes: string;
  lang: "ar" | "en";
}): Promise<QuoteInquiryResult> {
  const clientKey = extractClientIp(opts.request);
  if (!checkRateLimit(clientKey)) {
    return {
      ok: false,
      code: "rate_limited",
      message:
        opts.lang === "ar"
          ? "تم إرسال عدة طلبات خلال وقت قصير. يرجى المحاولة بعد قليل أو التواصل مباشرة عبر واتساب."
          : "Too many quote requests in a short period. Please try again shortly or reach us on WhatsApp.",
    };
  }

  const prefix = opts.source === "portfolio" ? "AZ-P" : "AZ-Q";
  const token = randomBytes(3).toString("hex").toUpperCase();
  const ref = `${prefix}-${token}`;

  await ensureRuntimeEnvLoaded();
  let whatsappNotified = false;
  const salesTarget = getRuntimeEnvSync("WHATSAPP_SALES_TO") || COMPANY.phone;
  const alertBody = [
    `📩 طلب عرض سعر جديد (${ref})`,
    `المصدر: ${opts.source === "portfolio" ? "معرض الأعمال" : "الصفحة الرئيسية"}`,
    `الخدمة: ${opts.service}`,
    `العميل: ${opts.name}`,
    `التواصل: ${opts.contact}`,
    opts.notes ? `التفاصيل:\n${opts.notes.slice(0, 700)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const waLog = await sendWhatsAppNotificationServer({
      event: "share_link_created",
      phone: salesTarget,
      recipientName: "Alazab Sales Desk",
      customMessage: alertBody,
      modeOverride: "text",
      trigger: "manual",
      actorName: opts.name,
      refId: ref,
    });
    whatsappNotified = waLog.status === "sent";
  } catch (err) {
    console.warn(
      "[quote-inquiry] WhatsApp alert skipped:",
      err instanceof Error ? err.message : err,
    );
  }

  const record: QuoteInquiryRecord = {
    ref,
    source: opts.source,
    service: opts.service,
    name: opts.name,
    contact: opts.contact,
    notes: opts.notes,
    lang: opts.lang,
    createdAt: new Date().toISOString(),
    whatsappNotified,
  };

  try {
    await persistQuote(record);
  } catch (err) {
    console.error("[quote-inquiry] failed to persist record:", err);
  }

  return {
    ok: true,
    ref,
    whatsappNotified,
    whatsappFollowUpUrl: buildSalesWhatsAppFollowUpUrl({
      ref,
      source: opts.source,
      service: opts.service,
      name: opts.name,
      contact: opts.contact,
      notes: opts.notes,
      lang: opts.lang,
    }),
  };
}
