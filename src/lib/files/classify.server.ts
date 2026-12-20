import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import {
  CONFIDENCE_LEVELS,
  DISCIPLINE_IDS,
  DOC_TYPE_IDS,
  buildInstructions,
  buildUserMessage,
  normalizeSuggestion,
  type ClassifyResult,
} from "./classify";
import { getRuntimeEnv } from "@/lib/config/env.server";

const GEMINI_CLASSIFY_MODEL = "gemini-4-hydrogen";

const suggestionSchema = z.object({
  doc_type: z.enum(DOC_TYPE_IDS),
  discipline: z.enum(DISCIPLINE_IDS),
  issuing_party: z.string().nullable(),
  confidence: z.enum(CONFIDENCE_LEVELS),
  reason: z.string(),
});

export async function classifyDocument(opts: {
  request: Request | undefined;
  title: string;
  description: string;
  knownIssuers: string[];
  lang: "ar" | "en";
}): Promise<ClassifyResult> {
  const ar = opts.lang === "ar";
  const apiKey = await getRuntimeEnv("GEMINI_API_KEY");
  if (!apiKey) {
    console.error("[classify] GEMINI_API_KEY is missing");
    return {
      ok: false,
      code: "failed",
      message: ar ? "خدمة الذكاء الاصطناعي غير مُعدّة بعد." : "AI service is not configured.",
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "alazab-art/1.0",
      },
    },
  });

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_CLASSIFY_MODEL,
      contents: buildUserMessage(opts),
      config: {
        systemInstruction: buildInstructions(opts.lang),
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            doc_type: {
              type: Type.STRING,
              enum: [...DOC_TYPE_IDS],
            },
            discipline: {
              type: Type.STRING,
              enum: [...DISCIPLINE_IDS],
            },
            issuing_party: {
              type: Type.STRING,
              nullable: true,
            },
            confidence: {
              type: Type.STRING,
              enum: [...CONFIDENCE_LEVELS],
            },
            reason: {
              type: Type.STRING,
            },
          },
          required: ["doc_type", "discipline", "issuing_party", "confidence", "reason"],
        },
      },
    });

    const rawText = (response.text ?? "").trim();
    if (!rawText) {
      return {
        ok: false,
        code: "failed",
        message: ar
          ? "لم يتمكن النموذج من اقتراح تصنيف لهذا النص. اختر التصنيف يدويًا."
          : "The model could not suggest a classification for this text. Choose it manually.",
      };
    }

    const parsedJson: unknown = JSON.parse(rawText);
    const parsed = suggestionSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return {
        ok: false,
        code: "failed",
        message: ar
          ? "لم يتمكن النموذج من اقتراح تصنيف لهذا النص. اختر التصنيف يدويًا."
          : "The model could not suggest a classification for this text. Choose it manually.",
      };
    }

    return { ok: true, suggestion: normalizeSuggestion(parsed.data, opts.knownIssuers) };
  } catch (error) {
    return mapError(error, ar);
  }
}

function mapError(error: unknown, ar: boolean): ClassifyResult {
  const status = extractStatus(error);
  console.error(
    "[classify] Gemini classification failed",
    status ?? "",
    error instanceof Error ? error.message : error,
  );
  if (status === 429) {
    return {
      ok: false,
      code: "busy",
      message: ar
        ? "الخدمة مشغولة الآن. انتظر دقيقة وحاول مرة أخرى."
        : "The AI service is busy. Wait a minute and try again.",
    };
  }
  if (status === 403) {
    return {
      ok: false,
      code: "denied",
      message: ar
        ? "الوصول إلى خدمة الذكاء الاصطناعي غير متاح حاليًا."
        : "Access to the AI service is currently blocked.",
    };
  }
  return {
    ok: false,
    code: "failed",
    message: ar
      ? "تعذّر الحصول على اقتراح الآن. حاول مرة أخرى بعد قليل."
      : "Could not get a suggestion right now. Try again shortly.",
  };
}

function extractStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate =
    (error as { status?: unknown; statusCode?: unknown }).status ??
    (error as { statusCode?: unknown }).statusCode;
  return typeof candidate === "number" ? candidate : undefined;
}
