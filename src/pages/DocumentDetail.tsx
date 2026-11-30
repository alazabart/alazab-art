import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Ban, Check, Copy, Download, FileX2, Pencil, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, ToneBadge } from "@/components/sign/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MAIN_FLOW, isAwaitingSignatures, isEditable, requiresReason, userCanSet, type DocStatus } from "@/lib/sign/lifecycle";
import { EVENT_LABEL, RECIPIENT_STATUS_LABEL, ROLE_LABEL, STATUS_LABEL, fmtDateTime, signUrl, type SignDocument } from "@/lib/sign/types";
import { cn } from "@/lib/utils";

const ACTION_TEXT: Partial<Record<DocStatus, { title: string; desc: string; confirm: string }>> = {
  cancelled: { title: "إلغاء المستند", desc: "سيتوقف طلب التوقيع ولن يتمكن أي طرف من التوقيع بعد الآن.", confirm: "تأكيد الإلغاء" },
  revoked: { title: "إبطال المستند المكتمل", desc: "سيظهر المستند كمُبطل عند التحقق منه. لا يمكن التراجع عن الإبطال.", confirm: "تأكيد الإبطال" },
  archived: { title: "أرشفة المستند", desc: "يُنقل المستند المكتمل إلى الأرشيف ويبقى قابلاً للتحقق والتنزيل.", confirm: "أرشفة" },
};

export default function DocumentDetail() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [action, setAction] = useState<DocStatus | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const actor = profile?.full_name || user?.email || "";

  const query = useQuery({
    queryKey: ["sign-document", id],
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && isAwaitingSignatures(q.state.data.doc.status) ? 15000 : false),
    queryFn: async () => {
      await supabase.rpc("sign_expire_due");
      const [doc, recs, events] = await Promise.all([
        supabase.from("sign_documents").select("*").eq("id", id!).maybeSingle(),
        supabase.from("sign_recipients").select("*").eq("document_id", id!).order("sign_order").order("created_at"),
        supabase.from("sign_events").select("*").eq("document_id", id!).order("created_at", { ascending: false }).limit(500),
      ]);
      if (doc.error) throw doc.error;
      if (!doc.data) return null;
      if (recs.error) throw recs.error;
      if (events.error) throw events.error;
      return { doc: doc.data as SignDocument, recipients: recs.data, events: events.data };
    },
  });

  if (query.isLoading) return <p className="py-20 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>;
  if (query.error) return <p className="py-20 text-center text-sm text-destructive">تعذر تحميل المستند.</p>;
  if (!query.data) return <p className="py-20 text-center text-sm text-muted-foreground">المستند غير موجود.</p>;
  const { doc, recipients, events } = query.data;
  const isOwner = doc.owner_id === user?.id;
  const refresh = () => { qc.invalidateQueries({ queryKey: ["sign-document", id] }); qc.invalidateQueries({ queryKey: ["sign-documents"] }); };
  const logEvent = (kind: string, details?: Record<string, string>) =>
    supabase.from("sign_events").insert({ document_id: doc.id, actor_user_id: user!.id, actor_name: actor, kind, details: details ?? null });

  const runAction = async () => {
    if (!action) return;
    if (requiresReason(action) && reason.trim().length < 3) return toast.error("اكتب سبباً واضحاً");
    setBusy(true);
    const { error } = await supabase.from("sign_documents")
      .update({ status: action, last_status_reason: reason.trim() || null, last_actor: actor }).eq("id", doc.id);
    setBusy(false);
    if (error) return toast.error("تعذر تنفيذ الإجراء: " + error.message);
    setAction(null);
    setReason("");
    refresh();
  };

  const download = async (path: string, name: string, which: string) => {
    const { data, error } = await supabase.storage.from("sign-documents").createSignedUrl(path, 120, { download: name });
    if (error) return toast.error("تعذر تجهيز الملف");
    logEvent("downloaded", { file: which });
    window.location.assign(data.signedUrl);
  };

  const copyLink = async (rid: string, token: string, name: string) => {
    await navigator.clipboard.writeText(signUrl(token));
    setCopied(rid);
    toast.success("نُسخ رابط التوقيع");
    logEvent("link_copied", { recipient: name }).then(() => qc.invalidateQueries({ queryKey: ["sign-document", id] }));
  };

  const retry = async () => {
    setBusy(true);
    const { error } = await supabase.functions.invoke("sign-portal", { body: { action: "retry", document_id: doc.id } });
    setBusy(false);
    if (error) toast.error("تعذر إصدار النسخة النهائية"); else toast.success("صدرت النسخة النهائية");
    refresh();
  };

  const remove = async () => {
    if (!window.confirm("حذف هذه المسودة نهائياً؟")) return;
    const { error } = await supabase.from("sign_documents").delete().eq("id", doc.id);
    if (error) return toast.error("تعذر الحذف: " + error.message);
    qc.invalidateQueries({ queryKey: ["sign-documents"] });
    navigate("/");
  };

  const flowIndex = MAIN_FLOW.indexOf(doc.status);
  const offFlow = flowIndex === -1;
  const pdfName = (suffix: string) => `${doc.doc_no}${suffix}.pdf`;
  const linksActive = isAwaitingSignatures(doc.status);
  const nextUp = doc.sequential ? recipients.find((r) => r.status !== "signed")?.id : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold" dir="auto">{doc.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span dir="ltr">{doc.doc_no}</span>
            <StatusBadge status={doc.status} />
            {doc.expires_at && linksActive && <span>ينتهي {fmtDateTime(doc.expires_at)}</span>}
          </p>
          {offFlow && doc.last_status_reason && <p className="mt-2 text-sm text-destructive">السبب: {doc.last_status_reason}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwner && isEditable(doc.status) && <Button asChild><Link to={`/documents/${doc.id}/edit`}><Pencil className="me-1 h-4 w-4" />تعديل الإعداد</Link></Button>}
          {doc.final_path && <Button onClick={() => download(doc.final_path!, pdfName("-signed"), "final")}><Download className="me-1 h-4 w-4" />النسخة النهائية</Button>}
          <Button variant="outline" onClick={() => download(doc.original_path, pdfName("-original"), "original")}><Download className="me-1 h-4 w-4" />الأصل</Button>
          {doc.status === "failed" && <Button variant="outline" onClick={retry} disabled={busy}><RefreshCw className="me-1 h-4 w-4" />إعادة الإصدار</Button>}
          {userCanSet(doc.status, "archived") && <Button variant="outline" onClick={() => setAction("archived")}><Archive className="me-1 h-4 w-4" />أرشفة</Button>}
          {userCanSet(doc.status, "revoked") && <Button variant="outline" className="text-destructive" onClick={() => setAction("revoked")}><FileX2 className="me-1 h-4 w-4" />إبطال</Button>}
          {userCanSet(doc.status, "cancelled") && !isEditable(doc.status) && <Button variant="outline" className="text-destructive" onClick={() => setAction("cancelled")}><Ban className="me-1 h-4 w-4" />إلغاء</Button>}
          {isOwner && isEditable(doc.status) && <Button variant="outline" className="text-destructive" onClick={remove}><Trash2 className="me-1 h-4 w-4" />حذف المسودة</Button>}
        </div>
      </div>

      <ol className="flex flex-wrap gap-2" aria-label="دورة حياة المستند">
        {MAIN_FLOW.map((s, i) => (
          <li key={s} className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs",
            !offFlow && i < flowIndex && "border-success/30 bg-success/10 text-success",
            !offFlow && i === flowIndex && "border-primary bg-primary text-primary-foreground",
            (offFlow || i > flowIndex) && "bg-card text-muted-foreground")}
            aria-current={i === flowIndex ? "step" : undefined}>
            {!offFlow && i < flowIndex && <Check className="h-3 w-3" />}{STATUS_LABEL[s]}
          </li>
        ))}
        {offFlow && <li className="rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-xs text-destructive">{STATUS_LABEL[doc.status]}</li>}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="rounded-lg border bg-card">
            <h2 className="border-b px-4 py-3 font-semibold">الأطراف {doc.sequential ? "(بالترتيب)" : "(بأي ترتيب)"}</h2>
            {recipients.length === 0 ? <p className="p-4 text-sm text-muted-foreground">لم تُضف أطراف بعد.</p> : (
              <ul className="divide-y">
                {recipients.map((r, i) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium" dir="auto">{r.name} <span className="text-xs font-normal text-muted-foreground">· {ROLE_LABEL[r.role]}</span></p>
                      <p className="text-xs text-muted-foreground">
                        {r.email && <span dir="ltr">{r.email}</span>}{r.email && r.phone && " · "}{r.phone && <span dir="ltr">{r.phone}</span>}
                        {r.signed_at && <> · وقّع {fmtDateTime(r.signed_at)}</>}
                        {r.status === "declined" && <> · {r.decline_reason}</>}
                      </p>
                    </div>
                    <ToneBadge tone={r.status === "signed" ? "success" : r.status === "declined" ? "danger" : r.status === "viewed" ? "warning" : "neutral"}>
                      {linksActive && r.status === "sent" && nextUp && nextUp !== r.id ? "ينتظر دوره" : RECIPIENT_STATUS_LABEL[r.status]}
                    </ToneBadge>
                    {linksActive && (r.status === "sent" || r.status === "viewed") && (
                      <Button size="sm" variant="outline" onClick={() => copyLink(r.id, r.token, r.name)}>
                        {copied === r.id ? <Check className="me-1 h-4 w-4" /> : <Copy className="me-1 h-4 w-4" />}نسخ الرابط
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {linksActive && <p className="border-t px-4 py-3 text-xs text-muted-foreground">رابط كل طرف خاص به وحده. أرسله إليه مباشرة ولا تشاركه مع غيره.</p>}
          </section>

          <section className="rounded-lg border bg-card p-4 text-sm">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4" />سلامة المستند</h2>
            <dl className="space-y-2">
              <div><dt className="text-xs text-muted-foreground">بصمة الأصل (SHA-256)</dt><dd className="break-all font-mono text-xs" dir="ltr">{doc.original_sha256}</dd></div>
              {doc.final_sha256 && <div><dt className="text-xs text-muted-foreground">بصمة النسخة النهائية (SHA-256)</dt><dd className="break-all font-mono text-xs" dir="ltr">{doc.final_sha256}</dd></div>}
              {doc.final_sha256 && (
                <div><dt className="text-xs text-muted-foreground">رمز التحقق</dt>
                  <dd><Link className="font-mono text-primary underline-offset-4 hover:underline" dir="ltr" to={`/verify/${doc.verify_code}`}>{doc.verify_code}</Link></dd></div>
              )}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">التوقيعات هنا توقيعات إلكترونية مرئية موثّقة بسجل التدقيق والبصمة، وليست توقيعاً رقمياً بشهادة X.509.</p>
          </section>
        </div>

        <section className="rounded-lg border bg-card">
          <h2 className="border-b px-4 py-3 font-semibold">سجل التدقيق</h2>
          <ol className="max-h-[640px] divide-y overflow-y-auto">
            {events.map((e) => (
              <li key={e.id} className="px-4 py-3 text-sm">
                <p className="font-medium">
                  {EVENT_LABEL[e.kind] ?? e.kind}
                  {e.kind === "status_changed" && <span className="font-normal text-muted-foreground"> : {STATUS_LABEL[e.from_status as DocStatus]} ← <span className="text-foreground">{STATUS_LABEL[e.to_status as DocStatus]}</span></span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmtDateTime(e.created_at)} · {e.actor_name || "—"}{e.ip && <> · <span dir="ltr">{e.ip}</span></>}
                </p>
                {e.reason && <p className="mt-1 text-xs">السبب: {e.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Dialog open={!!action} onOpenChange={(o) => { if (!o) { setAction(null); setReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{action && ACTION_TEXT[action]?.title}</DialogTitle>
            <DialogDescription>{action && ACTION_TEXT[action]?.desc}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reason">السبب{action && requiresReason(action) ? " (إلزامي)" : " (اختياري)"}</Label>
            <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>رجوع</Button>
            <Button onClick={runAction} disabled={busy} variant={action === "archived" ? "default" : "destructive"}>{action && ACTION_TEXT[action]?.confirm}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
