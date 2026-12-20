import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  RUNTIME_ENV_KEYS,
  RUNTIME_ENV_SPECS,
  isRuntimeEnvKey,
  maskEnvPreview,
  type RuntimeConfigSnapshot,
  type RuntimeEnvEntryStatus,
  type RuntimeEnvKey,
} from "./env-schema";

const BUCKET = "project-files";
const CONFIG_PATH = "_runtime-config/env.enc.json";
const CACHE_TTL_MS = 60_000;
const ENVELOPE_VERSION = 1;
const KEY_INFO = Buffer.from("alazab-art:runtime-config:v1", "utf8");
const KEY_SALT = Buffer.from("alazab-art-supabase-vault", "utf8");

interface EncryptedEnvelope {
  v: number;
  alg: "aes-256-gcm";
  iv: string;
  tag: string;
  ciphertext: string;
  updatedAt: string;
  updatedBy: string | null;
}

interface StoredConfigPayload {
  values: Partial<Record<RuntimeEnvKey, string>>;
  entryUpdatedAt: Partial<Record<RuntimeEnvKey, string>>;
}

interface CacheState {
  loadedAt: number;
  values: Map<RuntimeEnvKey, string>;
  entryUpdatedAt: Map<RuntimeEnvKey, string>;
  updatedAt: string | null;
  updatedBy: string | null;
  decryptionError: boolean;
}

let cache: CacheState = {
  loadedAt: 0,
  values: new Map(),
  entryUpdatedAt: new Map(),
  updatedAt: null,
  updatedBy: null,
  decryptionError: false,
};

let inflightLoad: Promise<void> | null = null;

export function hasSupabaseBootstrapConfig(): boolean {
  return Boolean(
    process.env["SUPABASE_URL"]?.trim() && process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
  );
}

function deriveEncryptionKey(secretSeed: string): Buffer {
  return Buffer.from(hkdfSync("sha256", Buffer.from(secretSeed, "utf8"), KEY_SALT, KEY_INFO, 32));
}

export function encryptConfigPayload(
  payload: StoredConfigPayload,
  secretSeed: string,
  updatedBy: string | null,
): EncryptedEnvelope {
  const key = deriveEncryptionKey(secretSeed);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: ENVELOPE_VERSION,
    alg: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
}

export function decryptConfigPayload(
  envelope: EncryptedEnvelope,
  secretSeed: string,
): StoredConfigPayload {
  if (
    !envelope ||
    envelope.v !== ENVELOPE_VERSION ||
    envelope.alg !== "aes-256-gcm" ||
    typeof envelope.iv !== "string" ||
    typeof envelope.tag !== "string" ||
    typeof envelope.ciphertext !== "string"
  ) {
    throw new Error("Invalid encrypted runtime config envelope");
  }

  const key = deriveEncryptionKey(secretSeed);
  const iv = Buffer.from(envelope.iv, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  const parsed = JSON.parse(plaintext) as Partial<StoredConfigPayload>;

  const safeValues: Partial<Record<RuntimeEnvKey, string>> = {};
  const safeUpdatedAt: Partial<Record<RuntimeEnvKey, string>> = {};

  if (parsed.values && typeof parsed.values === "object") {
    for (const [k, v] of Object.entries(parsed.values)) {
      if (isRuntimeEnvKey(k) && typeof v === "string" && v.trim()) {
        safeValues[k] = v.trim();
      }
    }
  }
  if (parsed.entryUpdatedAt && typeof parsed.entryUpdatedAt === "object") {
    for (const [k, v] of Object.entries(parsed.entryUpdatedAt)) {
      if (isRuntimeEnvKey(k) && typeof v === "string" && v.trim()) {
        safeUpdatedAt[k] = v.trim();
      }
    }
  }

  return { values: safeValues, entryUpdatedAt: safeUpdatedAt };
}

function getServiceSecretSeed(): string | null {
  const seed = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  return seed || null;
}

export function invalidateRuntimeEnvCache(): void {
  cache = {
    loadedAt: 0,
    values: new Map(),
    entryUpdatedAt: new Map(),
    updatedAt: null,
    updatedBy: null,
    decryptionError: false,
  };
}

async function fetchAndDecryptFromSupabase(): Promise<CacheState> {
  const seed = getServiceSecretSeed();
  if (!hasSupabaseBootstrapConfig() || !seed) {
    return {
      loadedAt: Date.now(),
      values: new Map(),
      entryUpdatedAt: new Map(),
      updatedAt: null,
      updatedBy: null,
      decryptionError: false,
    };
  }

  const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(CONFIG_PATH);
  if (error || !data) {
    return {
      loadedAt: Date.now(),
      values: new Map(),
      entryUpdatedAt: new Map(),
      updatedAt: null,
      updatedBy: null,
      decryptionError: false,
    };
  }

  try {
    const raw = await data.text();
    const envelope = JSON.parse(raw) as EncryptedEnvelope;
    const payload = decryptConfigPayload(envelope, seed);
    const values = new Map<RuntimeEnvKey, string>();
    const entryUpdatedAt = new Map<RuntimeEnvKey, string>();

    for (const key of RUNTIME_ENV_KEYS) {
      const val = payload.values[key];
      if (val) values.set(key, val);
      const ts = payload.entryUpdatedAt[key];
      if (ts) entryUpdatedAt.set(key, ts);
    }

    return {
      loadedAt: Date.now(),
      values,
      entryUpdatedAt,
      updatedAt: envelope.updatedAt ?? null,
      updatedBy: envelope.updatedBy ?? null,
      decryptionError: false,
    };
  } catch (err) {
    console.error(
      "[runtime-config] Failed to decrypt Supabase runtime config:",
      err instanceof Error ? err.message : "unknown error",
    );
    return {
      loadedAt: Date.now(),
      values: new Map(),
      entryUpdatedAt: new Map(),
      updatedAt: null,
      updatedBy: null,
      decryptionError: true,
    };
  }
}

/**
 * Ensures the in-memory cache of Supabase-managed variables is loaded and fresh.
 * Safe to call frequently; requests within the TTL reuse cached values.
 */
export async function ensureRuntimeEnvLoaded(force = false): Promise<void> {
  if (!hasSupabaseBootstrapConfig()) return;
  if (!force && cache.loadedAt > 0 && Date.now() - cache.loadedAt < CACHE_TTL_MS) {
    return;
  }
  if (inflightLoad && !force) {
    return inflightLoad;
  }

  const task = fetchAndDecryptFromSupabase()
    .then((nextState) => {
      cache = nextState;
    })
    .finally(() => {
      if (inflightLoad === task) inflightLoad = null;
    });

  inflightLoad = task;
  await task;
}

/**
 * Reads a managed variable synchronously from cache (Supabase first, local process.env fallback).
 * Call `await ensureRuntimeEnvLoaded()` earlier in the request path to keep cache fresh.
 */
export function getRuntimeEnvSync(key: RuntimeEnvKey): string | undefined {
  const fromSupabase = cache.values.get(key)?.trim();
  if (fromSupabase) return fromSupabase;
  const fromEnv = process.env[key]?.trim();
  return fromEnv || undefined;
}

/**
 * Refreshes the Supabase config cache if stale, then returns the active value
 * (Supabase takes precedence over local process.env fallback).
 */
export async function getRuntimeEnv(key: RuntimeEnvKey): Promise<string | undefined> {
  await ensureRuntimeEnvLoaded();
  return getRuntimeEnvSync(key);
}

async function writeEncryptedPayload(
  values: Map<RuntimeEnvKey, string>,
  entryUpdatedAt: Map<RuntimeEnvKey, string>,
  updatedBy: string | null,
): Promise<EncryptedEnvelope> {
  const seed = getServiceSecretSeed();
  if (!hasSupabaseBootstrapConfig() || !seed) {
    throw new Error("اتصال Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) غير مُعدّ محلياً.");
  }

  const payload: StoredConfigPayload = { values: {}, entryUpdatedAt: {} };
  for (const key of RUNTIME_ENV_KEYS) {
    const val = values.get(key)?.trim();
    if (val) payload.values[key] = val;
    const ts = entryUpdatedAt.get(key)?.trim();
    if (ts && val) payload.entryUpdatedAt[key] = ts;
  }

  const envelope = encryptConfigPayload(payload, seed, updatedBy);
  const bytes = new TextEncoder().encode(JSON.stringify(envelope));
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(CONFIG_PATH, bytes, {
    contentType: "application/json",
    upsert: true,
  });

  if (error) {
    throw new Error(`تعذّر حفظ المتغيرات في Supabase: ${error.message}`);
  }

  cache = {
    loadedAt: Date.now(),
    values: new Map(values),
    entryUpdatedAt: new Map(entryUpdatedAt),
    updatedAt: envelope.updatedAt,
    updatedBy: envelope.updatedBy,
    decryptionError: false,
  };

  return envelope;
}

export async function getRuntimeConfigSnapshot(
  forceRefresh = false,
): Promise<RuntimeConfigSnapshot> {
  const storageAvailable = hasSupabaseBootstrapConfig();
  if (storageAvailable) {
    await ensureRuntimeEnvLoaded(forceRefresh);
  }

  const entries: RuntimeEnvEntryStatus[] = RUNTIME_ENV_SPECS.map((spec) => {
    const fromSupabase = cache.values.get(spec.key)?.trim() ?? "";
    const fromEnv = process.env[spec.key]?.trim() ?? "";
    const source: RuntimeEnvEntryStatus["source"] = fromSupabase
      ? "supabase"
      : fromEnv
        ? "env"
        : "none";
    const activeVal = fromSupabase || fromEnv;

    return {
      key: spec.key,
      group: spec.group,
      secret: spec.secret,
      labelAr: spec.labelAr,
      labelEn: spec.labelEn,
      descriptionAr: spec.descriptionAr,
      descriptionEn: spec.descriptionEn,
      ...(spec.placeholder ? { placeholder: spec.placeholder } : {}),
      ...(spec.defaultValue ? { defaultValue: spec.defaultValue } : {}),
      configured: Boolean(activeVal),
      source,
      displayValue: activeVal ? maskEnvPreview(activeVal, spec.secret) : "",
      updatedAt: fromSupabase ? (cache.entryUpdatedAt.get(spec.key) ?? cache.updatedAt) : null,
    };
  });

  return {
    storageAvailable,
    decryptionError: cache.decryptionError,
    updatedAt: cache.updatedAt,
    updatedBy: cache.updatedBy,
    entries,
  };
}

export async function saveRuntimeConfigValues(
  updates: Partial<Record<RuntimeEnvKey, string>>,
  actor: string | null,
): Promise<RuntimeConfigSnapshot> {
  await ensureRuntimeEnvLoaded(true);
  const nextValues = new Map(cache.values);
  const nextUpdatedAt = new Map(cache.entryUpdatedAt);
  const now = new Date().toISOString();

  for (const [rawKey, rawVal] of Object.entries(updates)) {
    if (!isRuntimeEnvKey(rawKey) || typeof rawVal !== "string") continue;
    const trimmed = rawVal.trim().slice(0, 4096);
    if (!trimmed) continue;
    nextValues.set(rawKey, trimmed);
    nextUpdatedAt.set(rawKey, now);
  }

  await writeEncryptedPayload(nextValues, nextUpdatedAt, actor);
  return getRuntimeConfigSnapshot(false);
}

export async function deleteRuntimeConfigKey(
  key: RuntimeEnvKey,
  actor: string | null,
): Promise<RuntimeConfigSnapshot> {
  await ensureRuntimeEnvLoaded(true);
  const nextValues = new Map(cache.values);
  const nextUpdatedAt = new Map(cache.entryUpdatedAt);
  nextValues.delete(key);
  nextUpdatedAt.delete(key);
  await writeEncryptedPayload(nextValues, nextUpdatedAt, actor);
  return getRuntimeConfigSnapshot(false);
}
