import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEFAULT_FOUNDRY_AGENTS, isValidFoundryIdentifier } from "./agents";
import {
  getFoundryRuntimeStatusServer,
  runFoundryAgentTurn,
  runPublicFoundryBotTurn,
  type FoundryChatResult,
  type FoundryRuntimeStatus,
} from "./chat.server";

const FALLBACK_SYSTEM_PROMPT =
  "You are an AI assistant for ALAZAB ART (Architecture, Engineering & Project Management). Answer clearly and concisely in the user's language (Arabic or English).";

function resolveServerSystemPrompt(agentId?: string): string {
  if (agentId) {
    const match = DEFAULT_FOUNDRY_AGENTS.find((a) => a.id === agentId);
    if (match) return match.systemPrompt;
  }
  return DEFAULT_FOUNDRY_AGENTS[0]?.systemPrompt ?? FALLBACK_SYSTEM_PROMPT;
}

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});

const publicTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(1200),
});

const sendFoundryInputSchema = z.object({
  agentId: z.string().min(1).max(80).optional(),
  agentName: z.string().min(1).max(120),
  foundryIdentifier: z.string().min(1).max(120).refine(isValidFoundryIdentifier, {
    message: "Invalid Foundry agent or deployment identifier",
  }),
  mode: z.enum(["foundry_inference", "foundry_assistant"]),
  messages: z.array(turnSchema).min(1).max(20),
  threadId: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,120}$/)
    .optional(),
  lang: z.enum(["ar", "en"]),
});

const sendPublicBotInputSchema = z.object({
  agentId: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  messages: z.array(publicTurnSchema).min(1).max(10),
  lang: z.enum(["ar", "en"]),
});

/** Authenticated: reports safe runtime readiness booleans without exposing any keys or URLs. */
export const getFoundryRuntimeStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<FoundryRuntimeStatus> => {
    return getFoundryRuntimeStatusServer();
  });

/** Authenticated: executes a multi-turn chat request for the full Foundry Chat Studio workspace. */
export const sendFoundryAgentMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof sendFoundryInputSchema>) =>
    sendFoundryInputSchema.parse(input),
  )
  .handler(async ({ data }): Promise<FoundryChatResult> => {
    const serverSystemPrompt = resolveServerSystemPrompt(data.agentId);
    return runFoundryAgentTurn({
      request: getRequest(),
      agentName: data.agentName,
      foundryIdentifier: data.foundryIdentifier,
      mode: data.mode,
      systemPrompt: serverSystemPrompt,
      messages: data.messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
      threadId: data.threadId,
      lang: data.lang,
    });
  });

/**
 * Public: executes a quick chat turn from the floating Bot Button without requiring sign-in.
 * Only built-in allowlisted Foundry agents can be invoked; custom agents and the full chat studio remain authenticated.
 */
export const sendPublicFoundryBotMessage = createServerFn({ method: "POST" })
  .inputValidator((input: z.infer<typeof sendPublicBotInputSchema>) =>
    sendPublicBotInputSchema.parse(input),
  )
  .handler(async ({ data }): Promise<FoundryChatResult> => {
    return runPublicFoundryBotTurn({
      request: getRequest(),
      agentId: data.agentId,
      messages: data.messages,
      lang: data.lang,
    });
  });
