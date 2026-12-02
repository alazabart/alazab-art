import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Archive,
  ArrowRight,
  Ban,
  Check,
  Copy,
  Download,
  FileX2,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, ToneBadge } from "@/components/sign/StatusBadge";
import { sendWANotificationFn } from "@/lib/whatsapp/notifications.functions";
import { meQuery } from "@/lib/files/queries";
import {
  MAIN_FLOW,
  isAwaitingSignatures,
  isEditable,
  requiresReason,
  userCanSet,
  type DocStatus,
} from "@/lib/sign/lifecycle";
import {
  deleteSignDraftFn,
  getSignDetailFn,
  getSignDownloadUrlFn,
  logSignEventFn,
  retryFinalizeSignDocumentFn,
  updateSignStatusFn,
} from "@/lib/sign/sign.functions";
import {
  EVENT_LABEL,
  RECIPIENT_STATUS_LABEL,
  ROLE_LABEL,
  STATUS_LABEL,
  fmtDateTime,
  signUrl,
} from "@/lib/sign/types";
import { cn } from "@/lib/utils";

const ACTION_TEXT: Partial<Record<DocStatus, { title: string; desc: string; confirm: string }>> = {
  cancelled: {
    title: "إلغاء المستند",
    desc: "سيتوقف طلب التوقيع ولن يتمكن أي طرف من التوقيع بعد الآن.",
    confirm: "تأكيد الإلغاء",
  },
  revoked: {
    title: "إبطال المستند المكتمل",
    desc: "سيظهر المستند كمُبطل عند التحقق منه. لا يمكن التراجع عن الإبطال.",
    confirm: "تأكيد الإبطال",
  },
  archived: {
    title: "أرشفة المستند",
    desc: "يُنقل المستند المكتمل إلى الأرشيف ويبقى قابلاً للتحقق والتنزيل.",
    confirm: "أرشفة",
  },
};

export function SignDocumentDetailPage({ docId }: { docId: string }) {
  const { data: me } = useSuspenseQuery(meQuery());
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [action, setAction] = useState<
    "draft" | "prepared" | "sent" | "cancelled" | "archived" | "revoked" | null
  >(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [sendingWaId, setSendingWaId] = useState<string | null>(null);
  const [waPrompt, setWaPrompt] = useState<{
    id: string;
    name: string;
    token: string;
    phone: string;
  } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const query = useQuery({
    queryKey: ["sign-document", docId],
    enabled: Boolean(docId),
    refetchInterval: (q) =>
      q.state.data && isAwaitingSignatures(q.state.data.doc.status) ? 15000 : false,
    queryFn: () => getSignDetailFn({ data: { docId } }),
  });

  if (query.isLoading) {
    return <p className="py-20 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>;
  }
  if (query.error) {
    return <p className="py-20 text-center text-sm text-destructive">تعذر تحميل المستند.</p>;
  }
  if (!query.data) {
    return <p className="py-20 text-center text-sm text-muted-foreground">المستند غير موجود.</p>;
  }

  const { doc, recipients, events } = query.data;
  const canEditOwner = doc.owner_id === me?.id || Boolean(me?.isAdmin);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["sign-document", docId] });
    void qc.invalidateQueries({ queryKey: ["sign-documents"] });
  };

  const runAction = async () => {
    if (!action) return;
    if (requiresReason(action) && reason.trim().length < 3) {
      toast.error("اكتب سبباً واضحاً");
      return;
    }
    setBusy(true);
    try {
      await updateSignStatusFn({
        data: { docId: doc.id, nextStatus: action, reason: reason.trim() || null },
      });
      setAction(null);
      setReason("");
      toast.success("تم تحديث حالة المستند");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر تنفيذ الإجراء");
    } finally {
      setBusy(false);
    }
  };

  const download = async (which: "original" | "final") => {
    try {
      const { url, fileName } = await getSignDownloadUrlFn({ data: { docId: doc.id, which } });
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
      refresh();
    } catch {
      toast.error("تعذر تجهيز الملف للتنزيل");
    }
  };

  const copyLink = async (rid: string, token: string, name: string) => {
    await navigator.clipboard.writeText(signUrl(token));
    setCopied(rid);
    toast.success("نُسخ رابط التوقيع");
    void logSignEventFn({
      data: { docId: doc.id, kind: "link_copied", details: { recipient: name } },
    }).then(() => qc.invalidateQueries({ queryKey: ["sign-document", docId] }));
  };

  const sendWhatsAppLink = async (rid: string, token: string, name: string, phone: string) => {
    setSendingWaId(rid);
    try {
      const res = await sendWANotificationFn({
        data: {
          event: "sign_request",
          phone: phone.trim(),
          recipientName: name,
          variables: {
            recipient_name: name,
            doc_title: doc.title,
            doc_no: doc.doc_no,
            link: signUrl(token),
          },
          trigger: "manual",
          refId: doc.doc_no,
        },
      });
      if (res.status === "sent") {
        toast.success(`تم إرسال رابط التوقيع عبر واتساب إلى ${name}`);
        setWaPrompt(null);
      } else {
        toast.error(res.error || "تعذر إرسال رسالة واتساب");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر إرسال رسالة واتساب");
    } finally {
      setSendingWaId(null);
    }
  };

  const retry = async () => {
    setBusy(true);
    try {
      const res = await retryFinalizeSignDocumentFn({ data: { docId: doc.id } });
      if (res.doc.status === "completed") {
        toast.success("صدرت النسخة النهائية بنجاح");
      } else {
        toast.error("تعذر إصدار النسخة النهائية");
      }
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر إصدار النسخة النهائية");
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    setConfirmDeleteOpen(true);
  };

  const confirmRemove = async () => {
    setConfirmDeleteOpen(false);
    try {
      await deleteSignDraftFn({ data: { docId: doc.id } });
      await qc.invalidateQueries({ queryKey: ["sign-documents"] });
      toast.success("تم حذف المسودة");
      void navigate({ to: "/files/sign" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر الحذف");
    }
  };

  const flowIndex = MAIN_FLOW.indexOf(doc.status);
  const offFlow = flowIndex === -1;
  const linksActive = isAwaitingSignatures(doc.status);
  const nextUp = doc.sequential ? recipients.find((r) => r.status !== "signed")?.id : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-2">
            <Link
              to="/files/sign"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              العودة إلى قائمة التوقيعات
            </Link>
          </div>
          <h1 className="text-2xl font-bold" dir="auto">
            {doc.title}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span dir="ltr">{doc.doc_no}</span>
            <StatusBadge status={doc.status} />
            {doc.expires_at && linksActive && <span>ينتهي {fmtDateTime(doc.expires_at)}</span>}
          </p>
          {offFlow && doc.last_status_reason && (
            <p className="mt-2 text-sm text-destructive">السبب: {doc.last_status_reason}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {canEditOwner && isEditable(doc.status) && (
            <Button asChild>
              <Link to="/files/sign/$docId/edit" params={{ docId: doc.id }}>
                <Pencil className="me-1 h-4 w-4" />
                تعديل الإعداد
              </Link>
            </Button>
          )}
          {doc.final_path && (
            <Button onClick={() => void download("final")}>
              <Download className="me-1 h-4 w-4" />
              النسخة النهائية
            </Button>
          )}
          <Button variant="outline" onClick={() => void download("original")}>
            <Download className="me-1 h-4 w-4" />
            الأصل
          </Button>
          {doc.status === "failed" && (
            <Button variant="outline" onClick={() => void retry()} disabled={busy}>
              <RefreshCw className="me-1 h-4 w-4" />
              إعادة الإصدار
            </Button>
          )}
          {userCanSet(doc.status, "archived") && (
            <Button variant="outline" onClick={() => setAction("archived")}>
              <Archive className="me-1 h-4 w-4" />
              أرشفة
            </Button>
          )}
          {userCanSet(doc.status, "revoked") && (
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setAction("revoked")}
            >
              <FileX2 className="me-1 h-4 w-4" />
              إبطال
            </Button>
          )}
          {userCanSet(doc.status, "cancelled") && !isEditable(doc.status) && (
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setAction("cancelled")}
            >
              <Ban className="me-1 h-4 w-4" />
              إلغاء
            </Button>
          )}
          {canEditOwner && isEditable(doc.status) && (
            <Button variant="outline" className="text-destructive" onClick={() => void remove()}>
              <Trash2 className="me-1 h-4 w-4" />
              حذف المسودة
            </Button>
          )}
        </div>
      </div>

      <ol className="flex flex-wrap gap-2" aria-label="دورة حياة المستند">
        {MAIN_FLOW.map((s, i) => (
          <li
            key={s}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs",
              !offFlow && i < flowIndex && "border-success/30 bg-success/10 text-success",
              !offFlow && i === flowIndex && "border-primary bg-primary text-primary-foreground",
              (offFlow || i > flowIndex) && "bg-card text-muted-foreground",
            )}
            aria-current={i === flowIndex ? "step" : undefined}
          >
            {!offFlow && i < flowIndex && <Check className="h-3 w-3" />}
            {STATUS_LABEL[s]}
          </li>
        ))}
        {offFlow && (
          <li className="rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-xs text-destructive">
            {STATUS_LABEL[doc.status]}
          </li>
        )}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="rounded-xl border bg-card">
            <h2 className="border-b px-4 py-3 font-semibold">
              الأطراف {doc.sequential ? "(بالترتيب)" : "(بأي ترتيب)"}
            </h2>
            {recipients.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">لم تُضف أطراف بعد.</p>
            ) : (
              <ul className="divide-y">
                {recipients.map((r, i) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium" dir="auto">
                        {r.name}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          · {ROLE_LABEL[r.role]}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.email && <span dir="ltr">{r.email}</span>}
                        {r.email && r.phone && " · "}
                        {r.phone && <span dir="ltr">{r.phone}</span>}
                        {r.signed_at && <> · وقّع {fmtDateTime(r.signed_at)}</>}
                        {r.status === "declined" && <> · {r.decline_reason}</>}
                      </p>
                    </div>
                    <ToneBadge
                      tone={
                        r.status === "signed"
                          ? "success"
                          : r.status === "declined"
                            ? "danger"
                            : r.status === "viewed"
                              ? "warning"
                              : "neutral"
                      }
                    >
                      {linksActive && r.status === "sent" && nextUp && nextUp !== r.id
                        ? "ينتظر دوره"
                        : RECIPIENT_STATUS_LABEL[r.status]}
                    </ToneBadge>
                    {linksActive && (r.status === "sent" || r.status === "viewed") && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={sendingWaId === r.id}
                          onClick={() => {
                            if (r.phone?.trim()) {
                              void sendWhatsAppLink(r.id, r.token, r.name, r.phone);
                            } else {
                              setWaPrompt({ id: r.id, name: r.name, token: r.token, phone: "" });
                            }
                          }}
                          className="border-emerald-600/30 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                        >
                          {sendingWaId === r.id ? (
                            <Loader2 className="me-1 h-4 w-4 animate-spin" />
                          ) : (
                            <MessageCircle className="me-1 h-4 w-4" />
                          )}
                          إرسال واتساب
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void copyLink(r.id, r.token, r.name)}
                        >
                          {copied === r.id ? (
                            <Check className="me-1 h-4 w-4" />
                          ) : (
                            <Copy className="me-1 h-4 w-4" />
                          )}
                          نسخ الرابط
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {linksActive && (
              <p className="border-t px-4 py-3 text-xs text-muted-foreground">
                رابط كل طرف خاص به وحده. أرسله إليه مباشرة ولا تشاركه مع غيره.
              </p>
            )}
          </section>

          <section className="rounded-xl border bg-card p-4 text-sm">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              سلامة المستند
            </h2>
            <dl className="space-y-2">
              <div>
                <dt className="text-xs text-muted-foreground">بصمة الأصل (SHA-256)</dt>
                <dd className="break-all font-mono text-xs" dir="ltr">
                  {doc.original_sha256}
                </dd>
              </div>
              {doc.final_sha256 && (
                <div>
                  <dt className="text-xs text-muted-foreground">بصمة النسخة النهائية (SHA-256)</dt>
                  <dd className="break-all font-mono text-xs" dir="ltr">
                    {doc.final_sha256}
                  </dd>
                </div>
              )}
              {doc.final_sha256 && (
                <div>
                  <dt className="text-xs text-muted-foreground">رمز التحقق</dt>
                  <dd>
                    <Link
                      className="font-mono text-primary underline-offset-4 hover:underline"
                      dir="ltr"
                      to="/verify/$code"
                      params={{ code: doc.verify_code }}
                    >
                      {doc.verify_code}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              التوقيعات هنا توقيعات إلكترونية مرئية موثّقة بسجل التدقيق والبصمة، وليست توقيعاً رقمياً
              بشهادة X.509.
            </p>
          </section>
        </div>

        <section className="rounded-xl border bg-card">
          <h2 className="border-b px-4 py-3 font-semibold">سجل التدقيق</h2>
          <ol className="max-h-[640px] divide-y overflow-y-auto">
            {events.map((e) => (
              <li key={e.id} className="px-4 py-3 text-sm">
                <p className="font-medium">
                  {EVENT_LABEL[e.kind] ?? e.kind}
                  {e.kind === "status_changed" && e.from_status && e.to_status && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      : {STATUS_LABEL[e.from_status]} ←{" "}
                      <span className="text-foreground">{STATUS_LABEL[e.to_status]}</span>
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmtDateTime(e.created_at)} · {e.actor_name || "—"}
                  {e.ip && (
                    <>
                      {" "}
                      · <span dir="ltr">{e.ip}</span>
                    </>
                  )}
                </p>
                {e.reason && <p className="mt-1 text-xs">السبب: {e.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Dialog
        open={Boolean(action)}
        onOpenChange={(o) => {
          if (!o) {
            setAction(null);
            setReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{action && ACTION_TEXT[action]?.title}</DialogTitle>
            <DialogDescription>{action && ACTION_TEXT[action]?.desc}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="sign-action-reason">
              السبب{action && requiresReason(action) ? " (إلزامي)" : " (اختياري)"}
            </Label>
            <Textarea
              id="sign-action-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>
              رجوع
            </Button>
            <Button
              onClick={() => void runAction()}
              disabled={busy}
              variant={action === "archived" ? "default" : "destructive"}
            >
              {action && ACTION_TEXT[action]?.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(waPrompt)} onOpenChange={(o) => !o && setWaPrompt(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>إرسال رابط التوقيع عبر واتساب</DialogTitle>
            <DialogDescription>
              أدخل رقم واتساب {waPrompt?.name} بالصيغة الدولية لإرسال رابط التوقيع فوراً عبر WhatsApp
              Cloud API.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="wa-recipient-phone">رقم واتساب</Label>
            <Input
              id="wa-recipient-phone"
              dir="ltr"
              value={waPrompt?.phone ?? ""}
              onChange={(e) =>
                setWaPrompt((prev) => (prev ? { ...prev, phone: e.target.value } : null))
              }
              placeholder="201012345678"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaPrompt(null)}>
              إلغاء
            </Button>
            <Button
              disabled={!waPrompt?.phone.trim() || sendingWaId === waPrompt?.id}
              onClick={() =>
                waPrompt &&
                void sendWhatsAppLink(waPrompt.id, waPrompt.token, waPrompt.name, waPrompt.phone)
              }
            >
              {sendingWaId === waPrompt?.id && <Loader2 className="me-1 h-4 w-4 animate-spin" />}
              إرسال الآن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="حذف المسودة"
        description="هل تريد حذف هذه المسودة نهائياً؟ لا يمكن التراجع عن هذا الإجراء."
        confirmLabel="حذف نهائياً"
        cancelLabel="إلغاء"
        onConfirm={confirmRemove}
      />
    </div>
  );
}

export default SignDocumentDetailPage;
