import { describe, expect, it } from "vitest";
import {
  DEFAULT_NOTIFICATION_RULES,
  STARTER_META_TEMPLATES,
  WA_NOTIFICATION_EVENTS,
  createDefaultNotificationSettings,
  getSampleVarsForEvent,
  normalizeWhatsAppPhone,
  renderNotificationMessage,
} from "@/lib/whatsapp/notifications";

describe("WhatsApp Cloud API notifications helpers", () => {
  it("normalizes international, prefixed, Arabic-Indic, Egyptian, and Saudi phone numbers", () => {
    expect(normalizeWhatsAppPhone("+20 101-234-5678")).toBe("201012345678");
    expect(normalizeWhatsAppPhone("00966 55 123 4567")).toBe("966551234567");
    expect(normalizeWhatsAppPhone("01012345678")).toBe("201012345678");
    expect(normalizeWhatsAppPhone("0551234567")).toBe("966551234567");
    expect(normalizeWhatsAppPhone("٠١٠١٢٣٤٥٦٧٨")).toBe("201012345678");
  });

  it("rejects empty, too short, too long, or invalid phone inputs", () => {
    expect(normalizeWhatsAppPhone("")).toBeNull();
    expect(normalizeWhatsAppPhone("12345")).toBeNull();
    expect(normalizeWhatsAppPhone("0123")).toBeNull();
    expect(normalizeWhatsAppPhone("1234567890123456789")).toBeNull();
    expect(normalizeWhatsAppPhone("not-a-phone")).toBeNull();
  });

  it("renders notification messages with variables and clean fallback for missing fields", () => {
    const out = renderNotificationMessage(
      "مرحباً {{recipient_name}}، المستند {{doc_title}} — {{note}}",
      {
        recipient_name: "م. أحمد",
        doc_title: "عقد مقاولة",
        note: "",
      },
    );
    expect(out).toBe("مرحباً م. أحمد، المستند عقد مقاولة — —");
  });

  it("provides valid default rules and sample variables for every event", () => {
    const settings = createDefaultNotificationSettings();
    expect(settings.enabled).toBe(true);
    for (const ev of WA_NOTIFICATION_EVENTS) {
      const rule = DEFAULT_NOTIFICATION_RULES[ev.id];
      expect(rule).toBeDefined();
      const rendered = renderNotificationMessage(
        rule.messageTemplate,
        getSampleVarsForEvent(ev.id),
      );
      expect(rendered.length).toBeGreaterThan(20);
      expect(rendered).not.toContain("{{");
    }
  });

  it("provides valid snake_case Meta starter templates", () => {
    expect(STARTER_META_TEMPLATES.length).toBeGreaterThanOrEqual(3);
    for (const tpl of STARTER_META_TEMPLATES) {
      expect(tpl.name).toMatch(/^[a-z0-9_]+$/);
      expect(tpl.body).toContain("{{1}}");
    }
  });
});
