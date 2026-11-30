import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  LayoutTemplate,
  MessageSquare,
  Paperclip,
  Phone,
  RefreshCw,
  Search,
  Send,
  StickyNote,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLang, useTx } from "@/lib/i18n";
import {
  extractTemplateParts,
  extractTemplateVariables,
  filterConversations,
  formatThreadTime,
  getContactInitials,
  getUnfilledVariables,
  groupMessagesByDay,
  renderTemplateMessage,
  sortAndDedupeMessages,
  type WAConversationThread,
  type WAInboxFilter,
  type WAMessageItem,
  type WATemplateRow,
} from "@/lib/whatsapp/templates";
import { Button } from "@/components/ui/button";

export interface WAInboxProps {
  /** Optional conversation ID to open initially */
  initialConversationId?: string;
  /** Optional callback to navigate to template creation/management */
  onManageTemplates?: () => void;
  /** Optional wrapper class name */
  className?: string;
}

type RealtimeStatus = "connecting" | "connected" | "error";

export function WAInbox({ initialConversationId, onManageTemplates, className }: WAInboxProps) {
  const tx = useTx();
  const { lang } = useLang();
  const qc = useQueryClient();

  const [filter, setFilter] = useState<WAInboxFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedConvId, setSelectedConvId] = useState<string | null>(
    initialConversationId ?? null,
  );
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);

  // Contact notes panel
  const [notesOpen, setNotesOpen] = useState(false);
  const [contactNotes, setContactNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  // Ready-made template reply picker state
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [templateSearch, setTemplateSearch] = useState("");
  const [templateStatusFilter, setTemplateStatusFilter] = useState<"all" | "APPROVED">("all");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [templateVars, setTemplateVars] = useState<Record<string, string>>({});

  // Live Realtime channel status (reflects actual Supabase Realtime subscription)
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("connecting");

  // Optimistic messages reconciled with DB rows
  const [optimisticMessages, setOptimisticMessages] = useState<WAMessageItem[]>([]);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement | null>(null);

  // 1. Fetch conversation threads joined with contacts & WhatsApp account
  const {
    data: conversations = [],
    isLoading: loadingConvs,
    isRefetching: refreshingConvs,
    refetch: refetchConvs,
  } = useQuery({
    queryKey: ["whatsapp", "conversations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select(
          "*, contact:contacts(id, phone, display_name, notes, whatsapp_id), account:whatsapp_accounts(id, display_name, display_phone)",
        )
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as WAConversationThread[];
    },
  });

  // 2. Fetch recent messages across threads to show latest snippet in the sidebar without N+1 queries
  const { data: recentMessages = [] } = useQuery({
    queryKey: ["whatsapp", "recent-snippets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, conversation_id, direction, content, media_type, status, created_at")
        .order("created_at", { ascending: false })
        .limit(400);
      if (error) throw new Error(error.message);
      return (data ?? []) as Pick<
        WAMessageItem,
        "id" | "conversation_id" | "direction" | "content" | "media_type" | "status" | "created_at"
      >[];
    },
  });

  // 3. Fetch full message history for the selected thread
  const { data: threadMessages = [], isLoading: loadingMessages } = useQuery({
    queryKey: ["whatsapp", "messages", selectedConvId],
    enabled: Boolean(selectedConvId),
    queryFn: async () => {
      if (!selectedConvId) return [];
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", selectedConvId)
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) throw new Error(error.message);
      return (data ?? []) as WAMessageItem[];
    },
  });

  // 4. Fetch ready-made WhatsApp message templates from DB
  const { data: templates = [], isLoading: loadingTemplates } = useQuery({
    queryKey: ["whatsapp", "templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_templates")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as WATemplateRow[];
    },
  });

  // 5. Subscribe to Supabase Realtime for live incoming/updated messages & conversations
  useEffect(() => {
    setRealtimeStatus("connecting");
    const channel = supabase
      .channel("wa-inbox-live-stream")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => {
        const record = (payload.new ?? payload.old) as Partial<WAMessageItem> | undefined;
        if (record?.conversation_id) {
          void qc.invalidateQueries({
            queryKey: ["whatsapp", "messages", record.conversation_id],
          });
        } else {
          void qc.invalidateQueries({ queryKey: ["whatsapp", "messages"] });
        }
        void qc.invalidateQueries({ queryKey: ["whatsapp", "recent-snippets"] });
        void qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, () => {
        void qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("error");
        } else {
          setRealtimeStatus("connecting");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  // Build map of latest message per conversation for sidebar preview
  const lastMessageMap = useMemo(() => {
    const map = new Map<
      string,
      Pick<
        WAMessageItem,
        "id" | "conversation_id" | "direction" | "content" | "media_type" | "status" | "created_at"
      >
    >();
    for (const msg of recentMessages) {
      if (!map.has(msg.conversation_id)) {
        map.set(msg.conversation_id, msg);
      }
    }
    return map;
  }, [recentMessages]);

  const lastSnippetTextMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [convId, msg] of lastMessageMap.entries()) {
      map.set(convId, msg.content ?? msg.media_type ?? "");
    }
    return map;
  }, [lastMessageMap]);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) ?? null,
    [conversations, selectedConvId],
  );

  // Merge DB messages with pending optimistic messages for the active thread
  const mergedMessages = useMemo(() => {
    const activeOptimistic = optimisticMessages.filter((m) => m.conversation_id === selectedConvId);
    return sortAndDedupeMessages([...threadMessages, ...activeOptimistic]);
  }, [threadMessages, optimisticMessages, selectedConvId]);

  const messageDayGroups = useMemo(
    () => groupMessagesByDay(mergedMessages, lang),
    [mergedMessages, lang],
  );

  const filteredConversations = useMemo(
    () => filterConversations(conversations, filter, search, lastSnippetTextMap),
    [conversations, filter, search, lastSnippetTextMap],
  );

  const unreadThreadsCount = useMemo(
    () => conversations.filter((c) => c.unread_count > 0).length,
    [conversations],
  );

  // Sync contact notes when active conversation changes
  useEffect(() => {
    setContactNotes(selectedConv?.contact?.notes ?? "");
    setNotesOpen(false);
  }, [selectedConv?.id, selectedConv?.contact?.notes]);

  // Scroll to bottom when thread or message count changes
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mergedMessages.length, selectedConvId]);

  // Filtered ready-made templates inside picker
  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (templateStatusFilter === "APPROVED" && t.status !== "APPROVED") return false;
      if (!q) return true;
      const parts = extractTemplateParts(t.components);
      const hay =
        `${t.name} ${t.category} ${t.language} ${parts.header} ${parts.body} ${parts.footer}`.toLowerCase();
      return hay.includes(q);
    });
  }, [templates, templateSearch, templateStatusFilter]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  const selectedTemplateParts = useMemo(
    () => (selectedTemplate ? extractTemplateParts(selectedTemplate.components) : null),
    [selectedTemplate],
  );

  const selectedTemplateVarKeys = useMemo(() => {
    if (!selectedTemplateParts) return [];
    return extractTemplateVariables(
      `${selectedTemplateParts.header}\n${selectedTemplateParts.body}\n${selectedTemplateParts.footer}`,
    );
  }, [selectedTemplateParts]);

  const renderedTemplatePreview = useMemo(() => {
    if (!selectedTemplateParts) return "";
    return renderTemplateMessage(selectedTemplateParts, templateVars);
  }, [selectedTemplateParts, templateVars]);

  const unfilledTemplateVars = useMemo(
    () => getUnfilledVariables(selectedTemplateVarKeys, templateVars),
    [selectedTemplateVarKeys, templateVars],
  );

  const handleChooseTemplate = useCallback(
    (tpl: WATemplateRow) => {
      setSelectedTemplateId(tpl.id);
      const parts = extractTemplateParts(tpl.components);
      const keys = extractTemplateVariables(`${parts.header}\n${parts.body}\n${parts.footer}`);
      const prefilled: Record<string, string> = {};
      const contactName = selectedConv?.contact?.display_name?.trim();
      for (const key of keys) {
        if (key === "1" && contactName) {
          prefilled[key] = contactName;
        } else {
          prefilled[key] = "";
        }
      }
      setTemplateVars(prefilled);
    },
    [selectedConv?.contact?.display_name],
  );

  const handleSelectConversation = useCallback(
    async (conv: WAConversationThread) => {
      setSelectedConvId(conv.id);
      setTemplatePickerOpen(false);
      setSelectedTemplateId(null);
      if (conv.unread_count > 0) {
        const { error } = await supabase
          .from("conversations")
          .update({ unread_count: 0 })
          .eq("id", conv.id);
        if (!error) {
          void qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
        }
      }
    },
    [qc],
  );

  const sendMessageContent = useCallback(
    async (rawContent: string, clearComposer: boolean) => {
      const text = rawContent.trim();
      if (!selectedConv || !text || sending) return;

      const tempId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimisticRow: WAMessageItem = {
        id: tempId,
        conversation_id: selectedConv.id,
        account_id: selectedConv.account_id,
        direction: "outbound",
        content: text,
        media_type: null,
        media_url: null,
        sent_by: null,
        status: "sending",
        wa_message_id: null,
        created_at: new Date().toISOString(),
      };

      setSending(true);
      setOptimisticMessages((prev) => [...prev, optimisticRow]);
      if (clearComposer) {
        setReplyText("");
      }

      try {
        const { data, error } = await supabase.functions.invoke("whatsapp-send", {
          body: {
            conversation_id: selectedConv.id,
            content: text,
            ...(selectedConv.account_id ? { account_id: selectedConv.account_id } : {}),
          },
        });

        if (error) throw new Error(error.message);
        if (data && typeof data === "object" && "error" in data && data.error) {
          throw new Error(String(data.error));
        }

        // Reconcile optimistic bubble with confirmed DB row
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["whatsapp", "messages", selectedConv.id] }),
          qc.invalidateQueries({ queryKey: ["whatsapp", "recent-snippets"] }),
          qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] }),
        ]);
      } catch (err) {
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
        if (clearComposer) {
          setReplyText(text);
        }
        toast.error(
          err instanceof Error
            ? err.message
            : tx(
                "تعذر إرسال رسالة واتساب — تحقق من إعدادات حساب WhatsApp Cloud API",
                "Failed to send WhatsApp message — check your WhatsApp Cloud API account settings",
              ),
        );
      } finally {
        setSending(false);
      }
    },
    [qc, selectedConv, sending, tx],
  );

  const handleInsertSelectedTemplate = useCallback(() => {
    if (!renderedTemplatePreview) return;
    setReplyText(renderedTemplatePreview);
    setTemplatePickerOpen(false);
    setSelectedTemplateId(null);
    requestAnimationFrame(() => {
      replyInputRef.current?.focus();
    });
  }, [renderedTemplatePreview]);

  const handleSendSelectedTemplate = useCallback(async () => {
    if (!renderedTemplatePreview) return;
    if (unfilledTemplateVars.length > 0) {
      toast.error(
        tx(
          `يرجى تعبئة المتغيرات المطلوبة: ${unfilledTemplateVars.map((k) => `{{${k}}}`).join("، ")}`,
          `Please fill required placeholders: ${unfilledTemplateVars.map((k) => `{{${k}}}`).join(", ")}`,
        ),
      );
      return;
    }
    setTemplatePickerOpen(false);
    setSelectedTemplateId(null);
    await sendMessageContent(renderedTemplatePreview, false);
  }, [renderedTemplatePreview, sendMessageContent, tx, unfilledTemplateVars]);

  const handleToggleConversationStatus = useCallback(async () => {
    if (!selectedConv) return;
    const nextStatus = selectedConv.status === "closed" ? "active" : "closed";
    const { error } = await supabase
      .from("conversations")
      .update({ status: nextStatus })
      .eq("id", selectedConv.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
    toast.success(
      nextStatus === "closed"
        ? tx("تم إغلاق المحادثة", "Conversation closed")
        : tx("تم إعادة فتح المحادثة", "Conversation reopened"),
    );
  }, [qc, selectedConv, tx]);

  const handleSaveNotes = useCallback(async () => {
    if (!selectedConv?.contact?.id) return;
    setSavingNotes(true);
    try {
      const { error } = await supabase
        .from("contacts")
        .update({ notes: contactNotes.trim() || null })
        .eq("id", selectedConv.contact.id);
      if (error) throw new Error(error.message);
      await qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
      toast.success(tx("تم حفظ ملاحظات العميل", "Contact notes saved"));
      setNotesOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذر حفظ الملاحظات", "Save failed"));
    } finally {
      setSavingNotes(false);
    }
  }, [contactNotes, qc, selectedConv?.contact?.id, tx]);

  const BackIcon = lang === "ar" ? ArrowRight : ArrowLeft;

  return (
    <div
      className={`rounded-xl border border-border bg-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px] lg:h-[calc(100vh-14.5rem)] lg:max-h-[780px] ${className ?? ""}`}
    >
      {/* Left/Start Pane: WhatsApp Threads List */}
      <aside
        className={`lg:col-span-4 border-b lg:border-b-0 lg:border-e border-border flex flex-col min-h-0 bg-card ${
          selectedConv ? "hidden lg:flex" : "flex"
        }`}
      >
        {/* Sidebar Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 bg-secondary/20">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground truncate">
                {tx("سلاسل رسائل واتساب", "WhatsApp Threads")}
              </h2>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                ({conversations.length})
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span
                className={`inline-block size-1.5 rounded-full ${
                  realtimeStatus === "connected"
                    ? "bg-[#00A884]"
                    : realtimeStatus === "error"
                      ? "bg-destructive"
                      : "bg-amber-500"
                }`}
              />
              <span>
                {realtimeStatus === "connected"
                  ? tx("مزامنة فورية متصلة", "Live sync connected")
                  : realtimeStatus === "error"
                    ? tx("تعذر الاتصال الفوري", "Realtime disconnected")
                    : tx("جارٍ الاتصال...", "Connecting...")}
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void refetchConvs()}
            disabled={refreshingConvs}
            aria-label={tx("تحديث المحادثات", "Refresh threads")}
            className="h-8 w-8 p-0 shrink-0"
          >
            <RefreshCw className={`size-3.5 ${refreshingConvs ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {/* Search & Filter Controls */}
        <div className="p-3 border-b border-border space-y-2.5 bg-card">
          <div className="relative">
            <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tx(
                "ابحث باسم العميل، الهاتف، أو نص الرسالة...",
                "Search name, phone, or message...",
              )}
              className="w-full h-9 rounded-lg border border-input bg-background ps-9 pe-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#00A884]/40 focus:border-[#00A884]"
            />
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-lg bg-secondary/50 p-1">
            {(
              [
                ["all", tx("الكل", "All")],
                [
                  "unread",
                  unreadThreadsCount > 0
                    ? `${tx("غير مقروء", "Unread")} (${unreadThreadsCount})`
                    : tx("غير مقروء", "Unread"),
                ],
                ["open", tx("نشط", "Active")],
                ["closed", tx("مغلق", "Closed")],
              ] as const
            ).map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`h-7 rounded-md px-1.5 text-[11px] font-medium whitespace-nowrap truncate transition-colors tabular-nums ${
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/70">
          {loadingConvs ? (
            <div className="p-3 space-y-3">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="flex items-center gap-3 p-2 animate-pulse">
                  <div className="size-10 rounded-full bg-secondary shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 rounded bg-secondary" />
                    <div className="h-3 w-5/6 rounded bg-secondary/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <MessageSquare className="size-8 mx-auto text-muted-foreground/50" />
              <p className="text-xs font-medium text-foreground">
                {search.trim() || filter !== "all"
                  ? tx("لا توجد محادثات مطابقة للبحث", "No matching conversations")
                  : tx("لا توجد محادثات واتساب واردة بعد", "No WhatsApp threads yet")}
              </p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {search.trim() || filter !== "all"
                  ? tx(
                      "جرّب مسح كلمات البحث أو تغيير التصفية.",
                      "Try clearing your search or switching filters.",
                    )
                  : tx(
                      "ستظهر الرسائل الواردة من عملاء ALAZAB ART هنا تلقائيًا فور وصولها.",
                      "Incoming client WhatsApp messages will appear here live as they arrive.",
                    )}
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const active = conv.id === selectedConvId;
              const lastMsg = lastMessageMap.get(conv.id);
              const contactLabel =
                conv.contact?.display_name || conv.contact?.phone || tx("عميل غير مسجل", "Unknown");
              const initials = getContactInitials(conv.contact?.display_name, conv.contact?.phone);
              const hasUnread = conv.unread_count > 0;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void handleSelectConversation(conv)}
                  className={`w-full text-start px-3.5 py-3 flex items-start gap-3 transition-colors ${
                    active ? "bg-[#00A884]/10 dark:bg-[#00A884]/15" : "hover:bg-secondary/40"
                  }`}
                >
                  {/* Contact Avatar */}
                  <div
                    className={`size-10 rounded-full shrink-0 grid place-items-center text-xs font-bold ${
                      hasUnread
                        ? "bg-[#00A884] text-white"
                        : active
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground"
                    }`}
                  >
                    {initials}
                  </div>

                  {/* Thread Summary */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          hasUnread ? "font-bold text-foreground" : "font-semibold text-foreground"
                        }`}
                      >
                        {contactLabel}
                      </span>
                      <span
                        className={`text-[11px] shrink-0 tabular-nums ${
                          hasUnread ? "font-semibold text-[#00A884]" : "text-muted-foreground"
                        }`}
                      >
                        {formatThreadTime(conv.last_message_at ?? conv.updated_at, lang)}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0 text-xs text-muted-foreground">
                        {lastMsg?.direction === "outbound" && (
                          <span className="shrink-0">
                            {lastMsg.status === "read" ? (
                              <CheckCheck className="size-3.5 text-[#53BDEB]" />
                            ) : lastMsg.status === "delivered" ? (
                              <CheckCheck className="size-3.5 text-muted-foreground" />
                            ) : (
                              <Check className="size-3.5 text-muted-foreground" />
                            )}
                          </span>
                        )}
                        <span className="truncate">
                          {lastMsg?.content
                            ? lastMsg.content
                            : lastMsg?.media_type
                              ? tx("مرفق وسائط", "Media attachment")
                              : conv.contact?.phone || "—"}
                        </span>
                      </div>

                      {hasUnread && (
                        <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#00A884] text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-mono truncate" dir="ltr">
                        {conv.contact?.phone ?? "—"}
                      </span>
                      {conv.status === "closed" && (
                        <>
                          <span>·</span>
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            {tx("مغلقة", "Closed")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right/Main Pane: WhatsApp Conversation View + Template Picker */}
      <section
        className={`lg:col-span-8 flex flex-col min-h-0 bg-background ${
          selectedConv ? "flex" : "hidden lg:flex"
        }`}
      >
        {!selectedConv ? (
          <div className="flex-1 grid place-items-center p-10 text-center bg-[#EFEAE2]/50 dark:bg-[#0B141A]/80">
            <div className="max-w-sm space-y-3">
              <div className="size-14 rounded-2xl bg-[#00A884]/15 text-[#00A884] mx-auto grid place-items-center">
                <MessageSquare className="size-7" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                {tx(
                  "اختر سلسلة محادثة لعرض رسائل واتساب",
                  "Select a thread to view WhatsApp messages",
                )}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {tx(
                  "يمكنك استعراض الرسائل الواردة من العملاء والرد عليها مباشرة أو اختيار قالب جاهز مع تعبئة المتغيرات تلقائيًا.",
                  "Review incoming client messages, reply directly, or pick a ready-made template with automatic variable filling.",
                )}
              </p>
              {templates.length > 0 && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {tx(
                    `${templates.length} قالب جاهز متاح للرد السريع`,
                    `${templates.length} ready-made templates available for quick reply`,
                  )}
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Active Thread Header */}
            <header className="px-4 py-3 border-b border-border bg-card flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedConvId(null)}
                  className="lg:hidden h-8 w-8 p-0 shrink-0"
                  aria-label={tx("العودة للمحادثات", "Back to threads")}
                >
                  <BackIcon className="size-4" />
                </Button>

                <div className="size-10 rounded-full bg-[#00A884] text-white grid place-items-center text-xs font-bold shrink-0">
                  {getContactInitials(
                    selectedConv.contact?.display_name,
                    selectedConv.contact?.phone,
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground truncate">
                    {selectedConv.contact?.display_name || selectedConv.contact?.phone}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                      <Phone className="size-3" />
                      {selectedConv.contact?.phone}
                    </span>
                    <span>·</span>
                    <span
                      className={
                        selectedConv.status === "closed"
                          ? "text-amber-600 dark:text-amber-400 font-medium"
                          : "text-[#00A884] font-medium"
                      }
                    >
                      {selectedConv.status === "closed"
                        ? tx("محادثة مغلقة", "Closed")
                        : tx("محادثة نشطة", "Active")}
                    </span>
                    {selectedConv.account?.display_name && (
                      <>
                        <span>·</span>
                        <span className="truncate">{selectedConv.account.display_name}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant={notesOpen || selectedConv.contact?.notes ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setNotesOpen((v) => !v)}
                  className="h-8 text-xs whitespace-nowrap"
                >
                  <StickyNote className="size-3.5" />
                  {tx("ملاحظات", "Notes")}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleToggleConversationStatus()}
                  className="h-8 text-xs whitespace-nowrap"
                >
                  {selectedConv.status === "closed" ? (
                    <>
                      <CheckCircle2 className="size-3.5" />
                      {tx("إعادة فتح", "Reopen")}
                    </>
                  ) : (
                    <>
                      <XCircle className="size-3.5" />
                      {tx("إغلاق", "Close")}
                    </>
                  )}
                </Button>
              </div>
            </header>

            {/* Collapsible Contact Notes Bar */}
            {notesOpen && (
              <div className="px-4 py-2.5 border-b border-border bg-secondary/30 flex flex-wrap items-center gap-2">
                <input
                  value={contactNotes}
                  onChange={(e) => setContactNotes(e.target.value)}
                  placeholder={tx(
                    "ملاحظات داخلية للفريق حول العميل أو مشروعه...",
                    "Internal staff notes about this client or project...",
                  )}
                  className="flex-1 min-w-[200px] h-8 rounded-md border border-input bg-background px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#00A884]/40"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={savingNotes}
                  onClick={() => void handleSaveNotes()}
                  className="h-8 text-xs whitespace-nowrap"
                >
                  {savingNotes ? tx("جارٍ الحفظ...", "Saving...") : tx("حفظ الملاحظة", "Save Note")}
                </Button>
              </div>
            )}

            {/* WhatsApp Message Stream Canvas */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#EFEAE2]/70 dark:bg-[#0B141A]">
              {loadingMessages ? (
                <div className="space-y-3 py-4">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className={`flex ${idx % 2 === 0 ? "justify-start" : "justify-end"}`}
                    >
                      <div className="h-14 w-56 rounded-xl bg-card/70 animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : messageDayGroups.length === 0 ? (
                <div className="h-full min-h-[240px] grid place-items-center text-center">
                  <div className="rounded-lg bg-card/90 border border-border px-4 py-3 text-xs text-muted-foreground max-w-xs">
                    {tx(
                      "لا توجد رسائل في هذه السلسلة بعد. يمكنك البدء بإرسال رد أو اختيار قالب جاهز من الأسفل.",
                      "No messages in this thread yet. Send a reply or choose a ready-made template below.",
                    )}
                  </div>
                </div>
              ) : (
                messageDayGroups.map((group) => (
                  <div key={group.dateKey} className="space-y-2.5">
                    {/* Day Divider */}
                    <div className="flex justify-center">
                      <span className="rounded-md bg-card/90 dark:bg-[#182229] border border-border/60 px-3 py-1 text-[11px] font-medium text-muted-foreground tabular-nums">
                        {group.label}
                      </span>
                    </div>

                    {/* Messages inside day */}
                    {group.items.map((msg) => {
                      const outbound = msg.direction === "outbound";
                      const isFailed = msg.status === "failed";
                      const isSending = msg.status === "sending";

                      return (
                        <div
                          key={msg.id}
                          className={`flex ${outbound ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[74%] rounded-xl px-3.5 py-2 text-sm shadow-xs border ${
                              outbound
                                ? "rounded-se-none bg-[#D9FDD3] dark:bg-[#005C4B] border-[#C5E8BE] dark:border-[#006B58] text-slate-900 dark:text-slate-50"
                                : "rounded-ss-none bg-white dark:bg-[#202C33] border-border/70 text-foreground"
                            } ${isSending ? "opacity-80" : ""}`}
                          >
                            {/* Media Rendering */}
                            {msg.media_url && msg.media_type?.startsWith("image") && (
                              <a
                                href={msg.media_url}
                                target="_blank"
                                rel="noreferrer"
                                className="block mb-2 overflow-hidden rounded-lg"
                              >
                                <img
                                  src={msg.media_url}
                                  alt={tx("صورة مرفقة عبر واتساب", "WhatsApp image attachment")}
                                  referrerPolicy="no-referrer"
                                  className="max-h-60 w-full object-cover rounded-lg"
                                />
                              </a>
                            )}

                            {msg.media_url && msg.media_type?.startsWith("audio") && (
                              <audio controls src={msg.media_url} className="mb-2 max-w-full" />
                            )}

                            {msg.media_url && msg.media_type?.startsWith("video") && (
                              <video
                                controls
                                src={msg.media_url}
                                className="mb-2 max-h-60 rounded-lg max-w-full"
                              />
                            )}

                            {msg.media_url &&
                              msg.media_type &&
                              !msg.media_type.startsWith("image") &&
                              !msg.media_type.startsWith("audio") &&
                              !msg.media_type.startsWith("video") && (
                                <a
                                  href={msg.media_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-black/5 dark:bg-white/10 px-2.5 py-1.5 text-xs font-medium underline-offset-2 hover:underline"
                                >
                                  <Paperclip className="size-3.5" />
                                  {tx("فتح الملف المرفق", "Open attachment")}
                                </a>
                              )}

                            {!msg.media_url && msg.media_type && (
                              <div className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <ImageIcon className="size-3.5" />
                                <span>{msg.media_type}</span>
                              </div>
                            )}

                            {/* Message Text */}
                            {msg.content && (
                              <p className="whitespace-pre-wrap break-words leading-relaxed text-[13.5px]">
                                {msg.content}
                              </p>
                            )}

                            {/* Timestamp + Delivery Ticks */}
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                                outbound
                                  ? "text-slate-600 dark:text-emerald-100/75"
                                  : "text-muted-foreground"
                              }`}
                            >
                              <span>
                                {new Date(msg.created_at).toLocaleTimeString(
                                  lang === "ar" ? "ar-EG" : "en-US",
                                  {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              </span>

                              {outbound &&
                                (isFailed ? (
                                  <span className="inline-flex items-center gap-0.5 text-destructive font-semibold">
                                    <AlertCircle className="size-3" />
                                    {tx("فشل", "Failed")}
                                  </span>
                                ) : isSending ? (
                                  <span>{tx("جارٍ...", "Sending...")}</span>
                                ) : msg.status === "read" ? (
                                  <CheckCheck
                                    className="size-3.5 text-[#53BDEB]"
                                    aria-label={tx("مقروءة", "Read")}
                                  />
                                ) : msg.status === "delivered" ? (
                                  <CheckCheck
                                    className="size-3.5"
                                    aria-label={tx("تم التسليم", "Delivered")}
                                  />
                                ) : (
                                  <Check className="size-3.5" aria-label={tx("مرسلة", "Sent")} />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
              <div ref={threadEndRef} />
            </div>

            {/* Ready-Made Template Reply Picker Drawer */}
            {templatePickerOpen && (
              <div className="border-t border-border bg-card flex flex-col max-h-[340px]">
                <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-secondary/25">
                  <div className="flex items-center gap-2">
                    <LayoutTemplate className="size-4 text-[#00A884]" />
                    <span className="text-xs font-bold text-foreground">
                      {tx("قوالب الرد الجاهزة", "Ready-Made Reply Templates")}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      ({filteredTemplates.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-md bg-secondary/70 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setTemplateStatusFilter("all")}
                        className={`px-2 py-0.5 rounded whitespace-nowrap transition-colors ${
                          templateStatusFilter === "all"
                            ? "bg-background text-foreground font-medium"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tx("الكل", "All")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateStatusFilter("APPROVED")}
                        className={`px-2 py-0.5 rounded whitespace-nowrap transition-colors ${
                          templateStatusFilter === "APPROVED"
                            ? "bg-background text-foreground font-medium"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tx("معتمدة فقط", "Approved")}
                      </button>
                    </div>

                    {onManageTemplates && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onManageTemplates}
                        className="h-7 text-[11px] whitespace-nowrap"
                      >
                        {tx("إدارة القوالب", "Manage")}
                      </Button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setTemplatePickerOpen(false);
                        setSelectedTemplateId(null);
                      }}
                      aria-label={tx("إغلاق منتقي القوالب", "Close template picker")}
                      className="size-7 rounded-md grid place-items-center text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Picker Body */}
                <div className="flex-1 overflow-y-auto p-3">
                  {selectedTemplate && selectedTemplateParts ? (
                    /* Selected Template Variable Editor & Preview */
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-foreground" dir="ltr">
                              {selectedTemplate.name}
                            </span>
                            <span className="text-muted-foreground">
                              {selectedTemplate.category} · {selectedTemplate.language}
                            </span>
                            <span
                              className={`font-semibold ${
                                selectedTemplate.status === "APPROVED"
                                  ? "text-[#00A884]"
                                  : selectedTemplate.status === "REJECTED"
                                    ? "text-destructive"
                                    : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              · {selectedTemplate.status}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedTemplateId(null)}
                          className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline whitespace-nowrap"
                        >
                          {tx("تغيير القالب", "Change template")}
                        </button>
                      </div>

                      {selectedTemplateVarKeys.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {selectedTemplateVarKeys.map((key) => (
                            <label key={key} className="block space-y-1">
                              <span className="text-[11px] font-medium text-muted-foreground font-mono">
                                {tx(`المتغير {{${key}}}`, `Variable {{${key}}}`)}
                              </span>
                              <input
                                value={templateVars[key] ?? ""}
                                onChange={(e) =>
                                  setTemplateVars((prev) => ({ ...prev, [key]: e.target.value }))
                                }
                                placeholder={tx(
                                  `أدخل قيمة {{${key}}}...`,
                                  `Enter value for {{${key}}}...`,
                                )}
                                className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#00A884]/40"
                              />
                            </label>
                          ))}
                        </div>
                      )}

                      {/* Live WhatsApp Bubble Preview */}
                      <div className="rounded-lg border border-border bg-[#EFEAE2]/60 dark:bg-[#0B141A] p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                          {tx("معاينة نص الرد", "Reply Preview")}
                        </div>
                        <div className="rounded-lg rounded-se-none bg-[#D9FDD3] dark:bg-[#005C4B] px-3 py-2 text-xs text-slate-900 dark:text-slate-50 whitespace-pre-wrap leading-relaxed">
                          {renderedTemplatePreview || "—"}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleInsertSelectedTemplate}
                          className="h-8 text-xs whitespace-nowrap"
                        >
                          <FileText className="size-3.5" />
                          {tx("إدراج في حقل الرد للتعديل", "Insert into Reply")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={sending || !renderedTemplatePreview}
                          onClick={() => void handleSendSelectedTemplate()}
                          className="h-8 text-xs whitespace-nowrap bg-[#00A884] hover:bg-[#008F70] text-white"
                        >
                          <Send className="size-3.5" />
                          {tx("إرسال القالب مباشرة", "Send Template Now")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* Template Browser Grid */
                    <div className="space-y-2.5">
                      <div className="relative">
                        <Search className="size-3.5 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                        <input
                          type="search"
                          value={templateSearch}
                          onChange={(e) => setTemplateSearch(e.target.value)}
                          placeholder={tx(
                            "ابحث في قوالب واتساب بالاسم أو المحتوى...",
                            "Search templates by name or content...",
                          )}
                          className="w-full h-8 rounded-md border border-input bg-background ps-8 pe-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#00A884]/40"
                        />
                      </div>

                      {loadingTemplates ? (
                        <div className="py-6 text-center text-xs text-muted-foreground">
                          {tx("جارٍ تحميل القوالب...", "Loading templates...")}
                        </div>
                      ) : filteredTemplates.length === 0 ? (
                        <div className="py-6 text-center space-y-2">
                          <p className="text-xs text-muted-foreground">
                            {templates.length === 0
                              ? tx(
                                  "لا توجد قوالب رسائل مسجلة بعد في قاعدة البيانات.",
                                  "No message templates registered in the database yet.",
                                )
                              : tx(
                                  "لا توجد قوالب مطابقة للتصفية الحالية.",
                                  "No templates match the current filter.",
                                )}
                          </p>
                          {onManageTemplates && templates.length === 0 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={onManageTemplates}
                              className="h-8 text-xs"
                            >
                              {tx("إنشاء أول قالب رد", "Create First Template")}
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {filteredTemplates.map((tpl) => {
                            const parts = extractTemplateParts(tpl.components);
                            const varCount = extractTemplateVariables(
                              `${parts.header}\n${parts.body}\n${parts.footer}`,
                            ).length;

                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => handleChooseTemplate(tpl)}
                                className="text-start rounded-lg border border-border bg-background hover:border-[#00A884] hover:bg-[#00A884]/5 p-2.5 transition-colors space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className="font-mono text-xs font-semibold text-foreground truncate"
                                    dir="ltr"
                                  >
                                    {tpl.name}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold shrink-0 ${
                                      tpl.status === "APPROVED"
                                        ? "text-[#00A884]"
                                        : tpl.status === "REJECTED"
                                          ? "text-destructive"
                                          : "text-amber-600 dark:text-amber-400"
                                    }`}
                                  >
                                    {tpl.status}
                                  </span>
                                </div>
                                <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                                  {parts.body || parts.header || "—"}
                                </p>
                                <div className="text-[10px] text-muted-foreground/80 flex items-center gap-1.5 tabular-nums">
                                  <span>{tpl.category}</span>
                                  <span>·</span>
                                  <span>{tpl.language}</span>
                                  {varCount > 0 && (
                                    <>
                                      <span>·</span>
                                      <span>{tx(`${varCount} متغيرات`, `${varCount} vars`)}</span>
                                    </>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Message Composer Dock */}
            <footer className="p-3 border-t border-border bg-card space-y-2">
              {/* Quick-access template strip when picker is closed */}
              {!templatePickerOpen && templates.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {tx("قوالب سريعة:", "Quick templates:")}
                  </span>
                  {templates.slice(0, 5).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setTemplatePickerOpen(true);
                        handleChooseTemplate(tpl);
                      }}
                      className="shrink-0 rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] font-mono text-foreground hover:border-[#00A884] hover:text-[#00A884] transition-colors"
                      dir="ltr"
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-end gap-2">
                <Button
                  type="button"
                  variant={templatePickerOpen ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => {
                    setTemplatePickerOpen((v) => !v);
                    setSelectedTemplateId(null);
                  }}
                  className="h-10 px-3 text-xs whitespace-nowrap shrink-0"
                >
                  <LayoutTemplate className="size-4 text-[#00A884]" />
                  <span className="hidden sm:inline">{tx("القوالب", "Templates")}</span>
                  {templates.length > 0 && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      ({templates.length})
                    </span>
                  )}
                </Button>

                <textarea
                  ref={replyInputRef}
                  rows={1}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessageContent(replyText, true);
                    }
                  }}
                  placeholder={tx(
                    "اكتب رسالتك للعميل (Enter للإرسال، Shift+Enter لسطر جديد)...",
                    "Type a WhatsApp reply (Enter to send, Shift+Enter for new line)...",
                  )}
                  className="flex-1 min-h-10 max-h-32 resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#00A884]/40 focus:border-[#00A884]"
                />

                <Button
                  type="button"
                  disabled={sending || !replyText.trim()}
                  onClick={() => void sendMessageContent(replyText, true)}
                  className="h-10 px-4 whitespace-nowrap shrink-0 bg-[#00A884] hover:bg-[#008F70] text-white"
                >
                  <Send className="size-4" />
                  <span>{sending ? tx("إرسال...", "Sending...") : tx("إرسال", "Send")}</span>
                </Button>
              </div>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}

export default WAInbox;
