import { describe, expect, it } from "vitest";
import {
  extractTemplateParts,
  extractTemplateVariables,
  filterConversations,
  getContactInitials,
  getUnfilledVariables,
  groupMessagesByDay,
  renderTemplateMessage,
  sortAndDedupeMessages,
  type WAConversationThread,
} from "@/lib/whatsapp/templates";

describe("WAInbox template & message helpers", () => {
  it("extracts HEADER, BODY, FOOTER, and BUTTONS from Meta template components", () => {
    const parts = extractTemplateParts([
      { type: "HEADER", text: "ALAZAB ART — إشعار مشروع" },
      { type: "BODY", text: "مرحبًا {{1}}، تم إصدار المستند {{2}} بنجاح." },
      { type: "FOOTER", text: "فريق ALAZAB ART" },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "عرض المستند" }] },
    ]);

    expect(parts.header).toBe("ALAZAB ART — إشعار مشروع");
    expect(parts.body).toBe("مرحبًا {{1}}، تم إصدار المستند {{2}} بنجاح.");
    expect(parts.footer).toBe("فريق ALAZAB ART");
    expect(parts.buttons).toEqual(["عرض المستند"]);
  });

  it("extracts unique variable placeholders in appearance order", () => {
    const keys = extractTemplateVariables("Hello {{1}}, ref {{2}} for {{1}} on {{3}}");
    expect(keys).toEqual(["1", "2", "3"]);
  });

  it("renders template message with substituted variables and preserves unfilled placeholders", () => {
    const parts = extractTemplateParts([
      { type: "HEADER", text: "تحديث {{2}}" },
      { type: "BODY", text: "مرحبًا {{1}}، تم تحديث حالة المشروع {{2}}." },
      { type: "FOOTER", text: "ALAZAB ART" },
    ]);

    const partial = renderTemplateMessage(parts, { "1": "أحمد" });
    expect(partial).toContain("مرحبًا أحمد، تم تحديث حالة المشروع {{2}}.");
    expect(getUnfilledVariables(["1", "2"], { "1": "أحمد" })).toEqual(["2"]);

    const full = renderTemplateMessage(parts, { "1": "أحمد", "2": "فيلا الشيخ زايد" });
    expect(full).toBe(
      "تحديث فيلا الشيخ زايد\n\nمرحبًا أحمد، تم تحديث حالة المشروع فيلا الشيخ زايد.\n\nALAZAB ART",
    );
    expect(getUnfilledVariables(["1", "2"], { "1": "أحمد", "2": "فيلا الشيخ زايد" })).toEqual([]);
  });

  it("idempotently deduplicates messages by id and sorts chronologically ascending", () => {
    const sorted = sortAndDedupeMessages([
      { id: "m2", created_at: "2026-11-29T10:05:00Z", status: "sent" },
      { id: "m1", created_at: "2026-11-29T10:00:00Z", status: "received" },
      { id: "m2", created_at: "2026-11-29T10:05:00Z", status: "read" },
    ]);

    expect(sorted).toHaveLength(2);
    expect(sorted[0]?.id).toBe("m1");
    expect(sorted[1]?.id).toBe("m2");
    expect(sorted[1]?.status).toBe("read");
  });

  it("groups messages into Today, Yesterday, and older date buckets", () => {
    const now = new Date(2026, 10, 29, 15, 0, 0);
    const groups = groupMessagesByDay(
      [
        { id: "a", created_at: new Date(2026, 10, 27, 9, 0, 0).toISOString() },
        { id: "b", created_at: new Date(2026, 10, 28, 11, 0, 0).toISOString() },
        { id: "c", created_at: new Date(2026, 10, 29, 12, 0, 0).toISOString() },
        { id: "d", created_at: new Date(2026, 10, 29, 13, 0, 0).toISOString() },
      ],
      "ar",
      now,
    );

    expect(groups).toHaveLength(3);
    expect(groups[1]?.label).toBe("أمس");
    expect(groups[2]?.label).toBe("اليوم");
    expect(groups[2]?.items.map((m) => m.id)).toEqual(["c", "d"]);
  });

  it("filters conversations by status, unread count, and search including last snippet", () => {
    const threads: WAConversationThread[] = [
      {
        id: "c1",
        contact_id: "ct1",
        account_id: null,
        status: "active",
        unread_count: 2,
        last_message_at: "2026-11-29T10:00:00Z",
        updated_at: "2026-11-29T10:00:00Z",
        contact: { id: "ct1", phone: "+201001112233", display_name: "م. كريم", notes: "فيلا 12" },
      },
      {
        id: "c2",
        contact_id: "ct2",
        account_id: null,
        status: "closed",
        unread_count: 0,
        last_message_at: "2026-11-28T10:00:00Z",
        updated_at: "2026-11-28T10:00:00Z",
        contact: { id: "ct2", phone: "+201223334455", display_name: "سارة", notes: null },
      },
    ];
    const snippets = new Map<string, string>([
      ["c1", "هل تم اعتماد المخطط المعماري؟"],
      ["c2", "شكرًا لكم"],
    ]);

    expect(filterConversations(threads, "open", "").map((t) => t.id)).toEqual(["c1"]);
    expect(filterConversations(threads, "closed", "").map((t) => t.id)).toEqual(["c2"]);
    expect(filterConversations(threads, "unread", "").map((t) => t.id)).toEqual(["c1"]);
    expect(filterConversations(threads, "all", "المخطط", snippets).map((t) => t.id)).toEqual([
      "c1",
    ]);
  });

  it("generates initials cleanly from names or phone numbers", () => {
    expect(getContactInitials("Ahmed Hassan", "+201001112233")).toBe("AH");
    expect(getContactInitials(null, "+201001112233")).toBe("33");
    expect(getContactInitials("", "")).toBe("WA");
  });
});
