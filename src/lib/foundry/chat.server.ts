import { GoogleGenAI } from "@google/genai";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId } from "@/lib/ai/run-id.server";
import {
  findBuiltInFoundryAgent,
  isSafeFoundryEndpoint,
  isValidFoundryIdentifier,
  type FoundryAgentMode,
} from "./agents";

export interface FoundryTurnInput {
  role: "user" | "assistant";
  content: string;
}

export interface FoundryRuntimeStatus {
  foundryConfigured: boolean;
  geminiConfigured: boolean;
  gatewayConfigured: boolean;
  activeProvider: "azure_foundry" | "gemini" | "lovable_gateway" | "none";
}

export type FoundryChatResult =
  | {
      ok: true;
      reply: string;
      provider: "azure_foundry" | "gemini" | "lovable_gateway";
      modelOrAgent: string;
      threadId?: string;
    }
  | {
      ok: false;
      code: "not_configured" | "invalid" | "upstream_error" | "rate_limited";
      message: string;
    };

const DEFAULT_FOUNDRY_API_VERSION = "2024-05-01-preview";
const DEFAULT_ASSISTANT_API_VERSION = "2025-05-01";
const GEMINI_MODEL = "gemini-4-hydrogen";
const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const LOVABLE_GATEWAY_MODEL = "openai/gpt-6-astra";

function readSafeFoundryConfig(): {
  endpoint: string;
  apiKey: string;
  apiVersion: string;
} | null {
  const endpoint = process.env["AZURE_AI_FOUNDRY_ENDPOINT"]?.trim() ?? "";
  const apiKey = process.env["AZURE_AI_FOUNDRY_API_KEY"]?.trim() ?? "";
  if (!endpoint || !apiKey) return null;
  if (!isSafeFoundryEndpoint(endpoint)) {
    console.error("[foundry] AZURE_AI_FOUNDRY_ENDPOINT failed HTTPS/host validation");
    return null;
  }
  const apiVersion =
    process.env["AZURE_AI_FOUNDRY_API_VERSION"]?.trim() || DEFAULT_FOUNDRY_API_VERSION;
  return {
    endpoint: endpoint.replace(/\/+$/, ""),
    apiKey,
    apiVersion,
  };
}

export function getFoundryRuntimeStatusServer(): FoundryRuntimeStatus {
  const foundryConfigured = Boolean(readSafeFoundryConfig());
  const geminiConfigured = Boolean(process.env["GEMINI_API_KEY"]?.trim());
  const gatewayConfigured = Boolean(process.env["LOVABLE_API_KEY"]?.trim());

  const activeProvider: FoundryRuntimeStatus["activeProvider"] = foundryConfigured
    ? "azure_foundry"
    : geminiConfigured
      ? "gemini"
      : gatewayConfigured
        ? "lovable_gateway"
        : "none";

  return {
    foundryConfigured,
    geminiConfigured,
    gatewayConfigured,
    activeProvider,
  };
}

function buildFoundryAuthHeaders(apiKey: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "api-key": apiKey,
    Authorization: `Bearer ${apiKey}`,
  };
}

async function callAzureFoundryAssistant(opts: {
  endpoint: string;
  apiKey: string;
  assistantId: string;
  userPrompt: string;
  threadId?: string | undefined;
  signal?: AbortSignal | undefined;
}): Promise<{ reply: string; threadId: string }> {
  const apiVersion =
    process.env["AZURE_AI_FOUNDRY_API_VERSION"]?.trim() || DEFAULT_ASSISTANT_API_VERSION;
  const headers = buildFoundryAuthHeaders(opts.apiKey);
  const qs = `api-version=${encodeURIComponent(apiVersion)}`;

  // 1. Create or reuse Foundry thread
  let threadId = opts.threadId;
  if (!threadId) {
    const createThreadRes = await fetch(`${opts.endpoint}/threads?${qs}`, {
      method: "POST",
      headers,
      body: JSON.stringify({}),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });
    if (!createThreadRes.ok) {
      throw new Error(`Foundry thread creation failed (${createThreadRes.status})`);
    }
    const threadJson = (await createThreadRes.json()) as { id?: string };
    if (!threadJson.id) {
      throw new Error("Foundry thread response missing thread id");
    }
    threadId = threadJson.id;
  }

  // 2. Append user message to thread
  const msgRes = await fetch(
    `${opts.endpoint}/threads/${encodeURIComponent(threadId)}/messages?${qs}`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ role: "user", content: opts.userPrompt }),
      ...(opts.signal ? { signal: opts.signal } : {}),
    },
  );
  if (!msgRes.ok) {
    throw new Error(`Foundry message append failed (${msgRes.status})`);
  }

  // 3. Trigger agent run
  const runRes = await fetch(
    `${opts.endpoint}/threads/${encodeURIComponent(threadId)}/runs?${qs}`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ assistant_id: opts.assistantId }),
      ...(opts.signal ? { signal: opts.signal } : {}),
    },
  );
  if (!runRes.ok) {
    throw new Error(`Foundry run creation failed (${runRes.status})`);
  }
  const runJson = (await runRes.json()) as { id?: string; status?: string };
  if (!runJson.id) {
    throw new Error("Foundry run response missing run id");
  }

  // 4. Poll run until completion (bounded 30s)
  const deadline = Date.now() + 30_000;
  let status = runJson.status ?? "queued";
  while (
    (status === "queued" || status === "in_progress" || status === "requires_action") &&
    Date.now() < deadline
  ) {
    await new Promise((r) => setTimeout(r, 900));
    const pollRes = await fetch(
      `${opts.endpoint}/threads/${encodeURIComponent(threadId)}/runs/${encodeURIComponent(runJson.id)}?${qs}`,
      {
        headers,
        ...(opts.signal ? { signal: opts.signal } : {}),
      },
    );
    if (!pollRes.ok) {
      throw new Error(`Foundry run polling failed (${pollRes.status})`);
    }
    const pollJson = (await pollRes.json()) as {
      status?: string;
      last_error?: { message?: string };
    };
    status = pollJson.status ?? "failed";
    if (status === "failed" || status === "cancelled" || status === "expired") {
      throw new Error(
        pollJson.last_error?.message || `Foundry agent run ended with status ${status}`,
      );
    }
  }

  if (status !== "completed") {
    throw new Error("Foundry agent run timed out before completing");
  }

  // 5. Read latest assistant message
  const listRes = await fetch(
    `${opts.endpoint}/threads/${encodeURIComponent(threadId)}/messages?order=desc&limit=5&${qs}`,
    {
      headers,
      ...(opts.signal ? { signal: opts.signal } : {}),
    },
  );
  if (!listRes.ok) {
    throw new Error(`Foundry messages read failed (${listRes.status})`);
  }
  const listJson = (await listRes.json()) as {
    data?: Array<{
      role?: string;
      content?: Array<{ type?: string; text?: { value?: string } }>;
    }>;
  };
  const assistantMsg = (listJson.data ?? []).find((m) => m.role === "assistant");
  const textParts = (assistantMsg?.content ?? [])
    .filter((c) => c.type === "text" && typeof c.text?.value === "string")
    .map((c) => c.text?.value ?? "");
  const reply = textParts.join("\n").trim();
  if (!reply) {
    throw new Error("Foundry agent returned an empty message");
  }
  return { reply, threadId };
}

async function callAzureFoundryInference(opts: {
  endpoint: string;
  apiKey: string;
  apiVersion: string;
  deployment: string;
  systemPrompt: string;
  messages: FoundryTurnInput[];
  signal?: AbortSignal | undefined;
}): Promise<string> {
  const headers = buildFoundryAuthHeaders(opts.apiKey);
  const host = new URL(opts.endpoint).hostname.toLowerCase();
  const isAzureOpenAIHost = host.endsWith(".openai.azure.com");
  const url = isAzureOpenAIHost
    ? `${opts.endpoint}/openai/deployments/${encodeURIComponent(opts.deployment)}/chat/completions?api-version=${encodeURIComponent(opts.apiVersion)}`
    : `${opts.endpoint}/models/chat/completions?api-version=${encodeURIComponent(opts.apiVersion)}`;

  const payload = {
    ...(isAzureOpenAIHost ? {} : { model: opts.deployment }),
    messages: [
      { role: "system", content: opts.systemPrompt },
      ...opts.messages.map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      })),
    ],
  };

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    ...(opts.signal ? { signal: opts.signal } : {}),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Azure AI Foundry returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 220)}` : ""}`,
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const reply = json.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error("Azure AI Foundry returned an empty response");
  }
  return reply;
}

async function callGeminiServer(opts: {
  apiKey: string;
  systemPrompt: string;
  messages: FoundryTurnInput[];
}): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: opts.apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const contents = opts.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents,
    config: {
      systemInstruction: opts.systemPrompt,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response");
  }
  return text;
}

async function callLovableGateway(opts: {
  request: Request | undefined;
  apiKey: string;
  systemPrompt: string;
  messages: FoundryTurnInput[];
}): Promise<string> {
  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(opts.request));
  const provider = createOpenAI({
    baseURL: LOVABLE_GATEWAY_URL,
    apiKey: opts.apiKey,
    headers: { "Lovable-API-Key": opts.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = await generateText({
    model: provider.responses(LOVABLE_GATEWAY_MODEL),
    system: opts.systemPrompt,
    messages: opts.messages.map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    })),
    maxRetries: 0,
    ...(opts.request?.signal ? { abortSignal: opts.request.signal } : {}),
  });

  const text = result.text.trim();
  if (!text) {
    throw new Error("AI gateway returned an empty response");
  }
  return text;
}

export async function runFoundryAgentTurn(opts: {
  request: Request | undefined;
  agentName: string;
  foundryIdentifier: string;
  mode: FoundryAgentMode;
  systemPrompt: string;
  messages: FoundryTurnInput[];
  threadId?: string | undefined;
  lang: "ar" | "en";
}): Promise<FoundryChatResult> {
  const ar = opts.lang === "ar";
  if (!isValidFoundryIdentifier(opts.foundryIdentifier)) {
    return {
      ok: false,
      code: "invalid",
      message: ar
        ? "معرّف وكيل فوندري غير صالح. استخدم حروفًا وأرقامًا وشرطات فقط."
        : "Invalid Foundry agent identifier. Use letters, numbers, dashes, dots, or underscores.",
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

  const foundry = readSafeFoundryConfig();
  if (foundry) {
    try {
      const useAssistantApi =
        opts.mode === "foundry_assistant" || opts.foundryIdentifier.startsWith("asst_");

      if (useAssistantApi) {
        const out = await callAzureFoundryAssistant({
          endpoint: foundry.endpoint,
          apiKey: foundry.apiKey,
          assistantId: opts.foundryIdentifier,
          userPrompt: lastMessage.content,
          threadId: opts.threadId,
          signal: opts.request?.signal,
        });
        return {
          ok: true,
          reply: out.reply,
          provider: "azure_foundry",
          modelOrAgent: opts.foundryIdentifier,
          threadId: out.threadId,
        };
      }

      const reply = await callAzureFoundryInference({
        endpoint: foundry.endpoint,
        apiKey: foundry.apiKey,
        apiVersion: foundry.apiVersion,
        deployment: opts.foundryIdentifier,
        systemPrompt: opts.systemPrompt,
        messages: opts.messages,
        signal: opts.request?.signal,
      });

      return {
        ok: true,
        reply,
        provider: "azure_foundry",
        modelOrAgent: opts.foundryIdentifier,
      };
    } catch (error) {
      console.error("[foundry] Azure AI Foundry request failed:", error);
      return {
        ok: false,
        code: "upstream_error",
        message:
          error instanceof Error
            ? error.message
            : ar
              ? "تعذر الاتصال بمنصة فوندري في الوقت الحالي."
              : "Could not reach Azure AI Foundry right now.",
      };
    }
  }

  const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (geminiKey) {
    try {
      const reply = await callGeminiServer({
        apiKey: geminiKey,
        systemPrompt: opts.systemPrompt,
        messages: opts.messages,
      });
      return {
        ok: true,
        reply,
        provider: "gemini",
        modelOrAgent: `${opts.agentName} (${GEMINI_MODEL})`,
      };
    } catch (error) {
      console.error("[foundry] Gemini fallback failed:", error);
      return {
        ok: false,
        code: "upstream_error",
        message:
          error instanceof Error
            ? error.message
            : ar
              ? "تعذر توليد الرد حاليًا. حاول مرة أخرى."
              : "Could not generate a response right now. Please retry.",
      };
    }
  }

  const lovableKey = process.env["LOVABLE_API_KEY"]?.trim();
  if (lovableKey) {
    try {
      const reply = await callLovableGateway({
        request: opts.request,
        apiKey: lovableKey,
        systemPrompt: opts.systemPrompt,
        messages: opts.messages,
      });
      return {
        ok: true,
        reply,
        provider: "lovable_gateway",
        modelOrAgent: opts.agentName,
      };
    } catch (error) {
      console.error("[foundry] AI gateway fallback failed:", error);
      return {
        ok: false,
        code: "upstream_error",
        message:
          error instanceof Error
            ? error.message
            : ar
              ? "تعذر الاتصال بمحرك الذكاء الاصطناعي حاليًا."
              : "Could not reach the AI service right now.",
      };
    }
  }

  return {
    ok: false,
    code: "not_configured",
    message: ar
      ? "لم يتم إعداد مفاتيح منصة فوندري أو الذكاء الاصطناعي على الخادم بعد (AZURE_AI_FOUNDRY_ENDPOINT و AZURE_AI_FOUNDRY_API_KEY أو GEMINI_API_KEY)."
      : "Server AI credentials are not configured yet (set AZURE_AI_FOUNDRY_ENDPOINT & AZURE_AI_FOUNDRY_API_KEY, or GEMINI_API_KEY in server secrets).",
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

  // Prevent unbounded memory growth across long-lived processes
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
 * Enforces an allowlist of built-in ALAZAB Foundry agents so callers cannot supply
 * arbitrary system prompts or internal Foundry identifiers, and applies per-IP rate limiting.
 */
export async function runPublicFoundryBotTurn(opts: {
  request: Request | undefined;
  agentId: string;
  messages: FoundryTurnInput[];
  lang: "ar" | "en";
}): Promise<FoundryChatResult> {
  const ar = opts.lang === "ar";
  const agent = findBuiltInFoundryAgent(opts.agentId);
  if (!agent) {
    return {
      ok: false,
      code: "invalid",
      message: ar
        ? "الوكيل المحدد غير متاح في الوصول العام. يرجى اختيار أحد الوكلاء المتاحين."
        : "The selected agent is not available for public access. Please choose a built-in agent.",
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

  const result = await runFoundryAgentTurn({
    request: opts.request,
    agentName: ar ? agent.nameAr : agent.nameEn,
    foundryIdentifier: agent.foundryIdentifier,
    mode: agent.mode,
    systemPrompt: agent.systemPrompt,
    messages: boundedMessages,
    lang: opts.lang,
  });

  if (result.ok) {
    return result;
  }

  // Keep public error messages clean without exposing internal environment variable names or raw upstream details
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
