import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { FilePlus2, PenTool, Search, ShieldCheck, Stamp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Brand } from "@/components/sign/Brand";
import SignaturePad from "@/components/sign/SignaturePad";
import { StatusBadge } from "@/components/sign/StatusBadge";
import { meQuery } from "@/lib/files/queries";
import { isAwaitingSignatures, isEditable, type DocStatus } from "@/lib/sign/lifecycle";
import {
  getSignProfileFn,
  listSignDocumentsFn,
  saveSignProfileFn,
} from "@/lib/sign/sign.functions";
import { fmtDateTime } from "@/lib/sign/types";
import { cn } from "@/lib/utils";

const FILTERS: { key: string; label: string; match: (s: DocStatus) => boolean }[] = [
  { key: "all", label: "الكل", match: () => true },
  { key: "drafts", label: "قيد الإعداد", match: isEditable },
  { key: "waiting", label: "بانتظار التوقيع", match: isAwaitingSignatures },
  { key: "completed", label: "مكتملة", match: (s) => s === "completed" },
  { key: "archived", label: "مؤرشفة", match: (s) => s === "archived" },
  {
    key: "closed",
    label: "متوقفة",
    match: (s) => ["declined", "expired", "cancelled", "revoked", "failed"].includes(s),
  },
];

export function SignDashboardPage() {
  const { data: me } = useSuspenseQuery(meQuery());
  const qc = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [stampOpen, setStampOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const docs = useQuery({
    queryKey: ["sign-documents"],
    enabled: Boolean(me?.isStaff),
    queryFn: () => listSignDocumentsFn(),
  });

  const profileQuery = useQuery({
    queryKey: ["sign-profile"],
    enabled: Boolean(me?.isStaff) && stampOpen,
    queryFn: () => getSignProfileFn(),
  });

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const f of FILTERS) {
      out[f.key] = (docs.data ?? []).filter((d) => f.match(d.status)).length;
    }
    return out;
  }, [docs.data]);

  const rows = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter) ?? FILTERS[0]!;
    const needle = q.trim().toLowerCase();
    return (docs.data ?? []).filter(
      (d) =>
        f.match(d.status) &&
        (!needle ||
          d.title.toLowerCase().includes(needle) ||
          d.doc_no.toLowerCase().includes(needle)),
    );
  }, [docs.data, filter, q]);

  if (!me?.isStaff) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-xl border bg-card p-8 text-center">
        <PenTool className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-4 text-lg font-bold">مديول توقيع المستندات خاص بالموظفين</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          يمكنك التحقق من أي مستند موقّع عبر صفحة التحقق العامة، أو فتح رابط التوقيع المرسل إليك
          مباشرة.
        </p>
        <div className="mt-5">
          <Button asChild variant="outline">
            <Link to="/verify">
              <ShieldCheck className="me-1.5 h-4 w-4" />
              التحقق من مستند
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const saveMark = async (
    field: "signature_data" | "initials_data" | "company_stamp_data",
    png: string,
  ) => {
    setSavingProfile(true);
    try {
      await saveSignProfileFn({ data: { [field]: png } });
      await qc.invalidateQueries({ queryKey: ["sign-profile"] });
      toast.success("تم الحفظ بنجاح");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر الحفظ");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div className="space-y-1">
          <Brand />
          <p className="text-sm text-muted-foreground">
            إعداد مستندات PDF وتوزيع حقول التوقيع والختم ومتابعة حالة كل طرف وسجل التدقيق.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/verify">
              <ShieldCheck className="me-1.5 h-4 w-4" />
              التحقق من مستند
            </Link>
          </Button>
          <Button variant="outline" onClick={() => setStampOpen(true)}>
            <Stamp className="me-1.5 h-4 w-4" />
            توقيعي وختم الشركة
          </Button>
          <Button asChild>
            <Link to="/files/sign/new">
              <FilePlus2 className="me-1.5 h-4 w-4" />
              مستند جديد
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              filter === f.key
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label} <span className="ms-1 tabular-nums opacity-70">{counts[f.key] ?? 0}</span>
          </button>
        ))}
        <div className="relative ms-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بالعنوان أو الرقم"
            className="ps-9"
            aria-label="بحث"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {docs.isLoading ? (
          <p className="p-10 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>
        ) : docs.error ? (
          <p className="p-10 text-center text-sm text-destructive">تعذر تحميل المستندات.</p>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium">
              {docs.data?.length ? "لا توجد مستندات مطابقة" : "لا توجد مستندات توقيع بعد"}
            </p>
            {!docs.data?.length && (
              <>
                <p className="mt-1 text-sm text-muted-foreground">
                  ارفع أول مستند PDF لإعداد الأطراف ومواضع التوقيع والختم وإرساله.
                </p>
                <div className="mt-4">
                  <Button asChild>
                    <Link to="/files/sign/new">
                      <FilePlus2 className="me-1.5 h-4 w-4" />
                      رفع أول مستند PDF
                    </Link>
                  </Button>
                </div>
              </>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((d) => {
              const total = d.recipients.length;
              const signed = d.recipients.filter((r) => r.status === "signed").length;
              const editable = isEditable(d.status);
              return (
                <li key={d.id}>
                  {editable ? (
                    <Link
                      to="/files/sign/$docId/edit"
                      params={{ docId: d.id }}
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{d.title}</p>
                        <p className="text-xs text-muted-foreground">
                          <span dir="ltr">{d.doc_no}</span> · {fmtDateTime(d.created_at)}
                        </p>
                      </div>
                      {total > 0 && (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {signed} / {total} توقيع
                        </span>
                      )}
                      <StatusBadge status={d.status} />
                    </Link>
                  ) : (
                    <Link
                      to="/files/sign/$docId"
                      params={{ docId: d.id }}
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{d.title}</p>
                        <p className="text-xs text-muted-foreground">
                          <span dir="ltr">{d.doc_no}</span> · {fmtDateTime(d.created_at)}
                        </p>
                      </div>
                      {total > 0 && (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {signed} / {total} توقيع
                        </span>
                      )}
                      <StatusBadge status={d.status} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Dialog open={stampOpen} onOpenChange={setStampOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>توقيعي المحفوظ وختم الشركة المعتمد</DialogTitle>
            <DialogDescription>
              احفظ توقيعك الشخصي وختم الشركة لاستخدامهما بسرعة عند توقيع المستندات.
            </DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="sig" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="sig">توقيعي المحفوظ</TabsTrigger>
              <TabsTrigger value="stamp">ختم الشركة</TabsTrigger>
            </TabsList>
            <TabsContent value="sig" className="space-y-3 pt-2">
              <Label className="text-xs text-muted-foreground">
                {savingProfile ? "جارٍ الحفظ…" : "ارسم أو اكتب أو ارفع توقيعك"}
              </Label>
              <SignaturePad
                kind="signature"
                defaultName={me.profile?.full_name || ""}
                saved={profileQuery.data?.signature_data ?? null}
                onDone={(png) => void saveMark("signature_data", png)}
              />
            </TabsContent>
            <TabsContent value="stamp" className="space-y-3 pt-2">
              <Label className="text-xs text-muted-foreground">
                يُتاح هذا الختم للأطراف المخوّلين باستخدام ختم الشركة في محرر التوقيع.
              </Label>
              <SignaturePad
                kind="stamp"
                companyStamp={profileQuery.data?.company_stamp_data ?? null}
                onDone={(png) => void saveMark("company_stamp_data", png)}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SignDashboardPage;
