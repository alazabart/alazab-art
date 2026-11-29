import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  FilePlus2,
  Search,
  FileText,
  FileSpreadsheet,
  Pencil,
  ExternalLink,
  BookTemplate,
  FolderKanban,
  Filter,
} from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import { documentsQuery, meQuery, projectsQuery, type DocRow } from "@/lib/files/queries";
import { DOC_STATUSES, formatDate, type DocumentStatus } from "@/lib/files/constants";
import {
  DOCUMENT_CATEGORIES,
  getCategoryById,
  type DocumentCategoryId,
} from "@/lib/documents/categories";
import {
  getEngineDocCategory,
  getEngineDocTemplateId,
  isEngineDocument,
} from "@/lib/documents/engine";
import { SYSTEM_TEMPLATES, getAllTemplates } from "@/lib/documents/templates";
import { loadStructuredDocumentPayload } from "@/lib/documents/persistence";
import { downloadDocumentDocx, downloadDocumentXlsx } from "@/lib/documents/exporters";
import type { DocumentTemplate } from "@/lib/documents/types";
import { DocumentWorkspaceNav } from "@/components/documents/DocumentWorkspaceNav";
import { EmptyState, PageHeader, StatusBadge, inputCls, selectCls } from "@/components/files/ui";
import { Button } from "@/components/ui/button";

export function DocumentCenterPage() {
  const tx = useTx();
  const { lang } = useLang();
  const { data: me } = useQuery(meQuery());
  const { data: docs = [], isLoading } = useQuery(documentsQuery());
  const { data: projects = [] } = useQuery(projectsQuery());

  const [templates, setTemplates] = useState<DocumentTemplate[]>(SYSTEM_TEMPLATES);
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategoryId | "all">("all");
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "engine" | "uploaded">("all");
  const [search, setSearch] = useState("");
  const [exportingId, setExportingId] = useState<string | null>(null);

  useEffect(() => {
    setTemplates(getAllTemplates());
  }, []);

  const templateMap = useMemo(() => new Map(templates.map((t) => [t.id, t])), [templates]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of docs) {
      const cat = getEngineDocCategory(d);
      if (cat) counts[cat] = (counts[cat] ?? 0) + 1;
    }
    return counts;
  }, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      const engine = isEngineDocument(d);
      if (sourceFilter === "engine" && !engine) return false;
      if (sourceFilter === "uploaded" && engine) return false;
      if (selectedProject !== "all" && d.project_id !== selectedProject) return false;
      if (selectedStatus !== "all" && d.status !== selectedStatus) return false;
      if (selectedCategory !== "all" && getEngineDocCategory(d) !== selectedCategory) return false;
      if (q) {
        const hay =
          `${d.title} ${d.doc_number ?? ""} ${d.project?.name ?? ""} ${d.issuing_party ?? ""} ${(d.tags ?? []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [docs, sourceFilter, selectedProject, selectedStatus, selectedCategory, search]);

  const kpis = useMemo(() => {
    const engineCount = docs.filter((d) => isEngineDocument(d)).length;
    const inReview = docs.filter((d) => d.status === "in_review").length;
    const approved = docs.filter((d) => d.status === "approved").length;
    return { total: docs.length, engineCount, inReview, approved };
  }, [docs]);

  async function handleQuickExport(doc: DocRow, format: "docx" | "xlsx") {
    if (!doc.latest?.storage_path) {
      toast.error(tx("لا يوجد إصدار قابل للتصدير لهذا المستند", "No exportable revision found"));
      return;
    }
    setExportingId(`${doc.id}-${format}`);
    try {
      const payload = await loadStructuredDocumentPayload(doc.latest.storage_path);
      if (!payload) {
        toast.error(
          tx("تعذر قراءة بيانات المستند المهيكل", "Could not read structured document data"),
        );
        return;
      }
      const tpl =
        templateMap.get(payload.templateId) ??
        templateMap.get(getEngineDocTemplateId(doc) ?? "") ??
        templates[0];
      if (!tpl) return;
      if (format === "docx") downloadDocumentDocx(payload, tpl);
      else downloadDocumentXlsx(payload, tpl);
      toast.success(
        format === "docx"
          ? tx("تم تصدير المستند بصيغة DOCX", "Exported DOCX document")
          : tx("تم تصدير المستند بصيغة XLSX", "Exported XLSX workbook"),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("فشل التصدير", "Export failed"));
    } finally {
      setExportingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <DocumentWorkspaceNav />

      <PageHeader
        title={tx("مركز المستندات — ALAZAB ART", "Document Center — ALAZAB ART")}
        subtitle={tx(
          "إدارة وإنشاء ومراجعة جميع المستندات الهندسية والإدارية والمالية والتنفيذية عبر دورة حياة المشروعات",
          "Create, manage, review, and export engineering, administrative, financial, and site documents across the project lifecycle",
        )}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/files/docs/templates" className="whitespace-nowrap">
                <BookTemplate className="size-4" />
                {tx("مكتبة القوالب", "Template Library")}
              </Link>
            </Button>
            {me?.isStaff && (
              <Button asChild size="sm">
                <Link to="/files/docs/create" search={{}} className="whitespace-nowrap">
                  <FilePlus2 className="size-4" />
                  {tx("إنشاء مستند جديد", "Create Document")}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">
            {tx("إجمالي المستندات", "Total Documents")}
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums">{kpis.total}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">
            {tx("مستندات محرك ALAZAB", "Engine Authored")}
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-primary">
            {kpis.engineCount}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">
            {tx("قيد المراجعة والاعتماد", "In Review")}
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-600">
            {kpis.inReview}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{tx("مستندات معتمدة", "Approved")}</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600">
            {kpis.approved}
          </div>
        </div>
      </section>

      {/* 12 Lifecycle Categories Filter Strip */}
      <section className="rounded-xl border border-border bg-card/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Filter className="size-3.5 text-primary" />
            {tx("تصنيفات دورة حياة المشروع (12 تصنيفًا)", "Project Lifecycle Categories (12)")}
          </div>
          {selectedCategory !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className="text-xs text-primary hover:underline whitespace-nowrap"
            >
              {tx("عرض الكل", "Show All")}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition ${
              selectedCategory === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background/70 text-muted-foreground hover:text-foreground"
            }`}
          >
            {tx("كل التصنيفات", "All Categories")}
            <span className="tabular-nums opacity-80">({docs.length})</span>
          </button>
          {DOCUMENT_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background/70 text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="font-mono text-[10px] opacity-70">{cat.code}</span>
                <span>{lang === "ar" ? cat.ar : cat.en}</span>
                {count > 0 && <span className="tabular-nums opacity-80">({count})</span>}
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(
              "بحث برقم المستند، العنوان، المشروع أو الجهة...",
              "Search by ref number, title, project, or party...",
            )}
            className={`${inputCls} ps-9`}
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className={selectCls}
            aria-label={tx("تصفية حسب المشروع", "Filter by project")}
          >
            <option value="all">{tx("جميع المشروعات", "All Projects")}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code ? `${p.code} — ` : ""}
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className={selectCls}
            aria-label={tx("تصفية حسب الحالة", "Filter by status")}
          >
            <option value="all">{tx("كل الحالات", "All Statuses")}</option>
            {DOC_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {lang === "ar" ? s.ar : s.en}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as "all" | "engine" | "uploaded")}
            className={selectCls}
            aria-label={tx("نوع المصدر", "Document source")}
          >
            <option value="all">{tx("الكل (محرك + مرفوع)", "All Sources")}</option>
            <option value="engine">{tx("مستندات المحرك فقط", "Engine Documents")}</option>
            <option value="uploaded">{tx("ملفات مرفوعة فقط", "Uploaded Files")}</option>
          </select>
        </div>
      </section>

      {/* Documents Table */}
      {isLoading ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {tx("جارٍ تحميل سجل المستندات...", "Loading documents register...")}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-6" />}
          title={tx("لا توجد مستندات مطابقة للبحث", "No matching documents found")}
          body={tx(
            "ابدأ بإنشاء مستند جديد من مكتبة قوالب ALAZAB ART الموحدة، أو عدّل معايير التصفية.",
            "Start by creating a new document from the ALAZAB ART template library, or adjust your filters.",
          )}
          action={
            me?.isStaff ? (
              <Button asChild>
                <Link to="/files/docs/create" search={{}}>
                  <FilePlus2 className="size-4" />
                  {tx("إنشاء أول مستند", "Create First Document")}
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">
                    {tx("الرقم المرجعي", "Ref No.")}
                  </th>
                  <th className="py-3 px-4 text-start font-medium">
                    {tx("عنوان المستند", "Document Title")}
                  </th>
                  <th className="py-3 px-4 text-start font-medium">{tx("التصنيف", "Category")}</th>
                  <th className="py-3 px-4 text-start font-medium">{tx("المشروع", "Project")}</th>
                  <th className="py-3 px-4 text-start font-medium">{tx("الإصدار", "Rev")}</th>
                  <th className="py-3 px-4 text-start font-medium">{tx("الحالة", "Status")}</th>
                  <th className="py-3 px-4 text-start font-medium">{tx("آخر تحديث", "Updated")}</th>
                  <th className="py-3 px-4 text-end font-medium">{tx("إجراءات", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((doc) => {
                  const engine = isEngineDocument(doc);
                  const catId = getEngineDocCategory(doc);
                  const cat = catId ? getCategoryById(catId) : undefined;
                  return (
                    <tr key={doc.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap" dir="ltr">
                        {doc.doc_number || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to="/files/documents/$documentId"
                          params={{ documentId: doc.id }}
                          className="font-medium text-foreground hover:text-primary transition-colors line-clamp-1"
                        >
                          {doc.title}
                        </Link>
                        {doc.issuing_party && (
                          <div className="text-xs text-muted-foreground line-clamp-1">
                            {doc.issuing_party}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        {cat ? (
                          <span className="font-medium text-foreground">
                            {lang === "ar" ? cat.ar : cat.en}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{doc.doc_type}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        {doc.project ? (
                          <Link
                            to="/files/projects/$projectId"
                            params={{ projectId: doc.project.id }}
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary"
                          >
                            <FolderKanban className="size-3.5 shrink-0" />
                            <span>{doc.project.name}</span>
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td
                        className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap"
                        dir="ltr"
                      >
                        {doc.latest?.revision_label ?? `v${doc.versionCount}`}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={doc.status as DocumentStatus} />
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                        {formatDate(doc.updated_at, lang)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2"
                            title={tx("عرض المستند", "Open document")}
                          >
                            <Link to="/files/documents/$documentId" params={{ documentId: doc.id }}>
                              <ExternalLink className="size-3.5" />
                            </Link>
                          </Button>
                          {engine && me?.isStaff && (
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2"
                              title={tx("تحرير إصدار جديد", "Edit new revision")}
                            >
                              <Link to="/files/docs/create" search={{ edit: doc.id }}>
                                <Pencil className="size-3.5" />
                              </Link>
                            </Button>
                          )}
                          {engine && doc.latest?.storage_path && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-xs"
                                disabled={exportingId === `${doc.id}-docx`}
                                onClick={() => void handleQuickExport(doc, "docx")}
                                title={tx("تصدير DOCX", "Export DOCX")}
                              >
                                <FileText className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-xs"
                                disabled={exportingId === `${doc.id}-xlsx`}
                                onClick={() => void handleQuickExport(doc, "xlsx")}
                                title={tx("تصدير XLSX", "Export XLSX")}
                              >
                                <FileSpreadsheet className="size-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
