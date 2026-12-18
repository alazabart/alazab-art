import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bot, Loader2, LogIn, Maximize2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLang, useTx } from "@/lib/i18n";
import {
  BOT_CONFIG_EVENT,
  DEFAULT_BOT_AGENTS,
  DEFAULT_BOT_BUTTON_CONFIG,
  ELEVENLABS_WIDGET_SCRIPT_URL,
  isValidElevenLabsAgentId,
  loadStoredBotAgents,
  loadStoredBotButtonConfig,
  type BotAgentProfile,
  type BotButtonAccent,
  type BotChatMessage,
  type SimpleBotButtonConfig,
} from "@/lib/bot/agents";
import { sendBotMessage, sendPublicBotMessage } from "@/lib/bot/chat.functions";

const ACCENT_STYLES: Record<BotButtonAccent, string> = {
  navy: "bg-[#030957] hover:bg-[#050E7A] text-white",
  gold: "bg-[#FFB900] hover:bg-[#E5A700] text-slate-950",
  emerald: "bg-[#00A884] hover:bg-[#008F70] text-white",
};

/**
 * Global floating Bot widget: mounts the official ElevenLabs AzabArt-Bot ConvAI widget
 * by default and automatically falls back to ALAZAB's server-side Gemini bot if offline,
 * if the CDN script fails to load, or when switched to Gemini in Bot Studio.
 */
export function BotButton() {
  const tx = useTx();
  const { lang } = useLang();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [online, setOnline] = useState(true);
  const [elevenLabsFailed, setElevenLabsFailed] = useState(false);
  const [config, setConfig] = useState<SimpleBotButtonConfig>(DEFAULT_BOT_BUTTON_CONFIG);
  const [agents, setAgents] = useState<BotAgentProfile[]>(DEFAULT_BOT_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    DEFAULT_BOT_BUTTON_CONFIG.defaultAgentId,
  );
  const [messages, setMessages] = useState<BotChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    const loadedConfig = loadStoredBotButtonConfig();
    const loadedAgents = loadStoredBotAgents();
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
      const next = detail ?? loadStoredBotButtonConfig();
      setConfig(next);
      setSelectedAgentId(next.defaultAgentId);
      setElevenLabsFailed(false);
      setAgents(loadStoredBotAgents());
    };

    const onOnline = () => {
      setOnline(true);
      setElevenLabsFailed(false);
    };
    const onOffline = () => {
      setOnline(false);
    };

    window.addEventListener(BOT_CONFIG_EVENT, onConfigChange);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      authSub.subscription.unsubscribe();
      window.removeEventListener(BOT_CONFIG_EVENT, onConfigChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const isStudioRoute = pathname === "/files/agents";
  const shouldRenderElevenLabs =
    mounted &&
    config.enabled &&
    !isStudioRoute &&
    config.widgetProvider === "elevenlabs" &&
    isValidElevenLabsAgentId(config.elevenLabsAgentId) &&
    online &&
    !elevenLabsFailed;

  useEffect(() => {
    if (!shouldRenderElevenLabs) return;

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-elevenlabs-convai="true"]',
    );
    if (existing) {
      if (existing.dataset["loadFailed"] === "true") {
        setElevenLabsFailed(true);
      }
      return;
    }

    const script = document.createElement("script");
    script.src = ELEVENLABS_WIDGET_SCRIPT_URL;
    script.async = true;
    script.type = "text/javascript";
    script.dataset["elevenlabsConvai"] = "true";

    const handleScriptError = () => {
      script.dataset["loadFailed"] = "true";
      setElevenLabsFailed(true);
    };

    script.addEventListener("error", handleScriptError);
    document.body.appendChild(script);

    return () => {
      script.removeEventListener("error", handleScriptError);
    };
  }, [shouldRenderElevenLabs]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open]);

  const availableAgents = useMemo(
    () => (signedIn ? agents : DEFAULT_BOT_AGENTS),
    [agents, signedIn],
  );

  const activeAgent = useMemo(
    () =>
      availableAgents.find((a) => a.id === selectedAgentId) ??
      availableAgents[0] ??
      DEFAULT_BOT_AGENTS[0]!,
    [availableAgents, selectedAgentId],
  );

  const sendMessageText = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending) return;

      const userMsg: BotChatMessage = {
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
        const cleanHistory = nextHistory
          .filter((m) => !m.error)
          .slice(signedIn ? -12 : -10)
          .map((m) => ({
            role: m.role,
            content: signedIn ? m.content : m.content.slice(0, 1200),
          }));

        const publicHistory = nextHistory
          .filter((m) => !m.error)
          .slice(-10)
          .map((m) => ({
            role: m.role,
            content: m.content.slice(0, 1200),
          }));

        const builtInAgentId = DEFAULT_BOT_AGENTS.some((a) => a.id === activeAgent.id)
          ? activeAgent.id
          : DEFAULT_BOT_AGENTS[0]!.id;

        let res = signedIn
          ? await sendBotMessage({
              data: {
                agentId: activeAgent.id,
                agentName,
                modelIdentifier: activeAgent.modelIdentifier,
                providerPreference: activeAgent.providerPreference,
                messages: cleanHistory,
                lang,
              },
            })
          : await sendPublicBotMessage({
              data: {
                agentId: builtInAgentId,
                messages: publicHistory,
                lang,
              },
            });

        if (signedIn && !res.ok && res.code === "forbidden") {
          res = await sendPublicBotMessage({
            data: {
              agentId: builtInAgentId,
              messages: publicHistory,
              lang,
            },
          });
        }

        const replyMsg: BotChatMessage = res.ok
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
            : tx("تعذر الاتصال بمساعد الذكاء الاصطناعي", "Could not reach AI bot"),
        );
      } finally {
        setSending(false);
      }
    },
    [activeAgent, lang, messages, sending, signedIn, tx],
  );

  const handleSend = useCallback(() => {
    void sendMessageText(input);
  }, [input, sendMessageText]);

  if (!mounted || !config.enabled || isStudioRoute) {
    return null;
  }

  if (shouldRenderElevenLabs) {
    return (
      <div className="print:hidden">
        <elevenlabs-convai agent-id={config.elevenLabsAgentId.trim()} />
      </div>
    );
  }

  const posClass = config.position === "start" ? "start-5" : "end-5";
  const inWorkspaceShell = pathname.startsWith("/files") || pathname.startsWith("/azdocs");
  const bottomClass = inWorkspaceShell ? "bottom-20 lg:bottom-5" : "bottom-5";
  const starterPrompts =
    lang === "ar" ? activeAgent.starterPromptsAr : activeAgent.starterPromptsEn;

  return (
    <div className={`fixed ${bottomClass} ${posClass} z-40 print:hidden`}>
      {open && (
        <div className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[375px] h-[510px] max-h-[75vh] rounded-2xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-3 bg-[#030957] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-8 rounded-lg bg-[#FFB900] text-slate-950 grid place-items-center shrink-0">
                <Bot className="size-4.5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  {tx("مساعد العزب الذكي — ALAZAB ART", "ALAZAB AI Bot")}
                </div>
                <div className="text-[10px] text-white/75 truncate">
                  {lang === "ar" ? activeAgent.nameAr : activeAgent.nameEn}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {signedIn ? (
                <Link
                  to="/files/agents"
                  onClick={() => setOpen(false)}
                  title={tx("فتح استوديو البوت الكامل", "Open full AI Bot Studio")}
                  className="size-7 rounded-md grid place-items-center text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                >
                  <Maximize2 className="size-3.5" />
                </Link>
              ) : (
                <Link
                  to="/auth"
                  search={{ redirect: "/files/agents" }}
                  onClick={() => setOpen(false)}
                  title={tx(
                    "تسجيل الدخول لواجهة الدردشة الكاملة",
                    "Sign in for full chat workspace",
                  )}
                  className="size-7 rounded-md grid place-items-center text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                >
                  <Maximize2 className="size-3.5" />
                </Link>
              )}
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

          {/* Specialist Switcher */}
          <div className="px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
            <span className="text-[11px] font-medium text-muted-foreground shrink-0">
              {tx("التخصص:", "Specialist:")}
            </span>
            <select
              value={activeAgent.id}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="flex-1 h-7 rounded-md border border-input bg-background px-2 text-xs text-foreground"
            >
              {availableAgents.map((a) => (
                <option key={a.id} value={a.id}>
                  {lang === "ar" ? `${a.nameAr} — ${a.roleAr}` : `${a.nameEn} — ${a.roleEn}`}
                </option>
              ))}
            </select>
          </div>

          {/* Message Stream */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-background/60">
            {messages.length === 0 ? (
              <div className="space-y-2.5">
                <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground leading-relaxed">
                  {lang === "ar" ? config.welcomeAr : config.welcomeEn}
                </div>
                {starterPrompts.length > 0 && (
                  <div className="space-y-1.5">
                    {starterPrompts.slice(0, 2).map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={sending}
                        onClick={() => void sendMessageText(prompt)}
                        className="w-full text-start rounded-lg border border-border/80 bg-card/80 hover:border-primary/50 hover:bg-primary/5 px-3 py-2 text-[11px] text-foreground transition-colors leading-snug"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === "user";
                return (
                  <div key={m.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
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

          {/* Composer */}
          <div className="p-2.5 border-t border-border bg-card flex items-center gap-1.5">
            <input
              value={input}
              maxLength={signedIn ? 4000 : 1200}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={tx("اكتب سؤالك للمساعد...", "Ask the AI bot...")}
              className="flex-1 h-9 rounded-lg border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button
              type="button"
              disabled={sending || !input.trim()}
              onClick={handleSend}
              aria-label={tx("إرسال", "Send")}
              className="size-9 rounded-lg bg-[#030957] text-white grid place-items-center disabled:opacity-50 hover:bg-[#050E7A] transition-colors shrink-0"
            >
              <Send className="size-3.5" />
            </button>
          </div>

          {/* Sign-in footer for public visitors */}
          {!signedIn && (
            <div className="px-3 py-2 border-t border-border/70 bg-secondary/40 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-muted-foreground truncate">
                {tx("للمحادثات المتقدمة وحفظ السجل:", "For multi-agent studio & history:")}
              </span>
              <Link
                to="/auth"
                search={{ redirect: "/files/agents" }}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline shrink-0"
              >
                <LogIn className="size-3" />
                {tx("دخول لواجهة الدردشة", "Sign in to Studio")}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Floating Launcher Button */}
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

export default BotButton;
