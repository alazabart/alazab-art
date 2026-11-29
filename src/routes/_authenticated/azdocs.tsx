// src/routes/_authenticated/azdocs.tsx
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  listSalesDocs,
  getSalesDoc,
  daftraSyncStatus,
  syncDaftraNow,
} from "@/lib/azdocs/daftra.functions";
import { SalesDocPrint } from "@/components/azdocs/SalesDocPrint";
import { DocumentWorkspaceNav } from "@/components/documents/DocumentWorkspaceNav";
import { docCode, formatCurrency } from "@/lib/azdocs/model";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertCircle,
  FileText,
  Printer,
  Search,
  Loader2,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  Webhook,
  Copy,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/azdocs")({
  head: () => ({
    meta: [
      { title: "الفواتير وعروض الأسعار | ALAZAB ART" },
      {
        name: "description",
        content: "فواتير وعروض أسعار دفترة بقالب ALAZAB ART الرسمي للطباعة A4.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "الفواتير وعروض الأسعار | ALAZAB ART" },
      { property: "og:description", content: "مستندات المبيعات من دفترة بقالب الطباعة الرسمي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AzDocsPage,
});

function AzDocsPage() {
  const [kind, setKind] = useState<"invoice" | "quote">("invoice");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ["azdocs", kind, page, search],
    queryFn: () => listSalesDocs({ data: { kind, page, q: search } }),
  });

  const docQuery = useQuery({
    queryKey: ["azdoc-detail", kind, selectedId],
    queryFn: () => getSalesDoc({ data: { kind, id: selectedId! } }),
    enabled: Boolean(selectedId),
  });
  const pageCount = listQuery.data?.ok ? listQuery.data.pageCount : 1;

  if (selectedId && docQuery.isPending) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" /> جارٍ تحميل المستند...
      </div>
    );
  }

  if (selectedId && docQuery.data?.ok) {
    return (
      <div className="py-6">
        <div className="mb-4 flex justify-center gap-2 print:hidden">
          <Button variant="outline" onClick={() => setSelectedId(null)}>
            رجوع للمستندات
          </Button>
          <Button onClick={() => window.print()} className="gap-2">
            <Printer className="h-4 w-4" /> طباعة A4
          </Button>
        </div>
        <SalesDocPrint doc={docQuery.data.doc} />
      </div>
    );
  }

  if (selectedId) {
    return (
      <div className="mx-auto max-w-2xl p-6" dir="rtl">
        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <AlertCircle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm text-muted-foreground">
            {docQuery.data && "message" in docQuery.data
              ? docQuery.data.message
              : "تعذر تحميل المستند. تحقق من الاتصال بدفترة ثم حاول مرة أخرى."}
          </p>
          <Button className="mt-5" variant="outline" onClick={() => setSelectedId(null)}>
            رجوع للمستندات
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          to="/files/docs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary"
        >
          <ArrowRight className="size-3.5" /> العودة إلى مركز المستندات — ALAZAB ART
        </Link>
      </div>

      <DocumentWorkspaceNav />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
            <FileText className="size-4" aria-hidden="true" /> مستندات المبيعات — ALAZAB ART
          </span>
          <h1 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
            الفواتير وعروض الأسعار (دفترة)
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            ابحث في مستندات المبيعات المتزامنة من دفترة وعاين قالب الطباعة الرسمي بحجم A4.
          </p>
        </div>
        <SyncPanel />
      </header>

      <WebhookHelper />

      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Tabs
          value={kind}
          onValueChange={(v) => {
            setKind(v as "invoice" | "quote");
            setSelectedId(null);
            setPage(1);
          }}
        >
          <TabsList>
            <TabsTrigger value="invoice">الفواتير</TabsTrigger>
            <TabsTrigger value="quote">عروض الأسعار</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="absolute right-3 top-2.5 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="البحث في الفواتير وعروض الأسعار"
            placeholder="بحث بالرقم أو اسم العميل..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="pr-9"
          />
        </div>
      </div>

      {listQuery.isLoading ? (
        <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" /> جاري سحب المستندات من دفترة...
        </div>
      ) : !listQuery.data?.ok ? (
        <div role="status" className="rounded-2xl border border-border bg-card p-6 text-center">
          <AlertCircle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-3 font-semibold">
            {listQuery.data?.code === "not_configured"
              ? "المزامنة غير مفعّلة"
              : "تعذر تحميل المستندات"}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            {listQuery.data?.code === "not_configured"
              ? "لا يوجد اتصال مباشر بدفترة في هذه النسخة، لذلك لا تُعرض بيانات تجريبية أو غير موثقة. ستبقى قوالب الطباعة متاحة عند تفعيل مصدر البيانات لاحقًا."
              : listQuery.data?.message || "تعذر جلب المستندات حاليًا. حاول مرة أخرى لاحقًا."}
          </p>
        </div>
      ) : listQuery.data.rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <FileText className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-medium">لا توجد مستندات مطابقة</p>
          <p className="mt-1 text-sm text-muted-foreground">غيّر نوع المستند أو كلمة البحث.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right text-sm">
              <thead className="border-b bg-secondary/60 text-muted-foreground">
                <tr>
                  <th className="p-3">رقم المستند</th>
                  <th className="p-3">العميل</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">الإجمالي</th>
                  <th className="p-3 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {listQuery.data.rows.map((row) => (
                  <tr key={row.id} className="border-b hover:bg-secondary/40">
                    <td className="p-3 font-mono font-bold text-primary">
                      {docCode(kind, row.date, row.number)}
                    </td>
                    <td className="p-3">{row.clientName}</td>
                    <td className="p-3 text-muted-foreground">{row.date}</td>
                    <td className="p-3 font-mono font-semibold">
                      {formatCurrency(row.total, row.currency, "ar-EG")}
                    </td>
                    <td className="p-3 text-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedId(row.id)}
                        className="gap-1 text-primary"
                      >
                        <Printer className="h-3.5 w-3.5" /> معاينة وطباعة
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {listQuery.data.pageCount > 1 && (
            <nav
              aria-label="صفحات المستندات"
              className="flex items-center justify-between border-t border-border px-4 py-3"
            >
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || listQuery.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronRight className="size-4" aria-hidden="true" /> السابق
              </Button>
              <span aria-live="polite" className="text-xs text-muted-foreground">
                صفحة {listQuery.data.page} من {listQuery.data.pageCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pageCount || listQuery.isFetching}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
              >
                التالي <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}

function SyncPanel() {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["daftra-sync-status"], queryFn: () => daftraSyncStatus() });
  const sync = useMutation({
    mutationFn: () => syncDaftraNow(),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["daftra-sync-status"] });
      void qc.invalidateQueries({ queryKey: ["azdocs"] });
    },
  });
  const st = status.data?.ok ? status.data : null;
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground sm:items-end">
      <div>
        المحفوظ في النظام: <b className="text-foreground">{st?.storedCount ?? "—"}</b> مستند
        {st?.lastRunAt && <> · آخر مزامنة: {new Date(st.lastRunAt).toLocaleString("ar-EG")}</>}
      </div>
      {st?.lastError && <div className="text-destructive">آخر خطأ: {st.lastError}</div>}
      {sync.data && (
        <div role="status">
          {sync.data.ok
            ? `تمت مزامنة ${sync.data.processed} مستند${sync.data.failed ? ` (تعذر ${sync.data.failed})` : ""}`
            : sync.data.message}
        </div>
      )}
      <Button
        size="sm"
        variant="outline"
        className="gap-2"
        disabled={sync.isPending}
        onClick={() => sync.mutate()}
      >
        <RefreshCw
          className={`size-4 ${sync.isPending ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        {sync.isPending ? "جارٍ المزامنة..." : "مزامنة مع دفترة الآن"}
      </Button>
    </div>
  );
}

function WebhookHelper() {
  const [open, setOpen] = useState(false);
  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/public/daftra-webhook?token=<DAFTRA_WEBHOOK_SECRET>`
      : "https://alazab.art/api/public/daftra-webhook?token=<DAFTRA_WEBHOOK_SECRET>";

  return (
    <section className="rounded-xl border border-border bg-card/70 p-3.5 text-xs print:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 font-semibold text-foreground"
      >
        <span className="inline-flex items-center gap-2">
          <Webhook className="size-4 text-primary" />
          إعداد Webhook المزامنة الفورية مع دفترة (Daftra)
        </span>
        <span className="text-primary">{open ? "إخفاء" : "عرض الإعدادات"}</span>
      </button>
      {open && (
        <div className="mt-3 pt-3 border-t border-border space-y-2.5 text-muted-foreground">
          <p>
            لتحديث الفواتير وعروض الأسعار تلقائيًا فور إنشائها أو تعديلها في دفترة، أضف الرابط التالي
            في إعدادات <b>Webhooks</b> داخل لوحة تحكم دفترة واستبدل{" "}
            <code className="font-mono text-foreground" dir="ltr">
              &lt;DAFTRA_WEBHOOK_SECRET&gt;
            </code>{" "}
            بقيمة السر المخزن في بيئة التشغيل:
          </p>
          <div className="flex items-center gap-2">
            <code
              className="flex-1 truncate rounded-lg border border-border bg-background px-3 py-2 font-mono text-[11px] text-foreground"
              dir="ltr"
            >
              {webhookUrl}
            </code>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(webhookUrl);
                toast.success("تم نسخ رابط Daftra Webhook");
              }}
            >
              <Copy className="size-3.5" /> نسخ
            </Button>
          </div>
          <p className="text-[11px]">
            الأحداث المطلوبة في دفترة: <b>invoice.created</b> · <b>invoice.updated</b> ·{" "}
            <b>estimate.created</b> · <b>estimate.updated</b>
          </p>
        </div>
      )}
    </section>
  );
}
