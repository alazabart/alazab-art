import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bot,
  Check,
  Code2,
  Copy,
  Layers,
  Loader2,
  MessageSquare,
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
  DEFAULT_BOT_BUTTON_CONFIG,
  DEFAULT_FOUNDRY_AGENTS,
  buildSimpleBotSnippet,
  isValidFoundryIdentifier,
  loadStoredBotButtonConfig,
  loadStoredFoundryAgents,
  loadStoredThreads,
  saveStoredBotButtonConfig,
  saveStoredFoundryAgents,
  saveStoredThreads,
  type BotButtonAccent,
  type FoundryAgentColor,
  type FoundryAgentMode,
  type FoundryAgentProfile,
  type FoundryChatMessage,
  type SimpleBotButtonConfig,
} from "@/lib/foundry/agents";
import { getFoundryRuntimeStatus, sendFoundryAgentMessage } from "@/lib/foundry/chat.functions";
import { Button } from "@/components/ui/button";

export interface FoundryChatStudioProps {
  initialAgentId?: string | undefined;
}

const AGENT_COLOR_CLASSES: Record<FoundryAgentColor, string> = {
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

export function FoundryChatStudio({ initialAgentId }: FoundryChatStudioProps) {
  const tx = useTx();
  const { lang } = useLang();

  // Loaded in useEffect after mount so SSR and initial hydration match cleanly
  const [agents, setAgents] = useState<FoundryAgentProfile[]>(DEFAULT_FOUNDRY_AGENTS);
  const [threads, setThreads] = useState<Record<string, FoundryChatMessage[]>>({});
  const [foundryThreadIds, setFoundryThreadIds] = useState<Record<string, string>>({});
  const [botConfig, setBotConfig] = useState<SimpleBotButtonConfig>(DEFAULT_BOT_BUTTON_CONFIG);

  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    initialAgentId || DEFAULT_FOUNDRY_AGENTS[0]!.id,
  );
  const [multiAgentMode, setMultiAgentMode] = useState(false);
  const [selectedMultiIds, setSelectedMultiIds] = useState<string[]>([
    DEFAULT_FOUNDRY_AGENTS[0]!.id,
    DEFAULT_FOUNDRY_AGENTS[1]!.id,
  ]);
  const [agentSearch, setAgentSearch] = useState("");
  const [promptInput, setPromptInput] = useState("");
  const [sending, setSending] = useState(false);

  // Panels inside the studio
  const [botBuilderOpen, setBotBuilderOpen] = useState(false);
  const [addAgentOpen, setAddAgentOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Add Foundry Agent form state
  const [newNameAr, setNewNameAr] = useState("");
  const [newNameEn, setNewNameEn] = useState("");
  const [newRoleAr, setNewRoleAr] = useState("");
  const [newFoundryId, setNewFoundryId] = useState("");
  const [newMode, setNewMode] = useState<FoundryAgentMode>("foundry_inference");
  const [newPrompt, setNewPrompt] = useState("");
  const [newColor, setNewColor] = useState<FoundryAgentColor>("navy");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const storedAgents = loadStoredFoundryAgents();
    setAgents(storedAgents);
    setThreads(loadStoredThreads());
    setBotConfig(loadStoredBotButtonConfig());
    if (initialAgentId && storedAgents.some((a) => a.id === initialAgentId)) {
      setSelectedAgentId(initialAgentId);
    }
  }, [initialAgentId]);

  const { data: runtimeStatus } = useQuery({
    queryKey: ["foundry", "runtime-status"],
    queryFn: () => getFoundryRuntimeStatus(),
  });

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? DEFAULT_FOUNDRY_AGENTS[0]!,
    [agents, selectedAgentId],
  );

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter((a) =>
      `${a.nameAr} ${a.nameEn} ${a.roleAr} ${a.roleEn} ${a.foundryIdentifier}`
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
    (
      updater: (prev: Record<string, FoundryChatMessage[]>) => Record<string, FoundryChatMessage[]>,
    ) => {
      setThreads((prev) => {
        const next = updater(prev);
        saveStoredThreads(next);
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

      const userMsg: FoundryChatMessage = {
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
            const existingThreadId = foundryThreadIds[agent.id];
            const res = await sendFoundryAgentMessage({
              data: {
                agentName: agentDisplayName,
                foundryIdentifier: agent.foundryIdentifier,
                mode: agent.mode,
                systemPrompt: agent.systemPrompt,
                messages: turnHistory,
                ...(existingThreadId && !multiAgentMode ? { threadId: existingThreadId } : {}),
                lang,
              },
            });

            if (res.ok && res.threadId && !multiAgentMode) {
              setFoundryThreadIds((prev) => ({ ...prev, [agent.id]: res.threadId! }));
            }

            const msg: FoundryChatMessage = res.ok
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
            : tx("تعذر إرسال الرسالة إلى وكيل فوندري", "Failed to reach Foundry agent"),
        );
      } finally {
        setSending(false);
      }
    },
    [
      activeAgent,
      activeThreadKey,
      agents,
      foundryThreadIds,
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
    const foundryId = newFoundryId.trim();
    if (!nameAr || !foundryId) {
      toast.error(
        tx(
          "يرجى إدخال اسم الوكيل ومعرّف فوندري (Agent ID أو Deployment)",
          "Please enter agent name and Foundry identifier",
        ),
      );
      return;
    }
    if (!isValidFoundryIdentifier(foundryId)) {
      toast.error(
        tx(
          "معرّف فوندري يجب أن يحتوي على حروف إنجليزية وأرقام وشرطات فقط بدون مسافات",
          "Foundry identifier may only contain letters, digits, dots, colons, dashes, or underscores",
        ),
      );
      return;
    }

    const created: FoundryAgentProfile = {
      id: `custom-${Date.now()}`,
      nameAr,
      nameEn: newNameEn.trim() || nameAr,
      roleAr: newRoleAr.trim() || tx("وكيل فوندري مخصص", "Custom Foundry Agent"),
      roleEn: newRoleAr.trim() || "Custom Foundry Agent",
      descriptionAr:
        newPrompt.trim().slice(0, 110) ||
        tx("وكيل مخصص متصل بمنصة Azure AI Foundry", "Custom agent connected to Azure AI Foundry"),
      descriptionEn: newPrompt.trim().slice(0, 110) || "Custom agent connected to Azure AI Foundry",
      foundryIdentifier: foundryId,
      mode: newMode,
      systemPrompt:
        newPrompt.trim() ||
        `You are ${nameAr}, an AI agent deployed on Azure AI Foundry for ALAZAB ART. Respond clearly in the user's language.`,
      starterPromptsAr: [
        tx("كيف يمكنك مساعدتي في مشروعي الحالي؟", "How can you help with my current project?"),
      ],
      starterPromptsEn: ["How can you help with my current project?"],
      color: newColor,
      isBuiltIn: false,
    };

    const nextAgents = [...agents, created];
    setAgents(nextAgents);
    saveStoredFoundryAgents(nextAgents);
    setSelectedAgentId(created.id);
    setMultiAgentMode(false);
    setAddAgentOpen(false);
    setNewNameAr("");
    setNewNameEn("");
    setNewRoleAr("");
    setNewFoundryId("");
    setNewPrompt("");
    toast.success(tx("تمت إضافة وكيل فوندري بنجاح", "Foundry agent added"));
  }, [agents, newColor, newFoundryId, newMode, newNameAr, newNameEn, newPrompt, newRoleAr, tx]);

  const handleDeleteAgent = useCallback(
    (agentId: string) => {
      const next = agents.filter((a) => a.id !== agentId);
      if (next.length === 0) return;
      setAgents(next);
      saveStoredFoundryAgents(next);
      if (selectedAgentId === agentId) {
        setSelectedAgentId(next[0]!.id);
      }
      toast.success(tx("تم حذف الوكيل المخصص", "Custom agent removed"));
    },
    [agents, selectedAgentId, tx],
  );

  const handleClearThread = useCallback(() => {
    updateThreads((prev) => {
      const copy = { ...prev };
      delete copy[activeThreadKey];
      return copy;
    });
    if (!multiAgentMode) {
      setFoundryThreadIds((prev) => {
        const copy = { ...prev };
        delete copy[activeAgent.id];
        return copy;
      });
    }
    toast.success(tx("تم مسح المحادثة الحالية", "Conversation cleared"));
  }, [activeAgent.id, activeThreadKey, multiAgentMode, tx, updateThreads]);

  const handleCopyMessage = useCallback(
    async (msg: FoundryChatMessage) => {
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
    if (runtimeStatus.activeProvider === "azure_foundry") {
      return tx("متصل مباشرة بـ Azure AI Foundry", "Connected to Azure AI Foundry");
    }
    if (runtimeStatus.activeProvider === "gemini") {
      return tx("وضع التشغيل النشط عبر Gemini Server", "Active via Gemini Server Runtime");
    }
    if (runtimeStatus.activeProvider === "lovable_gateway") {
      return tx("وضع التشغيل النشط عبر بوابة الذكاء", "Active via AI Gateway");
    }
    return tx("بانتظار إعداد مفاتيح فوندري بالخادم", "Awaiting server Foundry keys");
  }, [runtimeStatus, tx]);

  const starterPrompts =
    lang === "ar" ? activeAgent.starterPromptsAr : activeAgent.starterPromptsEn;

  return (
    <div className="space-y-4">
      {/* Main Split-Pane Multi-Agent Workspace */}
      <div className="rounded-xl border border-border bg-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px] lg:h-[calc(100vh-14.5rem)] lg:max-h-[800px]">
        {/* Start Pane: Foundry Agents Roster */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-border flex flex-col min-h-0 bg-card">
          <div className="px-4 py-3 border-b border-border bg-secondary/20 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-foreground truncate">
                  {tx("وكلاء منصة فوندري", "Foundry AI Agents")}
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
              {tx("وكيل جديد", "Add Agent")}
            </Button>
          </div>

          {/* Search & Mode Switcher */}
          <div className="p-3 border-b border-border space-y-2.5">
            <div className="relative">
              <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                value={agentSearch}
                onChange={(e) => setAgentSearch(e.target.value)}
                placeholder={tx(
                  "ابحث باسم الوكيل أو معرّف فوندري...",
                  "Search agent name or Foundry ID...",
                )}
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
                {tx("وكيل واحد", "Single Agent")}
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
                {tx("تعدد الوكلاء", "Multi-Agent")}
              </button>
            </div>
          </div>

          {/* Add Custom Foundry Agent Inline Form */}
          {addAgentOpen && (
            <div className="p-3.5 border-b border-border bg-secondary/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">
                  {tx("ربط وكيل جديد من منصة فوندري", "Register Foundry Agent")}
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
                placeholder={tx("اسم الوكيل (بالعربية)*", "Agent Name (Arabic)*")}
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
                value={newFoundryId}
                onChange={(e) => setNewFoundryId(e.target.value)}
                placeholder="asst_xxx or deployment-name*"
                dir="ltr"
                className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newMode}
                  onChange={(e) => setNewMode(e.target.value as FoundryAgentMode)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="foundry_inference">
                    {tx("نشر نموذج / Inference", "Model Deployment")}
                  </option>
                  <option value="foundry_assistant">
                    {tx("وكيل Foundry (asst_)", "Foundry Assistant")}
                  </option>
                </select>
                <select
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value as FoundryAgentColor)}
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
                placeholder={tx(
                  "تعليمات الوكيل ودوره (System Prompt)...",
                  "Agent instructions (System Prompt)...",
                )}
                className="w-full rounded-md border border-input bg-background p-2 text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={handleAddAgent}
                className="w-full h-8 text-xs"
              >
                {tx("حفظ وإضافة الوكيل", "Save Foundry Agent")}
              </Button>
            </div>
          )}

          {/* Agents List */}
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
                          {agent.foundryIdentifier}
                        </span>
                      </div>
                    </div>
                  </button>

                  {!agent.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => handleDeleteAgent(agent.id)}
                      aria-label={tx("حذف الوكيل", "Delete agent")}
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

        {/* Main Pane: Chat Canvas + Simple Bot Button Studio */}
        <section className="lg:col-span-8 flex flex-col min-h-0 bg-background">
          {/* Chat Header */}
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
                        `محادثة متعددة الوكلاء (${selectedMultiIds.length} وكلاء محددون)`,
                        `Multi-Agent Room (${selectedMultiIds.length} selected)`,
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
                        {activeAgent.foundryIdentifier}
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
                {tx("زر البوت البسيط", "Simple Bot Button")}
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

          {/* Simple Bot Button Builder Drawer (created directly from the chat interface) */}
          {botBuilderOpen && (
            <div className="border-b border-border bg-secondary/20 px-4 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-foreground">
                    {tx(
                      "إعداد زر البوت البسيط (متصل بوكلاء فوندري)",
                      "Simple Bot Button Builder (Foundry Connected)",
                    )}
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    {tx(
                      "خصّص الزر العائم البسيط ليعمل فورًا في جميع صفحات المنصة أو انسخ كوده لتضمينه.",
                      "Customize the live floating bot button across the app or copy its simple launcher snippet.",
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
                {/* Controls */}
                <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                      {tx("الوكيل الافتراضي", "Default Foundry Agent")}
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
                </div>

                {/* Live Simple Bot Button Preview + Snippet Copy */}
                <div className="md:col-span-5 rounded-lg border border-border bg-card p-3 space-y-3">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    {tx("معاينة فورية لزر البوت البسيط", "Live Simple Bot Button Preview")}
                  </div>
                  <div className="h-20 rounded-md border border-dashed border-border bg-secondary/20 flex items-center justify-center px-3">
                    <button
                      type="button"
                      onClick={() =>
                        toast.info(
                          tx(
                            "الزر العائم يعمل مباشرة في زاوية الشاشة لفتح دردشة وكلاء فوندري!",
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
                        {tx("تم نسخ كود زر البوت", "Snippet Copied")}
                      </>
                    ) : (
                      <>
                        <Code2 className="size-3.5" />
                        {tx("نسخ كود زر البوت البسيط", "Copy Simple Bot HTML")}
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
                      ? tx(
                          "اطرح سؤالك على عدة وكلاء فوندري معًا",
                          "Ask multiple Foundry agents at once",
                        )
                      : tx(
                          `ابدأ المحادثة مع ${activeAgent.nameAr}`,
                          `Start chatting with ${activeAgent.nameEn}`,
                        )}
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {multiAgentMode
                      ? tx(
                          "سيتم إرسال رسالتك إلى جميع الوكلاء المحددين بالتوازي لعرض آراء وتخصصات متعددة في نفس المحادثة.",
                          "Your prompt is sent in parallel to every selected Foundry agent so you can compare specialist answers.",
                        )
                      : lang === "ar"
                        ? activeAgent.descriptionAr
                        : activeAgent.descriptionEn}
                  </p>
                </div>

                {/* Starter Prompts */}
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
                  msg.provider === "azure_foundry"
                    ? "Azure Foundry"
                    : msg.provider === "gemini"
                      ? "Gemini"
                      : msg.provider === "lovable_gateway"
                        ? "AI Gateway"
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
                    ? tx(
                        "جارٍ استشارة وكلاء فوندري المحددين...",
                        "Consulting selected Foundry agents...",
                      )
                    : tx(
                        `جارٍ تلقي الرد من ${activeAgent.nameAr}...`,
                        `Waiting for ${activeAgent.nameEn}...`,
                      )}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Prompt Composer */}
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
                        `اكتب رسالتك لإرسالها إلى ${selectedMultiIds.length} وكلاء فوندري...`,
                        `Message ${selectedMultiIds.length} Foundry agents at once...`,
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
                className="h-10 px-4 whitespace-nowrap shrink-0 bg-[#030957] hover:bg-[#050E7A] text-white"
              >
                {sending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                <span>{tx("إرسال", "Send")}</span>
              </Button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}

export default FoundryChatStudio;
