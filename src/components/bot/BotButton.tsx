import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  AudioLines,
  Bot,
  Calculator,
  Check,
  Copy,
  Download,
  FileText,
  History,
  Loader2,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquare,
  MicOff,
  MoreVertical,
  Phone,
  Plus,
  RotateCcw,
  Send,
  SquarePen,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { COMPANY } from "@/lib/azdocs/company";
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
  type SimpleBotButtonConfig,
} from "@/lib/bot/agents";
import { sendBotMessage, sendPublicBotMessage } from "@/lib/bot/chat.functions";
import type { BotImageAttachment, BotImageMimeType } from "@/lib/bot/chat.server";
import { getSpeechRecognitionCtor } from "@/lib/bot/speech";
import { AzaBotCalculatorCard } from "./AzaBotCalculatorCard";
import { AzaBotHistoryDrawer } from "./AzaBotHistoryDrawer";
import {
  downloadConversationTranscript,
  loadAzaBotHistory,
  saveAzaBotHistory,
  upsertAzaBotThread,
  type AzaBotAttachmentMeta,
  type AzaBotDisplayMessage,
  type AzaBotSavedThread,
} from "./azabot-history";
import { buildDynamicFollowUps, type DynamicSuggestionAction } from "./azabot-suggestions";
import { AzaBotToolsSheet } from "./AzaBotToolsSheet";
import { AzaBotVoicePanel } from "./AzaBotVoicePanel";

type ActivePanel = "chat" | "voice" | "history" | "calculator";

const ACCENT_STYLES: Record<BotButtonAccent, string> = {
  navy: "bg-[#060A52] hover:bg-[#0B1270] text-white border border-white/10",
  gold: "bg-[#FFB900] hover:bg-[#E5A700] text-[#080E27] border border-[#E5A700]/40",
  emerald: "bg-[#00A884] hover:bg-[#008F70] text-white border border-white/10",
};

const AZABOT_WELCOME_PROMPTS_AR = [
  "ما هي خدمات الشركة؟",
  "أريد عرض سعر تشطيب",
  "ما هي أسعار التشطيب؟",
  "ما هي فروع الشركة؟",
];

const AZABOT_WELCOME_PROMPTS_EN = [
  "What services do you offer?",
  "Request a finishing quote",
  "Finishing price guide",
  "Where are your branches?",
];

const WHATSAPP_URL = `https://wa.me/${COMPANY.phone.replace(/\D/g, "")}`;
const PHONE_TEL_URL = `tel:${COMPANY.phone}`;

function createThreadId(): string {
  return `azabot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MAX_INLINE_IMAGE_BYTES = 2 * 1024 * 1024;
const SUPPORTED_INLINE_IMAGE_TYPES = new Set<string>([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function extractInlineImageAttachment(
  att: AzaBotAttachmentMeta | null | undefined,
): BotImageAttachment | null {
  if (!att?.previewUrl || att.size > MAX_INLINE_IMAGE_BYTES) return null;
  if (!SUPPORTED_INLINE_IMAGE_TYPES.has(att.type)) return null;
  const commaIdx = att.previewUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = att.previewUrl.slice(0, commaIdx);
  if (!header.startsWith(`data:${att.type};base64`)) return null;
  const dataBase64 = att.previewUrl.slice(commaIdx + 1).trim();
  if (!dataBase64) return null;
  return {
    mimeType: att.type as BotImageMimeType,
    dataBase64,
    name: att.name.slice(0, 160),
  };
}

function formatMessageTime(iso: string, lang: "ar" | "en"): string {
  try {
    return new Date(iso).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/**
 * Dynamic, progressive-disclosure AzaBot chat interface.
 * Resting state keeps only the calm header, spacious conversation canvas, and minimal composer.
 * Tools, quick actions, cost estimator, voice studio, history, and options reveal on demand.
 */
export function BotButton() {
  const tx = useTx();
  const { lang } = useLang();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<ActivePanel>("chat");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [signedIn, setSignedIn] = useState(false);
  const [online, setOnline] = useState(true);
  const [elevenLabsFailed, setElevenLabsFailed] = useState(false);
  const [elevenLabsLaunched, setElevenLabsLaunched] = useState(false);
  const [config, setConfig] = useState<SimpleBotButtonConfig>(DEFAULT_BOT_BUTTON_CONFIG);
  const [agents, setAgents] = useState<BotAgentProfile[]>(DEFAULT_BOT_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    DEFAULT_BOT_BUTTON_CONFIG.defaultAgentId,
  );

  const [activeThreadId, setActiveThreadId] = useState<string>(createThreadId);
  const [savedThreads, setSavedThreads] = useState<AzaBotSavedThread[]>([]);
  const [messages, setMessages] = useState<AzaBotDisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<AzaBotAttachmentMeta | null>(null);
  const [sending, setSending] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const dictationRef = useRef<{ stop: () => void; abort: () => void } | null>(null);

  useEffect(() => {
    setMounted(true);
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    const loadedConfig = loadStoredBotButtonConfig();
    const loadedAgents = loadStoredBotAgents();
    const loadedHistory = loadAzaBotHistory();
    setConfig(loadedConfig);
    setAgents(loadedAgents);
    setSelectedAgentId(loadedConfig.defaultAgentId);
    setSavedThreads(loadedHistory);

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
      setElevenLabsLaunched(false);
      setAgents(loadStoredBotAgents());
    };

    const onOnline = () => {
      setOnline(true);
      setElevenLabsFailed(false);
    };
    const onOffline = () => setOnline(false);

    window.addEventListener(BOT_CONFIG_EVENT, onConfigChange);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      dictationRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      authSub.subscription.unsubscribe();
      window.removeEventListener(BOT_CONFIG_EVENT, onConfigChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Auto-save active thread to local history
  useEffect(() => {
    if (!mounted || messages.length === 0) return;
    setSavedThreads((prev) => {
      const next = upsertAzaBotThread(prev, {
        id: activeThreadId,
        agentId: selectedAgentId,
        messages,
        lang,
      });
      saveAzaBotHistory(next);
      return next;
    });
  }, [activeThreadId, lang, messages, mounted, selectedAgentId]);

  const isStudioRoute = pathname === "/files/agents";
  const canUseElevenLabs =
    isValidElevenLabsAgentId(config.elevenLabsAgentId) && online && !elevenLabsFailed;
  const shouldRenderElevenLabs =
    mounted &&
    config.enabled &&
    !isStudioRoute &&
    canUseElevenLabs &&
    (config.widgetProvider === "elevenlabs" || elevenLabsLaunched);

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
      setElevenLabsLaunched(false);
    };

    script.addEventListener("error", handleScriptError);
    document.body.appendChild(script);
    return () => {
      script.removeEventListener("error", handleScriptError);
    };
  }, [shouldRenderElevenLabs]);

  useEffect(() => {
    if (open && panel === "chat") {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open, panel, sending]);

  useEffect(() => {
    if (open && panel === "chat" && !toolsOpen) {
      inputRef.current?.focus();
    }
  }, [open, panel, toolsOpen]);

  // Close header overflow menu on outside pointer click
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  // Progressive Escape dismissal: popovers -> sub-panels -> chat window
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (toolsOpen) {
        setToolsOpen(false);
      } else if (menuOpen) {
        setMenuOpen(false);
      } else if (panel !== "chat") {
        setPanel("chat");
      } else {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, open, panel, toolsOpen]);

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

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m && m.role === "assistant" && !m.error) return m;
    }
    return null;
  }, [messages]);

  const lastUserContent = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m && m.role === "user") return m.content;
    }
    return null;
  }, [messages]);

  const dynamicFollowUps = useMemo(() => {
    if (!lastAssistantMessage || sending) return [];
    const lastIdx = messages.length - 1;
    if (messages[lastIdx]?.id !== lastAssistantMessage.id) return [];
    return buildDynamicFollowUps(lastAssistantMessage.content, lang);
  }, [lang, lastAssistantMessage, messages, sending]);

  const sendMessageText = useCallback(
    async (rawText: string, attachedFile?: AzaBotAttachmentMeta | null): Promise<string | null> => {
      const text = rawText.trim();
      if ((!text && !attachedFile) || sending) return null;

      setToolsOpen(false);
      setMenuOpen(false);
      setPanel("chat");

      const composedPrompt = attachedFile
        ? `${text || (lang === "ar" ? "أرسلت ملفاً مرفقاً للاستفسار عنه." : "I attached a file for reference.")}\n\n[${lang === "ar" ? "مرفق" : "Attachment"}: ${attachedFile.name} (${formatFileSize(attachedFile.size)})]`
        : text;

      const userMsg: AzaBotDisplayMessage = {
        id: `bot-u-${Date.now()}`,
        role: "user",
        content: text || attachedFile?.name || "",
        createdAt: new Date().toISOString(),
        agentId: activeAgent.id,
        attachment: attachedFile ?? undefined,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setInput("");
      setAttachment(null);
      setSending(true);

      try {
        const agentName = lang === "ar" ? activeAgent.nameAr : activeAgent.nameEn;
        const cleanHistory = nextHistory
          .filter((m) => !m.error)
          .slice(signedIn ? -12 : -10)
          .map((m, idx, arr) => ({
            role: m.role,
            content:
              idx === arr.length - 1
                ? signedIn
                  ? composedPrompt
                  : composedPrompt.slice(0, 1200)
                : signedIn
                  ? m.content
                  : m.content.slice(0, 1200),
          }));

        const publicHistory = nextHistory
          .filter((m) => !m.error)
          .slice(-10)
          .map((m, idx, arr) => ({
            role: m.role,
            content: (idx === arr.length - 1 ? composedPrompt : m.content).slice(0, 1200),
          }));

        const builtInAgentId = DEFAULT_BOT_AGENTS.some((a) => a.id === activeAgent.id)
          ? activeAgent.id
          : DEFAULT_BOT_AGENTS[0]!.id;

        const inlineImage = extractInlineImageAttachment(attachedFile);

        let res = signedIn
          ? await sendBotMessage({
              data: {
                agentId: activeAgent.id,
                agentName,
                modelIdentifier: activeAgent.modelIdentifier,
                providerPreference: activeAgent.providerPreference,
                messages: cleanHistory,
                ...(inlineImage ? { imageAttachment: inlineImage } : {}),
                lang,
              },
            })
          : await sendPublicBotMessage({
              data: {
                agentId: builtInAgentId,
                messages: publicHistory,
                ...(inlineImage ? { imageAttachment: inlineImage } : {}),
                lang,
              },
            });

        if (signedIn && !res.ok && res.code === "forbidden") {
          res = await sendPublicBotMessage({
            data: {
              agentId: builtInAgentId,
              messages: publicHistory,
              ...(inlineImage ? { imageAttachment: inlineImage } : {}),
              lang,
            },
          });
        }

        const replyMsg: AzaBotDisplayMessage = res.ok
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
        return res.ok ? res.reply : null;
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tx("تعذر الاتصال بمساعد الذكاء الاصطناعي", "Could not reach AI bot"),
        );
        return null;
      } finally {
        setSending(false);
      }
    },
    [activeAgent, lang, messages, sending, signedIn, tx],
  );

  const handleSend = useCallback(() => {
    void sendMessageText(input, attachment);
  }, [attachment, input, sendMessageText]);

  const handleNewChat = useCallback(() => {
    setActiveThreadId(createThreadId());
    setMessages([]);
    setAttachment(null);
    setInput("");
    setToolsOpen(false);
    setMenuOpen(false);
    setPanel("chat");
  }, []);

  const handleDownloadChat = useCallback(() => {
    setMenuOpen(false);
    if (messages.length === 0) {
      toast.info(tx("لا توجد رسائل لتصديرها بعد", "No messages to export yet"));
      return;
    }
    if (downloadConversationTranscript(messages, lang)) {
      toast.success(tx("تم تحميل سجل المحادثة", "Conversation downloaded"));
    }
  }, [lang, messages, tx]);

  const handleShowContactInfo = useCallback(() => {
    setToolsOpen(false);
    setMenuOpen(false);
    setPanel("chat");
    const infoText =
      lang === "ar"
        ? `بيانات التواصل الرسمية مع ${COMPANY.legalEntityAr}:\n\n• الهاتف وواتساب: ${COMPANY.phone}\n• البريد الإلكتروني: ${COMPANY.email}\n• العنوان: ${COMPANY.address}\n• الموقع الرسمي: ${COMPANY.siteUrl}`
        : `Official contact details for ${COMPANY.legalEntityEn}:\n\n• Phone & WhatsApp: ${COMPANY.phone}\n• Email: ${COMPANY.email}\n• Address: ${COMPANY.address}\n• Website: ${COMPANY.siteUrl}`;

    setMessages((prev) => [
      ...prev,
      {
        id: `bot-contact-${Date.now()}`,
        role: "assistant",
        content: infoText,
        createdAt: new Date().toISOString(),
        agentId: activeAgent.id,
        agentName: lang === "ar" ? "عزبوت" : "AzaBot",
      },
    ]);
  }, [activeAgent.id, lang]);

  const handleFollowUpAction = useCallback(
    (action: DynamicSuggestionAction) => {
      if (action.kind === "prompt") {
        void sendMessageText(action.prompt);
      } else if (action.kind === "calculator") {
        setToolsOpen(false);
        setPanel("calculator");
      } else if (action.kind === "contact") {
        handleShowContactInfo();
      } else if (action.kind === "voice") {
        setToolsOpen(false);
        setPanel("voice");
      }
    },
    [handleShowContactInfo, sendMessageText],
  );

  const handleSelectThread = useCallback((thread: AzaBotSavedThread) => {
    setActiveThreadId(thread.id);
    setMessages(thread.messages);
    if (thread.agentId) setSelectedAgentId(thread.agentId);
    setPanel("chat");
  }, []);

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      setSavedThreads((prev) => {
        const next = prev.filter((t) => t.id !== threadId);
        saveAzaBotHistory(next);
        return next;
      });
      if (threadId === activeThreadId) {
        setActiveThreadId(createThreadId());
        setMessages([]);
      }
      toast.success(tx("تم حذف المحادثة", "Conversation deleted"));
    },
    [activeThreadId, tx],
  );

  const handleClearAllHistory = useCallback(() => {
    setSavedThreads([]);
    saveAzaBotHistory([]);
    setActiveThreadId(createThreadId());
    setMessages([]);
    toast.success(tx("تم مسح سجل المحادثات", "History cleared"));
  }, [tx]);

  const handlePickFile = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        toast.error(tx("الحد الأقصى لحجم المرفق 5 ميجابايت", "Maximum attachment size is 5 MB"));
        return;
      }
      setToolsOpen(false);
      setPanel("chat");
      if (file.type.startsWith("image/")) {
        const isInlineType = SUPPORTED_INLINE_IMAGE_TYPES.has(file.type);
        if (isInlineType && file.size > MAX_INLINE_IMAGE_BYTES) {
          toast.info(
            tx(
              "الصورة أكبر من 2 ميجابايت — سيتم إرفاق بياناتها فقط. لتصوير وتحليل مباشر اختر صورة أصغر.",
              "Image exceeds 2 MB — metadata only will be sent. Use a smaller image for visual analysis.",
            ),
          );
        }
        const reader = new FileReader();
        reader.onload = () => {
          setAttachment({
            name: file.name,
            size: file.size,
            type: file.type,
            previewUrl: typeof reader.result === "string" ? reader.result : undefined,
          });
        };
        reader.readAsDataURL(file);
      } else {
        setAttachment({ name: file.name, size: file.size, type: file.type });
      }
    },
    [tx],
  );

  const handleToggleDictation = useCallback(() => {
    setToolsOpen(false);
    if (dictating) {
      dictationRef.current?.stop();
      setDictating(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      toast.info(
        tx(
          "الإملاء الصوتي غير مدعوم في هذا المتصفح. جرّب Chrome أو Edge.",
          "Voice dictation is not supported in this browser. Try Chrome or Edge.",
        ),
      );
      return;
    }
    const recognition = new Ctor();
    recognition.lang = lang === "ar" ? "ar-EG" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (ev) => {
      let text = "";
      for (let i = 0; i < ev.results.length; i++) {
        const chunk = ev.results[i]?.[0]?.transcript;
        if (chunk) text += chunk;
      }
      setInput(text.trim());
    };
    recognition.onerror = () => setDictating(false);
    recognition.onend = () => {
      dictationRef.current = null;
      setDictating(false);
    };
    dictationRef.current = recognition;
    try {
      setDictating(true);
      recognition.start();
    } catch {
      dictationRef.current = null;
      setDictating(false);
    }
  }, [dictating, lang, tx]);

  const handleCopy = useCallback(
    async (msg: AzaBotDisplayMessage) => {
      try {
        await navigator.clipboard.writeText(msg.content);
        setCopiedId(msg.id);
        setTimeout(() => setCopiedId(null), 1600);
      } catch {
        toast.error(tx("تعذر النسخ", "Copy failed"));
      }
    },
    [tx],
  );

  const handleSpeakMessage = useCallback(
    (msg: AzaBotDisplayMessage) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        toast.info(tx("القراءة الصوتية غير مدعومة في هذا المتصفح", "Text-to-speech unavailable"));
        return;
      }
      if (speakingId === msg.id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(msg.content);
      utterance.lang = lang === "ar" ? "ar-EG" : "en-US";
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(msg.id);
      window.speechSynthesis.speak(utterance);
    },
    [lang, speakingId, tx],
  );

  if (!mounted || !config.enabled || isStudioRoute) {
    return null;
  }

  if (shouldRenderElevenLabs) {
    return (
      <div className="print:hidden">
        <elevenlabs-convai agent-id={config.elevenLabsAgentId.trim()} />
        {elevenLabsLaunched && (
          <button
            type="button"
            onClick={() => setElevenLabsLaunched(false)}
            className="fixed bottom-5 start-5 z-50 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#060A52] px-4 text-xs font-semibold text-white shadow-lg border border-[#FFB900]/40 hover:bg-[#0B1270] transition-colors"
          >
            <MessageSquare className="size-3.5 text-[#FFB900]" />
            {tx("العودة إلى عزبوت", "Back to AzaBot")}
          </button>
        )}
      </div>
    );
  }

  const posClass = config.position === "start" ? "start-5" : "end-5";
  const inWorkspaceShell = pathname.startsWith("/files") || pathname.startsWith("/azdocs");
  const bottomClass = inWorkspaceShell ? "bottom-20 lg:bottom-5" : "bottom-5";
  const welcomePrompts = lang === "ar" ? AZABOT_WELCOME_PROMPTS_AR : AZABOT_WELCOME_PROMPTS_EN;
  const isDefaultNavy = config.accent === "navy";
  const hasDraft = Boolean(input.trim() || attachment);

  const heightClass = inWorkspaceShell
    ? "h-[580px] max-h-[calc(100dvh-14.25rem)] lg:max-h-[calc(100dvh-10.5rem)]"
    : "h-[580px] max-h-[calc(100dvh-10.5rem)]";

  return (
    <div className={`fixed ${bottomClass} ${posClass} z-[45] print:hidden flex flex-col items-end`}>
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={tx("واجهة دردشة عزبوت", "AzaBot chat window")}
          className={`relative mb-3 w-[calc(100vw-2rem)] max-w-[340px] sm:w-[340px] ${heightClass} rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D122B] shadow-2xl flex flex-col overflow-hidden transition-transform duration-150`}
        >
          {/* Minimalist Calm Header */}
          <header className="px-4 py-3 bg-[#060A52] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="size-9 rounded-full bg-[#FFB900] text-[#060A52] grid place-items-center shrink-0">
                <Bot className="size-5 stroke-[2.2]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-tight truncate">
                  {tx("عزبوت", "AzaBot")}
                </h2>
                <p className="text-[11px] text-white/75 truncate">
                  {panel === "voice"
                    ? tx("محادثة صوتية", "Voice Chat")
                    : panel === "calculator"
                      ? tx("حاسبة التشطيب", "Cost Estimator")
                      : panel === "history"
                        ? tx("سجل المحادثات", "History")
                        : lang === "ar"
                          ? activeAgent.roleAr
                          : activeAgent.roleEn}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && panel === "chat" && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label={tx("محادثة جديدة", "New conversation")}
                  title={tx("محادثة جديدة", "New conversation")}
                  className="size-8 rounded-full text-white/85 grid place-items-center hover:bg-white/15 hover:text-white transition-colors"
                >
                  <SquarePen className="size-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setMenuOpen(false);
                  setPanel((p) => (p === "history" ? "chat" : "history"));
                }}
                aria-label={tx("سجل المحادثات", "Conversation history")}
                title={tx("سجل المحادثات", "History")}
                className={`relative size-8 rounded-full grid place-items-center transition-colors ${
                  panel === "history"
                    ? "bg-[#FFB900] text-[#060A52]"
                    : "text-white/85 hover:bg-white/15 hover:text-white"
                }`}
              >
                <History className="size-4" />
                {panel !== "history" && savedThreads.length > 0 && (
                  <span className="absolute -top-0.5 -end-0.5 min-w-3.5 h-3.5 px-0.5 rounded-full bg-[#FFB900] text-[#060A52] text-[9px] font-bold grid place-items-center tabular-nums">
                    {Math.min(savedThreads.length, 9)}
                    {savedThreads.length > 9 ? "+" : ""}
                  </span>
                )}
              </button>

              {/* On-demand Overflow Menu */}
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    setMenuOpen((v) => !v);
                  }}
                  aria-expanded={menuOpen}
                  aria-label={tx("المزيد من الخيارات", "More options")}
                  className={`size-8 rounded-full grid place-items-center transition-colors ${
                    menuOpen
                      ? "bg-white/20 text-white"
                      : "text-white/85 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  <MoreVertical className="size-4" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute top-10 end-0 z-30 w-52 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141A3A] p-1.5 shadow-xl text-xs text-slate-800 dark:text-slate-100"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleNewChat}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <SquarePen className="size-3.5 text-[#D99B00] dark:text-[#FFB900]" />
                      {tx("محادثة جديدة", "New conversation")}
                    </button>
                    {messages.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleDownloadChat}
                        className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                      >
                        <Download className="size-3.5 text-[#D99B00] dark:text-[#FFB900]" />
                        {tx("تحميل المحادثة (.txt)", "Export transcript")}
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setPanel("calculator");
                      }}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <Calculator className="size-3.5 text-[#D99B00] dark:text-[#FFB900]" />
                      {tx("حاسبة التشطيب", "Finishing estimator")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setPanel("voice");
                      }}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <AudioLines className="size-3.5 text-[#D99B00] dark:text-[#FFB900]" />
                      {tx("محادثة صوتية", "Voice chat")}
                    </button>

                    <div className="my-1 border-t border-slate-100 dark:border-white/10" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleShowContactInfo}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <MapPin className="size-3.5 text-slate-500 dark:text-slate-400" />
                      {tx("بيانات الفروع والتواصل", "Contact & branches")}
                    </button>
                    <a
                      href={WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                    >
                      <MessageCircle className="size-3.5" />
                      WhatsApp
                    </a>
                    <a
                      href={PHONE_TEL_URL}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    >
                      <Phone className="size-3.5 text-slate-500 dark:text-slate-400" />
                      {tx("اتصال مباشر", "Direct call")}
                    </a>

                    <div className="my-1 border-t border-slate-100 dark:border-white/10" />

                    {signedIn ? (
                      <Link
                        to="/files/agents"
                        onClick={() => {
                          setMenuOpen(false);
                          setOpen(false);
                        }}
                        className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 font-medium text-[#060A52] dark:text-[#FFB900] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                      >
                        <Maximize2 className="size-3.5" />
                        {tx("فتح الاستوديو الكامل", "Open full studio")}
                      </Link>
                    ) : (
                      <Link
                        to="/auth"
                        search={{ redirect: "/files/agents" }}
                        onClick={() => {
                          setMenuOpen(false);
                          setOpen(false);
                        }}
                        className="w-full h-9 px-2.5 rounded-lg flex items-center gap-2 font-medium text-[#060A52] dark:text-[#FFB900] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                      >
                        <Maximize2 className="size-3.5" />
                        {tx("دخول للاستوديو المتقدم", "Sign in to full studio")}
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={tx("إغلاق عزبوت", "Close AzaBot")}
                title={tx("إغلاق", "Close")}
                className="size-8 rounded-full text-white/85 grid place-items-center hover:bg-white/15 hover:text-white transition-colors"
              >
                <X className="size-4.5" />
              </button>
            </div>
          </header>

          {/* Single Active Panel (Dynamic Progressive Disclosure) */}
          {panel === "history" ? (
            <AzaBotHistoryDrawer
              threads={savedThreads}
              activeThreadId={activeThreadId}
              agents={availableAgents}
              selectedAgentId={activeAgent.id}
              signedIn={signedIn}
              onSelectThread={handleSelectThread}
              onDeleteThread={handleDeleteThread}
              onClearAll={handleClearAllHistory}
              onNewChat={handleNewChat}
              onChangeAgent={(id) => {
                setSelectedAgentId(id);
                setPanel("chat");
              }}
              onClose={() => setPanel("chat")}
              onNavigateAway={() => setOpen(false)}
            />
          ) : panel === "calculator" ? (
            <AzaBotCalculatorCard
              onClose={() => setPanel("chat")}
              onRequestQuote={(summaryPrompt) => void sendMessageText(summaryPrompt)}
            />
          ) : panel === "voice" ? (
            <AzaBotVoicePanel
              sending={sending}
              lastAssistantReply={lastAssistantMessage?.content ?? null}
              onSendVoiceMessage={(spokenText) => sendMessageText(spokenText)}
              onBackToChat={() => setPanel("chat")}
              onLaunchElevenLabs={
                canUseElevenLabs
                  ? () => {
                      setOpen(false);
                      setElevenLabsLaunched(true);
                    }
                  : undefined
              }
            />
          ) : (
            <>
              {/* Spacious Conversation Canvas */}
              <div
                className="flex-1 min-h-0 overflow-y-auto px-4 py-4 bg-[#FAF9F5] dark:bg-[#0A0E24] space-y-3"
                onClick={() => {
                  if (toolsOpen) setToolsOpen(false);
                }}
              >
                {messages.length === 0 ? (
                  <div className="min-h-full flex flex-col items-center justify-center text-center py-4 gap-5">
                    <div className="size-16 rounded-full bg-[#FFB900]/15 dark:bg-[#FFB900]/20 text-[#D99B00] dark:text-[#FFB900] grid place-items-center">
                      <Bot className="size-8 stroke-[2]" />
                    </div>

                    <div className="space-y-1.5 max-w-[280px]">
                      <h3 className="text-lg font-bold text-[#060A52] dark:text-white">
                        {tx("مرحباً! أنا عزبوت", "Hi! I'm AzaBot")}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {tx(
                          "اسألني عن خدمات العزب والتشطيبات، أو اضغط + لفتح الأدوات السريعة والحاسبة.",
                          "Ask about ALAZAB services and finishing, or tap + for quick tools and estimator.",
                        )}
                      </p>
                    </div>

                    <div className="w-full grid grid-cols-2 gap-2">
                      {welcomePrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={sending}
                          onClick={() => void sendMessageText(prompt)}
                          className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141A3A] px-3 py-2.5 text-xs font-medium text-[#060A52] dark:text-slate-100 hover:border-[#FFB900] hover:bg-[#FFF9E6] dark:hover:bg-[#FFB900]/10 transition-colors leading-snug text-center disabled:opacity-60"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isUser = m.role === "user";
                    const isLatestAssistant = m.id === lastAssistantMessage?.id;
                    return (
                      <div key={m.id} className="space-y-2">
                        <div
                          className={`flex items-end gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                        >
                          {!isUser && (
                            <span className="size-7 rounded-full bg-[#FFB900] text-[#060A52] grid place-items-center shrink-0 mb-1">
                              <Bot className="size-3.5" />
                            </span>
                          )}
                          <div
                            className={`group max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              isUser
                                ? "bg-[#060A52] text-white dark:bg-[#FFB900] dark:text-[#060A52] rounded-se-sm"
                                : m.error
                                  ? "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800/60 rounded-ss-sm"
                                  : "bg-white dark:bg-[#141A3A] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 rounded-ss-sm"
                            }`}
                          >
                            {m.attachment && (
                              <div className="mb-2">
                                {m.attachment.previewUrl ? (
                                  <img
                                    src={m.attachment.previewUrl}
                                    alt={m.attachment.name}
                                    className="max-h-32 w-auto rounded-lg object-cover border border-white/20"
                                  />
                                ) : (
                                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-black/10 dark:bg-white/10 px-2.5 py-1 text-[11px]">
                                    <FileText className="size-3.5 shrink-0" />
                                    <span className="truncate max-w-[160px]">
                                      {m.attachment.name}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                            <p className="whitespace-pre-wrap break-words">{m.content}</p>

                            <div
                              className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] tabular-nums ${
                                isUser
                                  ? "text-white/65 dark:text-[#060A52]/65"
                                  : "text-slate-400 dark:text-slate-400"
                              }`}
                            >
                              <span>{formatMessageTime(m.createdAt, lang)}</span>

                              {!isUser && !m.error && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSpeakMessage(m)}
                                    aria-label={tx("قراءة الرد صوتياً", "Read aloud")}
                                    className={`hover:text-slate-700 dark:hover:text-white transition-colors ${
                                      speakingId === m.id
                                        ? "text-[#D99B00] dark:text-[#FFB900]"
                                        : ""
                                    }`}
                                  >
                                    <Volume2 className="size-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopy(m)}
                                    aria-label={tx("نسخ الرد", "Copy reply")}
                                    className="hover:text-slate-700 dark:hover:text-white transition-colors"
                                  >
                                    {copiedId === m.id ? (
                                      <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                      <Copy className="size-3" />
                                    )}
                                  </button>
                                </div>
                              )}

                              {m.error && lastUserContent && (
                                <button
                                  type="button"
                                  onClick={() => void sendMessageText(lastUserContent)}
                                  className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300 hover:underline"
                                >
                                  <RotateCcw className="size-3" />
                                  {tx("إعادة المحاولة", "Retry")}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Contextual Dynamic Follow-Ups */}
                        {isLatestAssistant && dynamicFollowUps.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 ps-9">
                            {dynamicFollowUps.map((action) => (
                              <button
                                key={action.label}
                                type="button"
                                onClick={() => handleFollowUpAction(action)}
                                className="h-7 px-2.5 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141A3A] text-[11px] font-medium text-[#060A52] dark:text-slate-200 hover:border-[#FFB900] hover:bg-[#FFF9E6] dark:hover:bg-[#FFB900]/12 transition-colors whitespace-nowrap"
                              >
                                {action.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {sending && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="size-7 rounded-full bg-[#FFB900] text-[#060A52] grid place-items-center shrink-0">
                      <Loader2 className="size-3.5 animate-spin" />
                    </span>
                    <span>{tx("عزبوت يكتب الرد...", "AzaBot is typing...")}</span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Dynamic Tools Action Sheet (appears ONLY when [+] is clicked) */}
              {toolsOpen && (
                <AzaBotToolsSheet
                  sending={sending}
                  onClose={() => setToolsOpen(false)}
                  onAttachFile={() => {
                    setToolsOpen(false);
                    fileInputRef.current?.click();
                  }}
                  onStartDictation={handleToggleDictation}
                  onOpenVoiceMode={() => {
                    setToolsOpen(false);
                    setPanel("voice");
                  }}
                  onOpenCalculator={() => {
                    setToolsOpen(false);
                    setPanel("calculator");
                  }}
                  onQuickPrompt={(prompt) => void sendMessageText(prompt)}
                  onShowContact={handleShowContactInfo}
                />
              )}

              {/* Hidden file input triggered from Tools sheet */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.doc,.docx,.txt"
                onChange={handlePickFile}
                className="hidden"
              />

              {/* Ultra-clean Adaptive Composer: [+] [Input] [Send when typing | Voice when empty] */}
              <div className="px-3 pt-2.5 pb-2 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D122B] shrink-0">
                {attachment && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-[#FAF9F5] dark:bg-[#141A3A] px-2.5 py-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {attachment.previewUrl ? (
                        <img
                          src={attachment.previewUrl}
                          alt={attachment.name}
                          className="size-8 rounded-md object-cover shrink-0"
                        />
                      ) : (
                        <FileText className="size-4 text-[#FFB900] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-800 dark:text-slate-100 truncate">
                          {attachment.name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatFileSize(attachment.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label={tx("إزالة المرفق", "Remove attachment")}
                      className="size-6 rounded-full grid place-items-center text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setToolsOpen((v) => !v);
                    }}
                    aria-expanded={toolsOpen}
                    aria-label={tx("فتح الأدوات والخدمات", "Open tools and services")}
                    title={tx("الأدوات والمرفقات والخدمات", "Tools, attachments & services")}
                    className={`size-10 rounded-full grid place-items-center shrink-0 transition-transform duration-150 ${
                      toolsOpen
                        ? "bg-[#060A52] text-[#FFB900] rotate-45"
                        : "bg-[#F2F3F7] dark:bg-[#141A3A] text-[#060A52] dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-white/15"
                    }`}
                  >
                    <Plus className="size-5" />
                  </button>

                  <input
                    ref={inputRef}
                    value={input}
                    maxLength={signedIn ? 4000 : 1200}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={
                      dictating
                        ? tx("تحدث الآن...", "Speak now...")
                        : tx("اكتب رسالتك...", "Type your message...")
                    }
                    className="flex-1 min-w-0 h-10 rounded-full border border-slate-200 dark:border-white/15 bg-[#F8F9FC] dark:bg-[#141A3A] px-4 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFB900] focus:bg-white dark:focus:bg-[#171E42] transition-colors"
                  />

                  {dictating ? (
                    <button
                      type="button"
                      onClick={handleToggleDictation}
                      aria-label={tx("إيقاف التسجيل", "Stop dictation")}
                      className="size-10 rounded-full bg-[#060A52] text-[#FFB900] grid place-items-center shrink-0 transition-colors"
                    >
                      <MicOff className="size-4.5" />
                    </button>
                  ) : hasDraft ? (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleSend}
                      aria-label={tx("إرسال الرسالة", "Send message")}
                      className="size-10 rounded-full bg-[#FFB900] hover:bg-[#E5A700] text-[#060A52] grid place-items-center shrink-0 disabled:opacity-50 transition-colors"
                    >
                      <Send className="size-4 rtl:-scale-x-100" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setToolsOpen(false);
                        setPanel("voice");
                      }}
                      aria-label={tx("بدء محادثة صوتية", "Start voice chat")}
                      title={tx("محادثة صوتية مباشرة", "Live voice chat")}
                      className="size-10 rounded-full bg-[#FFB900] hover:bg-[#E5A700] text-[#060A52] grid place-items-center shrink-0 transition-colors"
                    >
                      <AudioLines className="size-4.5" />
                    </button>
                  )}
                </div>

                <p className="mt-1.5 text-center text-[10px] text-slate-400 dark:text-slate-500">
                  {tx(
                    "مدعوم بالذكاء الاصطناعي · قد يخطئ أحياناً",
                    "Powered by AI · May make mistakes",
                  )}
                </p>
              </div>
            </>
          )}
        </section>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={
          open ? tx("إغلاق عزبوت", "Close AzaBot") : lang === "ar" ? config.labelAr : config.labelEn
        }
        className={`inline-flex items-center justify-center gap-2.5 rounded-full shadow-xl transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFB900]/50 ${
          config.compact || open ? "size-14" : "h-14 ps-2 pe-4.5 text-sm font-bold"
        } ${ACCENT_STYLES[config.accent]}`}
      >
        {open ? (
          <X className="size-6 shrink-0" />
        ) : (
          <>
            <span
              className={`size-10 rounded-full grid place-items-center shrink-0 ${
                isDefaultNavy ? "bg-[#FFB900] text-[#060A52]" : "bg-black/15"
              }`}
            >
              <Bot className="size-5.5 stroke-[2.2]" />
            </span>
            {!config.compact && (
              <span className="whitespace-nowrap">
                {lang === "ar" ? config.labelAr : config.labelEn}
              </span>
            )}
          </>
        )}
      </button>
    </div>
  );
}

export default BotButton;
