import type { BotChatMessage } from "@/lib/bot/agents";

export const AZABOT_HISTORY_STORAGE_KEY = "alazab.bot.azabot.history.v1";
const MAX_SAVED_THREADS = 25;

export interface AzaBotAttachmentMeta {
  name: string;
  size: number;
  type: string;
  previewUrl?: string | undefined;
}

export interface AzaBotDisplayMessage extends BotChatMessage {
  attachment?: AzaBotAttachmentMeta | undefined;
}

export interface AzaBotSavedThread {
  id: string;
  title: string;
  agentId: string;
  updatedAt: string;
  messages: AzaBotDisplayMessage[];
}

function stripAttachmentPreviews(messages: AzaBotDisplayMessage[]): AzaBotDisplayMessage[] {
  return messages.map((m) => {
    if (!m.attachment?.previewUrl) return m;
    return {
      ...m,
      attachment: {
        name: m.attachment.name,
        size: m.attachment.size,
        type: m.attachment.type,
      },
    };
  });
}

export function buildThreadTitle(messages: AzaBotDisplayMessage[], lang: "ar" | "en"): string {
  const firstUser = messages.find((m) => m.role === "user" && m.content.trim());
  const raw = firstUser?.content.trim();
  if (!raw) return lang === "ar" ? "محادثة جديدة" : "New conversation";
  return raw.length > 48 ? `${raw.slice(0, 48)}…` : raw;
}

export function loadAzaBotHistory(): AzaBotSavedThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AZABOT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is AzaBotSavedThread =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as AzaBotSavedThread).id === "string" &&
          typeof (item as AzaBotSavedThread).title === "string" &&
          Array.isArray((item as AzaBotSavedThread).messages),
      )
      .slice(0, MAX_SAVED_THREADS);
  } catch {
    return [];
  }
}

export function saveAzaBotHistory(threads: AzaBotSavedThread[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      AZABOT_HISTORY_STORAGE_KEY,
      JSON.stringify(threads.slice(0, MAX_SAVED_THREADS)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertAzaBotThread(
  existing: AzaBotSavedThread[],
  thread: {
    id: string;
    agentId: string;
    messages: AzaBotDisplayMessage[];
    lang: "ar" | "en";
  },
): AzaBotSavedThread[] {
  if (thread.messages.length === 0) return existing;
  const saved: AzaBotSavedThread = {
    id: thread.id,
    title: buildThreadTitle(thread.messages, thread.lang),
    agentId: thread.agentId,
    updatedAt: new Date().toISOString(),
    messages: stripAttachmentPreviews(thread.messages),
  };
  const next = [saved, ...existing.filter((item) => item.id !== thread.id)];
  return next.slice(0, MAX_SAVED_THREADS);
}

export function formatConversationTranscript(
  messages: AzaBotDisplayMessage[],
  lang: "ar" | "en",
): string {
  const header =
    lang === "ar"
      ? `سجل محادثة عزبوت (AzaBot) — شركة العزب للمقاولات\nتاريخ التصدير: ${new Date().toLocaleString("ar-EG")}\n${"─".repeat(42)}\n`
      : `AzaBot Conversation Transcript — ALAZAB ART\nExported: ${new Date().toLocaleString("en-US")}\n${"-".repeat(42)}\n`;

  const body = messages
    .map((m) => {
      const who =
        m.role === "user"
          ? lang === "ar"
            ? "أنت"
            : "You"
          : m.agentName || (lang === "ar" ? "عزبوت" : "AzaBot");
      const time = (() => {
        try {
          return new Date(m.createdAt).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
            hour: "2-digit",
            minute: "2-digit",
          });
        } catch {
          return "";
        }
      })();
      const attachLine = m.attachment
        ? `\n[${lang === "ar" ? "مرفق" : "Attachment"}: ${m.attachment.name}]`
        : "";
      return `[${time}] ${who}:\n${m.content}${attachLine}`;
    })
    .join("\n\n");

  return `${header}\n${body}\n`;
}

export function downloadConversationTranscript(
  messages: AzaBotDisplayMessage[],
  lang: "ar" | "en",
): boolean {
  if (typeof window === "undefined" || messages.length === 0) return false;
  const content = formatConversationTranscript(messages, lang);
  const blob = new Blob([`\uFEFF${content}`], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `azabot-chat-${stamp}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}
