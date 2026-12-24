import { GoogleGenAI } from "@google/genai";
import {
  DEFAULT_GEMINI_BOT_MODEL,
  findBuiltInBotAgent,
  isSafeBotEndpoint,
  isValidBotModelIdentifier,
  type BotActiveProvider,
  type BotProviderPreference,
} from "./agents";
import { ensureRuntimeEnvLoaded, getRuntimeEnvSync } from "@/lib/config/env.server";

export type BotImageMimeType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export interface BotImageAttachment {
  mimeType: BotImageMimeType;
  dataBase64: string;
  name?: string | undefined;
}

export const MAX_BOT_IMAGE_BASE64_LEN = 2_800_000;

const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function isValidImageAttachment(att: BotImageAttachment | undefined): att is BotImageAttachment {
  if (!att) return false;
  if (!ALLOWED_IMAGE_MIME_TYPES.has(att.mimeType)) return false;
  if (!att.dataBase64 || att.dataBase64.length > MAX_BOT_IMAGE_BASE64_LEN) return false;
  return BASE64_PATTERN.test(att.dataBase64);
}

export interface BotTurnInput {
  role: "user" | "assistant";
  content: string;
}

export interface BotRuntimeStatus {
  geminiConfigured: boolean;
  externalProviderConfigured: boolean;
  externalProviderFormat: "openai_compatible" | "webhook";
  activeProvider: BotActiveProvider;
}

export type BotChatResult =
  | {
      ok: true;
      reply: string;
      provider: "gemini" | "external_api";
      modelOrAgent: string;
    }
  | {
      ok: false;
      code: "not_configured" | "invalid" | "upstream_error" | "rate_limited" | "forbidden";
      message: string;
    };

interface ExternalBotConfig {
  url: string;
  apiKey: string;
  model: string;
  format: "openai_compatible" | "webhook";
}

function readExternalBotConfig(): ExternalBotConfig | null {
  const url = getRuntimeEnvSync("BOT_PROVIDER_URL") ?? "";
  if (!url) return null;
  if (!isSafeBotEndpoint(url)) {
    console.error("[bot] BOT_PROVIDER_URL failed HTTPS/host validation");
    return null;
  }

  const rawFormat = getRuntimeEnvSync("BOT_PROVIDER_FORMAT")?.toLowerCase();
  const format: "openai_compatible" | "webhook" =
    rawFormat === "webhook" ? "webhook" : "openai_compatible";

  return {
    url: url.replace(/\/+$/, ""),
    apiKey: getRuntimeEnvSync("BOT_PROVIDER_API_KEY") ?? "",
    model: getRuntimeEnvSync("BOT_PROVIDER_MODEL") || "gpt-4o-mini",
    format,
  };
}

export function getBotRuntimeStatusServer(): BotRuntimeStatus {
  const geminiConfigured = Boolean(getRuntimeEnvSync("GEMINI_API_KEY"));
  const external = readExternalBotConfig();
  const externalProviderConfigured = Boolean(external);
  const preferExternal =
    getRuntimeEnvSync("BOT_PRIMARY_PROVIDER")?.toLowerCase() === "external_api";

  let activeProvider: BotActiveProvider = "none";
  if (preferExternal && externalProviderConfigured) {
    activeProvider = "external_api";
  } else if (geminiConfigured) {
    activeProvider = "gemini";
  } else if (externalProviderConfigured) {
    activeProvider = "external_api";
  }

  return {
    geminiConfigured,
    externalProviderConfigured,
    externalProviderFormat: external?.format ?? "openai_compatible",
    activeProvider,
  };
}

function resolveGeminiModel(requestedModel: string): string {
  const trimmed = requestedModel.trim();
  // Allow valid Gemini 3.x / 4.x models; fall back safely if external model name was passed
  if (/^gemini-[34]/i.test(trimmed)) {
    return trimmed;
  }
  return DEFAULT_GEMINI_BOT_MODEL;
}

function formatConversationPrompt(messages: BotTurnInput[]): string {
  if (messages.length === 1) {
    return messages[0]!.content;
  }
  const transcript = messages
    .slice(0, -1)
    .map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`)
    .join("\n\n");
  const latest = messages[messages.length - 1]!.content;
  return `Previous conversation:\n${transcript}\n\nLatest user message:\n${latest}`;
}

function extractInteractionText(interaction: {
  output_text?: string | undefined;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  const direct = interaction.output_text?.trim();
  if (direct) return direct;

  const parts: string[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block.type === "text" && typeof block.text === "string" && block.text.trim()) {
          parts.push(block.text.trim());
        }
      }
    }
  }
  return parts.join("\n").trim();
}

async function callGeminiInteractionServer(opts: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: BotTurnInput[];
  imageAttachment?: BotImageAttachment | undefined;
}): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: opts.apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const promptText = formatConversationPrompt(opts.messages);
  const input = opts.imageAttachment
    ? [
        {
          type: "image" as const,
          mime_type: opts.imageAttachment.mimeType,
          data: opts.imageAttachment.dataBase64,
        },
        {
          type: "text" as const,
          text: promptText,
        },
      ]
    : promptText;

  const interaction = await ai.interactions.create({
    model: resolveGeminiModel(opts.model),
    input,
    system_instruction: opts.systemPrompt,
    store: false,
  });

  const text = extractInteractionText(interaction as Parameters<typeof extractInteractionText>[0]);
  if (!text) {
    throw new Error("Gemini returned an empty response");
  }
  return text;
}

async function callExternalBotProvider(opts: {
  config: ExternalBotConfig;
  agentName: string;
  modelIdentifier: string;
  systemPrompt: string;
  messages: BotTurnInput[];
  imageAttachment?: BotImageAttachment | undefined;
  lang: "ar" | "en";
  signal?: AbortSignal | undefined;
}): Promise<string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (opts.config.apiKey) {
    headers["Authorization"] = `Bearer ${opts.config.apiKey}`;
  }

  if (opts.config.format === "webhook") {
    const lastMessage = opts.messages[opts.messages.length - 1]?.content ?? "";
    const res = await fetch(opts.config.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        agentName: opts.agentName,
        model: opts.modelIdentifier || opts.config.model,
        systemPrompt: opts.systemPrompt,
        message: lastMessage,
        messages: opts.messages,
        ...(opts.imageAttachment
          ? {
              attachment: {
                mimeType: opts.imageAttachment.mimeType,
                name: opts.imageAttachment.name,
              },
            }
          : {}),
        lang: opts.lang,
      }),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `External bot webhook returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 180)}` : ""}`,
      );
    }

    const json = (await res.json()) as {
      reply?: string;
      message?: string;
      text?: string;
      output?: string;
    };
    const reply = (json.reply ?? json.message ?? json.text ?? json.output ?? "").trim();
    if (!reply) {
      throw new Error("External bot webhook returned an empty reply");
    }
    return reply;
  }

  // OpenAI-compatible Chat Completions endpoint (OpenAI, OpenRouter, Groq, DeepSeek, LiteLLM, etc.)
  const endpoint = opts.config.url.endsWith("/chat/completions")
    ? opts.config.url
    : `${opts.config.url}/chat/completions`;
  const effectiveModel =
    opts.modelIdentifier && !/^gemini-/i.test(opts.modelIdentifier)
      ? opts.modelIdentifier
      : opts.config.model;

  const formattedMessages = opts.messages.map((m, idx) => {
    const isLastUser = idx === opts.messages.length - 1 && m.role === "user";
    if (isLastUser && opts.imageAttachment) {
      return {
        role: "user" as const,
        content: [
          { type: "text" as const, text: m.content },
          {
            type: "image_url" as const,
            image_url: {
              url: `data:${opts.imageAttachment.mimeType};base64,${opts.imageAttachment.dataBase64}`,
            },
          },
        ],
      };
    }
    return {
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    };
  });

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: effectiveModel,
      messages: [{ role: "system", content: opts.systemPrompt }, ...formattedMessages],
    }),
    ...(opts.signal ? { signal: opts.signal } : {}),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `External bot API returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 180)}` : ""}`,
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const reply = json.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error("External bot API returned an empty response");
  }
  return reply;
}

export async function runBotTurn(opts: {
  request: Request | undefined;
  agentName: string;
  modelIdentifier: string;
  providerPreference: BotProviderPreference;
  systemPrompt: string;
  messages: BotTurnInput[];
  imageAttachment?: BotImageAttachment | undefined;
  lang: "ar" | "en";
}): Promise<BotChatResult> {
  const ar = opts.lang === "ar";
  if (!isValidBotModelIdentifier(opts.modelIdentifier)) {
    return {
      ok: false,
      code: "invalid",
      message: ar ? "معرّف النموذج أو القناة غير صالح." : "Invalid bot model or channel identifier.",
    };
  }

  if (opts.imageAttachment && !isValidImageAttachment(opts.imageAttachment)) {
    return {
      ok: false,
      code: "invalid",
      message: ar
        ? "صيغة الصورة أو حجمها غير مدعوم. يُسمح بـ JPG/PNG/WebP/GIF حتى 2 ميجابايت."
        : "Unsupported image format or size. Use JPG/PNG/WebP/GIF up to 2 MB.",
    };
  }

  const lastMessage = opts.messages[opts.messages.length - 1];
  if (!lastMessage || lastMessage.role !== "user" || !lastMessage.content.trim()) {
    return {
      ok: false,
      code: "invalid",
      message: ar ? "يرجى كتابة رسالة أولًا." : "Please enter a message first.",
    };
  }

  await ensureRuntimeEnvLoaded();
  const geminiKey = getRuntimeEnvSync("GEMINI_API_KEY");
  const external = readExternalBotConfig();
  const preferExternal =
    opts.providerPreference === "external_api" ||
    (opts.providerPreference === "auto" &&
      getRuntimeEnvSync("BOT_PRIMARY_PROVIDER")?.toLowerCase() === "external_api");

  const order: Array<"gemini" | "external_api"> = preferExternal
    ? ["external_api", "gemini"]
    : opts.providerPreference === "gemini"
      ? ["gemini", "external_api"]
      : ["gemini", "external_api"];

  let lastUpstreamError: unknown = null;

  for (const provider of order) {
    if (provider === "gemini" && geminiKey) {
      try {
        const modelUsed = resolveGeminiModel(opts.modelIdentifier);
        const reply = await callGeminiInteractionServer({
          apiKey: geminiKey,
          model: modelUsed,
          systemPrompt: opts.systemPrompt,
          messages: opts.messages,
          imageAttachment: opts.imageAttachment,
        });
        return {
          ok: true,
          reply,
          provider: "gemini",
          modelOrAgent: `${opts.agentName} (${modelUsed})`,
        };
      } catch (err) {
        console.error("[bot] Gemini interaction failed:", err);
        lastUpstreamError = err;
        if (opts.providerPreference === "gemini") break;
      }
    }

    if (provider === "external_api" && external) {
      try {
        const reply = await callExternalBotProvider({
          config: external,
          agentName: opts.agentName,
          modelIdentifier: opts.modelIdentifier,
          systemPrompt: opts.systemPrompt,
          messages: opts.messages,
          imageAttachment: opts.imageAttachment,
          lang: opts.lang,
          signal: opts.request?.signal,
        });
        return {
          ok: true,
          reply,
          provider: "external_api",
          modelOrAgent: `${opts.agentName} (${external.format === "webhook" ? "Webhook" : external.model})`,
        };
      } catch (err) {
        console.error("[bot] External bot provider failed:", err);
        lastUpstreamError = err;
        if (opts.providerPreference === "external_api") break;
      }
    }
  }

  if (lastUpstreamError) {
    return {
      ok: false,
      code: "upstream_error",
      message:
        lastUpstreamError instanceof Error
          ? lastUpstreamError.message
          : ar
            ? "تعذر توليد الرد حاليًا. حاول مرة أخرى."
            : "Could not generate a response right now. Please retry.",
    };
  }

  return {
    ok: false,
    code: "not_configured",
    message: ar
      ? "لم يتم إعداد مزوّد البوت على الخادم بعد (GEMINI_API_KEY أو BOT_PROVIDER_URL)."
      : "Bot provider is not configured on the server yet (set GEMINI_API_KEY or BOT_PROVIDER_URL).",
  };
}

const PUBLIC_BOT_WINDOW_MS = 10 * 60 * 1000;
const PUBLIC_BOT_MAX_REQUESTS = 20;
const publicBotRateBuckets = new Map<string, number[]>();

function extractClientKey(request: Request | undefined): string {
  if (!request) return "local";
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

export function checkPublicBotRateLimit(
  clientKey: string,
  now = Date.now(),
): { allowed: boolean; retryAfterSec: number } {
  const cutoff = now - PUBLIC_BOT_WINDOW_MS;
  const existing = (publicBotRateBuckets.get(clientKey) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= PUBLIC_BOT_MAX_REQUESTS) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + PUBLIC_BOT_WINDOW_MS - now) / 1000));
    publicBotRateBuckets.set(clientKey, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(now);
  publicBotRateBuckets.set(clientKey, existing);

  if (publicBotRateBuckets.size > 500) {
    for (const [key, timestamps] of publicBotRateBuckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        publicBotRateBuckets.delete(key);
      } else {
        publicBotRateBuckets.set(key, fresh);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Executes a public floating-bot turn without requiring user sign-in.
 * Enforces an allowlist of built-in ALAZAB specialists and per-IP rate limiting.
 */
export async function runPublicBotTurn(opts: {
  request: Request | undefined;
  agentId: string;
  messages: BotTurnInput[];
  imageAttachment?: BotImageAttachment | undefined;
  lang: "ar" | "en";
}): Promise<BotChatResult> {
  const ar = opts.lang === "ar";
  const agent = findBuiltInBotAgent(opts.agentId);
  if (!agent) {
    return {
      ok: false,
      code: "invalid",
      message: ar
        ? "المساعد المحدد غير متاح في الوصول العام. يرجى اختيار أحد التخصصات المتاحة."
        : "The selected specialist is not available for public access. Please choose a built-in option.",
    };
  }

  const clientKey = extractClientKey(opts.request);
  const rate = checkPublicBotRateLimit(clientKey);
  if (!rate.allowed) {
    return {
      ok: false,
      code: "rate_limited",
      message: ar
        ? "تم الوصول للحد المؤقت للرسائل العامة. حاول مجددًا بعد قليل أو سجّل الدخول لواجهة الدردشة الكاملة."
        : "Public message rate limit reached. Please retry shortly or sign in for the full chat workspace.",
    };
  }

  const boundedMessages = opts.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content.trim().slice(0, 1200),
  }));

  const result = await runBotTurn({
    request: opts.request,
    agentName: ar ? agent.nameAr : agent.nameEn,
    modelIdentifier: agent.modelIdentifier,
    providerPreference: agent.providerPreference,
    systemPrompt: agent.systemPrompt,
    messages: boundedMessages,
    imageAttachment: opts.imageAttachment,
    lang: opts.lang,
  });

  if (result.ok) {
    return result;
  }

  if (result.code === "not_configured") {
    return {
      ok: false,
      code: "not_configured",
      message: ar
        ? "خدمة البوت الذكي غير مفعّلة حاليًا على الخادم. يرجى المحاولة لاحقًا."
        : "The AI bot service is not configured on the server yet. Please try again later.",
    };
  }

  if (result.code === "upstream_error") {
    return {
      ok: false,
      code: "upstream_error",
      message: ar
        ? "تعذر الاتصال بالمساعد الذكي حاليًا. يرجى المحاولة بعد قليل."
        : "Could not reach the AI assistant right now. Please try again shortly.",
    };
  }

  return result;
}
