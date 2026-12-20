// Helpers for the WhatsApp Cloud API + Nextcloud WebDAV archiving, shared by functions.
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getNextcloudConfig, putObject } from "./nextcloud.ts";

export const GRAPH = "https://graph.facebook.com/v21.0";

export const MAX_MEDIA_BYTES = 16 * 1024 * 1024; // 16 MB

const ALLOWED_MEDIA_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
  "audio/aac",
  "audio/amr",
  "video/mp4",
  "video/3gpp",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

function isAllowedMetaMediaUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    return (
      h.endsWith(".fbsbx.com") ||
      h.endsWith(".facebook.com") ||
      h.endsWith(".fbcdn.net") ||
      h.endsWith(".whatsapp.net")
    );
  } catch {
    return false;
  }
}

async function readBoundedBytes(res: Response, maxBytes: number): Promise<Uint8Array> {
  const contentLength = Number(res.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error(`Media exceeds maximum allowed size (${maxBytes} bytes)`);
  }
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error(`Media exceeds maximum allowed size (${maxBytes} bytes)`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
export function adminClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

export function extFromMime(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
    "application/pdf": "pdf",
  };
  return map[mime] ?? (mime.split("/")[1] ?? "bin").replace(/[^a-z0-9]/gi, "");
}

export function mediaKind(mime: string): string {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "document";
}

/** Download a WhatsApp media item and store it in Nextcloud WebDAV; returns the stored file record fields. */
export async function archiveMedia(opts: {
  token: string;
  mediaId: string;
  userId: string;
  accountId: string;
  filenameHint?: string;
}) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(opts.mediaId)) {
    throw new Error("Invalid media ID");
  }

  const metaRes = await fetch(`${GRAPH}/${opts.mediaId}`, {
    headers: { Authorization: `Bearer ${opts.token}` },
  });
  if (!metaRes.ok) throw new Error(`Media metadata failed [${metaRes.status}]: ${await metaRes.text()}`);
  const meta = await metaRes.json() as { url: string; mime_type: string; file_size?: number; sha256?: string };

  const mime = (meta.mime_type?.split(";")[0] ?? "").trim().toLowerCase();
  if (!ALLOWED_MEDIA_MIMES.has(mime)) {
    throw new Error(`Disallowed media MIME type: ${mime || "unknown"}`);
  }
  if (typeof meta.file_size === "number" && meta.file_size > MAX_MEDIA_BYTES) {
    throw new Error(`Media exceeds maximum allowed size (${MAX_MEDIA_BYTES} bytes)`);
  }
  if (!isAllowedMetaMediaUrl(meta.url)) {
    throw new Error("Disallowed media download host");
  }

  const binRes = await fetch(meta.url, { headers: { Authorization: `Bearer ${opts.token}` }, redirect: "error" });
  if (!binRes.ok) throw new Error(`Media download failed [${binRes.status}]: ${await binRes.text()}`);
  const bytes = await readBoundedBytes(binRes, MAX_MEDIA_BYTES);

  const safeHint = opts.filenameHint
    ? opts.filenameHint.replace(/[\\/]+/g, "_").replace(/\.\./g, "_").slice(0, 120)
    : "";
  const fileName = safeHint || `${mediaKind(mime)}_${opts.mediaId}.${extFromMime(mime)}`;
  const d = new Date();
  const key = `${opts.userId}/${opts.accountId}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${opts.mediaId}-${fileName}`;

  const cfg = getNextcloudConfig();
  const storageUrl = await putObject(cfg, key, bytes, mime);

  return {
    wa_media_id: opts.mediaId,
    file_name: fileName,
    mime_type: mime,
    media_type: mediaKind(mime),
    size_bytes: bytes.byteLength,
    storage_key: key,
    storage_url: storageUrl,
    status: "stored",
  };
}
