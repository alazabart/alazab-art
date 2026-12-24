import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { History, Maximize2, MessageSquarePlus, Search, Trash2, X } from "lucide-react";
import type { BotAgentProfile } from "@/lib/bot/agents";
import { useLang, useTx } from "@/lib/i18n";
import type { AzaBotSavedThread } from "./azabot-history";

export interface AzaBotHistoryDrawerProps {
  threads: AzaBotSavedThread[];
  activeThreadId: string;
  agents: BotAgentProfile[];
  selectedAgentId: string;
  signedIn: boolean;
  onSelectThread: (thread: AzaBotSavedThread) => void;
  onDeleteThread: (threadId: string) => void;
  onClearAll: () => void;
  onNewChat: () => void;
  onChangeAgent: (agentId: string) => void;
  onClose: () => void;
  onNavigateAway: () => void;
}

function formatRelativeDate(iso: string, lang: "ar" | "en"): string {
  try {
    return new Date(iso).toLocaleString(lang === "ar" ? "ar-EG" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AzaBotHistoryDrawer({
  threads,
  activeThreadId,
  agents,
  selectedAgentId,
  signedIn,
  onSelectThread,
  onDeleteThread,
  onClearAll,
  onNewChat,
  onChangeAgent,
  onClose,
  onNavigateAway,
}: AzaBotHistoryDrawerProps) {
  const tx = useTx();
  const { lang } = useLang();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [query, threads]);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#FAF9F5] dark:bg-[#0A0E24]">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#111738] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <History className="size-4 text-[#FFB900] shrink-0" />
          <h3 className="text-xs font-bold text-[#080E27] dark:text-white truncate">
            {tx("سجل المحادثات", "Conversation History")}
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            ({threads.length})
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {threads.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="h-7 px-2 rounded-lg text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              {tx("مسح الكل", "Clear all")}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={tx("إغلاق السجل", "Close history")}
            className="size-7 rounded-lg grid place-items-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Search & New Chat */}
      <div className="p-3 border-b border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-[#0D122B] flex items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="size-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx("ابحث في المحادثات...", "Search conversations...")}
            className="w-full h-8 rounded-full border border-slate-200 dark:border-white/15 bg-[#FAF9F5] dark:bg-[#141A3A] ps-8 pe-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFB900]"
          />
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="h-8 px-3 rounded-full bg-[#FFB900] text-[#080E27] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#E5A700] transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="size-3.5" />
          {tx("جديدة", "New")}
        </button>
      </div>

      {/* Saved Thread List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="h-full min-h-[140px] flex flex-col items-center justify-center text-center px-4 gap-2">
            <History className="size-7 text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {query.trim()
                ? tx("لا توجد نتائج مطابقة للبحث", "No matching conversations")
                : tx("لا توجد محادثات محفوظة بعد", "No saved conversations yet")}
            </p>
            <p className="text-[11px] text-slate-400">
              {tx(
                "تُحفظ محادثاتك تلقائياً في متصفحك لتعود إليها في أي وقت.",
                "Your chats are saved automatically in this browser.",
              )}
            </p>
          </div>
        ) : (
          filtered.map((thread) => {
            const isActive = thread.id === activeThreadId;
            return (
              <div
                key={thread.id}
                className={`group rounded-xl border transition-colors flex items-center gap-2 px-3 py-2.5 ${
                  isActive
                    ? "border-[#FFB900] bg-[#FFF9E6] dark:bg-[#FFB900]/10"
                    : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141A3A] hover:border-[#FFB900]/60"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectThread(thread)}
                  className="flex-1 min-w-0 text-start"
                >
                  <p className="text-xs font-semibold text-[#080E27] dark:text-white truncate">
                    {thread.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                    <span>{formatRelativeDate(thread.updatedAt, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {thread.messages.length} {tx("رسالة", "msgs")}
                    </span>
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteThread(thread.id)}
                  aria-label={tx("حذف المحادثة", "Delete conversation")}
                  className="size-7 rounded-lg grid place-items-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Specialist Switcher & Studio Link Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D122B] space-y-2.5 shrink-0">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {tx("تخصص المساعد النشط", "Active Specialist")}
          </span>
          <select
            value={selectedAgentId}
            onChange={(e) => onChangeAgent(e.target.value)}
            className="w-full h-8 rounded-lg border border-slate-200 dark:border-white/15 bg-[#FAF9F5] dark:bg-[#141A3A] px-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/40"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {lang === "ar" ? `${a.nameAr} — ${a.roleAr}` : `${a.nameEn} — ${a.roleEn}`}
              </option>
            ))}
          </select>
        </label>

        {signedIn ? (
          <Link
            to="/files/agents"
            onClick={onNavigateAway}
            className="w-full h-8 rounded-lg border border-slate-200 dark:border-white/15 bg-[#FAF9F5] dark:bg-[#141A3A] text-xs font-medium text-[#080E27] dark:text-white inline-flex items-center justify-center gap-1.5 hover:border-[#FFB900] transition-colors"
          >
            <Maximize2 className="size-3.5" />
            {tx("فتح استوديو البوت الكامل", "Open Full AI Bot Studio")}
          </Link>
        ) : (
          <Link
            to="/auth"
            search={{ redirect: "/files/agents" }}
            onClick={onNavigateAway}
            className="w-full h-8 rounded-lg border border-slate-200 dark:border-white/15 bg-[#FAF9F5] dark:bg-[#141A3A] text-xs font-medium text-[#080E27] dark:text-white inline-flex items-center justify-center gap-1.5 hover:border-[#FFB900] transition-colors"
          >
            <Maximize2 className="size-3.5" />
            {tx("دخول لاستوديو البوت المتقدم", "Sign in to AI Bot Studio")}
          </Link>
        )}
      </div>
    </div>
  );
}
