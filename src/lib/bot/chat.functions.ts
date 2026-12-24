import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_BOT_AGENTS, isValidBotModelIdentifier } from "./agents";
import {
  MAX_BOT_IMAGE_BASE64_LEN,
  getBotRuntimeStatusServer,
  runBotTurn,
  runPublicBotTurn,
  type BotChatResult,
  type BotRuntimeStatus,
} from "./chat.server";

const FALLBACK_SYSTEM_PROMPT =
  "You are an AI assistant for ALAZAB ART (Architecture, Engineering & Project Management). Answer clearly and concisely in the user's language (Arabic or English).";

function resolveServerSystemPrompt(agentId?: string): string {
  if (agentId) {
    const match = DEFAULT_BOT_AGENTS.find((a) => a.id === agentId);
    if (match) return match.systemPrompt;
  }
  return DEFAULT_BOT_AGENTS[0]?.systemPrompt ?? FALLBACK_SYSTEM_PROMPT;
}

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});

const publicTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(1200),
});

const imageAttachmentSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  dataBase64: z
    .string()
    .min(1)
    .max(MAX_BOT_IMAGE_BASE64_LEN)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, { message: "Invalid image encoding" }),
  name: z.string().min(1).max(160).optional(),
});

const sendBotInputSchema = z.object({
  agentId: z.string().min(1).max(80).optional(),
  agentName: z.string().min(1).max(120),
  modelIdentifier: z.string().min(1).max(120).refine(isValidBotModelIdentifier, {
    message: "Invalid bot model or channel identifier",
  }),
  providerPreference: z.enum(["auto", "gemini", "external_api"]),
  messages: z.array(turnSchema).min(1).max(20),
  imageAttachment: imageAttachmentSchema.optional(),
  lang: z.enum(["ar", "en"]),
});

const sendPublicBotInputSchema = z.object({
  agentId: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  messages: z.array(publicTurnSchema).min(1).max(10),
  imageAttachment: imageAttachmentSchema.optional(),
  lang: z.enum(["ar", "en"]),
});

async function isStaffUser(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data: roleRows } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roles = (roleRows ?? []).map((r) => r.role);
  return roles.includes("admin") || roles.includes("staff");
}

/** Staff-only: reports safe runtime readiness booleans without exposing any keys or URLs. */
export const getBotRuntimeStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BotRuntimeStatus> => {
    const allowed = await isStaffUser(context.supabase, context.userId);
    if (!allowed) {
      return {
        geminiConfigured: false,
        externalProviderConfigured: false,
        externalProviderFormat: "openai_compatible",
        activeProvider: "none",
      };
    }
    const { ensureRuntimeEnvLoaded } = await import("@/lib/config/env.server");
    await ensureRuntimeEnvLoaded();
    return getBotRuntimeStatusServer();
  });

/** Staff-only: executes a multi-turn chat request for the full AI Bot Studio workspace. */
export const sendBotMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof sendBotInputSchema>) => sendBotInputSchema.parse(input))
  .handler(async ({ data, context }): Promise<BotChatResult> => {
    const allowed = await isStaffUser(context.supabase, context.userId);
    if (!allowed) {
      return {
        ok: false,
        code: "forbidden",
        message:
          data.lang === "ar"
            ? "استوديو البوت الذكي متاح لموظفي الشركة فقط."
            : "The full AI Bot Studio is restricted to company staff.",
      };
    }

    const serverSystemPrompt = resolveServerSystemPrompt(data.agentId);
    return runBotTurn({
      request: getRequest(),
      agentName: data.agentName,
      modelIdentifier: data.modelIdentifier,
      providerPreference: data.providerPreference,
      systemPrompt: serverSystemPrompt,
      messages: data.messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
      ...(data.imageAttachment ? { imageAttachment: data.imageAttachment } : {}),
      lang: data.lang,
    });
  });

/**
 * Public: executes a quick chat turn from the floating Bot Button without requiring sign-in.
 * Only built-in allowlisted specialists can be invoked; custom profiles and the full studio remain authenticated.
 */
export const sendPublicBotMessage = createServerFn({ method: "POST" })
  .validator((input: z.infer<typeof sendPublicBotInputSchema>) =>
    sendPublicBotInputSchema.parse(input),
  )
  .handler(async ({ data }): Promise<BotChatResult> => {
    return runPublicBotTurn({
      request: getRequest(),
      agentId: data.agentId,
      messages: data.messages,
      ...(data.imageAttachment ? { imageAttachment: data.imageAttachment } : {}),
      lang: data.lang,
    });
  });
