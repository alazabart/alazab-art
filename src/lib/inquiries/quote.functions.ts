import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { createQuoteInquiryServer, type QuoteInquiryResult } from "./quote.server";

const contactSchema = z
  .string()
  .trim()
  .min(6)
  .max(160)
  .refine(
    (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || /^[+\d][\d\s()-]{6,24}$/.test(value),
    {
      message: "Invalid email address or phone number",
    },
  );

const submitQuoteSchema = z.object({
  source: z.enum(["homepage", "portfolio"]),
  service: z.string().trim().min(1).max(160),
  name: z.string().trim().min(2).max(120),
  contact: contactSchema,
  notes: z.string().trim().max(2000).default(""),
  lang: z.enum(["ar", "en"]).default("ar"),
});

/** Public: validates, persists, and alerts sales for website & portfolio quote requests. */
export const submitQuoteInquiry = createServerFn({ method: "POST" })
  .inputValidator((input: z.input<typeof submitQuoteSchema>) => submitQuoteSchema.parse(input))
  .handler(async ({ data }): Promise<QuoteInquiryResult> => {
    return createQuoteInquiryServer({
      request: getRequest(),
      source: data.source,
      service: data.service,
      name: data.name,
      contact: data.contact,
      notes: data.notes,
      lang: data.lang,
    });
  });
