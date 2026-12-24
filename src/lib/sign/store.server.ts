import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  isAwaitingSignatures,
  isEditable,
  isRecipientTurn,
  requiresReason,
  userCanSet,
  type DocStatus,
} from "./lifecycle";
import { flattenSignedPdf, sha256BufferHex } from "./pdf-stamp.server";
import { triggerAutomatedWhatsAppEvent } from "@/lib/whatsapp/notifications.server";
import {
  FIELD_DEFS,
  IMAGE_FIELDS,
  TEXT_FIELDS,
  type FieldType,
  type PublicSignSession,
  type RecipientRole,
  type SignDocument,
  type SignDocumentSummary,
  type SignEnvelope,
  type SignEvent,
  type SignField,
  type SignProfile,
  type SignRecipient,
  type VerifyDocumentResult,
} from "./types";

const BUCKET = "project-files";
const STORAGE_PREFIX = "_azsign";
const LOCAL_BASE_DIR = path.resolve(process.cwd(), ".azsign-data");
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[a-f0-9]{64}$/i;
const PNG_DATA_URL_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_DATA_URL_LEN = 2_800_000;

interface SignIndexEntry {
  id: string;
  owner_id: string;
  title: string;
  doc_no: string;
  verify_code: string;
  status: DocStatus;
  final_sha256: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  recipients: Array<{ id: string; status: SignRecipient["status"]; token: string }>;
}

interface SignIndex {
  seq: number;
  docs: Record<string, SignIndexEntry>;
}

function hasSupabaseStorage(): boolean {
  return Boolean(
    process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
  );
}

function resolveSafeLocalPath(relPath: string): string {
  const cleaned = relPath.replace(/^\/+/, "");
  const resolved = path.resolve(LOCAL_BASE_DIR, cleaned);
  if (!resolved.startsWith(LOCAL_BASE_DIR + path.sep)) {
    throw new Error("Invalid storage path");
  }
  return resolved;
}

async function readBytes(relPath: string): Promise<Uint8Array | null> {
  if (hasSupabaseStorage()) {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .download(`${STORAGE_PREFIX}/${relPath}`);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  }
  try {
    const full = resolveSafeLocalPath(relPath);
    const buf = await readFile(full);
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function writeBytes(relPath: string, bytes: Uint8Array, contentType: string): Promise<void> {
  if (hasSupabaseStorage()) {
    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(`${STORAGE_PREFIX}/${relPath}`, bytes, {
        contentType,
        upsert: true,
      });
    if (error) throw new Error(`Storage write failed: ${error.message}`);
    return;
  }
  const full = resolveSafeLocalPath(relPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

async function deleteObject(relPath: string): Promise<void> {
  if (hasSupabaseStorage()) {
    await supabaseAdmin.storage.from(BUCKET).remove([`${STORAGE_PREFIX}/${relPath}`]);
    return;
  }
  try {
    const full = resolveSafeLocalPath(relPath);
    await rm(full, { force: true });
  } catch {
    // ignore missing file
  }
}

async function readJson<T>(relPath: string): Promise<T | null> {
  const bytes = await readBytes(relPath);
  if (!bytes) return null;
  try {
    return JSON.parse(Buffer.from(bytes).toString("utf8")) as T;
  } catch {
    return null;
  }
}

async function writeJson(relPath: string, value: unknown): Promise<void> {
  const bytes = new Uint8Array(Buffer.from(JSON.stringify(value), "utf8"));
  await writeBytes(relPath, bytes, "application/json");
}

async function readIndex(): Promise<SignIndex> {
  const idx = await readJson<SignIndex>("index.json");
  if (!idx || typeof idx.docs !== "object") {
    return { seq: 0, docs: {} };
  }
  return idx;
}

async function writeIndex(idx: SignIndex): Promise<void> {
  await writeJson("index.json", idx);
}

function assertUuid(id: string): void {
  if (!UUID_RE.test(id)) {
    throw new Error("Invalid document identifier");
  }
}

function makeVerifyCode(): string {
  return randomBytes(6).toString("hex").toUpperCase();
}

function makeRecipientToken(): string {
  return randomBytes(32).toString("hex");
}

function makeDocNo(seq: number): string {
  const year = new Date().getFullYear();
  return `AZ-SIGN-${year}-${String(seq).padStart(4, "0")}`;
}

function toIndexEntry(env: SignEnvelope): SignIndexEntry {
  return {
    id: env.doc.id,
    owner_id: env.doc.owner_id,
    title: env.doc.title,
    doc_no: env.doc.doc_no,
    verify_code: env.doc.verify_code,
    status: env.doc.status,
    final_sha256: env.doc.final_sha256,
    expires_at: env.doc.expires_at,
    created_at: env.doc.created_at,
    updated_at: env.doc.updated_at,
    recipients: env.recipients.map((r) => ({ id: r.id, status: r.status, token: r.token })),
  };
}

function appendEvent(
  env: SignEnvelope,
  ev: Omit<SignEvent, "id" | "document_id" | "created_at">,
): void {
  env.events.unshift({
    id: randomUUID(),
    document_id: env.doc.id,
    created_at: new Date().toISOString(),
    ...ev,
  });
}

async function saveEnvelope(env: SignEnvelope, existingIndex?: SignIndex): Promise<void> {
  env.doc.updated_at = new Date().toISOString();
  await writeJson(`docs/${env.doc.id}/meta.json`, env);
  const idx = existingIndex ?? (await readIndex());
  idx.docs[env.doc.id] = toIndexEntry(env);
  await writeIndex(idx);
}

async function loadEnvelopeRaw(docId: string): Promise<SignEnvelope | null> {
  assertUuid(docId);
  return readJson<SignEnvelope>(`docs/${docId}/meta.json`);
}

/** Transitions any overdue awaiting-signature envelope to `expired` with an audit event. */
async function expireIfDue(env: SignEnvelope): Promise<SignEnvelope> {
  if (
    isAwaitingSignatures(env.doc.status) &&
    env.doc.expires_at &&
    new Date(env.doc.expires_at).getTime() <= Date.now()
  ) {
    const prev = env.doc.status;
    env.doc.status = "expired";
    env.doc.last_status_reason = "انتهت مهلة التوقيع المحددة";
    env.doc.last_actor = "النظام";
    appendEvent(env, {
      actor_user_id: null,
      actor_name: "النظام",
      kind: "status_changed",
      from_status: prev,
      to_status: "expired",
      reason: env.doc.last_status_reason,
      ip: null,
      details: null,
    });
    await saveEnvelope(env);
  }
  return env;
}

export async function resolvePdfUrl(relPath: string, downloadName?: string): Promise<string> {
  if (hasSupabaseStorage()) {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(
        `${STORAGE_PREFIX}/${relPath}`,
        15 * 60,
        downloadName ? { download: downloadName } : undefined,
      );
    if (error || !data?.signedUrl) {
      throw new Error("Could not generate signed PDF URL");
    }
    return data.signedUrl;
  }
  const bytes = await readBytes(relPath);
  if (!bytes) throw new Error("PDF file not found");
  return `data:application/pdf;base64,${Buffer.from(bytes).toString("base64")}`;
}

export function extractRequestIp(request: Request | undefined): string | null {
  if (!request) return null;
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp ? realIp.slice(0, 64) : null;
}

export function extractRequestOrigin(request: Request | undefined): string {
  if (!request) return "https://alazab.art";
  const origin = request.headers.get("origin")?.trim();
  if (origin && /^https?:\/\//i.test(origin)) return origin;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  if (host) return `${proto}://${host}`;
  return "https://alazab.art";
}

/* ---------- Staff operations ---------- */

export async function listSignDocumentsServer(ownerId?: string): Promise<SignDocumentSummary[]> {
  const idx = await readIndex();
  const now = Date.now();
  let mutated = false;
  const visibleEntries = Object.values(idx.docs).filter(
    (entry) => ownerId === undefined || entry.owner_id === ownerId,
  );

  for (const entry of visibleEntries) {
    if (
      isAwaitingSignatures(entry.status) &&
      entry.expires_at &&
      new Date(entry.expires_at).getTime() <= now
    ) {
      const env = await loadEnvelopeRaw(entry.id);
      if (env) {
        await expireIfDue(env);
        idx.docs[entry.id] = toIndexEntry(env);
        mutated = true;
      }
    }
  }

  if (mutated) {
    await writeIndex(idx);
  }

  return Object.values(idx.docs)
    .filter((entry) => ownerId === undefined || entry.owner_id === ownerId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 500)
    .map((e) => ({
      id: e.id,
      owner_id: e.owner_id,
      title: e.title,
      doc_no: e.doc_no,
      status: e.status,
      created_at: e.created_at,
      updated_at: e.updated_at,
      expires_at: e.expires_at,
      recipients: e.recipients.map((r) => ({ id: r.id, status: r.status })),
    }));
}

export async function createSignDocumentServer(opts: {
  ownerId: string;
  actorName: string;
  title: string;
  originalName: string;
  pdfBase64: string;
}): Promise<{ id: string; doc_no: string }> {
  const cleanedB64 = opts.pdfBase64.replace(/^data:application\/pdf;base64,/i, "").trim();
  const rawBytes = new Uint8Array(Buffer.from(cleanedB64, "base64"));

  if (rawBytes.byteLength === 0 || rawBytes.byteLength > MAX_PDF_BYTES) {
    throw new Error("حجم ملف PDF غير صالح (الحد الأقصى 25 ميجابايت).");
  }

  // Verify %PDF- header
  const header = Buffer.from(rawBytes.slice(0, 5)).toString("ascii");
  if (header !== "%PDF-") {
    throw new Error("الملف المرفوع ليس ملف PDF صالحًا.");
  }

  let pageCount: number;
  try {
    const parsed = await PDFDocument.load(rawBytes);
    pageCount = parsed.getPageCount();
  } catch {
    throw new Error("تعذر قراءة الملف. تأكد أنه PDF سليم وغير محمي بكلمة مرور.");
  }

  const idx = await readIndex();
  idx.seq = (idx.seq || 0) + 1;

  const id = randomUUID();
  const now = new Date().toISOString();
  const originalPath = `docs/${id}/original.pdf`;
  const sha256 = sha256BufferHex(rawBytes);

  await writeBytes(originalPath, rawBytes, "application/pdf");

  const doc: SignDocument = {
    id,
    owner_id: opts.ownerId,
    title: opts.title.trim().slice(0, 200),
    doc_no: makeDocNo(idx.seq),
    verify_code: makeVerifyCode(),
    status: "draft",
    original_path: originalPath,
    original_sha256: sha256,
    original_name: opts.originalName.trim().slice(0, 200) || "document.pdf",
    final_path: null,
    final_sha256: null,
    page_count: pageCount,
    sequential: true,
    message: null,
    expires_at: null,
    completed_at: null,
    last_actor: opts.actorName,
    last_status_reason: null,
    source: "upload",
    created_at: now,
    updated_at: now,
  };

  const env: SignEnvelope = { doc, recipients: [], fields: [], events: [] };
  appendEvent(env, {
    actor_user_id: opts.ownerId,
    actor_name: opts.actorName,
    kind: "created",
    from_status: null,
    to_status: "draft",
    reason: null,
    ip: null,
    details: { file: doc.original_name, pages: String(pageCount) },
  });

  await saveEnvelope(env, idx);
  return { id, doc_no: doc.doc_no };
}

export async function getSignDetailServer(docId: string): Promise<SignEnvelope | null> {
  const env = await loadEnvelopeRaw(docId);
  if (!env) return null;
  return expireIfDue(env);
}

export async function getSignEditorServer(docId: string): Promise<{
  doc: SignDocument;
  recipients: SignRecipient[];
  fields: SignField[];
  pdfUrl: string;
} | null> {
  const env = await getSignDetailServer(docId);
  if (!env) return null;
  const pdfUrl = await resolvePdfUrl(env.doc.original_path);
  return {
    doc: env.doc,
    recipients: env.recipients,
    fields: env.fields,
    pdfUrl,
  };
}

export async function saveSignDraftServer(opts: {
  docId: string;
  actorId: string;
  actorName: string;
  isAdmin: boolean;
  recipients: Array<{
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    role: RecipientRole;
    can_use_company_stamp: boolean;
  }>;
  fields: Array<{
    id: string;
    type: FieldType;
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
    required: boolean;
    label?: string | null;
    recipient_id: string | null;
  }>;
}): Promise<SignEnvelope> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) throw new Error("المستند غير موجود");
  if (!isEditable(env.doc.status)) throw new Error("لا يمكن تعديل هذا المستند بعد إرساله");
  if (env.doc.owner_id !== opts.actorId && !opts.isAdmin) {
    throw new Error("فقط منشئ المستند أو المدير يمكنه تعديل الإعداد");
  }

  const prevRecMap = new Map(env.recipients.map((r) => [r.id, r]));
  const now = new Date().toISOString();

  const nextRecipients: SignRecipient[] = opts.recipients.map((r, i) => {
    const prev = prevRecMap.get(r.id);
    return {
      id: UUID_RE.test(r.id) ? r.id : randomUUID(),
      document_id: env.doc.id,
      name: r.name.trim().slice(0, 120),
      email: r.email?.trim().slice(0, 160) || null,
      phone: r.phone?.trim().slice(0, 40) || null,
      role: r.role,
      sign_order: i + 1,
      status: "pending",
      token: prev?.token ?? makeRecipientToken(),
      can_use_company_stamp: opts.isAdmin
        ? Boolean(r.can_use_company_stamp)
        : (prev?.can_use_company_stamp ?? false),
      viewed_at: null,
      signed_at: null,
      declined_at: null,
      decline_reason: null,
      created_at: prev?.created_at ?? now,
    };
  });

  const validRecipientIds = new Set(nextRecipients.map((r) => r.id));

  const nextFields: SignField[] = opts.fields.map((f) => {
    const def = FIELD_DEFS[f.type];
    const rid = def.system
      ? null
      : f.recipient_id && validRecipientIds.has(f.recipient_id)
        ? f.recipient_id
        : null;
    return {
      id: UUID_RE.test(f.id) ? f.id : randomUUID(),
      document_id: env.doc.id,
      recipient_id: rid,
      type: f.type,
      page: Math.max(1, Math.min(env.doc.page_count, Math.round(f.page))),
      x: Number(f.x),
      y: Number(f.y),
      width: Math.max(10, Number(f.width)),
      height: Math.max(10, Number(f.height)),
      required: def.system ? false : Boolean(f.required),
      label: f.label?.trim().slice(0, 80) || null,
      value_text: null,
      value_image: null,
      filled_at: null,
    };
  });

  env.recipients = nextRecipients;
  env.fields = nextFields;

  const isReady =
    nextRecipients.length > 0 &&
    nextRecipients.every((r) => r.name.trim().length > 0) &&
    nextRecipients.every((r) => nextFields.some((f) => f.recipient_id === r.id)) &&
    nextFields.every((f) => FIELD_DEFS[f.type].system || Boolean(f.recipient_id));

  const target: DocStatus = isReady ? "prepared" : "draft";
  if (target !== env.doc.status) {
    const prev = env.doc.status;
    env.doc.status = target;
    env.doc.last_actor = opts.actorName;
    env.doc.last_status_reason = null;
    appendEvent(env, {
      actor_user_id: opts.actorId,
      actor_name: opts.actorName,
      kind: "status_changed",
      from_status: prev,
      to_status: target,
      reason: null,
      ip: null,
      details: null,
    });
  }

  await saveEnvelope(env);
  return env;
}

export async function sendSignDocumentServer(opts: {
  docId: string;
  actorId: string;
  actorName: string;
  isAdmin: boolean;
  sequential: boolean;
  expiryDays: number;
  message: string;
  origin?: string;
}): Promise<SignEnvelope> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) throw new Error("المستند غير موجود");
  if (env.doc.owner_id !== opts.actorId && !opts.isAdmin) {
    throw new Error("غير مصرح لك بإرسال هذا المستند");
  }
  if (env.doc.status !== "prepared") {
    throw new Error("المستند غير مكتمل الإعداد بعد. احفظ الأطراف والحقول أولاً.");
  }

  const prev = env.doc.status;
  env.doc.status = "sent";
  env.doc.sequential = opts.sequential;
  env.doc.message = opts.message.trim().slice(0, 1000) || null;
  env.doc.expires_at =
    opts.expiryDays > 0 ? new Date(Date.now() + opts.expiryDays * 86_400_000).toISOString() : null;
  env.doc.last_actor = opts.actorName;
  env.doc.last_status_reason = null;

  for (const r of env.recipients) {
    r.status = "sent";
  }

  appendEvent(env, {
    actor_user_id: opts.actorId,
    actor_name: opts.actorName,
    kind: "status_changed",
    from_status: prev,
    to_status: "sent",
    reason: null,
    ip: null,
    details: {
      recipients: String(env.recipients.length),
      order: opts.sequential ? "sequential" : "parallel",
    },
  });

  await saveEnvelope(env);

  const origin = opts.origin || "https://alazab.art";
  const targets = opts.sequential ? env.recipients.slice(0, 1) : env.recipients;
  for (const r of targets) {
    if (!r.phone?.trim()) continue;
    void triggerAutomatedWhatsAppEvent({
      event: "sign_request",
      phone: r.phone,
      recipientName: r.name,
      variables: {
        recipient_name: r.name,
        doc_title: env.doc.title,
        doc_no: env.doc.doc_no,
        link: `${origin}/sign/${r.token}`,
      },
      actorUserId: opts.actorId,
      actorName: opts.actorName,
      refId: env.doc.doc_no,
    });
  }

  return env;
}

export async function updateSignStatusServer(opts: {
  docId: string;
  actorId: string;
  actorName: string;
  nextStatus: DocStatus;
  reason?: string | null;
}): Promise<SignEnvelope> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) throw new Error("المستند غير موجود");
  if (!userCanSet(env.doc.status, opts.nextStatus)) {
    throw new Error("لا يمكن تنفيذ هذا الانتقال في الحالة الحالية للمستند");
  }
  const cleanReason = opts.reason?.trim().slice(0, 500) || null;
  if (requiresReason(opts.nextStatus) && (!cleanReason || cleanReason.length < 3)) {
    throw new Error("اكتب سبباً واضحاً لهذا الإجراء");
  }

  const prev = env.doc.status;
  env.doc.status = opts.nextStatus;
  env.doc.last_status_reason = cleanReason;
  env.doc.last_actor = opts.actorName;

  appendEvent(env, {
    actor_user_id: opts.actorId,
    actor_name: opts.actorName,
    kind: "status_changed",
    from_status: prev,
    to_status: opts.nextStatus,
    reason: cleanReason,
    ip: null,
    details: null,
  });

  await saveEnvelope(env);
  return env;
}

export async function deleteSignDraftServer(opts: {
  docId: string;
  actorId: string;
  isAdmin: boolean;
}): Promise<void> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) return;
  if (!isEditable(env.doc.status)) {
    throw new Error("لا يمكن حذف مستند بعد إرساله للتوقيع");
  }
  if (env.doc.owner_id !== opts.actorId && !opts.isAdmin) {
    throw new Error("فقط منشئ المسودة أو المدير يمكنه حذفها");
  }

  await deleteObject(env.doc.original_path);
  if (env.doc.final_path) await deleteObject(env.doc.final_path);
  await deleteObject(`docs/${env.doc.id}/meta.json`);

  const idx = await readIndex();
  delete idx.docs[env.doc.id];
  await writeIndex(idx);
}

export async function logSignEventServer(opts: {
  docId: string;
  actorId: string;
  actorName: string;
  kind: "link_copied" | "downloaded";
  details?: Record<string, string> | undefined;
  ip: string | null;
}): Promise<void> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) return;
  appendEvent(env, {
    actor_user_id: opts.actorId,
    actor_name: opts.actorName,
    kind: opts.kind,
    from_status: null,
    to_status: null,
    reason: null,
    ip: opts.ip,
    details: opts.details ?? null,
  });
  await saveEnvelope(env);
}

export async function getSignDownloadUrlServer(opts: {
  docId: string;
  which: "original" | "final";
  actorId: string;
  actorName: string;
  ip: string | null;
}): Promise<{ url: string; fileName: string }> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) throw new Error("المستند غير موجود");
  const targetPath = opts.which === "final" ? env.doc.final_path : env.doc.original_path;
  if (!targetPath) throw new Error("النسخة المطلوبة غير متوفرة");

  const fileName = `${env.doc.doc_no}${opts.which === "final" ? "-signed" : "-original"}.pdf`;
  const url = await resolvePdfUrl(targetPath, fileName);

  appendEvent(env, {
    actor_user_id: opts.actorId,
    actor_name: opts.actorName,
    kind: "downloaded",
    from_status: null,
    to_status: null,
    reason: null,
    ip: opts.ip,
    details: { file: opts.which },
  });
  await saveEnvelope(env);

  return { url, fileName };
}

async function finalizeEnvelopePdf(
  env: SignEnvelope,
  verifyOrigin: string,
  actorName: string,
): Promise<SignEnvelope> {
  try {
    const origBytes = await readBytes(env.doc.original_path);
    if (!origBytes) throw new Error("Original PDF missing");

    const { bytes, sha256 } = await flattenSignedPdf({
      originalBytes: origBytes,
      envelope: env,
      verifyOrigin,
    });

    const finalPath = `docs/${env.doc.id}/final.pdf`;
    await writeBytes(finalPath, bytes, "application/pdf");

    const prev = env.doc.status;
    env.doc.final_path = finalPath;
    env.doc.final_sha256 = sha256;
    env.doc.status = "completed";
    env.doc.completed_at = new Date().toISOString();
    env.doc.last_actor = actorName;
    env.doc.last_status_reason = null;

    appendEvent(env, {
      actor_user_id: null,
      actor_name: "النظام",
      kind: "final_issued",
      from_status: prev,
      to_status: "completed",
      reason: null,
      ip: null,
      details: { sha256: sha256.slice(0, 16) },
    });
  } catch (err) {
    console.error("[az-sign] PDF finalization failed:", err);
    const prev = env.doc.status;
    env.doc.status = "failed";
    env.doc.last_status_reason = "تعذر دمج التوقيعات في ملف PDF النهائي";
    env.doc.last_actor = "النظام";
    appendEvent(env, {
      actor_user_id: null,
      actor_name: "النظام",
      kind: "status_changed",
      from_status: prev,
      to_status: "failed",
      reason: env.doc.last_status_reason,
      ip: null,
      details: null,
    });
  }

  await saveEnvelope(env);
  return env;
}

export async function retryFinalizeSignDocumentServer(opts: {
  docId: string;
  actorName: string;
  origin: string;
}): Promise<SignEnvelope> {
  const env = await getSignDetailServer(opts.docId);
  if (!env) throw new Error("المستند غير موجود");
  if (env.doc.status !== "failed") {
    throw new Error("إعادة الإصدار متاحة فقط للمستندات التي فشل إصدارها");
  }
  return finalizeEnvelopePdf(env, opts.origin, opts.actorName);
}

/* ---------- Profile (Saved Signature / Company Stamp) ---------- */

export async function getSignProfileServer(userId: string): Promise<SignProfile> {
  assertUuid(userId);
  const existing = await readJson<SignProfile>(`profiles/${userId}.json`);
  if (existing) return existing;
  return {
    user_id: userId,
    full_name: null,
    job_title: null,
    company: null,
    signature_data: null,
    initials_data: null,
    company_stamp_data: null,
    updated_at: new Date().toISOString(),
  };
}

export async function saveSignProfileServer(
  userId: string,
  patch: Partial<Omit<SignProfile, "user_id" | "updated_at">>,
): Promise<SignProfile> {
  const current = await getSignProfileServer(userId);
  const validateImg = (v: string | null | undefined, fallback: string | null) => {
    if (v === undefined) return fallback;
    if (v === null || v === "") return null;
    if (v.length > MAX_IMAGE_DATA_URL_LEN || !PNG_DATA_URL_RE.test(v)) {
      throw new Error("صورة التوقيع أو الختم غير صالحة");
    }
    return v;
  };

  const next: SignProfile = {
    user_id: userId,
    full_name:
      patch.full_name !== undefined
        ? patch.full_name?.trim().slice(0, 120) || null
        : current.full_name,
    job_title:
      patch.job_title !== undefined
        ? patch.job_title?.trim().slice(0, 120) || null
        : current.job_title,
    company:
      patch.company !== undefined ? patch.company?.trim().slice(0, 120) || null : current.company,
    signature_data: validateImg(patch.signature_data, current.signature_data),
    initials_data: validateImg(patch.initials_data, current.initials_data),
    company_stamp_data: validateImg(patch.company_stamp_data, current.company_stamp_data),
    updated_at: new Date().toISOString(),
  };

  await writeJson(`profiles/${userId}.json`, next);
  return next;
}

/* ---------- Public Signing Portal & Verification ---------- */

async function findEnvelopeByToken(
  token: string,
): Promise<{ env: SignEnvelope; recipient: SignRecipient } | null> {
  if (!TOKEN_RE.test(token)) return null;
  const idx = await readIndex();
  const match = Object.values(idx.docs).find((entry) =>
    entry.recipients.some((r) => r.token === token),
  );
  if (!match) return null;

  const env = await getSignDetailServer(match.id);
  if (!env) return null;
  const recipient = env.recipients.find((r) => r.token === token);
  if (!recipient) return null;
  return { env, recipient };
}

export async function getPublicSignSessionServer(opts: {
  token: string;
  ip: string | null;
}): Promise<PublicSignSession | null> {
  const found = await findEnvelopeByToken(opts.token);
  if (!found) return null;

  const { env, recipient } = found;
  const myTurn = isRecipientTurn(env.doc.sequential, recipient, env.recipients);

  // Mark recipient & doc as viewed on first visit while awaiting signatures
  if (isAwaitingSignatures(env.doc.status) && myTurn && recipient.status === "sent") {
    recipient.status = "viewed";
    recipient.viewed_at = new Date().toISOString();
    let fromStatus: DocStatus | null = null;
    if (env.doc.status === "sent") {
      fromStatus = "sent";
      env.doc.status = "viewed";
      env.doc.last_actor = recipient.name;
    }
    appendEvent(env, {
      actor_user_id: null,
      actor_name: recipient.name,
      kind: "recipient_viewed",
      from_status: fromStatus,
      to_status: fromStatus ? "viewed" : null,
      reason: null,
      ip: opts.ip,
      details: null,
    });
    await saveEnvelope(env);
  }

  const finished = env.doc.status === "completed" || env.doc.status === "archived";
  const pdfUrl =
    isAwaitingSignatures(env.doc.status) && myTurn && recipient.status !== "signed"
      ? await resolvePdfUrl(env.doc.original_path)
      : null;
  const finalUrl =
    finished && env.doc.final_path
      ? await resolvePdfUrl(env.doc.final_path, `${env.doc.doc_no}-signed.pdf`)
      : null;

  let companyStamp: string | null = null;
  if (recipient.can_use_company_stamp) {
    const ownerProfile = await getSignProfileServer(env.doc.owner_id);
    companyStamp = ownerProfile.company_stamp_data;
  }

  return {
    document: {
      title: env.doc.title,
      doc_no: env.doc.doc_no,
      status: env.doc.status,
      message: env.doc.message,
      expires_at: env.doc.expires_at,
      verify_code: finished ? env.doc.verify_code : null,
      sequential: env.doc.sequential,
      reason: env.doc.last_status_reason,
    },
    recipient: {
      id: recipient.id,
      name: recipient.name,
      role: recipient.role,
      status: recipient.status,
      signed_at: recipient.signed_at,
    },
    recipients: env.recipients.map((r) => ({
      name: r.name,
      role: r.role,
      status: r.status,
      sign_order: r.sign_order,
      me: r.id === recipient.id,
    })),
    my_turn: myTurn,
    fields: env.fields.map((f) => ({
      id: f.id,
      type: f.type,
      page: f.page,
      x: f.x,
      y: f.y,
      width: f.width,
      height: f.height,
      required: f.required,
      label: f.label,
      mine: f.recipient_id === recipient.id,
      value_text: f.value_text,
      value_image: f.value_image,
    })),
    company_stamp: companyStamp,
    pdf_url: pdfUrl,
    final_url: finalUrl,
  };
}

export interface SubmitFieldValueInput {
  field_id: string;
  image?: string | undefined;
  text?: string | undefined;
  checked?: boolean | undefined;
}

export async function submitPublicSignatureServer(opts: {
  token: string;
  consent: boolean;
  values: SubmitFieldValueInput[];
  ip: string | null;
  origin: string;
}): Promise<{ ok: true; completed: boolean } | { ok: false; code: string }> {
  if (!opts.consent) return { ok: false, code: "missing_fields" };

  const found = await findEnvelopeByToken(opts.token);
  if (!found) return { ok: false, code: "not_found" };

  const { env, recipient } = found;
  if (!isAwaitingSignatures(env.doc.status)) return { ok: false, code: "closed" };
  if (recipient.status === "signed" || recipient.status === "declined") {
    return { ok: false, code: "already_done" };
  }
  if (!isRecipientTurn(env.doc.sequential, recipient, env.recipients)) {
    return { ok: false, code: "not_your_turn" };
  }

  const byId = new Map(opts.values.map((v) => [v.field_id, v]));
  const myFields = env.fields.filter(
    (f) => f.recipient_id === recipient.id && !FIELD_DEFS[f.type].system,
  );
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  const now = new Date().toISOString();

  // Validate required fields & payload safety before mutating
  for (const field of myFields) {
    const val = byId.get(field.id);
    if (field.type === "date") continue;

    if (IMAGE_FIELDS.includes(field.type)) {
      const img = val?.image?.trim();
      if (field.required && !img) return { ok: false, code: "missing_fields" };
      if (img && (img.length > MAX_IMAGE_DATA_URL_LEN || !PNG_DATA_URL_RE.test(img))) {
        return { ok: false, code: "invalid_image" };
      }
      continue;
    }

    if (field.type === "approval") {
      const img = val?.image?.trim();
      if (field.required && !img) return { ok: false, code: "missing_fields" };
      if (img && (img.length > MAX_IMAGE_DATA_URL_LEN || !PNG_DATA_URL_RE.test(img))) {
        return { ok: false, code: "invalid_image" };
      }
      continue;
    }

    if (field.type === "checkbox") {
      if (field.required && val?.checked !== true) return { ok: false, code: "missing_fields" };
      continue;
    }

    if (TEXT_FIELDS.includes(field.type)) {
      const text = val?.text?.trim();
      if (field.required && !text) return { ok: false, code: "missing_fields" };
      if (
        val?.image &&
        (val.image.length > MAX_IMAGE_DATA_URL_LEN || !PNG_DATA_URL_RE.test(val.image))
      ) {
        return { ok: false, code: "invalid_image" };
      }
    }
  }

  // Apply validated field values
  for (const field of myFields) {
    const val = byId.get(field.id);
    if (field.type === "date") {
      field.value_text = today;
      field.filled_at = now;
    } else if (IMAGE_FIELDS.includes(field.type) || field.type === "approval") {
      if (val?.image) {
        field.value_image = val.image.trim();
        field.value_text = field.type === "approval" ? "approved" : null;
        field.filled_at = now;
      }
    } else if (field.type === "checkbox") {
      field.value_text = val?.checked ? "true" : "false";
      field.filled_at = now;
    } else if (TEXT_FIELDS.includes(field.type)) {
      if (val?.text?.trim()) {
        field.value_text = val.text.trim().slice(0, 120);
        field.value_image = val.image?.trim() || null;
        field.filled_at = now;
      }
    }
  }

  recipient.status = "signed";
  recipient.signed_at = now;

  const allSigned = env.recipients.every((r) => r.status === "signed");
  const prevStatus = env.doc.status;

  appendEvent(env, {
    actor_user_id: null,
    actor_name: recipient.name,
    kind: "recipient_signed",
    from_status: prevStatus,
    to_status: allSigned ? "completed" : "partially_signed",
    reason: null,
    ip: opts.ip,
    details: { role: recipient.role },
  });

  if (allSigned) {
    const finalized = await finalizeEnvelopePdf(env, opts.origin, recipient.name);
    if (finalized.doc.status === "completed") {
      const verifyLink = `${opts.origin}/verify/${finalized.doc.verify_code}`;
      void triggerAutomatedWhatsAppEvent({
        event: "sign_completed",
        recipientName: "إدارة العزب",
        variables: {
          recipient_name: "إدارة العزب",
          doc_title: finalized.doc.title,
          doc_no: finalized.doc.doc_no,
          verify_code: finalized.doc.verify_code,
          link: verifyLink,
        },
        actorName: recipient.name,
        refId: finalized.doc.doc_no,
      });
      for (const r of finalized.recipients) {
        if (!r.phone?.trim()) continue;
        void triggerAutomatedWhatsAppEvent({
          event: "sign_completed",
          phone: r.phone,
          recipientName: r.name,
          variables: {
            recipient_name: r.name,
            doc_title: finalized.doc.title,
            doc_no: finalized.doc.doc_no,
            verify_code: finalized.doc.verify_code,
            link: verifyLink,
          },
          actorName: recipient.name,
          refId: finalized.doc.doc_no,
        });
      }
    }
    return { ok: true, completed: finalized.doc.status === "completed" };
  }

  env.doc.status = "partially_signed";
  env.doc.last_actor = recipient.name;
  await saveEnvelope(env);

  if (env.doc.sequential) {
    const nextSigner = env.recipients.find((r) => r.status !== "signed");
    if (nextSigner?.phone?.trim()) {
      void triggerAutomatedWhatsAppEvent({
        event: "sign_request",
        phone: nextSigner.phone,
        recipientName: nextSigner.name,
        variables: {
          recipient_name: nextSigner.name,
          doc_title: env.doc.title,
          doc_no: env.doc.doc_no,
          link: `${opts.origin}/sign/${nextSigner.token}`,
        },
        actorName: recipient.name,
        refId: env.doc.doc_no,
      });
    }
  }

  return { ok: true, completed: false };
}

export async function declinePublicSignatureServer(opts: {
  token: string;
  reason: string;
  ip: string | null;
}): Promise<{ ok: true } | { ok: false; code: string }> {
  const cleanReason = opts.reason.trim().slice(0, 1000);
  if (cleanReason.length < 3) return { ok: false, code: "missing_fields" };

  const found = await findEnvelopeByToken(opts.token);
  if (!found) return { ok: false, code: "not_found" };

  const { env, recipient } = found;
  if (!isAwaitingSignatures(env.doc.status)) return { ok: false, code: "closed" };
  if (recipient.status === "signed" || recipient.status === "declined") {
    return { ok: false, code: "already_done" };
  }
  if (!isRecipientTurn(env.doc.sequential, recipient, env.recipients)) {
    return { ok: false, code: "not_your_turn" };
  }

  const prevStatus = env.doc.status;
  recipient.status = "declined";
  recipient.declined_at = new Date().toISOString();
  recipient.decline_reason = cleanReason;

  env.doc.status = "declined";
  env.doc.last_status_reason = cleanReason;
  env.doc.last_actor = recipient.name;

  appendEvent(env, {
    actor_user_id: null,
    actor_name: recipient.name,
    kind: "recipient_declined",
    from_status: prevStatus,
    to_status: "declined",
    reason: cleanReason,
    ip: opts.ip,
    details: null,
  });

  await saveEnvelope(env);
  void triggerAutomatedWhatsAppEvent({
    event: "sign_declined",
    recipientName: recipient.name,
    variables: {
      recipient_name: recipient.name,
      doc_title: env.doc.title,
      doc_no: env.doc.doc_no,
      reason: cleanReason,
    },
    actorName: recipient.name,
    refId: env.doc.doc_no,
  });
  return { ok: true };
}

export async function verifyPublicDocumentServer(opts: {
  code?: string | undefined;
  sha256?: string | undefined;
}): Promise<VerifyDocumentResult> {
  const cleanCode = opts.code?.trim().toUpperCase();
  const cleanHash = opts.sha256?.trim().toLowerCase();

  if (!cleanCode && !cleanHash) return { found: false };

  const idx = await readIndex();
  const entry = Object.values(idx.docs).find((e) => {
    if (cleanCode && e.verify_code.toUpperCase() === cleanCode) return true;
    if (cleanHash && e.final_sha256 && e.final_sha256.toLowerCase() === cleanHash) return true;
    return false;
  });

  if (!entry) return { found: false };

  const env = await getSignDetailServer(entry.id);
  if (!env) return { found: false };

  return {
    found: true,
    doc_no: env.doc.doc_no,
    status: env.doc.status,
    title: env.doc.title,
    completed_at: env.doc.completed_at,
    final_sha256: env.doc.final_sha256,
    revoked_reason: env.doc.status === "revoked" ? env.doc.last_status_reason : null,
    signers: env.recipients
      .filter((r) => r.status === "signed")
      .map((r) => ({ name: r.name, role: r.role, signed_at: r.signed_at })),
  };
}
