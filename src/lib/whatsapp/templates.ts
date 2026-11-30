export interface WATemplateComponent {
  type?: string;
  format?: string;
  text?: string;
  buttons?: Array<{
    type?: string;
    text?: string;
    url?: string;
    phone_number?: string;
  }>;
}

export interface WATemplateParts {
  header: string;
  body: string;
  footer: string;
  buttons: string[];
}

export interface WAContactSummary {
  id: string;
  phone: string;
  display_name: string | null;
  notes: string | null;
  whatsapp_id?: string | null;
}

export interface WAAccountSummary {
  id: string;
  display_name: string | null;
  display_phone: string | null;
  phone_number_id?: string;
}

export interface WAConversationThread {
  id: string;
  contact_id: string;
  account_id: string | null;
  status: string;
  unread_count: number;
  last_message_at: string | null;
  updated_at: string;
  contact: WAContactSummary | null;
  account?: WAAccountSummary | null;
}

export interface WAMessageItem {
  id: string;
  conversation_id: string;
  account_id: string | null;
  direction: string;
  content: string | null;
  media_type: string | null;
  media_url: string | null;
  sent_by: string | null;
  status: string;
  wa_message_id: string | null;
  created_at: string;
}

export interface WATemplateRow {
  id: string;
  name: string;
  category: string;
  language: string;
  status: string;
  components: unknown;
  rejection_reason: string | null;
  account_id: string | null;
  updated_at: string;
}

export type WAInboxFilter = "all" | "unread" | "open" | "closed";

export interface WAMessageDayGroup<T> {
  dateKey: string;
  label: string;
  items: T[];
}

/**
 * Extracts structured HEADER, BODY, FOOTER, and BUTTON labels from Meta template components JSON.
 */
export function extractTemplateParts(components: unknown): WATemplateParts {
  const parts: WATemplateParts = {
    header: "",
    body: "",
    footer: "",
    buttons: [],
  };

  if (!Array.isArray(components)) {
    return parts;
  }

  for (const raw of components) {
    if (!raw || typeof raw !== "object") continue;
    const comp = raw as WATemplateComponent;
    const type = typeof comp.type === "string" ? comp.type.toUpperCase() : "";
    const text = typeof comp.text === "string" ? comp.text.trim() : "";

    if (type === "HEADER" && text) {
      parts.header = text;
    } else if (type === "BODY" && text) {
      parts.body = text;
    } else if (type === "FOOTER" && text) {
      parts.footer = text;
    } else if (type === "BUTTONS" && Array.isArray(comp.buttons)) {
      for (const btn of comp.buttons) {
        if (btn && typeof btn.text === "string" && btn.text.trim()) {
          parts.buttons.push(btn.text.trim());
        }
      }
    }
  }

  return parts;
}

/**
 * Extracts unique template placeholder keys (e.g. ["1", "2"]) in order of first appearance.
 */
export function extractTemplateVariables(text: string): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const regex = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let match: RegExpExecArray | null = regex.exec(text);

  while (match !== null) {
    const key = match[1];
    if (key && !seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
    match = regex.exec(text);
  }

  return ordered;
}

/**
 * Replaces {{key}} placeholders in a string with provided values.
 * Leaves unfilled placeholders visible so staff can spot missing values.
 */
export function substituteTemplateVars(text: string, vars: Record<string, string>): string {
  if (!text) return "";
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (full, key: string) => {
    const value = vars[key]?.trim();
    return value ? value : full;
  });
}

/**
 * Renders full plain-text message content from a template's parts and variable values.
 */
export function renderTemplateMessage(
  parts: WATemplateParts,
  vars: Record<string, string>,
): string {
  const sections: string[] = [];
  if (parts.header) {
    sections.push(substituteTemplateVars(parts.header, vars));
  }
  if (parts.body) {
    sections.push(substituteTemplateVars(parts.body, vars));
  }
  if (parts.footer) {
    sections.push(substituteTemplateVars(parts.footer, vars));
  }
  return sections.join("\n\n").trim();
}

/**
 * Returns placeholder keys that are still empty or whitespace-only.
 */
export function getUnfilledVariables(
  keys: readonly string[],
  vars: Record<string, string>,
): string[] {
  return keys.filter((key) => !vars[key]?.trim());
}

/**
 * Idempotently deduplicates messages by id (latest entry wins) and sorts chronologically ascending.
 */
export function sortAndDedupeMessages<T extends { id: string; created_at: string }>(
  messages: readonly T[],
): T[] {
  const byId = new Map<string, T>();
  for (const item of messages) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Groups chronologically ordered messages into localized day buckets (Today / Yesterday / date).
 */
export function groupMessagesByDay<T extends { id: string; created_at: string }>(
  messages: readonly T[],
  lang: "ar" | "en",
  now: Date = new Date(),
): WAMessageDayGroup<T>[] {
  const ordered = sortAndDedupeMessages(messages);
  const todayKey = toLocalDateKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  const groups: WAMessageDayGroup<T>[] = [];
  const indexByKey = new Map<string, number>();

  for (const msg of ordered) {
    const d = new Date(msg.created_at);
    const key = Number.isNaN(d.getTime()) ? "unknown" : toLocalDateKey(d);
    let label: string;

    if (key === todayKey) {
      label = lang === "ar" ? "اليوم" : "Today";
    } else if (key === yesterdayKey) {
      label = lang === "ar" ? "أمس" : "Yesterday";
    } else if (key === "unknown") {
      label = "—";
    } else {
      label = d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }

    const existingIdx = indexByKey.get(key);
    if (existingIdx !== undefined) {
      const bucket = groups[existingIdx];
      if (bucket) bucket.items.push(msg);
    } else {
      indexByKey.set(key, groups.length);
      groups.push({ dateKey: key, label, items: [msg] });
    }
  }

  return groups;
}

/**
 * Filters conversation threads by status/unread tab and search query (name, phone, notes, last snippet).
 */
export function filterConversations<T extends WAConversationThread>(
  threads: readonly T[],
  filter: WAInboxFilter,
  search: string,
  lastMessageByConv?: ReadonlyMap<string, string>,
): T[] {
  const q = search.trim().toLowerCase();
  return threads.filter((c) => {
    if (filter === "unread" && c.unread_count <= 0) return false;
    if (filter === "open" && c.status === "closed") return false;
    if (filter === "closed" && c.status !== "closed") return false;
    if (q) {
      const snippet = lastMessageByConv?.get(c.id) ?? "";
      const hay = [
        c.contact?.display_name ?? "",
        c.contact?.phone ?? "",
        c.contact?.notes ?? "",
        snippet,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Formats a compact relative/local timestamp for the WhatsApp thread list.
 */
export function formatThreadTime(
  iso: string | null | undefined,
  lang: "ar" | "en",
  now: Date = new Date(),
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";

  const todayKey = toLocalDateKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);
  const msgKey = toLocalDateKey(d);

  if (msgKey === todayKey) {
    return d.toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (msgKey === yesterdayKey) {
    return lang === "ar" ? "أمس" : "Yesterday";
  }
  return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
}

/**
 * Generates clean 1-2 character avatar initials from a contact name or phone number.
 */
export function getContactInitials(
  displayName: string | null | undefined,
  phone: string | null | undefined,
): string {
  const trimmed = displayName?.trim() ?? "";
  if (trimmed) {
    const words = trimmed.split(/\s+/).filter(Boolean);
    const first = words[0]?.[0] ?? "";
    const second = words[1]?.[0] ?? "";
    return (first + second).toUpperCase() || first.toUpperCase();
  }
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length >= 2) {
    return digits.slice(-2);
  }
  return "WA";
}
