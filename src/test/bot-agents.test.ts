import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_BOT_AGENTS,
  DEFAULT_BOT_BUTTON_CONFIG,
  ELEVENLABS_AZABART_AGENT_ID,
  ELEVENLABS_WIDGET_SCRIPT_URL,
  buildSimpleBotSnippet,
  findBuiltInBotAgent,
  isSafeBotEndpoint,
  isValidBotModelIdentifier,
  isValidElevenLabsAgentId,
} from "@/lib/bot/agents";
import {
  checkPublicBotRateLimit,
  getBotRuntimeStatusServer,
  runBotTurn,
  runPublicBotTurn,
} from "@/lib/bot/chat.server";

const interactionsCreateMock = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    interactions = {
      create: interactionsCreateMock,
    };
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Multi-provider AI Bot & floating launcher helpers", () => {
  it("provides the synced AzabArt-Bot specialist roster with valid model identifiers", () => {
    expect(DEFAULT_BOT_AGENTS.length).toBeGreaterThanOrEqual(4);
    expect(DEFAULT_BOT_AGENTS[0]?.id).toBe("azabart-bot");
    for (const agent of DEFAULT_BOT_AGENTS) {
      expect(isValidBotModelIdentifier(agent.modelIdentifier)).toBe(true);
    }
  });

  it("validates ElevenLabs agent IDs and rejects unsafe strings", () => {
    expect(isValidElevenLabsAgentId(ELEVENLABS_AZABART_AGENT_ID)).toBe(true);
    expect(isValidElevenLabsAgentId("agent_custom-123")).toBe(true);

    expect(isValidElevenLabsAgentId("")).toBe(false);
    expect(isValidElevenLabsAgentId("agent with spaces")).toBe(false);
    expect(isValidElevenLabsAgentId("<script>alert(1)</script>")).toBe(false);
    expect(isValidElevenLabsAgentId("../agent")).toBe(false);
  });

  it("validates bot model identifiers and rejects traversal or URL query strings", () => {
    expect(isValidBotModelIdentifier("gemini-4-hydrogen")).toBe(true);
    expect(isValidBotModelIdentifier("openai/gpt-4o-mini")).toBe(true);
    expect(isValidBotModelIdentifier("alazab-bot:v2")).toBe(true);

    expect(isValidBotModelIdentifier("")).toBe(false);
    expect(isValidBotModelIdentifier("../secret")).toBe(false);
    expect(isValidBotModelIdentifier("model?foo=bar")).toBe(false);
    expect(isValidBotModelIdentifier("has space")).toBe(false);
  });

  it("enforces HTTPS and blocks loopback/private/metadata external bot endpoints", () => {
    expect(isSafeBotEndpoint("https://api.openai.com/v1/chat/completions")).toBe(true);
    expect(isSafeBotEndpoint("https://openrouter.ai/api/v1/chat/completions")).toBe(true);
    expect(isSafeBotEndpoint("https://bot.alazab.art/webhook")).toBe(true);

    expect(isSafeBotEndpoint("http://api.openai.com/v1/chat/completions")).toBe(false);
    expect(isSafeBotEndpoint("https://localhost/webhook")).toBe(false);
    expect(isSafeBotEndpoint("https://127.0.0.1/webhook")).toBe(false);
    expect(isSafeBotEndpoint("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeBotEndpoint("https://10.0.0.5/api")).toBe(false);
    expect(isSafeBotEndpoint("https://192.168.1.10/api")).toBe(false);
    expect(isSafeBotEndpoint("javascript:alert(1)")).toBe(false);
  });

  it("uses native AzaBot launcher by default and generates a sanitized ElevenLabs snippet when selected", () => {
    expect(DEFAULT_BOT_BUTTON_CONFIG.widgetProvider).toBe("gemini");

    const snippet = buildSimpleBotSnippet(
      { ...DEFAULT_BOT_BUTTON_CONFIG, widgetProvider: "elevenlabs" },
      "https://alazab.art/",
    );
    expect(snippet).toContain(`<elevenlabs-convai agent-id="${ELEVENLABS_AZABART_AGENT_ID}">`);
    expect(snippet).toContain(`src="${ELEVENLABS_WIDGET_SCRIPT_URL}"`);

    const sanitized = buildSimpleBotSnippet(
      {
        ...DEFAULT_BOT_BUTTON_CONFIG,
        widgetProvider: "elevenlabs",
        elevenLabsAgentId: '"bad<script>"',
      },
      "https://alazab.art/",
    );
    expect(sanitized).toContain(`<elevenlabs-convai agent-id="${ELEVENLABS_AZABART_AGENT_ID}">`);
  });

  it("generates an HTML-escaped Gemini launcher snippet when widgetProvider is gemini", () => {
    const snippet = buildSimpleBotSnippet(
      {
        ...DEFAULT_BOT_BUTTON_CONFIG,
        widgetProvider: "gemini",
        labelAr: 'بوت <ALAZAB> "الذكي"',
        defaultAgentId: "alazab-technical-support",
        accent: "gold",
      },
      "https://alazab.art/",
    );

    expect(snippet).toContain(
      'href="https://alazab.art/files/agents?agent=alazab-technical-support"',
    );
    expect(snippet).toContain("#FFB900");
    expect(snippet).not.toContain("<ALAZAB>");
    expect(snippet).toContain("&lt;ALAZAB&gt;");
    expect(snippet).toContain("&quot;الذكي&quot;");
  });

  it("resolves built-in public bot specialists and rejects unknown IDs on public turns", async () => {
    expect(findBuiltInBotAgent("azabart-bot")?.id).toBe("azabart-bot");
    expect(findBuiltInBotAgent("alazab-technical-support")?.id).toBe("alazab-technical-support");
    expect(findBuiltInBotAgent("unknown-custom-agent")).toBeUndefined();

    const rejected = await runPublicBotTurn({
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

  it("uses Gemini Interactions API (gemini-4-hydrogen) when GEMINI_API_KEY is configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("BOT_PROVIDER_URL", "");
    interactionsCreateMock.mockResolvedValue({
      output_text: "تمت مراجعة طلب المشروع بنجاح.",
    });

    const status = getBotRuntimeStatusServer();
    expect(status.activeProvider).toBe("gemini");

    const result = await runBotTurn({
      request: undefined,
      agentName: "ALAZAB Lead Assistant",
      modelIdentifier: "gemini-4-hydrogen",
      providerPreference: "auto",
      systemPrompt: "You are an ALAZAB ART assistant.",
      messages: [{ role: "user", content: "لخّص حالة المشروع" }],
      lang: "ar",
    });

    expect(result).toMatchObject({
      ok: true,
      reply: "تمت مراجعة طلب المشروع بنجاح.",
      provider: "gemini",
    });
    expect(interactionsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-4-hydrogen",
        system_instruction: "You are an ALAZAB ART assistant.",
        store: false,
      }),
    );
  });

  it("routes cleanly to an external OpenAI-compatible or webhook bot provider when configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("BOT_PROVIDER_URL", "https://bot.alazab.art/v1/chat/completions");
    vi.stubEnv("BOT_PROVIDER_API_KEY", "ext-secret");
    vi.stubEnv("BOT_PROVIDER_MODEL", "gpt-4o-mini");
    vi.stubEnv("BOT_PROVIDER_FORMAT", "openai_compatible");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "External bot reply ready." } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const status = getBotRuntimeStatusServer();
    expect(status.activeProvider).toBe("external_api");

    const result = await runBotTurn({
      request: undefined,
      agentName: "External Bot",
      modelIdentifier: "gpt-4o-mini",
      providerPreference: "external_api",
      systemPrompt: "Respond concisely.",
      messages: [{ role: "user", content: "Hello bot" }],
      lang: "en",
    });

    expect(result).toMatchObject({
      ok: true,
      reply: "External bot reply ready.",
      provider: "external_api",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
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

    expect(checkPublicBotRateLimit(testKey, baseTime + 11 * 60 * 1000).allowed).toBe(true);
  });

  it("sends multimodal image and text blocks to Gemini when a valid imageAttachment is provided", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("BOT_PROVIDER_URL", "");
    interactionsCreateMock.mockResolvedValue({
      output_text: "تم تحليل الصورة الهندسية.",
    });

    const okResult = await runBotTurn({
      request: undefined,
      agentName: "ALAZAB Lead Assistant",
      modelIdentifier: "gemini-4-hydrogen",
      providerPreference: "gemini",
      systemPrompt: "Analyze site photos concisely.",
      messages: [{ role: "user", content: "ما ملاحظاتك على هذا الجدار؟" }],
      imageAttachment: {
        mimeType: "image/png",
        dataBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
        name: "wall.png",
      },
      lang: "ar",
    });

    expect(okResult).toMatchObject({
      ok: true,
      reply: "تم تحليل الصورة الهندسية.",
      provider: "gemini",
    });
    expect(interactionsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        input: [
          {
            type: "image",
            mime_type: "image/png",
            data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
          },
          {
            type: "text",
            text: "ما ملاحظاتك على هذا الجدار؟",
          },
        ],
      }),
    );

    const invalidResult = await runBotTurn({
      request: undefined,
      agentName: "ALAZAB Lead Assistant",
      modelIdentifier: "gemini-4-hydrogen",
      providerPreference: "gemini",
      systemPrompt: "Analyze site photos concisely.",
      messages: [{ role: "user", content: "test" }],
      imageAttachment: {
        mimeType: "image/png",
        dataBase64: "not valid base64!!!",
      },
      lang: "ar",
    });
    expect(invalidResult).toMatchObject({ ok: false, code: "invalid" });
  });
});
