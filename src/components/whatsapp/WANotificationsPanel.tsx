import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useTx } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Field, inputCls, selectCls, textareaCls } from "@/components/files/ui";
import {
  STARTER_META_TEMPLATES,
  WA_NOTIFICATION_EVENTS,
  createDefaultNotificationSettings,
  getSampleVarsForEvent,
  renderNotificationMessage,
  type WADeliveryMode,
  type WANotificationEvent,
  type WANotificationRule,
  type WANotificationSettings,
} from "@/lib/whatsapp/notifications";
import {
  getWANotificationStatusFn,
  saveWANotificationSettingsFn,
  sendWANotificationFn,
} from "@/lib/whatsapp/notifications.functions";
import type { WAAccountSummary, WATemplateRow } from "@/lib/whatsapp/templates";

interface Props {
  accounts: WAAccountSummary[];
  templates: WATemplateRow[];
  userId?: string;
}

const EVENT_LABEL_MAP = Object.fromEntries(WA_NOTIFICATION_EVENTS.map((e) => [e.id, e])) as Record<
  WANotificationEvent,
  (typeof WA_NOTIFICATION_EVENTS)[number]
>;

export function WANotificationsPanel({ accounts, templates, userId }: Props) {
  const tx = useTx();
  const qc = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ["whatsapp", "notifications-status"],
    queryFn: () => getWANotificationStatusFn(),
  });

  const [draft, setDraft] = useState<WANotificationSettings>(createDefaultNotificationSettings);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Test notification form
  const [testPhone, setTestPhone] = useState("");
  const [testEvent, setTestEvent] = useState<WANotificationEvent>("sign_request");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (statusQuery.data?.settings && !dirty) {
      setDraft(statusQuery.data.settings);
      if (!testPhone && statusQuery.data.settings.defaultAdminPhone) {
        setTestPhone(statusQuery.data.settings.defaultAdminPhone);
      }
    }
  }, [statusQuery.data?.settings, dirty, testPhone]);

  const approvedTemplates = useMemo(
    () => templates.filter((t) => t.status === "APPROVED"),
    [templates],
  );

  const connection = statusQuery.data?.connection;
  const logs = statusQuery.data?.logs ?? [];

  const updateRule = (event: WANotificationEvent, patch: Partial<WANotificationRule>) => {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [event]: { ...prev.rules[event], ...patch },
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await saveWANotificationSettingsFn({
        data: {
          enabled: draft.enabled,
          accountId: draft.accountId,
          defaultAdminPhone: draft.defaultAdminPhone,
          rules: draft.rules,
        },
      });
      setDraft(saved);
      setDirty(false);
      await qc.invalidateQueries({ queryKey: ["whatsapp", "notifications-status"] });
      toast.success(tx("تم حفظ إعدادات إشعارات واتساب التلقائية", "Notification settings saved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذر حفظ الإعدادات", "Save failed"));
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!testPhone.trim()) {
      toast.error(tx("أدخل رقم واتساب للاختبار بالصيغة الدولية", "Enter a WhatsApp phone number"));
      return;
    }
    setTesting(true);
    try {
      const res = await sendWANotificationFn({
        data: {
          event: testEvent,
          phone: testPhone.trim(),
          recipientName: "اختبار نظام الإشعارات",
          variables: getSampleVarsForEvent(testEvent),
          trigger: "test",
          refId: "TEST",
        },
      });
      await qc.invalidateQueries({ queryKey: ["whatsapp", "notifications-status"] });
      if (res.status === "sent") {
        toast.success(
          tx(
            "تم إرسال إشعار واتساب التجريبي بنجاح عبر WhatsApp Cloud API",
            "Test WhatsApp notification sent successfully",
          ),
        );
      } else {
        toast.error(res.error || tx("فشل إرسال الرسالة التجريبية", "Test send failed"));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("فشل الإرسال", "Send failed"));
    } finally {
      setTesting(false);
    }
  };

  const handleSeedStarterTemplates = async () => {
    if (!userId) return;
    setSeeding(true);
    try {
      const existingNames = new Set(templates.map((t) => t.name));
      const missing = STARTER_META_TEMPLATES.filter((t) => !existingNames.has(t.name));
      if (missing.length === 0) {
        toast.info(
          tx("جميع قوالب العزب المقترحة موجودة بالفعل", "All starter templates already exist"),
        );
        return;
      }
      const { error } = await supabase.from("message_templates").insert(
        missing.map((t) => ({
          user_id: userId,
          name: t.name,
          category: t.category,
          language: t.language,
          account_id: draft.accountId || accounts[0]?.id || null,
          status: "DRAFT",
          components: [{ type: "BODY", text: t.body }],
        })),
      );
      if (error) throw new Error(error.message);
      await qc.invalidateQueries({ queryKey: ["whatsapp", "templates"] });
      toast.success(
        tx(
          `تم إنشاء ${missing.length} قوالب جاهزة — يمكنك إرسالها للاعتماد من تبويب القوالب`,
          `Created ${missing.length} starter utility templates`,
        ),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : tx("تعذر إنشاء القوالب المقترحة", "Seed failed"),
      );
    } finally {
      setSeeding(false);
    }
  };

  const previewText = useMemo(() => {
    const rule = draft.rules[testEvent];
    return renderNotificationMessage(rule.messageTemplate, getSampleVarsForEvent(testEvent));
  }, [draft.rules, testEvent]);

  return (
    <div className="space-y-6">
      {/* Top Connection + Master Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                  connection?.configured
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-600"
                }`}
              >
                {connection?.configured ? (
                  <Wifi className="size-5" />
                ) : (
                  <WifiOff className="size-5" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-bold">
                  {tx("حالة اتصال WhatsApp Cloud API", "WhatsApp Cloud API Connection")}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {connection?.configured ? (
                    <>
                      {tx(
                        "متصل وجاهز للإرسال التلقائي",
                        "Connected & ready for automated delivery",
                      )}
                      {connection.displayName ? ` · ${connection.displayName}` : ""}
                      {connection.displayPhone ? (
                        <span className="ms-1 font-mono" dir="ltr">
                          ({connection.displayPhone})
                        </span>
                      ) : connection.phoneNumberIdMasked ? (
                        <span className="ms-1 font-mono" dir="ltr">
                          (ID: {connection.phoneNumberIdMasked})
                        </span>
                      ) : null}
                    </>
                  ) : (
                    tx(
                      "غير مربوط بعد — أضف حساباً نشطاً في واتساب أو اضبط WHATSAPP_PHONE_NUMBER_ID و WHATSAPP_ACCESS_TOKEN على الخادم.",
                      "Not configured yet — connect an active WhatsApp account or set server credentials.",
                    )
                  )}
                </p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={draft.enabled}
                onChange={(e) => {
                  setDirty(true);
                  setDraft((prev) => ({ ...prev, enabled: e.target.checked }));
                }}
              />
              {draft.enabled
                ? tx("الإرسال التلقائي مفعّل", "Auto-dispatch ON")
                : tx("الإرسال التلقائي متوقف", "Auto-dispatch OFF")}
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label={tx("رقم واتساب الإدارة / الطوارئ", "Default Admin / Manager WhatsApp")}
              hint={tx(
                "يستقبل تنبيهات اكتمال/رفض التوقيعات وقرارات الاعتماد (مثال: 2010XXXXXXXX أو 9665XXXXXXXX)",
                "Receives completion/decline alerts and approval summaries (international format)",
              )}
            >
              <input
                dir="ltr"
                value={draft.defaultAdminPhone}
                onChange={(e) => {
                  setDirty(true);
                  setDraft((prev) => ({ ...prev, defaultAdminPhone: e.target.value }));
                }}
                placeholder="201012345678"
                className={`${inputCls} font-mono text-xs`}
              />
            </Field>

            <Field
              label={tx("حساب الإرسال الافتراضي", "Sending WhatsApp Account")}
              hint={tx(
                "يستخدم الحساب النشط تلقائياً أو متغيرات الخادم",
                "Uses active account or server env credentials",
              )}
            >
              <select
                value={draft.accountId ?? ""}
                onChange={(e) => {
                  setDirty(true);
                  setDraft((prev) => ({ ...prev, accountId: e.target.value || null }));
                }}
                className={selectCls}
              >
                <option value="">
                  {tx("تلقائي (أول حساب نشط أو الخادم)", "Automatic (active account or env)")}
                </option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.display_name || acc.display_phone || acc.phone_number_id}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={seeding || !userId}
              onClick={() => void handleSeedStarterTemplates()}
            >
              {seeding ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              {tx("إنشاء قوالب Meta المقترحة للعزب", "Seed ALAZAB Meta Templates")}
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={saving || !dirty}
              onClick={() => void handleSave()}
            >
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              {tx("حفظ إعدادات الأتمتة", "Save Automation Rules")}
            </Button>
          </div>
        </section>

        {/* Quick Live Test Panel */}
        <section className="lg:col-span-5 rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BellRing className="size-4 text-primary" />
            <h2 className="text-sm font-bold">
              {tx("اختبار إرسال إشعار فوري", "Send Live Test Notification")}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label={tx("رقم المستلم", "Recipient Phone")}>
              <input
                dir="ltr"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="201012345678"
                className={`${inputCls} font-mono text-xs`}
              />
            </Field>
            <Field label={tx("نوع الحدث", "Notification Event")}>
              <select
                value={testEvent}
                onChange={(e) => setTestEvent(e.target.value as WANotificationEvent)}
                className={selectCls}
              >
                {WA_NOTIFICATION_EVENTS.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {tx(ev.labelAr, ev.labelEn)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="rounded-lg border border-border/80 bg-muted/40 p-3">
            <div className="mb-1 text-[11px] font-semibold text-muted-foreground">
              {tx("معاينة نص الإشعار", "Rendered Preview")}
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed">{previewText}</p>
          </div>

          <Button
            type="button"
            className="w-full"
            disabled={testing || !testPhone.trim()}
            onClick={() => void handleSendTest()}
          >
            {testing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {tx("إرسال إشعار تجريبي الآن", "Send Test Notification")}
          </Button>
        </section>
      </div>

      {/* Automation Event Rules */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">
              {tx("قواعد الإشعارات التلقائية حسب الحدث", "Event Automation Rules")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tx(
                "اختر لكل حدث هل يُرسل كرسالة نصية مباشرة (داخل نافذة 24 ساعة) أم كقالب Meta معتمد (يعمل في أي وقت خارج نافذة 24 ساعة).",
                "Choose between direct text (24h window) or Meta-approved utility templates (works anytime).",
              )}
            </p>
          </div>
          {dirty && (
            <Button type="button" size="sm" disabled={saving} onClick={() => void handleSave()}>
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              {tx("حفظ التعديلات", "Save Changes")}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {WA_NOTIFICATION_EVENTS.map((ev) => {
            const rule = draft.rules[ev.id];
            return (
              <div key={ev.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold">{tx(ev.labelAr, ev.labelEn)}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {tx(ev.descAr, ev.descEn)}
                    </p>
                  </div>
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={rule.enabled}
                      onChange={(e) => updateRule(ev.id, { enabled: e.target.checked })}
                    />
                    {rule.enabled ? tx("مفعّل", "On") : tx("متوقف", "Off")}
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <Field label={tx("وضع الإرسال", "Delivery Mode")}>
                    <select
                      value={rule.mode}
                      onChange={(e) =>
                        updateRule(ev.id, { mode: e.target.value as WADeliveryMode })
                      }
                      className={selectCls}
                    >
                      <option value="text">{tx("رسالة نصية مباشرة", "Direct Text")}</option>
                      <option value="template">{tx("قالب Meta معتمد", "Meta Template")}</option>
                    </select>
                  </Field>

                  <Field label={tx("اسم قالب Meta", "Meta Template Name")}>
                    {approvedTemplates.length > 0 ? (
                      <select
                        value={rule.templateName}
                        onChange={(e) => {
                          const found = approvedTemplates.find((t) => t.name === e.target.value);
                          updateRule(ev.id, {
                            templateName: e.target.value,
                            ...(found ? { templateLanguage: found.language } : {}),
                          });
                        }}
                        className={`${selectCls} font-mono text-xs`}
                        dir="ltr"
                      >
                        <option value={rule.templateName}>{rule.templateName}</option>
                        {approvedTemplates
                          .filter((t) => t.name !== rule.templateName)
                          .map((t) => (
                            <option key={t.id} value={t.name}>
                              {t.name} ({t.language})
                            </option>
                          ))}
                      </select>
                    ) : (
                      <input
                        dir="ltr"
                        value={rule.templateName}
                        onChange={(e) => updateRule(ev.id, { templateName: e.target.value })}
                        className={`${inputCls} font-mono text-xs`}
                      />
                    )}
                  </Field>

                  <Field label={tx("لغة القالب", "Language")}>
                    <select
                      value={rule.templateLanguage}
                      onChange={(e) => updateRule(ev.id, { templateLanguage: e.target.value })}
                      className={selectCls}
                    >
                      <option value="ar">ar</option>
                      <option value="en_US">en_US</option>
                    </select>
                  </Field>
                </div>

                <Field label={tx("صيغة الرسالة", "Message Template")}>
                  <textarea
                    rows={3}
                    value={rule.messageTemplate}
                    onChange={(e) => updateRule(ev.id, { messageTemplate: e.target.value })}
                    className={`${textareaCls} text-xs leading-relaxed`}
                  />
                </Field>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    {tx("المتغيرات المتاحة:", "Variables:")}
                  </span>
                  {ev.variables.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() =>
                        updateRule(ev.id, {
                          messageTemplate: `${rule.messageTemplate} {{${v.key}}}`,
                        })
                      }
                      className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:border-primary hover:text-primary"
                      title={v.labelAr}
                      dir="ltr"
                    >
                      {`{{${v.key}}}`}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Delivery Audit Log */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-bold">
              {tx("سجل إشعارات واتساب التلقائية", "WhatsApp Notification Delivery Log")} (
              {logs.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              {tx(
                "توثيق لكل إشعار تلقائي أو يدوي مع حالة Meta ومعرّف الرسالة",
                "Audit trail of every automated and manual WhatsApp Cloud API dispatch",
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void statusQuery.refetch()}
            disabled={statusQuery.isFetching}
          >
            <RefreshCw className={`size-3.5 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
            {tx("تحديث", "Refresh")}
          </Button>
        </div>

        {logs.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            {tx(
              "لم يتم إرسال أي إشعارات بعد — جرّب إرسال إشعار تجريبي أو إرسال مستند للتوقيع.",
              "No notifications sent yet — send a test message or dispatch a document for signing.",
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{tx("الحدث", "Event")}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">
                    {tx("المستلم والرقم", "Recipient")}
                  </th>
                  <th className="px-4 py-2.5 text-start font-semibold">{tx("الحالة", "Status")}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">
                    {tx("المعاينة / النتيجة", "Preview / Result")}
                  </th>
                  <th className="px-4 py-2.5 text-start font-semibold">{tx("التوقيت", "Time")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => {
                  const meta = EVENT_LABEL_MAP[log.event];
                  return (
                    <tr key={log.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        <div className="font-semibold">
                          {meta ? tx(meta.labelAr, meta.labelEn) : log.event}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {log.mode === "template"
                            ? `Meta: ${log.templateName ?? "—"}`
                            : tx("نص مباشر", "Direct text")}
                          {log.refId ? ` · ${log.refId}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        <div className="font-medium">{log.recipientName || "—"}</div>
                        <div className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                          {log.phone}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        {log.status === "sent" ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                            <CheckCircle2 className="size-3.5" />
                            {tx("تم الإرسال", "Sent")}
                          </span>
                        ) : log.status === "skipped" ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                            <Clock className="size-3.5" />
                            {tx("تم التخطي", "Skipped")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                            <XCircle className="size-3.5" />
                            {tx("فشل", "Failed")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 align-top max-w-md">
                        <p className="line-clamp-2 text-muted-foreground">{log.preview}</p>
                        {log.waMessageId && (
                          <p className="mt-0.5 font-mono text-[10px] text-emerald-600" dir="ltr">
                            wamid: {log.waMessageId}
                          </p>
                        )}
                        {log.error && (
                          <p className="mt-0.5 text-[11px] text-destructive">{log.error}</p>
                        )}
                      </td>
                      <td
                        className="px-4 py-2.5 align-top whitespace-nowrap font-mono text-[11px] text-muted-foreground"
                        dir="ltr"
                      >
                        {new Date(log.createdAt).toLocaleString("en-GB", {
                          month: "short",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
