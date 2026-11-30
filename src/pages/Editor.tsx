import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Minus, Plus, Save, Send, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import PdfPages from "@/components/sign/PdfPages";
import { StatusBadge } from "@/components/sign/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MIN_FIELD_SIZE, clampRect, type Rect, type Size } from "@/lib/sign/coords";
import { isEditable } from "@/lib/sign/lifecycle";
import { FIELD_DEFS, FIELD_TYPES, RECIPIENT_COLORS, SYSTEM_COLOR, type FieldType, type SignDocument } from "@/lib/sign/types";
import { cn } from "@/lib/utils";

interface RecDraft { id: string; name: string; email: string; phone: string; role: string; can_use_company_stamp: boolean }
interface FieldDraft extends Rect { id: string; type: FieldType; page: number; required: boolean; label: string; recipient_id: string | null }

const DRAG_TYPE = "application/x-azsign-field";

export default function Editor() {
  const { id } = useParams();
  const { user, profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [recipients, setRecipients] = useState<RecDraft[]>([]);
  const [fields, setFields] = useState<FieldDraft[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [activeRecipient, setActiveRecipient] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(1);
  const [sizes, setSizes] = useState<Size[]>([]);
  const [zoom, setZoom] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [expiryDays, setExpiryDays] = useState("14");
  const [sequential, setSequential] = useState(true);

  const query = useQuery({
    queryKey: ["sign-editor", id],
    enabled: !!id,
    queryFn: async () => {
      const [doc, recs, flds] = await Promise.all([
        supabase.from("sign_documents").select("*").eq("id", id!).maybeSingle(),
        supabase.from("sign_recipients").select("*").eq("document_id", id!).order("sign_order").order("created_at"),
        supabase.from("sign_fields").select("*").eq("document_id", id!),
      ]);
      if (doc.error) throw doc.error;
      if (!doc.data) return null;
      if (recs.error) throw recs.error;
      if (flds.error) throw flds.error;
      const url = await supabase.storage.from("sign-documents").createSignedUrl(doc.data.original_path, 3600);
      if (url.error) throw url.error;
      return { doc: doc.data as SignDocument, recipients: recs.data, fields: flds.data, url: url.data.signedUrl };
    },
  });

  useEffect(() => {
    if (!query.data || loaded) return;
    const d = query.data;
    setRecipients(d.recipients.map((r) => ({ id: r.id, name: r.name, email: r.email ?? "", phone: r.phone ?? "", role: r.role, can_use_company_stamp: r.can_use_company_stamp })));
    setFields(d.fields.map((f) => ({
      id: f.id, type: f.type as FieldType, page: f.page, x: Number(f.x), y: Number(f.y), width: Number(f.width), height: Number(f.height),
      required: f.required, label: f.label ?? "", recipient_id: f.recipient_id,
    })));
    setActiveRecipient(d.recipients[0]?.id ?? null);
    setMessage(d.doc.message ?? "");
    setSequential(d.doc.sequential);
    setLoaded(true);
  }, [query.data, loaded]);

  // Delete key removes the selected field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!selected || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        setFields((fs) => fs.filter((f) => f.id !== selected));
        setSelected(null);
        setDirty(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const colorOf = useMemo(() => {
    const map = new Map(recipients.map((r, i) => [r.id, RECIPIENT_COLORS[i % RECIPIENT_COLORS.length]]));
    return (rid: string | null) => (rid && map.get(rid)) || SYSTEM_COLOR;
  }, [recipients]);

  const problems = useMemo(() => {
    const out: string[] = [];
    if (recipients.length === 0) out.push("أضف طرفاً واحداً على الأقل.");
    recipients.forEach((r, i) => {
      if (!r.name.trim()) out.push(`اكتب اسم الطرف رقم ${i + 1}.`);
      else if (!fields.some((f) => f.recipient_id === r.id)) out.push(`لا يوجد حقل مخصص للطرف «${r.name}».`);
    });
    if (fields.some((f) => !FIELD_DEFS[f.type].system && !f.recipient_id)) out.push("يوجد حقل غير مسند إلى أي طرف.");
    return out;
  }, [recipients, fields]);

  if (query.isLoading) return <p className="py-20 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>;
  if (query.error) return <p className="py-20 text-center text-sm text-destructive">تعذر تحميل المستند.</p>;
  if (!query.data) return <p className="py-20 text-center text-sm text-muted-foreground">المستند غير موجود.</p>;
  const { doc, url } = query.data;
  if (!isEditable(doc.status)) return <Navigate to={`/documents/${doc.id}`} replace />;
  if (doc.owner_id !== user?.id) return <Navigate to={`/documents/${doc.id}`} replace />;

  const touch = () => setDirty(true);
  const updateField = (fid: string, patch: Partial<FieldDraft>) => { setFields((fs) => fs.map((f) => (f.id === fid ? { ...f, ...patch } : f))); touch(); };
  const updateRecipient = (rid: string, patch: Partial<RecDraft>) => { setRecipients((rs) => rs.map((r) => (r.id === rid ? { ...r, ...patch } : r))); touch(); };

  const addRecipient = () => {
    const r: RecDraft = { id: crypto.randomUUID(), name: "", email: "", phone: "", role: "signer", can_use_company_stamp: false };
    setRecipients((rs) => [...rs, r]);
    setActiveRecipient(r.id);
    touch();
  };
  const removeRecipient = (rid: string) => {
    setRecipients((rs) => rs.filter((r) => r.id !== rid));
    setFields((fs) => fs.filter((f) => f.recipient_id !== rid));
    if (activeRecipient === rid) setActiveRecipient(recipients.find((r) => r.id !== rid)?.id ?? null);
    touch();
  };
  const moveRecipient = (index: number, dir: -1 | 1) => {
    setRecipients((rs) => {
      const next = [...rs];
      const j = index + dir;
      if (j < 0 || j >= next.length) return rs;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
    touch();
  };

  const addField = (type: FieldType, page: number, cx?: number, cy?: number) => {
    const def = FIELD_DEFS[type];
    const size = sizes[page - 1];
    if (!size) return;
    const rid = def.system ? null : activeRecipient ?? recipients[0]?.id ?? null;
    if (!def.system && !rid) return toast.error("أضف طرفاً أولاً ثم ضع الحقل");
    const rect = clampRect({ x: (cx ?? size.width / 2) - def.width / 2, y: (cy ?? size.height / 3) - def.height / 2, width: def.width, height: def.height }, size);
    const f: FieldDraft = { id: crypto.randomUUID(), type, page, ...rect, required: true, label: "", recipient_id: rid };
    setFields((fs) => [...fs, f]);
    setSelected(f.id);
    touch();
  };

  const save = async (): Promise<boolean> => {
    if (recipients.some((r) => !r.name.trim())) { toast.error("اكتب اسم كل طرف قبل الحفظ"); return false; }
    setSaving(true);
    try {
      const fieldIds = fields.map((f) => f.id);
      const recIds = recipients.map((r) => r.id);
      const delFields = supabase.from("sign_fields").delete().eq("document_id", doc.id);
      const r1 = await (fieldIds.length ? delFields.not("id", "in", `(${fieldIds.join(",")})`) : delFields);
      if (r1.error) throw r1.error;
      const delRecs = supabase.from("sign_recipients").delete().eq("document_id", doc.id);
      const r2 = await (recIds.length ? delRecs.not("id", "in", `(${recIds.join(",")})`) : delRecs);
      if (r2.error) throw r2.error;
      if (recipients.length) {
        const r3 = await supabase.from("sign_recipients").upsert(recipients.map((r, i) => ({
          id: r.id, document_id: doc.id, name: r.name.trim(), email: r.email.trim() || null, phone: r.phone.trim() || null,
          role: r.role, sign_order: i + 1, can_use_company_stamp: r.can_use_company_stamp,
        })));
        if (r3.error) throw r3.error;
      }
      if (fields.length) {
        const r4 = await supabase.from("sign_fields").upsert(fields.map((f) => ({
          id: f.id, document_id: doc.id, recipient_id: f.recipient_id, type: f.type, page: f.page,
          x: f.x, y: f.y, width: f.width, height: f.height, required: f.required, label: f.label.trim() || null,
        })));
        if (r4.error) throw r4.error;
      }
      const target = problems.length === 0 ? "prepared" : "draft";
      if (target !== doc.status) {
        const r5 = await supabase.from("sign_documents").update({
          status: target, last_actor: profile?.full_name || user?.email, last_status_reason: null,
        }).eq("id", doc.id);
        if (r5.error) throw r5.error;
      }
      setDirty(false);
      await qc.invalidateQueries({ queryKey: ["sign-editor", id] });
      qc.invalidateQueries({ queryKey: ["sign-documents"] });
      return true;
    } catch (err) {
      toast.error("تعذر الحفظ: " + (err instanceof Error ? err.message : (err as { message?: string })?.message ?? ""));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const send = async () => {
    if (problems.length) return;
    if (!(await save())) return;
    const days = Number(expiryDays);
    const { error } = await supabase.from("sign_documents").update({
      status: "sent",
      message: message.trim() || null,
      sequential,
      expires_at: days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null,
      last_actor: profile?.full_name || user?.email,
      last_status_reason: null,
    }).eq("id", doc.id);
    if (error) return toast.error("تعذر الإرسال: " + error.message);
    qc.invalidateQueries({ queryKey: ["sign-documents"] });
    toast.success("أُرسل المستند. انسخ رابط كل طرف من صفحة المستند.");
    navigate(`/documents/${doc.id}`);
  };

  const sel = fields.find((f) => f.id === selected) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{doc.title}</h1>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><span dir="ltr">{doc.doc_no}</span><StatusBadge status={doc.status} /></p>
        </div>
        <Button variant="outline" asChild><Link to={`/documents/${doc.id}`}>تفاصيل المستند</Link></Button>
        <Button variant="outline" onClick={async () => { if (await save()) toast.success("تم الحفظ"); }} disabled={saving || !dirty}>
          <Save className="me-1 h-4 w-4" />{saving ? "جارٍ الحفظ…" : dirty ? "حفظ" : "محفوظ"}
        </Button>
        <Button onClick={() => setSendOpen(true)}><Send className="me-1 h-4 w-4" />إرسال للتوقيع</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_260px]">
        {/* Parties and field palette */}
        <aside className="space-y-4">
          <section className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">الأطراف وترتيب التوقيع</h2>
              <Button size="sm" variant="outline" onClick={addRecipient}><UserPlus className="me-1 h-4 w-4" />إضافة</Button>
            </div>
            {recipients.length === 0 && <p className="text-sm text-muted-foreground">أضف من سيوقّع أو يعتمد هذا المستند.</p>}
            <ol className="space-y-3">
              {recipients.map((r, i) => (
                <li
                  key={r.id}
                  className={cn("rounded-md border p-3", activeRecipient === r.id ? "ring-2 ring-offset-1" : "")}
                  style={{ borderColor: `hsl(${colorOf(r.id)})`, ["--tw-ring-color" as string]: `hsl(${colorOf(r.id)} / 0.5)` }}
                >
                  <div className="mb-2 flex items-center gap-1">
                    <button type="button" className="flex flex-1 items-center gap-2 text-start text-sm font-medium" onClick={() => setActiveRecipient(r.id)} aria-pressed={activeRecipient === r.id}>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs text-white" style={{ background: `hsl(${colorOf(r.id)})` }}>{i + 1}</span>
                      {activeRecipient === r.id ? "الحقول الجديدة لهذا الطرف" : "اختر لإسناد الحقول"}
                    </button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => moveRecipient(i, -1)} disabled={i === 0} aria-label="تقديم الترتيب"><ArrowUp className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => moveRecipient(i, 1)} disabled={i === recipients.length - 1} aria-label="تأخير الترتيب"><ArrowDown className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => removeRecipient(r.id)} aria-label="حذف الطرف"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <div className="space-y-2">
                    <Input value={r.name} onChange={(e) => updateRecipient(r.id, { name: e.target.value })} placeholder="الاسم" aria-label={`اسم الطرف ${i + 1}`} maxLength={120} />
                    <Input value={r.email} onChange={(e) => updateRecipient(r.id, { email: e.target.value })} placeholder="البريد الإلكتروني (اختياري)" dir="ltr" type="email" aria-label={`بريد الطرف ${i + 1}`} />
                    <Input value={r.phone} onChange={(e) => updateRecipient(r.id, { phone: e.target.value })} placeholder="رقم الهاتف (اختياري)" dir="ltr" aria-label={`هاتف الطرف ${i + 1}`} />
                    <Select value={r.role} onValueChange={(v) => updateRecipient(r.id, { role: v })}>
                      <SelectTrigger aria-label={`دور الطرف ${i + 1}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="signer">موقّع</SelectItem>
                        <SelectItem value="approver">معتمِد</SelectItem>
                      </SelectContent>
                    </Select>
                    {isAdmin && (
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Checkbox checked={r.can_use_company_stamp} onCheckedChange={(v) => updateRecipient(r.id, { can_use_company_stamp: v === true })} />
                        يُسمح له باستخدام ختم الشركة المعتمد
                      </label>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-lg border bg-card p-4">
            <h2 className="font-semibold">الحقول</h2>
            <p className="mb-3 text-xs text-muted-foreground">اسحب الحقل إلى الصفحة، أو اضغطه لإضافته إلى الصفحة {activePage}.</p>
            <div className="grid grid-cols-2 gap-2">
              {FIELD_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  draggable
                  onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, t); e.dataTransfer.effectAllowed = "copy"; }}
                  onClick={() => addField(t, activePage)}
                  title={FIELD_DEFS[t].hint}
                  className="cursor-grab rounded-md border bg-background px-2 py-2 text-start text-sm transition-colors hover:border-accent hover:bg-accent/10 active:cursor-grabbing"
                >
                  {FIELD_DEFS[t].label}
                </button>
              ))}
            </div>
          </section>
        </aside>

        {/* Pages */}
        <section className="min-w-0 rounded-lg border bg-muted/40 p-3">
          <div className="mb-3 flex items-center justify-center gap-2">
            <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} aria-label="تصغير"><Minus className="h-4 w-4" /></Button>
            <span className="w-14 text-center text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
            <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)))} aria-label="تكبير"><Plus className="h-4 w-4" /></Button>
          </div>
          <PdfPages
            file={url}
            zoom={zoom}
            onLoaded={setSizes}
            renderOverlay={(page, scale, size) => (
              <div
                className={cn("absolute inset-0", activePage === page && "ring-2 ring-accent/60")}
                onPointerDown={() => { setActivePage(page); setSelected(null); }}
                onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }}
                onDrop={(e) => {
                  const t = e.dataTransfer.getData(DRAG_TYPE) as FieldType;
                  if (!t) return;
                  e.preventDefault();
                  const box = e.currentTarget.getBoundingClientRect();
                  setActivePage(page);
                  addField(t, page, (e.clientX - box.left) / scale, (e.clientY - box.top) / scale);
                }}
              >
                {fields.filter((f) => f.page === page).map((f) => (
                  <FieldBox
                    key={f.id}
                    field={f}
                    scale={scale}
                    page={size}
                    color={colorOf(f.recipient_id)}
                    selected={selected === f.id}
                    caption={f.recipient_id ? recipients.find((r) => r.id === f.recipient_id)?.name ?? "" : "النظام"}
                    onSelect={() => { setSelected(f.id); setActivePage(page); }}
                    onChange={(rect) => updateField(f.id, rect)}
                  />
                ))}
              </div>
            )}
          />
        </section>

        {/* Properties */}
        <aside className="space-y-4">
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-3 font-semibold">خصائص الحقل</h2>
            {!sel ? <p className="text-sm text-muted-foreground">اختر حقلاً من الصفحة لتعديل خصائصه.</p> : (
              <div className="space-y-3 text-sm">
                <p className="font-medium">{FIELD_DEFS[sel.type].label}</p>
                {!FIELD_DEFS[sel.type].system && (
                  <div className="space-y-1.5">
                    <Label>الطرف المسؤول</Label>
                    <Select value={sel.recipient_id ?? ""} onValueChange={(v) => updateField(sel.id, { recipient_id: v })}>
                      <SelectTrigger aria-label="الطرف المسؤول"><SelectValue placeholder="اختر الطرف" /></SelectTrigger>
                      <SelectContent>
                        {recipients.map((r, i) => <SelectItem key={r.id} value={r.id}>{i + 1}. {r.name || "بدون اسم"}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {!FIELD_DEFS[sel.type].system && sel.type !== "date" && (
                  <label className="flex items-center justify-between gap-2">
                    <span>حقل إلزامي</span>
                    <Switch checked={sel.required} onCheckedChange={(v) => updateField(sel.id, { required: v })} aria-label="حقل إلزامي" />
                  </label>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="f-label">وصف يظهر للطرف</Label>
                  <Input id="f-label" value={sel.label} onChange={(e) => updateField(sel.id, { label: e.target.value })} maxLength={80} />
                </div>
                <div className="space-y-1.5">
                  <Label>الصفحة</Label>
                  <Select value={String(sel.page)} onValueChange={(v) => { const p = Number(v); updateField(sel.id, { page: p, ...clampRect(sel, sizes[p - 1]) }); setActivePage(p); }}>
                    <SelectTrigger aria-label="الصفحة"><SelectValue /></SelectTrigger>
                    <SelectContent>{sizes.map((_, i) => <SelectItem key={i} value={String(i + 1)}>{i + 1}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  {(["x", "y", "width", "height"] as const).map((k) => (
                    <div key={k} className="space-y-1">
                      <Label htmlFor={`f-${k}`} className="text-xs text-muted-foreground">{{ x: "X", y: "Y", width: "W", height: "H" }[k]} (pt)</Label>
                      <Input
                        id={`f-${k}`}
                        type="number"
                        step="1"
                        min={k === "x" || k === "y" ? 0 : MIN_FIELD_SIZE}
                        value={Math.round(sel[k] * 10) / 10}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          updateField(sel.id, clampRect({ ...sel, [k]: v }, sizes[sel.page - 1]));
                        }}
                      />
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">الإحداثيات بوحدة نقاط PDF من أعلى يسار الصفحة الأصلية، ولا تتأثر بالتكبير أو حجم الشاشة.</p>
                <Button variant="outline" className="w-full text-destructive" onClick={() => { setFields((fs) => fs.filter((f) => f.id !== sel.id)); setSelected(null); touch(); }}>
                  <Trash2 className="me-1 h-4 w-4" />حذف الحقل
                </Button>
              </div>
            )}
          </section>
          {problems.length > 0 && (
            <section className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
              <h2 className="mb-2 font-semibold text-warning">قبل الإرسال</h2>
              <ul className="list-inside list-disc space-y-1">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </section>
          )}
        </aside>
      </div>

      <Dialog open={sendOpen} onOpenChange={setSendOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>إرسال المستند للتوقيع</DialogTitle>
            <DialogDescription>بعد الإرسال لا يمكن تعديل الأطراف أو الحقول.</DialogDescription>
          </DialogHeader>
          {problems.length > 0 ? (
            <ul className="list-inside list-disc space-y-1 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          ) : (
            <div className="space-y-4">
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="block font-medium">التوقيع بالترتيب</span>
                  <span className="text-muted-foreground">لا يوقّع الطرف إلا بعد توقيع من يسبقه.</span>
                </span>
                <Switch checked={sequential} onCheckedChange={setSequential} aria-label="التوقيع بالترتيب" />
              </label>
              <div className="space-y-1.5">
                <Label htmlFor="expiry">مهلة التوقيع</Label>
                <Select value={expiryDays} onValueChange={setExpiryDays}>
                  <SelectTrigger id="expiry"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3 أيام</SelectItem>
                    <SelectItem value="7">7 أيام</SelectItem>
                    <SelectItem value="14">14 يوماً</SelectItem>
                    <SelectItem value="30">30 يوماً</SelectItem>
                    <SelectItem value="0">بدون مهلة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="msg">رسالة للأطراف (اختياري)</Label>
                <Textarea id="msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={3} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendOpen(false)}>رجوع</Button>
            <Button onClick={send} disabled={problems.length > 0 || saving}>تأكيد الإرسال</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FieldBox({ field, scale, page, color, selected, caption, onSelect, onChange }: {
  field: FieldDraft; scale: number; page: Size; color: string; selected: boolean; caption: string;
  onSelect: () => void; onChange: (rect: Rect) => void;
}) {
  const start = (e: React.PointerEvent<HTMLElement>, mode: "move" | "resize") => {
    e.stopPropagation();
    e.preventDefault();
    onSelect();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const from = { px: e.clientX, py: e.clientY, x: field.x, y: field.y, width: field.width, height: field.height };
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - from.px) / scale;
      const dy = (ev.clientY - from.py) / scale;
      onChange(mode === "move"
        ? clampRect({ ...from, x: from.x + dx, y: from.y + dy }, page)
        : clampRect({ ...from, width: Math.min(from.width + dx, page.width - from.x), height: Math.min(from.height + dy, page.height - from.y) }, page));
    };
    const end = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`حقل ${FIELD_DEFS[field.type].label}`}
      data-field-id={field.id}
      onPointerDown={(e) => start(e, "move")}
      onKeyDown={(e) => { if (e.key === "Enter") onSelect(); }}
      className={cn("absolute flex cursor-move touch-none select-none flex-col items-center justify-center rounded-sm border-2 text-center leading-tight", selected && "z-10 shadow-lg")}
      style={{
        left: field.x * scale, top: field.y * scale, width: field.width * scale, height: field.height * scale,
        borderColor: `hsl(${color})`, background: `hsl(${color} / ${selected ? 0.28 : 0.16})`, color: `hsl(${color})`,
        fontSize: Math.max(8, Math.min(12, field.height * scale * 0.4)),
        borderStyle: field.required ? "solid" : "dashed",
      }}
    >
      <span className="pointer-events-none max-w-full truncate px-0.5 font-semibold" dir="rtl">{FIELD_DEFS[field.type].label}</span>
      {field.height * scale > 30 && caption && <span className="pointer-events-none max-w-full truncate px-0.5 opacity-80" dir="rtl">{caption}</span>}
      {selected && (
        <span
          onPointerDown={(e) => start(e, "resize")}
          className="absolute -bottom-1.5 -right-1.5 h-4 w-4 cursor-nwse-resize touch-none rounded-full border-2 border-white"
          style={{ background: `hsl(${color})` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
