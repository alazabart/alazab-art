import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, Clock, Download, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { ThemeToggle } from "@/components/ThemeToggle";
import { Brand } from "@/components/sign/Brand";
import { PublicFooter } from "@/components/layout/PublicFooter";
import PdfPages from "@/components/sign/PdfPages";
import SignaturePad from "@/components/sign/SignaturePad";
import { isAwaitingSignatures } from "@/lib/sign/lifecycle";
import { approvalPng, textToPng } from "@/lib/sign/render";
import {
  declinePublicSignatureFn,
  getPublicSignSessionFn,
  submitPublicSignatureFn,
} from "@/lib/sign/sign.functions";
import {
  FIELD_DEFS,
  IMAGE_FIELDS,
  ROLE_LABEL,
  STATUS_LABEL,
  TEXT_FIELDS,
  type FieldType,
  type PortalField,
} from "@/lib/sign/types";
import { cn } from "@/lib/utils";

interface Value {
  image?: string;
  text?: string;
  checked?: boolean;
}

const ERRORS: Record<string, string> = {
  missing_fields: "أكمل الحقول الإلزامية أولاً",
  not_your_turn: "لم يحن دورك في التوقيع بعد",
  already_done: "سبق أن سجّلت ردك على هذا المستند",
  closed: "هذا المستند لم يعد متاحاً للتوقيع",
  invalid_image: "صورة التوقيع غير صالحة، أعد المحاولة",
};

export function SignPortalPage({ token }: { token: string }) {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<string, Value>>({});
  const [openField, setOpenField] = useState<PortalField | null>(null);
  const [textDraft, setTextDraft] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const lastMark = useRef<Partial<Record<FieldType, string>>>({});

  const query = useQuery({
    queryKey: ["sign-session", token],
    enabled: Boolean(token),
    queryFn: () => getPublicSignSessionFn({ data: { token } }),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 10 * 60 * 1000,
  });

  const s = query.data;
  const mine = useMemo(
    () => (s?.fields ?? []).filter((f) => f.mine && !FIELD_DEFS[f.type].system),
    [s],
  );

  const isFilled = (f: PortalField) => {
    const v = values[f.id];
    if (f.type === "date") return true;
    if (f.type === "checkbox" || f.type === "approval") return v?.checked === true;
    if (IMAGE_FIELDS.includes(f.type)) return Boolean(v?.image);
    return Boolean(v?.text?.trim());
  };
  const requiredLeft = mine.filter((f) => f.required && !isFilled(f));

  const shell = (children: React.ReactNode) => (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" aria-label="العزب ارت — ALAZAB ART">
            <Brand />
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
      <PublicFooter />
    </div>
  );

  const card = (icon: React.ReactNode, title: string, body?: React.ReactNode) =>
    shell(
      <div className="mx-auto mt-10 max-w-md rounded-xl border bg-card p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
          {icon}
        </div>
        <h1 className="text-lg font-semibold">{title}</h1>
        {body && <div className="mt-2 space-y-3 text-sm text-muted-foreground">{body}</div>}
      </div>,
    );

  if (query.isLoading) {
    return shell(
      <p className="py-20 text-center text-sm text-muted-foreground">جارٍ فتح المستند…</p>,
    );
  }
  if (query.error || !s) {
    return card(
      <XCircle className="h-7 w-7 text-destructive" />,
      "الرابط غير صالح",
      <p>تأكد من الرابط المرسل إليك أو اطلب رابطاً جديداً من مرسل المستند.</p>,
    );
  }

  const { document: doc, recipient: rec } = s;
  const finished = doc.status === "completed" || doc.status === "archived";

  if (rec.status === "signed" || finished) {
    return card(
      <CheckCircle2 className="h-7 w-7 text-success" />,
      finished ? "اكتمل توقيع المستند" : "تم تسجيل توقيعك",
      <>
        <p dir="auto">
          {doc.title} · <span dir="ltr">{doc.doc_no}</span>
        </p>
        {finished ? (
          <>
            {s.final_url && (
              <Button asChild>
                <a href={s.final_url} download={`${doc.doc_no}-signed.pdf`}>
                  <Download className="me-1 h-4 w-4" />
                  تنزيل النسخة النهائية
                </a>
              </Button>
            )}
            {doc.verify_code && (
              <p>
                <Link
                  className="text-primary underline-offset-4 hover:underline"
                  to="/verify/$code"
                  params={{ code: doc.verify_code }}
                >
                  التحقق من صحة المستند
                </Link>
              </p>
            )}
          </>
        ) : (
          <p>ستتوفر النسخة النهائية من هذا الرابط بعد توقيع بقية الأطراف.</p>
        )}
      </>,
    );
  }
  if (rec.status === "declined") {
    return card(<XCircle className="h-7 w-7 text-destructive" />, "سجّلت رفضك لهذا المستند");
  }
  if (!isAwaitingSignatures(doc.status)) {
    return card(
      <XCircle className="h-7 w-7 text-destructive" />,
      `هذا المستند ${STATUS_LABEL[doc.status]}`,
      <p>لم يعد متاحاً للتوقيع.{doc.reason ? ` السبب: ${doc.reason}` : ""}</p>,
    );
  }
  if (!s.my_turn) {
    return card(
      <Clock className="h-7 w-7 text-warning" />,
      "لم يحن دورك بعد",
      <p>هذا المستند يُوقَّع بالترتيب. سيُفتح لك الرابط نفسه بعد توقيع الأطراف التي تسبقك.</p>,
    );
  }

  const setValue = (id: string, v: Value) => {
    setValues((p) => ({ ...p, [id]: { ...p[id], ...v } }));
    setMissing((m) => m.filter((x) => x !== id));
  };

  const tapField = (f: PortalField) => {
    if (f.type === "date") return;
    if (f.type === "checkbox" || f.type === "approval") {
      setValue(f.id, { checked: !values[f.id]?.checked });
      return;
    }
    if (IMAGE_FIELDS.includes(f.type)) {
      const reuse = lastMark.current[f.type];
      if (reuse && !values[f.id]?.image) {
        setValue(f.id, { image: reuse });
        return;
      }
      setOpenField(f);
      return;
    }
    setTextDraft(values[f.id]?.text ?? (f.type === "full_name" ? rec.name : ""));
    setOpenField(f);
  };

  const submit = async () => {
    if (requiredLeft.length) {
      setMissing(requiredLeft.map((f) => f.id));
      window.document
        .querySelector(`[data-field-id="${requiredLeft[0]!.id}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error(`بقي ${requiredLeft.length} حقل إلزامي`);
      return;
    }
    if (!consent) {
      toast.error("وافق على الإقرار أولاً");
      return;
    }
    setBusy(true);
    try {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(
        new Date(),
      );
      const payload: Array<{
        field_id: string;
        image?: string;
        text?: string;
        checked?: boolean;
      }> = [];
      for (const f of mine) {
        const v = values[f.id] ?? {};
        if (IMAGE_FIELDS.includes(f.type)) {
          payload.push(v.image ? { field_id: f.id, image: v.image } : { field_id: f.id });
        } else if (TEXT_FIELDS.includes(f.type)) {
          const text = v.text?.trim();
          payload.push(
            text
              ? { field_id: f.id, text, image: await textToPng(text, f.width, f.height) }
              : { field_id: f.id },
          );
        } else if (f.type === "checkbox") {
          payload.push({ field_id: f.id, checked: v.checked === true });
        } else if (f.type === "approval") {
          payload.push(
            v.checked
              ? { field_id: f.id, image: await approvalPng(rec.name, today, f.width, f.height) }
              : { field_id: f.id },
          );
        }
      }

      const res = await submitPublicSignatureFn({
        data: { token, consent: true, values: payload },
      });
      if (!res.ok) {
        toast.error(ERRORS[res.code] ?? "تعذر إرسال التوقيع، حاول مرة أخرى");
        return;
      }
      toast.success(
        res.completed ? "اكتمل توقيع المستند وصدرت النسخة النهائية" : "تم تسجيل توقيعك",
      );
      await qc.invalidateQueries({ queryKey: ["sign-session", token] });
    } catch {
      toast.error("تعذر إرسال التوقيع، حاول مرة أخرى");
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    if (reason.trim().length < 3) {
      toast.error("اكتب سبب الرفض");
      return;
    }
    setBusy(true);
    try {
      const res = await declinePublicSignatureFn({ data: { token, reason: reason.trim() } });
      if (!res.ok) {
        toast.error(ERRORS[res.code] ?? "تعذر تسجيل الرفض");
        return;
      }
      setDeclineOpen(false);
      await qc.invalidateQueries({ queryKey: ["sign-session", token] });
    } catch {
      toast.error("تعذر تسجيل الرفض");
    } finally {
      setBusy(false);
    }
  };

  const isMark = openField && IMAGE_FIELDS.includes(openField.type);

  return shell(
    <div className="space-y-4 pb-40">
      <div className="rounded-xl border bg-card p-4">
        <h1 className="text-xl font-bold" dir="auto">
          {doc.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <span dir="ltr">{doc.doc_no}</span> · مرحباً {rec.name}، أنت {ROLE_LABEL[rec.role]} في هذا
          المستند.
        </p>
        {doc.message && (
          <p className="mt-3 rounded-md bg-muted p-3 text-sm" dir="auto">
            {doc.message}
          </p>
        )}
        <p className="mt-3 text-sm">اضغط على كل حقل مظلل لتعبئته، ثم اضغط «توقيع وإرسال».</p>
      </div>

      <div className="rounded-xl border bg-muted/40 p-2 sm:p-3">
        <PdfPages
          file={s.pdf_url}
          renderOverlay={(page, scale) =>
            s.fields
              .filter((f) => f.page === page)
              .map((f) => {
                const style = {
                  left: f.x * scale,
                  top: f.y * scale,
                  width: f.width * scale,
                  height: f.height * scale,
                  fontSize: Math.max(8, Math.min(13, f.height * scale * 0.4)),
                };
                const def = FIELD_DEFS[f.type];
                if (!f.mine || def.system) {
                  return (
                    <div
                      key={f.id}
                      className={cn(
                        "absolute flex items-center justify-center",
                        !f.value_image &&
                          "border border-dashed border-muted-foreground/40 bg-muted/50 text-muted-foreground",
                      )}
                      style={style}
                    >
                      {f.value_image ? (
                        <img src={f.value_image} alt="" className="h-full w-full object-contain" />
                      ) : f.value_text && f.type !== "checkbox" ? (
                        <span dir="ltr">{f.value_text}</span>
                      ) : f.type === "checkbox" && f.value_text === "true" ? (
                        <Check className="h-full w-full" />
                      ) : def.system ? (
                        <span className="truncate px-0.5" dir="ltr">
                          {f.type === "doc_id" ? doc.doc_no : "QR"}
                        </span>
                      ) : null}
                    </div>
                  );
                }
                const v = values[f.id];
                const filled = isFilled(f);
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-field-id={f.id}
                    onClick={() => tapField(f)}
                    aria-label={`${f.label || def.label}${f.required ? " (إلزامي)" : ""}`}
                    aria-pressed={
                      f.type === "checkbox" || f.type === "approval"
                        ? v?.checked === true
                        : undefined
                    }
                    className={cn(
                      "absolute flex items-center justify-center overflow-hidden rounded-sm border-2 leading-tight transition-colors",
                      filled
                        ? "border-success bg-success/5"
                        : "border-accent bg-accent/20 text-accent-foreground",
                      missing.includes(f.id) && "border-destructive bg-destructive/15",
                      f.type === "date" && "cursor-default",
                    )}
                    style={style}
                  >
                    {v?.image ? (
                      <img src={v.image} alt="" className="h-full w-full object-contain" />
                    ) : f.type === "checkbox" ? (
                      v?.checked ? (
                        <Check className="h-full w-full text-success" />
                      ) : null
                    ) : f.type === "approval" ? (
                      <span className={cn("font-bold", v?.checked && "text-success")}>
                        {v?.checked ? "معتمد ✓" : "اضغط للاعتماد"}
                      </span>
                    ) : f.type === "date" ? (
                      <span className="text-muted-foreground">تاريخ التوقيع</span>
                    ) : v?.text ? (
                      <span className="truncate px-1 text-foreground" dir="auto">
                        {v.text}
                      </span>
                    ) : (
                      <span className="truncate px-1 font-medium">
                        {f.label || def.label}
                        {f.required ? " *" : ""}
                      </span>
                    )}
                  </button>
                );
              })
          }
        />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto max-w-5xl space-y-3 px-4 py-3">
          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              className="mt-0.5"
              checked={consent}
              onCheckedChange={(v) => setConsent(v === true)}
              aria-label="الموافقة على التوقيع إلكترونياً"
            />
            <span>
              أقرّ بأنني اطّلعت على المستند وأوافق على توقيعه إلكترونياً، وأن هذا التوقيع يعبّر عن
              موافقتي.
              <span className="block text-xs text-muted-foreground">
                هذا توقيع إلكتروني مرئي يُوثَّق بسجل تدقيق (الوقت وعنوان الشبكة)، وليس توقيعاً رقمياً
                بشهادة.
              </span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground" role="status">
              {requiredLeft.length
                ? `بقي ${requiredLeft.length} من ${mine.filter((f) => f.required).length} حقول إلزامية`
                : "اكتملت الحقول الإلزامية"}
            </span>
            <Button
              variant="outline"
              className="ms-auto text-destructive"
              onClick={() => setDeclineOpen(true)}
              disabled={busy}
            >
              رفض
            </Button>
            <Button onClick={() => void submit()} disabled={busy}>
              {busy ? "جارٍ الإرسال…" : "توقيع وإرسال"}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={Boolean(openField)} onOpenChange={(o) => !o && setOpenField(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {openField && (openField.label || FIELD_DEFS[openField.type].label)}
            </DialogTitle>
            <DialogDescription>
              {isMark ? "اختر طريقة إضافة العلامة." : "اكتب القيمة كما يجب أن تظهر في المستند."}
            </DialogDescription>
          </DialogHeader>
          {openField && isMark && (
            <SignaturePad
              kind={openField.type as "signature" | "initials" | "stamp"}
              defaultName={rec.name}
              companyStamp={s.company_stamp}
              onDone={(png) => {
                lastMark.current[openField.type] = png;
                setValue(openField.id, { image: png });
                setOpenField(null);
              }}
            />
          )}
          {openField && !isMark && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                setValue(openField.id, { text: textDraft });
                setOpenField(null);
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="field-text">{FIELD_DEFS[openField.type].label}</Label>
                <Input
                  id="field-text"
                  autoFocus
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  maxLength={120}
                  dir="auto"
                />
              </div>
              <DialogFooter>
                <Button type="submit">حفظ</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>رفض التوقيع</DialogTitle>
            <DialogDescription>سيُبلَّغ مرسل المستند بسبب الرفض ويتوقف طلب التوقيع.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="decline-reason">سبب الرفض</Label>
            <Textarea
              id="decline-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={1000}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineOpen(false)}>
              رجوع
            </Button>
            <Button variant="destructive" onClick={() => void decline()} disabled={busy}>
              تأكيد الرفض
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>,
  );
}

export default SignPortalPage;
