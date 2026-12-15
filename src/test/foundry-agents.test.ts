import { afterEach, describe, expect, it, vi } from "vitest";
import { streamResponse, type GatewayStream, type ResponsesEvent } from "@lovable.dev/ai-gateway";
import {
  DEFAULT_BOT_BUTTON_CONFIG,
  DEFAULT_FOUNDRY_AGENTS,
  buildSimpleBotSnippet,
  findBuiltInFoundryAgent,
  isSafeFoundryEndpoint,
  isValidFoundryIdentifier,
} from "@/lib/foundry/agents";
import {
  checkPublicBotRateLimit,
  runFoundryAgentTurn,
  runPublicFoundryBotTurn,
} from "@/lib/foundry/chat.server";

vi.mock("@lovable.dev/ai-gateway", () => ({
  GatewayError: class GatewayError extends Error {},
  streamResponse: vi.fn(),
}));

function makeGatewayStream(events: ResponsesEvent[]): GatewayStream<ResponsesEvent> {
  return {
    async *[Symbol.asyncIterator]() {
      yield* events;
    },
    toResponse: () => new Response(),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("Foundry multi-agent & simple bot button helpers", () => {
  it("provides a populated default multi-agent Foundry roster", () => {
    expect(DEFAULT_FOUNDRY_AGENTS.length).toBeGreaterThanOrEqual(4);
    for (const agent of DEFAULT_FOUNDRY_AGENTS) {
      expect(isValidFoundryIdentifier(agent.foundryIdentifier)).toBe(true);
    }
  });

  it("validates Foundry agent/deployment identifiers and rejects traversal or URL chars", () => {
    expect(isValidFoundryIdentifier("asst_abc123_XYZ")).toBe(true);
    expect(isValidFoundryIdentifier("gpt-4o-mini")).toBe(true);
    expect(isValidFoundryIdentifier("alazab.agent:v2")).toBe(true);

    expect(isValidFoundryIdentifier("")).toBe(false);
    expect(isValidFoundryIdentifier("../secret")).toBe(false);
    expect(isValidFoundryIdentifier("agent/path")).toBe(false);
    expect(isValidFoundryIdentifier("agent?foo=bar")).toBe(false);
    expect(isValidFoundryIdentifier("has space")).toBe(false);
  });

  it("enforces HTTPS and blocks loopback/private/metadata Foundry endpoints", () => {
    expect(
      isSafeFoundryEndpoint("https://alazab-foundry.services.ai.azure.com/api/projects/main"),
    ).toBe(true);
    expect(isSafeFoundryEndpoint("https://my-resource.openai.azure.com")).toBe(true);

    expect(isSafeFoundryEndpoint("http://alazab-foundry.services.ai.azure.com")).toBe(false);
    expect(isSafeFoundryEndpoint("https://localhost/api")).toBe(false);
    expect(isSafeFoundryEndpoint("https://127.0.0.1/api")).toBe(false);
    expect(isSafeFoundryEndpoint("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeFoundryEndpoint("https://10.0.0.5/api")).toBe(false);
    expect(isSafeFoundryEndpoint("https://192.168.1.10/api")).toBe(false);
    expect(isSafeFoundryEndpoint("javascript:alert(1)")).toBe(false);
  });

  it("generates an HTML-escaped simple bot launcher snippet pointing to the selected agent", () => {
    const snippet = buildSimpleBotSnippet(
      {
        ...DEFAULT_BOT_BUTTON_CONFIG,
        labelAr: 'بوت <ALAZAB> "الذكي"',
        defaultAgentId: "foundry-arch-agent",
        accent: "gold",
      },
      "https://alazab.art/",
    );

    expect(snippet).toContain('href="https://alazab.art/files/agents?agent=foundry-arch-agent"');
    expect(snippet).toContain("#FFB900");
    expect(snippet).not.toContain("<ALAZAB>");
    expect(snippet).toContain("&lt;ALAZAB&gt;");
    expect(snippet).toContain("&quot;الذكي&quot;");
  });

  it("resolves built-in public bot agents and rejects unknown custom IDs on public turns", async () => {
    expect(findBuiltInFoundryAgent("alazab-orchestrator")?.id).toBe("alazab-orchestrator");
    expect(findBuiltInFoundryAgent("foundry-support-agent")?.id).toBe("foundry-support-agent");
    expect(findBuiltInFoundryAgent("unknown-custom-agent")).toBeUndefined();

    const rejected = await runPublicFoundryBotTurn({
      request: undefined,
      agentId: "unknown-custom-agent",
      messages: [{ role: "user", content: "مرحبا" }],
      lang: "ar",
    });
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.code).toBe("invalid");
    }
  });

  it("uses the AI Gateway Responses stream when Azure Foundry and Gemini are not configured", async () => {
    vi.stubEnv("AZURE_AI_FOUNDRY_ENDPOINT", "");
    vi.stubEnv("AZURE_AI_FOUNDRY_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");

    vi.mocked(streamResponse).mockResolvedValue(
      makeGatewayStream([
        {
          type: "response.output_text.delta",
          delta: "Project review ",
          content_index: 0,
          item_id: "item-1",
          logprobs: [],
          output_index: 0,
          sequence_number: 0,
        },
        {
          type: "response.output_text.delta",
          delta: "completed.",
          content_index: 0,
          item_id: "item-1",
          logprobs: [],
          output_index: 0,
          sequence_number: 1,
        },
      ]),
    );

    const result = await runFoundryAgentTurn({
      request: undefined,
      agentName: "Project Agent",
      foundryIdentifier: "project-agent",
      mode: "foundry_inference",
      systemPrompt: "You are a project assistant.",
      messages: [
        { role: "user", content: "Review this project." },
        { role: "assistant", content: "I will review it." },
        { role: "user", content: "Continue." },
      ],
      lang: "en",
    });

    expect(result).toMatchObject({ ok: true, reply: "Project review completed.", provider: "lovable_gateway" });
    expect(streamResponse).toHaveBeenCalledWith({
      model: "openai/gpt-6-astra",
      instructions: "You are a project assistant.",
      input: [
        { role: "user", content: "Review this project." },
        { role: "assistant", content: "I will review it." },
        { role: "user", content: "Continue." },
      ],
    });
  });

  it("enforces sliding-window rate limits per client on the public bot endpoint", () => {
    const testKey = `test-client-${Date.now()}`;
    const baseTime = 1_700_000_000_000;
    for (let i = 0; i < 20; i++) {
      expect(checkPublicBotRateLimit(testKey, baseTime + i * 1000).allowed).toBe(true);
    }
    const blocked = checkPublicBotRateLimit(testKey, baseTime + 25_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Allowed again after the 10-minute window passes
    expect(checkPublicBotRateLimit(testKey, baseTime + 11 * 60 * 1000).allowed).toBe(true);
  });
});
