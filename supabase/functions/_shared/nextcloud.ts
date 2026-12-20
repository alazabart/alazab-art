// Minimal Nextcloud WebDAV client (Basic Auth with App Password, zero deps).
// Replaces the legacy MinIO/S3 client for WhatsApp media archiving.

const enc = new TextEncoder();

export interface NextcloudConfig {
  baseUrl: string;
  username: string;
  password: string;
  webdavUrl: string;
  baseFolder: string;
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function normalizeFolder(raw: string): string {
  const cleaned = raw.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!cleaned) return "";
  const parts = cleaned.split("/").filter(Boolean);
  for (const part of parts) {
    if (part === "." || part === ".." || part.includes("\0")) {
      throw new Error("Invalid Nextcloud folder path");
    }
  }
  return parts.join("/");
}

/** Validate and normalize a relative object key to prevent path traversal. */
export function normalizeObjectKey(key: string): string[] {
  const cleaned = key.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!cleaned) throw new Error("Object key must not be empty");
  const segments = cleaned.split("/");
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("\0")) {
      throw new Error("Invalid object key segment");
    }
  }
  return segments;
}

function encodeSegments(segments: string[]): string {
  return segments.map((s) => encodeURIComponent(s)).join("/");
}

function buildBasicAuthHeader(username: string, password: string): string {
  const bytes = enc.encode(`${username}:${password}`);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `Basic ${btoa(binary)}`;
}

function validateHttpsUrl(raw: string, label: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${label} is not a valid URL`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`${label} must use https://`);
  }
  return parsed;
}

function defaultReadEnv(name: string): string | undefined {
  const denoEnv = (
    globalThis as { Deno?: { env?: { get(key: string): string | undefined } } }
  ).Deno?.env;
  return denoEnv?.get(name);
}

export function getNextcloudConfig(
  readEnv: (name: string) => string | undefined = defaultReadEnv,
): NextcloudConfig {
  const rawBaseUrl = (readEnv("NEXTCLOUD_URL") ?? "").trim();
  const username = (readEnv("NEXTCLOUD_USERNAME") ?? "").trim();
  const password = (readEnv("NEXTCLOUD_PASSWORD") ?? "").trim();
  const rawWebdavUrl = (readEnv("NEXTCLOUD_WEBDAV_URL") ?? "").trim();
  const rawBaseFolder = (readEnv("NEXTCLOUD_BASE_FOLDER") ?? "whatsapp-media").trim();

  if (!rawBaseUrl || !username || !password) {
    throw new Error(
      "Nextcloud configuration is incomplete (NEXTCLOUD_URL, NEXTCLOUD_USERNAME, NEXTCLOUD_PASSWORD required)",
    );
  }

  const baseParsed = validateHttpsUrl(rawBaseUrl, "NEXTCLOUD_URL");
  const baseUrl = stripTrailingSlashes(baseParsed.toString());

  const resolvedWebdavRaw =
    rawWebdavUrl || `${baseUrl}/remote.php/dav/files/${encodeURIComponent(username)}/`;
  const webdavParsed = validateHttpsUrl(resolvedWebdavRaw, "NEXTCLOUD_WEBDAV_URL");
  if (webdavParsed.origin !== baseParsed.origin) {
    throw new Error("NEXTCLOUD_WEBDAV_URL must share the same origin as NEXTCLOUD_URL");
  }
  const webdavUrl = `${stripTrailingSlashes(webdavParsed.toString())}/`;
  const baseFolder = normalizeFolder(rawBaseFolder);

  return { baseUrl, username, password, webdavUrl, baseFolder };
}

/** Build the full WebDAV URL for an object key (without embedded credentials). */
export function buildObjectUrl(cfg: NextcloudConfig, key: string): string {
  const folderParts = cfg.baseFolder ? cfg.baseFolder.split("/") : [];
  const keyParts = normalizeObjectKey(key);
  const allParts = [...folderParts, ...keyParts];
  return `${cfg.webdavUrl}${encodeSegments(allParts)}`;
}

async function ensureParentDirectories(
  cfg: NextcloudConfig,
  allParts: string[],
  authHeader: string,
  fetchFn: typeof fetch,
): Promise<void> {
  // Create every parent directory segment (exclude final filename).
  for (let i = 1; i < allParts.length; i++) {
    const dirUrl = `${cfg.webdavUrl}${encodeSegments(allParts.slice(0, i))}/`;
    const res = await fetchFn(dirUrl, {
      method: "MKCOL",
      headers: { Authorization: authHeader },
      redirect: "error",
    });
    // 201 Created, 405 Method Not Allowed (already exists), 301/200 benign on some proxies
    if (res.status !== 201 && res.status !== 405 && !res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Nextcloud MKCOL failed [${res.status}] for ${dirUrl}: ${text}`);
    }
  }
}

/** Upload an object via Nextcloud WebDAV PUT (creating parent folders as needed). Returns the object URL. */
export async function putObject(
  cfg: NextcloudConfig,
  key: string,
  body: Uint8Array,
  contentType = "application/octet-stream",
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const folderParts = cfg.baseFolder ? cfg.baseFolder.split("/") : [];
  const keyParts = normalizeObjectKey(key);
  const allParts = [...folderParts, ...keyParts];
  const authHeader = buildBasicAuthHeader(cfg.username, cfg.password);

  await ensureParentDirectories(cfg, allParts, authHeader, fetchFn);

  const objectUrl = `${cfg.webdavUrl}${encodeSegments(allParts)}`;
  const res = await fetchFn(objectUrl, {
    method: "PUT",
    headers: {
      Authorization: authHeader,
      "Content-Type": contentType,
    },
    body: body as unknown as BodyInit,
    redirect: "error",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Nextcloud upload failed [${res.status}]: ${text}`);
  }

  return objectUrl;
}
