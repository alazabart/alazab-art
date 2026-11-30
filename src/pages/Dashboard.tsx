import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FilePlus2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/sign/StatusBadge";
import { supabase } from "@/integrations/supabase/client";
import { isAwaitingSignatures, isEditable, type DocStatus } from "@/lib/sign/lifecycle";
import { fmtDateTime } from "@/lib/sign/types";
import { cn } from "@/lib/utils";

const FILTERS: { key: string; label: string; match: (s: DocStatus) => boolean }[] = [
  { key: "all", label: "الكل", match: () => true },
  { key: "drafts", label: "قيد الإعداد", match: isEditable },
  { key: "waiting", label: "بانتظار التوقيع", match: isAwaitingSignatures },
  { key: "completed", label: "مكتملة", match: (s) => s === "completed" },
  { key: "archived", label: "مؤرشفة", match: (s) => s === "archived" },
  { key: "closed", label: "متوقفة", match: (s) => ["declined", "expired", "cancelled", "revoked", "failed"].includes(s) },
];

export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const filter = params.get("status") ?? "all";
  const q = params.get("q") ?? "";

  const docs = useQuery({
    queryKey: ["sign-documents"],
    queryFn: async () => {
      await supabase.rpc("sign_expire_due");
      const { data, error } = await supabase
        .from("sign_documents")
        .select("id, title, doc_no, status, created_at, updated_at, expires_at, sign_recipients(id, status)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const f of FILTERS) out[f.key] = (docs.data ?? []).filter((d) => f.match(d.status as DocStatus)).length;
    return out;
  }, [docs.data]);

  const rows = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter) ?? FILTERS[0];
    const needle = q.trim().toLowerCase();
    return (docs.data ?? []).filter((d) => f.match(d.status as DocStatus) && (!needle || d.title.toLowerCase().includes(needle) || d.doc_no.toLowerCase().includes(needle)));
  }, [docs.data, filter, q]);

  const setParam = (key: string, value: string) =>
    setParams((prev) => { const n = new URLSearchParams(prev); if (value && value !== "all") n.set(key, value); else n.delete(key); return n; }, { replace: true });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">المستندات</h1>
          <p className="text-sm text-muted-foreground">تابع حالة كل مستند وأطرافه.</p>
        </div>
        <Button asChild><Link to="/documents/new"><FilePlus2 className="me-1 h-4 w-4" />مستند جديد</Link></Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setParam("status", f.key)}
            aria-pressed={filter === f.key}
            className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", filter === f.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}
          >
            {f.label} <span className="ms-1 tabular-nums opacity-70">{counts[f.key] ?? 0}</span>
          </button>
        ))}
        <div className="relative ms-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setParam("q", e.target.value)} placeholder="بحث بالعنوان أو الرقم" className="ps-9" aria-label="بحث" />
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        {docs.isLoading ? (
          <p className="p-10 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>
        ) : docs.error ? (
          <p className="p-10 text-center text-sm text-destructive">تعذر تحميل المستندات.</p>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium">{docs.data?.length ? "لا توجد مستندات مطابقة" : "لا توجد مستندات بعد"}</p>
            {!docs.data?.length && <p className="mt-1 text-sm text-muted-foreground">ارفع أول مستند PDF لإعداده وإرساله للتوقيع.</p>}
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((d) => {
              const total = d.sign_recipients.length;
              const signed = d.sign_recipients.filter((r) => r.status === "signed").length;
              const to = isEditable(d.status as DocStatus) ? `/documents/${d.id}/edit` : `/documents/${d.id}`;
              return (
                <li key={d.id}>
                  <Link to={to} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{d.title}</p>
                      <p className="text-xs text-muted-foreground"><span dir="ltr">{d.doc_no}</span> · {fmtDateTime(d.created_at)}</p>
                    </div>
                    {total > 0 && <span className="text-xs tabular-nums text-muted-foreground">{signed} / {total} توقيع</span>}
                    <StatusBadge status={d.status as DocStatus} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
