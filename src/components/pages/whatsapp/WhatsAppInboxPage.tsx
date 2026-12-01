import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  MessageSquare,
  RefreshCw,
  Plus,
  Trash2,
  UploadCloud,
  FileText,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useTx } from "@/lib/i18n";
import { meQuery } from "@/lib/files/queries";
import { extractTemplateParts } from "@/lib/whatsapp/templates";
import { WAInbox } from "@/components/whatsapp/WAInbox";
import { WANotificationsPanel } from "@/components/whatsapp/WANotificationsPanel";
import {
  EmptyState,
  Field,
  PageHeader,
  inputCls,
  selectCls,
  textareaCls,
} from "@/components/files/ui";
import { Button } from "@/components/ui/button";

export function WhatsAppInboxPage() {
  const tx = useTx();
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery());

  const [tab, setTab] = useState<"inbox" | "notifications" | "templates">("inbox");

  // Template composer state
  const [tplName, setTplName] = useState("");
  const [tplCategory, setTplCategory] = useState("UTILITY");
  const [tplLang, setTplLang] = useState("ar");
  const [tplBody, setTplBody] = useState("");
  const [tplAccountId, setTplAccountId] = useState("");
  const [tplBusy, setTplBusy] = useState(false);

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

  const { data: conversations = [] } = useQuery({
    queryKey: ["whatsapp", "conversations"],
    enabled: Boolean(me?.isStaff),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select(
          "*, contact:contacts(id, phone, display_name, notes, whatsapp_id), account:whatsapp_accounts(id, display_name, display_phone)",
        )
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return data ?? [];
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

  useEffect(() => {
    if (!tplAccountId && accounts[0]?.id) {
      setTplAccountId(accounts[0].id);
    }
  }, [accounts, tplAccountId]);

  const totalUnread = useMemo(
    () => conversations.reduce((acc, c) => acc + (c.unread_count || 0), 0),
    [conversations],
  );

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
          "متابعة رسائل العملاء والرد المباشر عبر القوالب الجاهزة وإدارة قوالب Meta المعتمدة في الوقت الفعلي",
          "Real-time customer messaging, ready-made template replies, and Meta-approved template management",
        )}
        actions={
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setTab("inbox")}
              className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium whitespace-nowrap transition ${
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
              onClick={() => setTab("notifications")}
              className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium whitespace-nowrap transition ${
                tab === "notifications"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              <BellRing className="size-3.5" />
              {tx("الإشعارات التلقائية", "Auto Notifications")}
            </button>
            <button
              type="button"
              onClick={() => setTab("templates")}
              className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium whitespace-nowrap transition ${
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
        <WAInbox onManageTemplates={() => setTab("templates")} />
      ) : tab === "notifications" ? (
        <WANotificationsPanel accounts={accounts} templates={templates} userId={me?.id} />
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
                      {extractTemplateParts(t.components).body || "—"}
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
