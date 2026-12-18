import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bot,
  Check,
  Code2,
  Copy,
  Layers,
  Loader2,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import {
  DEFAULT_BOT_AGENTS,
  DEFAULT_BOT_BUTTON_CONFIG,
  DEFAULT_GEMINI_BOT_MODEL,
  ELEVENLABS_AZABART_AGENT_ID,
  buildSimpleBotSnippet,
  isValidBotModelIdentifier,
  isValidElevenLabsAgentId,
  loadStoredBotAgents,
  loadStoredBotButtonConfig,
  loadStoredBotThreads,
  saveStoredBotAgents,
  saveStoredBotButtonConfig,
  saveStoredBotThreads,
  type BotAgentColor,
  type BotAgentProfile,
  type BotButtonAccent,
  type BotChatMessage,
  type BotProviderPreference,
  type FloatingWidgetProvider,
  type SimpleBotButtonConfig,
} from "@/lib/bot/agents";
import { getBotRuntimeStatus, sendBotMessage } from "@/lib/bot/chat.functions";
import { Button } from "@/components/ui/button";

export interface BotChatStudioProps {
  initialAgentId?: string | undefined;
}

const AGENT_COLOR_CLASSES: Record<BotAgentColor, string> = {
  navy: "bg-[#030957] text-white",
  gold: "bg-[#FFB900] text-slate-950",
  emerald: "bg-[#00A884] text-white",
  violet: "bg-indigo-600 text-white",
  sky: "bg-sky-600 text-white",
};

const BOT_ACCENT_CLASSES: Record<BotButtonAccent, string> = {
  navy: "bg-[#030957] hover:bg-[#050E7A] text-white",
  gold: "bg-[#FFB900] hover:bg-[#E5A700] text-slate-950",
  emerald: "bg-[#00A884] hover:bg-[#008F70] text-white",
};

export function BotChatStudio({ initialAgentId }: BotChatStudioProps) {
  const tx = useTx();
  const { lang } = useLang();

  const [agents, setAgents] = useState<BotAgentProfile[]>(DEFAULT_BOT_AGENTS);
  const [threads, setThreads] = useState<Record<string, BotChatMessage[]>>({});
  const [botConfig, setBotConfig] = useState<SimpleBotButtonConfig>(DEFAULT_BOT_BUTTON_CONFIG);

  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    initialAgentId || DEFAULT_BOT_AGENTS[0]!.id,
  );
  const [multiAgentMode, setMultiAgentMode] = useState(false);
  const [selectedMultiIds, setSelectedMultiIds] = useState<string[]>([
    DEFAULT_BOT_AGENTS[0]!.id,
    DEFAULT_BOT_AGENTS[1]!.id,
  ]);
  const [agentSearch, setAgentSearch] = useState("");
  const [promptInput, setPromptInput] = useState("");
  const [sending, setSending] = useState(false);

  const [botBuilderOpen, setBotBuilderOpen] = useState(false);
  const [addAgentOpen, setAddAgentOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Add custom specialist state
  const [newNameAr, setNewNameAr] = useState("");
  const [newNameEn, setNewNameEn] = useState("");
  const [newRoleAr, setNewRoleAr] = useState("");
  const [newModelId, setNewModelId] = useState(DEFAULT_GEMINI_BOT_MODEL);
  const [newProviderPref, setNewProviderPref] = useState<BotProviderPreference>("auto");
  const [newPrompt, setNewPrompt] = useState("");
  const [newColor, setNewColor] = useState<BotAgentColor>("navy");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const storedAgents = loadStoredBotAgents();
    setAgents(storedAgents);
    setThreads(loadStoredBotThreads());
    setBotConfig(loadStoredBotButtonConfig());
    if (initialAgentId && storedAgents.some((a) => a.id === initialAgentId)) {
      setSelectedAgentId(initialAgentId);
    }
  }, [initialAgentId]);

  const { data: runtimeStatus } = useQuery({
    queryKey: ["bot", "runtime-status"],
    queryFn: () => getBotRuntimeStatus(),
  });

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? DEFAULT_BOT_AGENTS[0]!,
    [agents, selectedAgentId],
  );

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter((a) =>
      `${a.nameAr} ${a.nameEn} ${a.roleAr} ${a.roleEn} ${a.modelIdentifier}`
        .toLowerCase()
        .includes(q),
    );
  }, [agents, agentSearch]);

  const activeThreadKey = multiAgentMode ? "__multi__" : activeAgent.id;
  const activeMessages = useMemo(() => threads[activeThreadKey] ?? [], [threads, activeThreadKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeThreadKey]);

  const updateThreads = useCallback(
    (updater: (prev: Record<string, BotChatMessage[]>) => Record<string, BotChatMessage[]>) => {
      setThreads((prev) => {
        const next = updater(prev);
        saveStoredBotThreads(next);
        return next;
      });
    },
    [],
  );

  const updateBotConfig = useCallback((patch: Partial<SimpleBotButtonConfig>) => {
    setBotConfig((prev) => {
      const next = { ...prev, ...patch };
      saveStoredBotButtonConfig(next);
      return next;
    });
  }, []);

  const toggleMultiAgent = useCallback((agentId: string) => {
    setSelectedMultiIds((prev) => {
      if (prev.includes(agentId)) {
        return prev.length > 1 ? prev.filter((id) => id !== agentId) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), agentId];
      }
      return [...prev, agentId];
    });
  }, []);

  const handleSendPrompt = useCallback(
    async (customText?: string) => {
      const text = (customText ?? promptInput).trim();
      if (!text || sending) return;

      const targetAgents = multiAgentMode
        ? agents.filter((a) => selectedMultiIds.includes(a.id))
        : [activeAgent];

      if (targetAgents.length === 0) return;

      const userMsg: BotChatMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
        agentId: activeThreadKey,
      };

      const historyBefore = threads[activeThreadKey] ?? [];
      updateThreads((prev) => ({
        ...prev,
        [activeThreadKey]: [...(prev[activeThreadKey] ?? []), userMsg],
      }));
      if (!customText) setPromptInput("");
      setSending(true);

      try {
        const turnHistory = [...historyBefore, userMsg]
          .filter((m) => !m.error)
          .slice(-16)
          .map((m) => ({
            role: m.role,
            content: m.content,
          }));

        const responses = await Promise.all(
          targetAgents.map(async (agent) => {
            const agentDisplayName = lang === "ar" ? agent.nameAr : agent.nameEn;
            const res = await sendBotMessage({
              data: {
                agentId: agent.id,
                agentName: agentDisplayName,
                modelIdentifier: agent.modelIdentifier,
                providerPreference: agent.providerPreference,
                messages: turnHistory,
                lang,
              },
            });

            const msg: BotChatMessage = res.ok
              ? {
                  id: `a-${Date.now()}-${agent.id}-${Math.random().toString(36).slice(2, 6)}`,
                  role: "assistant",
                  content: res.reply,
                  createdAt: new Date().toISOString(),
                  agentId: agent.id,
                  agentName: agentDisplayName,
                  provider: res.provider,
                }
              : {
                  id: `e-${Date.now()}-${agent.id}-${Math.random().toString(36).slice(2, 6)}`,
                  role: "assistant",
                  content: res.message,
                  createdAt: new Date().toISOString(),
                  agentId: agent.id,
                  agentName: agentDisplayName,
                  error: true,
                };
            return msg;
          }),
        );

        updateThreads((prev) => ({
          ...prev,
          [activeThreadKey]: [...(prev[activeThreadKey] ?? []), ...responses],
        }));
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : tx("تعذر إرسال الرسالة إلى مساعد الذكاء الاصطناعي", "Failed to reach AI bot"),
        );
      } finally {
        setSending(false);
      }
    },
    [
      activeAgent,
      activeThreadKey,
      agents,
      lang,
      multiAgentMode,
      promptInput,
      selectedMultiIds,
      sending,
      threads,
      tx,
      updateThreads,
    ],
  );

  const handleAddAgent = useCallback(() => {
    const nameAr = newNameAr.trim();
    const modelId = newModelId.trim() || DEFAULT_GEMINI_BOT_MODEL;
    if (!nameAr) {
      toast.error(tx("يرجى إدخال اسم المساعد", "Please enter specialist name"));
      return;
    }
    if (!isValidBotModelIdentifier(modelId)) {
      toast.error(
        tx(
          "معرّف النموذج يجب أن يحتوي على حروف إنجليزية وأرقام وشرطات فقط بدون مسافات",
          "Model identifier may only contain letters, digits, dots, slashes, colons, dashes, or underscores",
        ),
      );
      return;
    }

    const created: BotAgentProfile = {
      id: `custom-${Date.now()}`,
      nameAr,
      nameEn: newNameEn.trim() || nameAr,
      roleAr: newRoleAr.trim() || tx("مساعد مخصص", "Custom Specialist"),
      roleEn: newRoleAr.trim() || "Custom Specialist",
      descriptionAr:
        newPrompt.trim().slice(0, 110) ||
        tx(
          "مساعد مخصص يعمل عبر محرك البوت المتصل",
          "Custom assistant connected to the AI bot engine",
        ),
      descriptionEn:
        newPrompt.trim().slice(0, 110) || "Custom assistant connected to the AI bot engine",
      modelIdentifier: modelId,
      providerPreference: newProviderPref,
      systemPrompt:
        newPrompt.trim() ||
        `You are ${nameAr}, an AI specialist for ALAZAB ART. Respond clearly in the user's language.`,
      starterPromptsAr: [
        tx("كيف يمكنك مساعدتي في مشروعي الحالي؟", "How can you help with my current project?"),
      ],
      starterPromptsEn: ["How can you help with my current project?"],
      color: newColor,
      isBuiltIn: false,
    };

    const nextAgents = [...agents, created];
    setAgents(nextAgents);
    saveStoredBotAgents(nextAgents);
    setSelectedAgentId(created.id);
    setMultiAgentMode(false);
    setAddAgentOpen(false);
    setNewNameAr("");
    setNewNameEn("");
    setNewRoleAr("");
    setNewModelId(DEFAULT_GEMINI_BOT_MODEL);
    setNewPrompt("");
    toast.success(tx("تمت إضافة المساعد بنجاح", "Specialist added"));
  }, [
    agents,
    newColor,
    newModelId,
    newNameAr,
    newNameEn,
    newPrompt,
    newProviderPref,
    newRoleAr,
    tx,
  ]);

  const handleDeleteAgent = useCallback(
    (agentId: string) => {
      const next = agents.filter((a) => a.id !== agentId);
      if (next.length === 0) return;
      setAgents(next);
      saveStoredBotAgents(next);
      if (selectedAgentId === agentId) {
        setSelectedAgentId(next[0]!.id);
      }
      toast.success(tx("تم حذف المساعد المخصص", "Custom specialist removed"));
    },
    [agents, selectedAgentId, tx],
  );

  const handleClearThread = useCallback(() => {
    updateThreads((prev) => {
      const copy = { ...prev };
      delete copy[activeThreadKey];
      return copy;
    });
    toast.success(tx("تم مسح المحادثة الحالية", "Conversation cleared"));
  }, [activeThreadKey, tx, updateThreads]);

  const handleCopyMessage = useCallback(
    async (msg: BotChatMessage) => {
      try {
        await navigator.clipboard.writeText(msg.content);
        setCopiedId(msg.id);
        setTimeout(() => setCopiedId(null), 1800);
      } catch {
        toast.error(tx("تعذر النسخ", "Copy failed"));
      }
    },
    [tx],
  );

  const botSnippet = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://alazab.art";
    return buildSimpleBotSnippet(botConfig, origin);
  }, [botConfig]);

  const handleCopySnippet = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(botSnippet);
      setCopiedSnippet(true);
      toast.success(tx("تم نسخ كود زر البوت البسيط", "Simple bot button snippet copied"));
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      toast.error(tx("تعذر النسخ", "Copy failed"));
    }
  }, [botSnippet, tx]);

  const runtimeLabel = useMemo(() => {
    if (!runtimeStatus) return tx("جارٍ التحقق من الخادم...", "Checking server...");
    if (runtimeStatus.activeProvider === "gemini") {
      return runtimeStatus.externalProviderConfigured
        ? tx("متصل بـ Gemini + مزوّد خارجي احتياطي", "Gemini Active + External Fallback")
        : tx("متصل بمحرك Gemini على الخادم", "Active via Gemini Server");
    }
    if (runtimeStatus.activeProvider === "external_api") {
      return tx(
        `متصل بمزوّد البوت الخارجي (${runtimeStatus.externalProviderFormat === "webhook" ? "Webhook" : "OpenAI API"})`,
        `External Bot Provider (${runtimeStatus.externalProviderFormat === "webhook" ? "Webhook" : "OpenAI API"})`,
      );
    }
    return tx("بانتظار إعداد GEMINI_API_KEY أو BOT_PROVIDER_URL", "Awaiting server bot provider");
  }, [runtimeStatus, tx]);

  const starterPrompts =
    lang === "ar" ? activeAgent.starterPromptsAr : activeAgent.starterPromptsEn;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px] lg:h-[calc(100vh-14.5rem)] lg:max-h-[800px]">
        {/* Start Pane: Specialists Roster */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-border flex flex-col min-h-0 bg-card">
          <div className="px-4 py-3 border-b border-border bg-secondary/20 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-foreground truncate">
                  {tx("مساعدو العزب الذكيون", "ALAZAB AI Specialists")}
                </h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  ({agents.length})
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span
                  className={`inline-block size-1.5 rounded-full ${
                    runtimeStatus?.activeProvider && runtimeStatus.activeProvider !== "none"
                      ? "bg-[#00A884]"
                      : "bg-amber-500"
                  }`}
                />
                <span className="truncate">{runtimeLabel}</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddAgentOpen((v) => !v)}
              className="h-8 text-xs whitespace-nowrap shrink-0"
            >
              <Plus className="size-3.5" />
              {tx("مساعد جديد", "Add Bot")}
            </Button>
          </div>

          <div className="p-3 border-b border-border space-y-2.5">
            <div className="relative">
              <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                value={agentSearch}
                onChange={(e) => setAgentSearch(e.target.value)}
                placeholder={tx("ابحث باسم المساعد أو النموذج...", "Search specialist or model...")}
                className="w-full h-9 rounded-lg border border-input bg-background ps-9 pe-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary/50 p-1">
              <button
                type="button"
                onClick={() => setMultiAgentMode(false)}
                className={`h-7 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                  !multiAgentMode
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tx("مساعد واحد", "Single Bot")}
              </button>
              <button
                type="button"
                onClick={() => setMultiAgentMode(true)}
                className={`h-7 rounded-md text-[11px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-1 transition-colors ${
                  multiAgentMode
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Layers className="size-3" />
                {tx("تشاور جماعي", "Multi-Bot")}
              </button>
            </div>
          </div>

          {addAgentOpen && (
            <div className="p-3.5 border-b border-border bg-secondary/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">
                  {tx("إضافة مساعد ذكي مخصص", "Register Custom AI Bot")}
                </span>
                <button
                  type="button"
                  onClick={() => setAddAgentOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label={tx("إغلاق", "Close")}
                >
                  <X className="size-4" />
                </button>
              </div>
              <input
                value={newNameAr}
                onChange={(e) => setNewNameAr(e.target.value)}
                placeholder={tx("اسم المساعد (بالعربية)*", "Bot Name (Arabic)*")}
                className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder={tx("الاسم بالإنجليزية", "English Name")}
                  className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                />
                <input
                  value={newRoleAr}
                  onChange={(e) => setNewRoleAr(e.target.value)}
                  placeholder={tx("التخصص", "Specialty")}
                  className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                />
              </div>
              <input
                value={newModelId}
                onChange={(e) => setNewModelId(e.target.value)}
                placeholder="gemini-4-hydrogen or external model"
                dir="ltr"
                className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newProviderPref}
                  onChange={(e) => setNewProviderPref(e.target.value as BotProviderPreference)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="auto">{tx("تلقائي (Gemini أولًا)", "Auto (Gemini first)")}</option>
                  <option value="gemini">{tx("Gemini Server", "Gemini Server")}</option>
                  <option
                    value="external_api"
                    disabled={!runtimeStatus?.externalProviderConfigured}
                  >
                    {runtimeStatus?.externalProviderConfigured
                      ? tx("مزوّد خارجي / Webhook", "External Bot API")
                      : tx("مزوّد خارجي (غير مضاف بالخادم)", "External Bot API (Not configured)")}
                  </option>
                </select>
                <select
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value as BotAgentColor)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="navy">{tx("أزرق ALAZAB", "ALAZAB Navy")}</option>
                  <option value="gold">{tx("ذهبي", "Gold")}</option>
                  <option value="emerald">{tx("زمردي", "Emerald")}</option>
                  <option value="sky">{tx("سماوي", "Sky")}</option>
                  <option value="violet">{tx("نيلي", "Indigo")}</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                placeholder={tx("تعليمات المساعد (System Prompt)...", "Bot instructions...")}
                className="w-full rounded-md border border-input bg-background p-2 text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={handleAddAgent}
                className="w-full h-8 text-xs"
              >
                {tx("حفظ وإضافة المساعد", "Save Custom Bot")}
              </Button>
            </div>
          )}

          {/* Specialists List */}
          <div className="flex-1 overflow-y-auto divide-y divide-border/70">
            {filteredAgents.map((agent) => {
              const isSelected = multiAgentMode
                ? selectedMultiIds.includes(agent.id)
                : activeAgent.id === agent.id;
              const msgCount = (threads[agent.id] ?? []).length;

              return (
                <div
                  key={agent.id}
                  className={`flex items-start gap-3 px-3.5 py-3 transition-colors ${
                    isSelected ? "bg-primary/10" : "hover:bg-secondary/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      multiAgentMode ? toggleMultiAgent(agent.id) : setSelectedAgentId(agent.id)
                    }
                    className="flex-1 min-w-0 flex items-start gap-3 text-start"
                  >
                    <div
                      className={`size-9 rounded-lg shrink-0 grid place-items-center ${AGENT_COLOR_CLASSES[agent.color]}`}
                    >
                      <Bot className="size-4.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {lang === "ar" ? agent.nameAr : agent.nameEn}
                        </span>
                        {multiAgentMode ? (
                          <span
                            className={`size-4 rounded border grid place-items-center shrink-0 ${
                              isSelected
                                ? "bg-primary border-primary text-primary-foreground"
                                : "border-input bg-background"
                            }`}
                          >
                            {isSelected && <Check className="size-3" />}
                          </span>
                        ) : (
                          msgCount > 0 && (
                            <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                              {msgCount}
                            </span>
                          )
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {lang === "ar" ? agent.descriptionAr : agent.descriptionEn}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span>{lang === "ar" ? agent.roleAr : agent.roleEn}</span>
                        <span>·</span>
                        <span className="font-mono truncate" dir="ltr">
                          {agent.modelIdentifier}
                        </span>
                      </div>
                    </div>
                  </button>

                  {!agent.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => handleDeleteAgent(agent.id)}
                      aria-label={tx("حذف المساعد", "Delete bot")}
                      className="mt-1 p-1 text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Pane: Chat Canvas + Simple Bot Button Builder */}
        <section className="lg:col-span-8 flex flex-col min-h-0 bg-background">
          <header className="px-4 py-3 border-b border-border bg-card flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`size-10 rounded-lg shrink-0 grid place-items-center ${
                  multiAgentMode
                    ? "bg-[#030957] text-[#FFB900]"
                    : AGENT_COLOR_CLASSES[activeAgent.color]
                }`}
              >
                {multiAgentMode ? <Layers className="size-5" /> : <Bot className="size-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-foreground truncate">
                  {multiAgentMode
                    ? tx(
                        `محادثة جماعية (${selectedMultiIds.length} مساعدين محددين)`,
                        `Multi-Bot Room (${selectedMultiIds.length} selected)`,
                      )
                    : lang === "ar"
                      ? activeAgent.nameAr
                      : activeAgent.nameEn}
                </h3>
                <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5">
                  {multiAgentMode ? (
                    <span>
                      {agents
                        .filter((a) => selectedMultiIds.includes(a.id))
                        .map((a) => (lang === "ar" ? a.nameAr : a.nameEn))
                        .join(" · ")}
                    </span>
                  ) : (
                    <>
                      <span>{lang === "ar" ? activeAgent.roleAr : activeAgent.roleEn}</span>
                      <span>·</span>
                      <span className="font-mono" dir="ltr">
                        {activeAgent.modelIdentifier}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant={botBuilderOpen ? "default" : "outline"}
                size="sm"
                onClick={() => setBotBuilderOpen((v) => !v)}
                className="h-8 text-xs whitespace-nowrap"
              >
                <SlidersHorizontal className="size-3.5" />
                {tx("زر البوت العائم", "Floating Bot Button")}
              </Button>
              {activeMessages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearThread}
                  className="h-8 text-xs text-muted-foreground hover:text-destructive whitespace-nowrap"
                >
                  <Trash2 className="size-3.5" />
                  {tx("مسح", "Clear")}
                </Button>
              )}
            </div>
          </header>

          {botBuilderOpen && (
            <div className="border-b border-border bg-secondary/20 px-4 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-foreground">
                    {tx(
                      "إعداد زر البوت العائم (ElevenLabs AzabArt-Bot + احتياطي Gemini)",
                      "Floating Bot Button Studio (ElevenLabs AzabArt-Bot + Gemini Fallback)",
                    )}
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    {tx(
                      "اختر محرك الزر العائم في الموقع أو انسخ كود التضمين الخاص به.",
                      "Choose the live floating bot engine across the site or copy its HTML embed snippet.",
                    )}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={botConfig.enabled}
                    onChange={(e) => updateBotConfig({ enabled: e.target.checked })}
                    className="size-4 accent-primary"
                  />
                  {tx("تفعيل الزر العائم بالتطبيق", "Show Floating Button")}
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="sm:col-span-2 space-y-1">
                    <span className="text-[11px] text-muted-foreground">
                      {tx("محرك الزر العائم بالموقع", "Floating Widget Engine")}
                    </span>
                    <select
                      value={botConfig.widgetProvider}
                      onChange={(e) =>
                        updateBotConfig({
                          widgetProvider: e.target.value as FloatingWidgetProvider,
                        })
                      }
                      className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="elevenlabs">
                        {tx(
                          "ElevenLabs AzabArt-Bot (صوت + نص + واتساب/Cal.com)",
                          "ElevenLabs AzabArt-Bot (Voice + Text + WhatsApp/Cal.com)",
                        )}
                      </option>
                      <option value="gemini">
                        {tx(
                          "Gemini Server (GEMINI_API_KEY — دردشة نصية مباشرة)",
                          "Gemini Server (GEMINI_API_KEY — Direct Text Chat)",
                        )}
                      </option>
                    </select>
                  </label>

                  {botConfig.widgetProvider === "elevenlabs" ? (
                    <div className="sm:col-span-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          {tx("معرّف وكيل ElevenLabs (Agent ID)", "ElevenLabs Agent ID")}
                        </span>
                        {botConfig.elevenLabsAgentId !== ELEVENLABS_AZABART_AGENT_ID && (
                          <button
                            type="button"
                            onClick={() =>
                              updateBotConfig({ elevenLabsAgentId: ELEVENLABS_AZABART_AGENT_ID })
                            }
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            {tx("استعادة AzabArt-Bot", "Reset AzabArt-Bot")}
                          </button>
                        )}
                      </div>
                      <input
                        value={botConfig.elevenLabsAgentId}
                        onChange={(e) => updateBotConfig({ elevenLabsAgentId: e.target.value })}
                        placeholder={ELEVENLABS_AZABART_AGENT_ID}
                        dir="ltr"
                        className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-mono"
                      />
                      {!isValidElevenLabsAgentId(botConfig.elevenLabsAgentId) ? (
                        <p className="text-[11px] text-destructive">
                          {tx(
                            "المعرّف غير صالح؛ سيتم التحويل تلقائيًا إلى مساعد Gemini حتى تصحيحه.",
                            "Invalid agent ID; widget will fall back to Gemini until corrected.",
                          )}
                        </p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          {tx(
                            "يعمل الزر مباشرة بإعدادات AzabArt-Bot العربية (صوت + نص + أدوات الحجز وواتساب) مع تحويل تلقائي إلى Gemini عند عدم الاتصال.",
                            "Runs AzabArt-Bot with Arabic UI, voice, chat, WhatsApp & Cal.com tools, and falls back to Gemini if offline.",
                          )}
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <label className="space-y-1">
                        <span className="text-[11px] text-muted-foreground">
                          {tx("نص الزر (عربي)", "Button Label (AR)")}
                        </span>
                        <input
                          value={botConfig.labelAr}
                          onChange={(e) => updateBotConfig({ labelAr: e.target.value })}
                          className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-muted-foreground">
                          {tx("نص الزر (إنجليزي)", "Button Label (EN)")}
                        </span>
                        <input
                          value={botConfig.labelEn}
                          onChange={(e) => updateBotConfig({ labelEn: e.target.value })}
                          className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-muted-foreground">
                          {tx("المساعد الافتراضي", "Default Specialist")}
                        </span>
                        <select
                          value={botConfig.defaultAgentId}
                          onChange={(e) => updateBotConfig({ defaultAgentId: e.target.value })}
                          className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {lang === "ar" ? a.nameAr : a.nameEn}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="text-[11px] text-muted-foreground">
                            {tx("اللون", "Accent")}
                          </span>
                          <select
                            value={botConfig.accent}
                            onChange={(e) =>
                              updateBotConfig({ accent: e.target.value as BotButtonAccent })
                            }
                            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                          >
                            <option value="navy">{tx("أزرق ALAZAB", "Navy")}</option>
                            <option value="gold">{tx("ذهبي", "Gold")}</option>
                            <option value="emerald">{tx("أخضر", "Emerald")}</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-muted-foreground">
                            {tx("الزاوية", "Corner")}
                          </span>
                          <select
                            value={botConfig.position}
                            onChange={(e) =>
                              updateBotConfig({ position: e.target.value as "end" | "start" })
                            }
                            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                          >
                            <option value="end">{tx("الزاوية السفلية", "Bottom End")}</option>
                            <option value="start">{tx("الزاوية المقابلة", "Bottom Start")}</option>
                          </select>
                        </label>
                      </div>
                      <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer pt-0.5">
                        <input
                          type="checkbox"
                          checked={botConfig.compact}
                          onChange={(e) => updateBotConfig({ compact: e.target.checked })}
                          className="size-3.5 accent-primary"
                        />
                        {tx("وضع أيقونة دائرية مختصرة بدون نص", "Compact icon-only button")}
                      </label>
                    </>
                  )}
                </div>

                <div className="md:col-span-5 rounded-lg border border-border bg-card p-3 space-y-3">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    {tx("معاينة فورية لزر البوت", "Live Bot Button Preview")}
                  </div>
                  <div className="h-20 rounded-md border border-dashed border-border bg-secondary/20 flex items-center justify-center px-3">
                    {botConfig.widgetProvider === "elevenlabs" ? (
                      <div className="flex items-center gap-2.5 rounded-full bg-[#030957] text-white px-4 h-11 shadow-md border border-[#FFB900]/40 max-w-full">
                        <span className="size-6 rounded-full bg-[#FFB900] text-slate-950 grid place-items-center shrink-0">
                          <Bot className="size-3.5" />
                        </span>
                        <div className="min-w-0 text-start">
                          <div className="text-[11px] font-bold truncate">AzabArt-Bot</div>
                          <div className="text-[10px] text-white/75 font-mono truncate" dir="ltr">
                            {isValidElevenLabsAgentId(botConfig.elevenLabsAgentId)
                              ? botConfig.elevenLabsAgentId.trim()
                              : ELEVENLABS_AZABART_AGENT_ID}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          toast.info(
                            tx(
                              "الزر العائم يعمل مباشرة في زاوية الشاشة لفتح المحادثة!",
                              "The live floating button is active in the corner of the screen!",
                            ),
                          )
                        }
                        className={`inline-flex items-center justify-center gap-2 rounded-full shadow-md transition-transform hover:scale-[1.02] ${
                          botConfig.compact ? "size-12" : "h-11 px-4 text-xs font-semibold"
                        } ${BOT_ACCENT_CLASSES[botConfig.accent]}`}
                      >
                        <Bot className="size-5 shrink-0" />
                        {!botConfig.compact && (
                          <span className="whitespace-nowrap">
                            {lang === "ar" ? botConfig.labelAr : botConfig.labelEn}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopySnippet()}
                    className="w-full h-8 text-xs whitespace-nowrap"
                  >
                    {copiedSnippet ? (
                      <>
                        <Check className="size-3.5 text-[#00A884]" />
                        {tx("تم نسخ كود التضمين", "Snippet Copied")}
                      </>
                    ) : (
                      <>
                        <Code2 className="size-3.5" />
                        {botConfig.widgetProvider === "elevenlabs"
                          ? tx("نسخ كود AzabArt-Bot HTML", "Copy AzabArt-Bot Embed")
                          : tx("نسخ كود زر البوت البسيط", "Copy Simple Bot HTML")}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Message Stream */}
          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
            {activeMessages.length === 0 ? (
              <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
                <div className="size-14 rounded-2xl bg-primary/10 text-primary grid place-items-center">
                  <Sparkles className="size-7" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-base font-bold text-foreground">
                    {multiAgentMode
                      ? tx("اطرح سؤالك على عدة مساعدين معًا", "Ask multiple AI specialists at once")
                      : tx(
                          `ابدأ المحادثة مع ${activeAgent.nameAr}`,
                          `Start chatting with ${activeAgent.nameEn}`,
                        )}
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {multiAgentMode
                      ? tx(
                          "سيتم إرسال رسالتك إلى جميع المساعدين المحددين بالتوازي لعرض آراء وتخصصات متعددة في نفس المحادثة.",
                          "Your prompt is sent in parallel to every selected specialist so you can compare answers.",
                        )
                      : lang === "ar"
                        ? activeAgent.descriptionAr
                        : activeAgent.descriptionEn}
                  </p>
                </div>

                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSendPrompt(prompt)}
                      className="text-start rounded-lg border border-border bg-card hover:border-primary/60 hover:bg-secondary/40 p-3 text-xs text-foreground leading-relaxed transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isUser = msg.role === "user";
                const providerBadge =
                  msg.provider === "gemini"
                    ? "Gemini"
                    : msg.provider === "external_api"
                      ? "External Bot"
                      : null;

                return (
                  <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] sm:max-w-[76%] rounded-xl px-4 py-3 text-sm border ${
                        isUser
                          ? "bg-[#030957] text-white border-[#030957]"
                          : msg.error
                            ? "bg-destructive/10 text-destructive border-destructive/30"
                            : "bg-card text-foreground border-border"
                      }`}
                    >
                      {!isUser && msg.agentName && (
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
                          <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                            <Bot className="size-3.5 text-primary" />
                            {msg.agentName}
                          </span>
                          {providerBadge && (
                            <span className="font-mono text-[10px]">{providerBadge}</span>
                          )}
                        </div>
                      )}

                      <p className="whitespace-pre-wrap break-words leading-relaxed text-[13.5px]">
                        {msg.content}
                      </p>

                      <div
                        className={`mt-2 flex items-center justify-between gap-3 text-[10px] tabular-nums ${
                          isUser ? "text-white/70" : "text-muted-foreground"
                        }`}
                      >
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString(
                            lang === "ar" ? "ar-EG" : "en-US",
                            { hour: "2-digit", minute: "2-digit" },
                          )}
                        </span>
                        {!isUser && !msg.error && (
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg)}
                            className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="size-3 text-[#00A884]" />
                                {tx("تم النسخ", "Copied")}
                              </>
                            ) : (
                              <>
                                <Copy className="size-3" />
                                {tx("نسخ", "Copy")}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground inline-flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  {multiAgentMode
                    ? tx("جارٍ استشارة المساعدين المحددين...", "Consulting selected bots...")
                    : tx(
                        `جارٍ تلقي الرد من ${activeAgent.nameAr}...`,
                        `Waiting for ${activeAgent.nameEn}...`,
                      )}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <footer className="p-3 border-t border-border bg-card">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendPrompt();
                  }
                }}
                placeholder={
                  multiAgentMode
                    ? tx(
                        `اكتب رسالتك لإرسالها إلى ${selectedMultiIds.length} مساعدين...`,
                        `Message ${selectedMultiIds.length} specialists at once...`,
                      )
                    : tx(
                        `اكتب رسالتك إلى ${activeAgent.nameAr} (Enter للإرسال)...`,
                        `Message ${activeAgent.nameEn} (Enter to send)...`,
                      )
                }
                className="flex-1 min-h-10 max-h-32 resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <Button
                type="button"
                disabled={sending || !promptInput.trim()}
                onClick={() => void handleSendPrompt()}
                className="h-10 px-4 shrink-0"
              >
                <Send className="size-4" />
                <span>{tx("إرسال", "Send")}</span>
              </Button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}

export default BotChatStudio;
