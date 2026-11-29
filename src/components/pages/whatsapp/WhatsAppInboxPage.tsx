import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare,
  Send,
  Search,
  RefreshCw,
  Check,
  CheckCheck,
  Plus,
  Trash2,
  UploadCloud,
  Phone,
  FileText,
  Lock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLang, useTx } from "@/lib/i18n";
import { meQuery } from "@/lib/files/queries";
import { formatDate } from "@/lib/files/constants";
import {
  EmptyState,
  Field,
  PageHeader,
  inputCls,
  selectCls,
  textareaCls,
} from "@/components/files/ui";
import { Button } from "@/components/ui/button";

interface ContactRow {
  id: string;
  phone: string;
  display_name: string | null;
  notes: string | null;
}

interface ConversationRow {
  id: string;
  contact_id: string;
  account_id: string | null;
  status: string;
  unread_count: number;
  last_message_at: string | null;
  updated_at: string;
  contact: ContactRow | null;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  direction: string;
  content: string | null;
  media_type: string | null;
  media_url: string | null;
  status: string;
  created_at: string;
}

function extractBodyText(components: unknown): string {
  if (!Array.isArray(components)) return "";
  for (const c of components) {
    if (c && typeof c === "object" && (c as { type?: string }).type === "BODY") {
      const text = (c as { text?: unknown }).text;
      if (typeof text === "string") return text;
    }
  }
  return "";
}

export function WhatsAppInboxPage() {
  const tx = useTx();
  const { lang } = useLang();
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery());

  const [tab, setTab] = useState<"inbox" | "templates">("inbox");
  const [filter, setFilter] = useState<"all" | "unread" | "open" | "closed">("all");
  const [search, setSearch] = useState("");
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [contactNotes, setContactNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  // Template composer state
  const [tplName, setTplName] = useState("");
  const [tplCategory, setTplCategory] = useState("UTILITY");
  const [tplLang, setTplLang] = useState("ar");
  const [tplBody, setTplBody] = useState("");
  const [tplAccountId, setTplAccountId] = useState("");
  const [tplBusy, setTplBusy] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const { data: accounts = [] } = useQuery({
    queryKey: ["whatsapp", "accounts"],
    enabled: Boolean(me?.isStaff),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("whatsapp_accounts")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const { data: conversations = [], isLoading: loadingConvs } = useQuery({
    queryKey: ["whatsapp", "conversations"],
    enabled: Boolean(me?.isStaff),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*, contact:contacts(id, phone, display_name, notes)")
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as ConversationRow[];
    },
  });

  const { data: messages = [] } = useQuery({
    queryKey: ["whatsapp", "messages", selectedConvId],
    enabled: Boolean(me?.isStaff && selectedConvId),
    queryFn: async () => {
      if (!selectedConvId) return [];
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", selectedConvId)
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) throw new Error(error.message);
      return (data ?? []) as MessageRow[];
    },
  });

  const { data: templates = [] } = useQuery({
    queryKey: ["whatsapp", "templates"],
    enabled: Boolean(me?.isStaff),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_templates")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  // Realtime subscription to messages & conversations
  useEffect(() => {
    if (!me?.isStaff) return;
    const channel = supabase
      .channel("wa-inbox-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void qc.invalidateQueries({ queryKey: ["whatsapp", "messages"] });
        void qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, () => {
        void qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [me?.isStaff, qc]);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) ?? null,
    [conversations, selectedConvId],
  );

  useEffect(() => {
    setContactNotes(selectedConv?.contact?.notes ?? "");
  }, [selectedConv?.contact?.id, selectedConv?.contact?.notes]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedConvId]);

  useEffect(() => {
    if (!tplAccountId && accounts[0]?.id) {
      setTplAccountId(accounts[0].id);
    }
  }, [accounts, tplAccountId]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "unread" && c.unread_count <= 0) return false;
      if (filter === "open" && c.status === "closed") return false;
      if (filter === "closed" && c.status !== "closed") return false;
      if (q) {
        const hay =
          `${c.contact?.display_name ?? ""} ${c.contact?.phone ?? ""} ${c.contact?.notes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [conversations, filter, search]);

  const totalUnread = useMemo(
    () => conversations.reduce((acc, c) => acc + (c.unread_count || 0), 0),
    [conversations],
  );

  async function handleSelectConversation(conv: ConversationRow) {
    setSelectedConvId(conv.id);
    if (conv.unread_count > 0) {
      await supabase.from("conversations").update({ unread_count: 0 }).eq("id", conv.id);
      void qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
    }
  }

  async function handleSendReply() {
    if (!selectedConv || !replyText.trim()) return;
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-send", {
        body: {
          conversation_id: selectedConv.id,
          content: replyText.trim(),
          ...(selectedConv.account_id ? { account_id: selectedConv.account_id } : {}),
        },
      });
      if (error) throw new Error(error.message);
      if (data && typeof data === "object" && "error" in data && data.error) {
        throw new Error(String(data.error));
      }
      setReplyText("");
      await qc.invalidateQueries({ queryKey: ["whatsapp", "messages", selectedConv.id] });
      await qc.invalidateQueries({ queryKey: ["whatsapp", "conversations"] });
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tx(
              "تعذر إرسال رسالة واتساب — تأكد من إعدادات الحساب",
              "Failed to send WhatsApp message",
            ),
      );
    } finally {
      setSending(false);
    }
  }

  async function handleToggleStatus() {
    if (!selectedConv) return;
    const nextStatus = selectedConv.status === "closed" ? "open" : "closed";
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
  }

  async function handleSaveNotes() {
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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("فشل الحفظ", "Save failed"));
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleCreateTemplate() {
    if (!me?.id) return;
    const cleanName = tplName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!cleanName || !tplBody.trim()) {
      toast.error(tx("يرجى إدخال اسم القالب ونص الرسالة", "Template name and body are required"));
      return;
    }
    setTplBusy(true);
    try {
      const { error } = await supabase.from("message_templates").insert({
        user_id: me.id,
        name: cleanName,
        category: tplCategory,
        language: tplLang,
        account_id: tplAccountId || null,
        status: "DRAFT",
        components: [{ type: "BODY", text: tplBody.trim() }],
      });
      if (error) throw new Error(error.message);
      setTplName("");
      setTplBody("");
      await qc.invalidateQueries({ queryKey: ["whatsapp", "templates"] });
      toast.success(tx("تم إنشاء مسودة القالب بنجاح", "Template draft created"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : tx("فشل إنشاء القالب", "Failed to create template"),
      );
    } finally {
      setTplBusy(false);
    }
  }

  async function invokeTemplatesFn(body: Record<string, string>) {
    setTplBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("whatsapp-templates", { body });
      if (error) throw new Error(error.message);
      if (data && typeof data === "object" && "error" in data && data.error) {
        throw new Error(String(data.error));
      }
      await qc.invalidateQueries({ queryKey: ["whatsapp", "templates"] });
      toast.success(tx("تم تنفيذ الإجراء مع Meta بنجاح", "Meta templates action completed"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : tx("فشل الاتصال بـ Meta", "Meta API request failed"),
      );
    } finally {
      setTplBusy(false);
    }
  }

  if (!me?.isStaff) {
    return (
      <EmptyState
        icon={<Lock className="size-6" />}
        title={tx("صلاحية مخصصة لفريق العمل فقط", "Staff Access Only")}
        body={tx(
          "صندوق محادثات واتساب للأعمال متاح لموظفي وإدارة ALAZAB ART فقط.",
          "The WhatsApp Business inbox is restricted to ALAZAB ART staff and administrators.",
        )}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tx("مركز محادثات واتساب — ALAZAB ART", "WhatsApp Staff Inbox — ALAZAB ART")}
        subtitle={tx(
          "متابعة رسائل العملاء والرد المباشر وإدارة قوالب Meta المعتمدة في الوقت الفعلي",
          "Real-time customer messaging, direct replies, and Meta-approved message template management",
        )}
        actions={
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setTab("inbox")}
              className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium transition ${
                tab === "inbox" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <MessageSquare className="size-3.5" />
              {tx("المحادثات", "Inbox")}
              {totalUnread > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950 tabular-nums">
                  {totalUnread}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("templates")}
              className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium transition ${
                tab === "templates" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <FileText className="size-3.5" />
              {tx("القوالب والحسابات", "Templates & Accounts")}
            </button>
          </div>
        }
      />

      {tab === "inbox" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[600px]">
          {/* Conversations List */}
          <aside className="lg:col-span-4 rounded-xl border border-border bg-card flex flex-col overflow-hidden">
            <div className="p-3 border-b border-border space-y-2.5">
              <div className="relative">
                <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tx("بحث باسم العميل أو رقم الهاتف...", "Search contact or phone...")}
                  className={`${inputCls} h-9 ps-9 text-xs`}
                />
              </div>
              <div className="flex gap-1">
                {(
                  [
                    ["all", tx("الكل", "All")],
                    ["unread", tx("غير مقروء", "Unread")],
                    ["open", tx("نشط", "Open")],
                    ["closed", tx("مغلق", "Closed")],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`flex-1 h-7 rounded-md text-[11px] font-medium transition ${
                      filter === key
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border max-h-[560px]">
              {loadingConvs ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  {tx("جارٍ تحميل المحادثات...", "Loading conversations...")}
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  {tx(
                    "لا توجد محادثات واردة بعد. بمجرد استلام رسالة عبر Webhook واتساب ستظهر هنا فورًا.",
                    "No conversations yet. Incoming WhatsApp webhook messages will appear here live.",
                  )}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const active = conv.id === selectedConvId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => void handleSelectConversation(conv)}
                      className={`w-full text-start p-3.5 transition-colors hover:bg-secondary/40 ${
                        active ? "bg-primary/10 border-s-2 border-primary" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {conv.contact?.display_name || conv.contact?.phone || "Unknown"}
                        </span>
                        {conv.unread_count > 0 && (
                          <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground tabular-nums">
                            {conv.unread_count}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="font-mono" dir="ltr">
                          {conv.contact?.phone ?? "—"}
                        </span>
                        <span className="tabular-nums">
                          {conv.last_message_at ? formatDate(conv.last_message_at, lang) : "—"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Chat Thread & Composer */}
          <section className="lg:col-span-8 rounded-xl border border-border bg-card flex flex-col overflow-hidden">
            {!selectedConv ? (
              <div className="flex-1 grid place-items-center p-10 text-center">
                <div className="space-y-2 max-w-sm">
                  <MessageSquare className="size-10 mx-auto text-primary/60" />
                  <h3 className="font-bold text-base">
                    {tx(
                      "اختر محادثة لعرض الرسائل والرد",
                      "Select a conversation to view and reply",
                    )}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {tx(
                      "يتم تحديث الرسائل تلقائيًا عبر Supabase Realtime، وتُرسل الردود عبر WhatsApp Cloud API.",
                      "Messages stream live via Supabase Realtime and replies send via WhatsApp Cloud API.",
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="p-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-secondary/20">
                  <div>
                    <h3 className="font-bold text-sm">
                      {selectedConv.contact?.display_name || selectedConv.contact?.phone}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Phone className="size-3" />
                      <span className="font-mono" dir="ltr">
                        {selectedConv.contact?.phone}
                      </span>
                      <span>·</span>
                      <span>
                        {selectedConv.status === "closed"
                          ? tx("مغلقة", "Closed")
                          : tx("مفتوحة", "Open")}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleToggleStatus()}
                  >
                    {selectedConv.status === "closed" ? (
                      <>
                        <CheckCircle2 className="size-3.5" />
                        {tx("إعادة فتح", "Reopen")}
                      </>
                    ) : (
                      <>
                        <XCircle className="size-3.5" />
                        {tx("إغلاق المحادثة", "Close")}
                      </>
                    )}
                  </Button>
                </div>

                {/* Contact Notes Strip */}
                <div className="px-3.5 py-2 border-b border-border bg-background/50 flex items-center gap-2">
                  <input
                    value={contactNotes}
                    onChange={(e) => setContactNotes(e.target.value)}
                    placeholder={tx(
                      "ملاحظات داخلية حول العميل أو مشروعه...",
                      "Internal notes about this contact or project...",
                    )}
                    className="flex-1 h-8 rounded border border-input bg-background px-2.5 text-xs"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={savingNotes}
                    onClick={() => void handleSaveNotes()}
                    className="h-8 text-xs whitespace-nowrap"
                  >
                    {savingNotes ? tx("حفظ...", "Saving...") : tx("حفظ الملاحظة", "Save Note")}
                  </Button>
                </div>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[400px] bg-secondary/10">
                  {messages.length === 0 ? (
                    <div className="text-center py-10 text-xs text-muted-foreground">
                      {tx("لا توجد رسائل في هذه المحادثة بعد.", "No messages in this thread yet.")}
                    </div>
                  ) : (
                    messages.map((m) => {
                      const outbound = m.direction === "outbound";
                      return (
                        <div
                          key={m.id}
                          className={`flex ${outbound ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-xl px-3.5 py-2.5 text-sm shadow-xs ${
                              outbound
                                ? "bg-primary text-primary-foreground"
                                : "bg-card border border-border text-foreground"
                            }`}
                          >
                            {m.media_url && m.media_type?.startsWith("image") && (
                              <img
                                src={m.media_url}
                                alt="WhatsApp attachment"
                                className="mb-2 rounded-lg max-h-52 object-cover"
                              />
                            )}
                            {m.content && (
                              <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                            )}
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                                outbound ? "text-primary-foreground/75" : "text-muted-foreground"
                              }`}
                            >
                              <span>
                                {new Date(m.created_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                              {outbound &&
                                (m.status === "read" || m.status === "delivered" ? (
                                  <CheckCheck className="size-3" />
                                ) : (
                                  <Check className="size-3" />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={threadEndRef} />
                </div>

                {/* Quick Template Insert + Reply Composer */}
                <div className="p-3 border-t border-border bg-card space-y-2">
                  {templates.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {tx("إدراج سريع:", "Quick insert:")}
                      </span>
                      {templates.slice(0, 6).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            const body = extractBodyText(t.components);
                            if (body) setReplyText(body);
                          }}
                          className="shrink-0 rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] hover:border-primary"
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendReply();
                        }
                      }}
                      placeholder={tx(
                        "اكتب ردك للعميل واضغط Enter للإرسال...",
                        "Type your reply and press Enter...",
                      )}
                      className={inputCls}
                    />
                    <Button
                      type="button"
                      disabled={sending || !replyText.trim()}
                      onClick={() => void handleSendReply()}
                      className="whitespace-nowrap"
                    >
                      <Send className="size-4" />
                      {sending ? tx("إرسال...", "Sending...") : tx("إرسال", "Send")}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        /* Templates & Accounts Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Connected Accounts & New Template Form */}
          <div className="lg:col-span-5 space-y-4">
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">
                  {tx("حسابات واتساب المتصلة", "Connected WhatsApp Accounts")}
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={tplBusy}
                  onClick={() =>
                    void invokeTemplatesFn({
                      action: "sync",
                      ...(tplAccountId ? { account_id: tplAccountId } : {}),
                    })
                  }
                >
                  <RefreshCw className="size-3.5" />
                  {tx("مزامنة من Meta", "Sync Meta")}
                </Button>
              </div>
              {accounts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {tx(
                    "لا توجد حسابات WhatsApp Business مسجلة بعد في جدول whatsapp_accounts.",
                    "No WhatsApp Business accounts registered yet in whatsapp_accounts.",
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {accounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="rounded-lg border border-border bg-background/50 p-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold">{acc.display_name || "ALAZAB WhatsApp"}</div>
                        <div className="font-mono text-muted-foreground" dir="ltr">
                          {acc.display_phone || acc.phone_number_id}
                        </div>
                      </div>
                      <span
                        className={`font-semibold ${acc.is_active ? "text-emerald-600" : "text-muted-foreground"}`}
                      >
                        {acc.is_active ? tx("نشط", "Active") : tx("متوقف", "Inactive")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-bold">
                {tx("إنشاء قالب رسالة جديد", "Create Message Template")}
              </h2>
              <Field
                label={tx("اسم القالب (حروف إنجليزية صغيرة و_)", "Template Name (snake_case)")}
              >
                <input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="project_status_update"
                  className={`${inputCls} font-mono text-xs`}
                  dir="ltr"
                />
              </Field>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label={tx("التصنيف", "Category")}>
                  <select
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value)}
                    className={selectCls}
                  >
                    <option value="UTILITY">UTILITY</option>
                    <option value="MARKETING">MARKETING</option>
                    <option value="AUTHENTICATION">AUTHENTICATION</option>
                  </select>
                </Field>
                <Field label={tx("اللغة", "Language")}>
                  <select
                    value={tplLang}
                    onChange={(e) => setTplLang(e.target.value)}
                    className={selectCls}
                  >
                    <option value="ar">ar</option>
                    <option value="en_US">en_US</option>
                  </select>
                </Field>
              </div>
              {accounts.length > 0 && (
                <Field label={tx("الحساب", "WhatsApp Account")}>
                  <select
                    value={tplAccountId}
                    onChange={(e) => setTplAccountId(e.target.value)}
                    className={selectCls}
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.display_name || acc.display_phone || acc.phone_number_id}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label={tx("نص القالب (يدعم متغيرات {{1}})", "Template Body (supports {{1}})")}>
                <textarea
                  value={tplBody}
                  onChange={(e) => setTplBody(e.target.value)}
                  placeholder={tx(
                    "مرحبًا {{1}}، تم إصدار مستند جديد لمشروعكم {{2}} عبر ALAZAB ART.",
                    "Hello {{1}}, a new document has been issued for your project {{2}} by ALAZAB ART.",
                  )}
                  className={textareaCls}
                />
              </Field>
              <Button
                type="button"
                disabled={tplBusy}
                onClick={() => void handleCreateTemplate()}
                className="w-full"
              >
                <Plus className="size-4" />
                {tx("حفظ كمسودة قالب", "Save Template Draft")}
              </Button>
            </section>
          </div>

          {/* Existing Templates List */}
          <section className="lg:col-span-7 rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-bold">
              {tx("سجل قوالب واتساب", "WhatsApp Message Templates")} ({templates.length})
            </h2>
            {templates.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx("لا توجد قوالب رسائل مسجلة بعد.", "No message templates registered yet.")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {templates.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-border bg-background/50 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold" dir="ltr">
                          {t.name}
                        </span>
                        <span className="ms-2 text-[11px] text-muted-foreground">
                          {t.category} · {t.language}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-bold ${
                          t.status === "APPROVED"
                            ? "text-emerald-600"
                            : t.status === "REJECTED"
                              ? "text-destructive"
                              : "text-amber-600"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                      {extractBodyText(t.components) || "—"}
                    </p>
                    {t.rejection_reason && (
                      <p className="text-xs text-destructive">{t.rejection_reason}</p>
                    )}
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      {t.status === "DRAFT" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={tplBusy}
                          onClick={() =>
                            void invokeTemplatesFn({ action: "submit", template_id: t.id })
                          }
                          className="h-8 text-xs"
                        >
                          <UploadCloud className="size-3.5" />
                          {tx("إرسال للاعتماد من Meta", "Submit to Meta")}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={tplBusy}
                        onClick={() =>
                          void invokeTemplatesFn({ action: "delete", template_id: t.id })
                        }
                        className="h-8 text-xs text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        {tx("حذف", "Delete")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
