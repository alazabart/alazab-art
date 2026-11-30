import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bot, Loader2, LogIn, Maximize2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLang, useTx } from "@/lib/i18n";
import {
  DEFAULT_BOT_BUTTON_CONFIG,
  DEFAULT_FOUNDRY_AGENTS,
  FOUNDRY_BOT_CONFIG_EVENT,
  loadStoredBotButtonConfig,
  loadStoredFoundryAgents,
  type BotButtonAccent,
  type FoundryAgentProfile,
  type FoundryChatMessage,
  type SimpleBotButtonConfig,
} from "@/lib/foundry/agents";
import { sendFoundryAgentMessage } from "@/lib/foundry/chat.functions";

const ACCENT_STYLES: Record<BotButtonAccent, string> = {
  navy: "bg-[#030957] hover:bg-[#050E7A] text-white",
  gold: "bg-[#FFB900] hover:bg-[#E5A700] text-slate-950",
  emerald: "bg-[#00A884] hover:bg-[#008F70] text-white",
};

/**
 * Simple floating Bot Button mounted globally to provide 1-click access
 * to the Foundry Multi-Agent Chat assistant from any screen.
 */
export function FoundryBotButton() {
  const tx = useTx();
  const { lang } = useLang();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [config, setConfig] = useState<SimpleBotButtonConfig>(DEFAULT_BOT_BUTTON_CONFIG);
  const [agents, setAgents] = useState<FoundryAgentProfile[]>(DEFAULT_FOUNDRY_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    DEFAULT_BOT_BUTTON_CONFIG.defaultAgentId,
  );
  const [messages, setMessages] = useState<FoundryChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    const loadedConfig = loadStoredBotButtonConfig();
    const loadedAgents = loadStoredFoundryAgents();
    setConfig(loadedConfig);
    setAgents(loadedAgents);
    setSelectedAgentId(loadedConfig.defaultAgentId);

    void supabase.auth.getSession().then(({ data }) => {
      setSignedIn(Boolean(data.session));
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });

    const onConfigChange = (e: Event) => {
      const detail = (e as CustomEvent<SimpleBotButtonConfig>).detail;
      if (detail) {
        setConfig(detail);
        setSelectedAgentId(detail.defaultAgentId);
      } else {
        setConfig(loadStoredBotButtonConfig());
      }
      setAgents(loadStoredFoundryAgents());
    };

    window.addEventListener(FOUNDRY_BOT_CONFIG_EVENT, onConfigChange);
    return () => {
      authSub.subscription.unsubscribe();
      window.removeEventListener(FOUNDRY_BOT_CONFIG_EVENT, onConfigChange);
    };
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open]);

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? DEFAULT_FOUNDRY_AGENTS[0]!,
    [agents, selectedAgentId],
  );

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending || !signedIn) return;

    const userMsg: FoundryChatMessage = {
      id: `bot-u-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
      agentId: activeAgent.id,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const agentName = lang === "ar" ? activeAgent.nameAr : activeAgent.nameEn;
      const res = await sendFoundryAgentMessage({
        data: {
          agentName,
          foundryIdentifier: activeAgent.foundryIdentifier,
          mode: activeAgent.mode,
          systemPrompt: activeAgent.systemPrompt,
          messages: nextHistory
            .filter((m) => !m.error)
            .slice(-12)
            .map((m) => ({ role: m.role, content: m.content })),
          lang,
        },
      });

      const replyMsg: FoundryChatMessage = res.ok
        ? {
            id: `bot-a-${Date.now()}`,
            role: "assistant",
            content: res.reply,
            createdAt: new Date().toISOString(),
            agentId: activeAgent.id,
            agentName,
            provider: res.provider,
          }
        : {
            id: `bot-e-${Date.now()}`,
            role: "assistant",
            content: res.message,
            createdAt: new Date().toISOString(),
            agentId: activeAgent.id,
            agentName,
            error: true,
          };

      setMessages((prev) => [...prev, replyMsg]);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tx("تعذر الاتصال بوكيل فوندري", "Could not reach Foundry agent"),
      );
    } finally {
      setSending(false);
    }
  }, [activeAgent, input, lang, messages, sending, signedIn, tx]);

  // Do not render before hydration, when disabled, or on the dedicated /files/agents page
  if (!mounted || !config.enabled || pathname === "/files/agents") {
    return null;
  }

  const posClass = config.position === "start" ? "start-5" : "end-5";

  return (
    <div className={`fixed bottom-5 ${posClass} z-40 print:hidden`}>
      {/* Compact Multi-Agent Chat Popover */}
      {open && (
        <div className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[370px] h-[490px] max-h-[75vh] rounded-2xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-3 bg-[#030957] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-8 rounded-lg bg-[#FFB900] text-slate-950 grid place-items-center shrink-0">
                <Bot className="size-4.5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  {tx("وكلاء فوندري — ALAZAB ART", "Foundry Agents — ALAZAB ART")}
                </div>
                <div className="text-[10px] text-white/75 truncate">
                  {lang === "ar" ? activeAgent.nameAr : activeAgent.nameEn}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Link
                to="/files/agents"
                onClick={() => setOpen(false)}
                title={tx("فتح الواجهة الكاملة", "Open full workspace")}
                className="size-7 rounded-md grid place-items-center text-white/80 hover:bg-white/15 hover:text-white transition-colors"
              >
                <Maximize2 className="size-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={tx("إغلاق البوت", "Close bot")}
                className="size-7 rounded-md grid place-items-center text-white/80 hover:bg-white/15 hover:text-white transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Agent Switcher Strip */}
          <div className="px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
            <span className="text-[11px] font-medium text-muted-foreground shrink-0">
              {tx("الوكيل:", "Agent:")}
            </span>
            <select
              value={activeAgent.id}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="flex-1 h-7 rounded-md border border-input bg-background px-2 text-xs text-foreground"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {lang === "ar" ? `${a.nameAr} — ${a.roleAr}` : `${a.nameEn} — ${a.roleEn}`}
                </option>
              ))}
            </select>
          </div>

          {/* Chat Body */}
          {!signedIn ? (
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-3">
              <div className="size-11 rounded-xl bg-primary/10 text-primary grid place-items-center">
                <Bot className="size-6" />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {lang === "ar" ? config.welcomeAr : config.welcomeEn}
              </p>
              <Link
                to="/auth"
                search={{ redirect: "/files/agents" }}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#030957] text-white text-xs font-semibold hover:bg-[#050E7A] transition-colors"
              >
                <LogIn className="size-3.5" />
                {tx("تسجيل الدخول للتحدث مع الوكلاء", "Sign in to Chat with Agents")}
              </Link>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-background/60">
                {messages.length === 0 ? (
                  <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground leading-relaxed">
                    {lang === "ar" ? config.welcomeAr : config.welcomeEn}
                  </div>
                ) : (
                  messages.map((m) => {
                    const isUser = m.role === "user";
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed border ${
                            isUser
                              ? "bg-[#030957] text-white border-[#030957]"
                              : m.error
                                ? "bg-destructive/10 text-destructive border-destructive/30"
                                : "bg-card text-foreground border-border"
                          }`}
                        >
                          {!isUser && m.agentName && (
                            <div className="mb-1 text-[10px] font-semibold text-primary">
                              {m.agentName}
                            </div>
                          )}
                          <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                {sending && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" />
                    {tx("جارٍ الرد...", "Replying...")}
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <div className="p-2.5 border-t border-border bg-card flex items-center gap-1.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={tx("اكتب سؤالك للوكيل...", "Ask the agent...")}
                  className="flex-1 h-9 rounded-lg border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <button
                  type="button"
                  disabled={sending || !input.trim()}
                  onClick={() => void handleSend()}
                  aria-label={tx("إرسال", "Send")}
                  className="size-9 rounded-lg bg-[#030957] text-white grid place-items-center disabled:opacity-50 hover:bg-[#050E7A] transition-colors shrink-0"
                >
                  <Send className="size-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Simple Bot Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={lang === "ar" ? config.labelAr : config.labelEn}
        className={`inline-flex items-center justify-center gap-2 rounded-full shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98] ${
          config.compact ? "size-12" : "h-12 px-4 text-xs font-bold"
        } ${ACCENT_STYLES[config.accent]}`}
      >
        {open ? <X className="size-5 shrink-0" /> : <Bot className="size-5 shrink-0" />}
        {!config.compact && !open && (
          <span className="whitespace-nowrap">
            {lang === "ar" ? config.labelAr : config.labelEn}
          </span>
        )}
      </button>
    </div>
  );
}

export default FoundryBotButton;
