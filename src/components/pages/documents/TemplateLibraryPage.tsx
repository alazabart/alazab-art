import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  FilePlus2,
  SlidersHorizontal,
  Copy,
  Trash2,
  Search,
  Download,
  Upload,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import {
  DOCUMENT_CATEGORIES,
  getCategoryById,
  type DocumentCategoryId,
} from "@/lib/documents/categories";
import {
  SYSTEM_TEMPLATES,
  deleteCustomTemplate,
  getAllTemplates,
  loadCustomTemplates,
  saveCustomTemplate,
} from "@/lib/documents/templates";
import type { DocumentTemplate } from "@/lib/documents/types";
import { DocumentWorkspaceNav } from "@/components/documents/DocumentWorkspaceNav";
import { PageHeader, inputCls } from "@/components/files/ui";
import { Button } from "@/components/ui/button";

export function TemplateLibraryPage() {
  const tx = useTx();
  const { lang } = useLang();
  const [templates, setTemplates] = useState<DocumentTemplate[]>(SYSTEM_TEMPLATES);
  const [category, setCategory] = useState<DocumentCategoryId | "all">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setTemplates(getAllTemplates());
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (category !== "all" && t.category !== category) return false;
      if (q) {
        const hay =
          `${t.nameAr} ${t.nameEn} ${t.code} ${t.descriptionAr} ${t.descriptionEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, category, search]);

  function handleDuplicate(tpl: DocumentTemplate) {
    const copy: DocumentTemplate = {
      ...tpl,
      id: `tpl-custom-${Date.now()}`,
      nameAr: `${tpl.nameAr} (نسخة مخصصة)`,
      nameEn: `${tpl.nameEn} (Custom Copy)`,
      isSystem: false,
    };
    saveCustomTemplate(copy);
    setTemplates(getAllTemplates());
    toast.success(tx("تم إنشاء نسخة قابلة للتخصيص من القالب", "Custom copy of template created"));
  }

  function handleDelete(tpl: DocumentTemplate) {
    if (tpl.isSystem) return;
    deleteCustomTemplate(tpl.id);
    setTemplates(getAllTemplates());
    toast.success(tx("تم حذف القالب المخصص", "Custom template deleted"));
  }

  function handleExportCustomJson() {
    const custom = loadCustomTemplates();
    if (custom.length === 0) {
      toast.info(tx("لا توجد قوالب مخصصة لتصديرها بعد", "No custom templates to export yet"));
      return;
    }
    const blob = new Blob([JSON.stringify(custom, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alazab-art-templates-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(tx("تم تصدير القوالب المخصصة", "Exported custom templates"));
  }

  function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? "[]"));
        const list = Array.isArray(parsed) ? parsed : [parsed];
        let count = 0;
        for (const item of list) {
          if (item && typeof item.id === "string" && typeof item.nameAr === "string") {
            saveCustomTemplate(item as DocumentTemplate);
            count++;
          }
        }
        setTemplates(getAllTemplates());
        toast.success(tx(`تم استيراد ${count} قالب بنجاح`, `Imported ${count} template(s)`));
      } catch {
        toast.error(tx("ملف JSON غير صالح", "Invalid JSON template file"));
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-6">
      <DocumentWorkspaceNav />

      <PageHeader
        title={tx("مكتبة القوالب القياسية — ALAZAB ART", "Template Library — ALAZAB ART")}
        subtitle={tx(
          `${templates.length} قالبًا معتمدًا تغطي التصنيفات الـ 12 لدورة حياة المشروعات المعمارية والمقاولات`,
          `${templates.length} standardized templates across all 12 architectural & contracting lifecycle categories`,
        )}
        actions={
          <>
            <Button type="button" variant="outline" size="sm" onClick={handleExportCustomJson}>
              <Download className="size-4" />
              {tx("تصدير المخصصة", "Export Custom")}
            </Button>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-accent hover:text-accent-foreground whitespace-nowrap">
              <Upload className="size-3.5" />
              {tx("استيراد JSON", "Import JSON")}
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportJson}
              />
            </label>
            <Button asChild size="sm">
              <Link to="/files/docs/editor" search={{}} className="whitespace-nowrap">
                <Plus className="size-4" />
                {tx("إنشاء قالب جديد", "New Template")}
              </Link>
            </Button>
          </>
        }
      />

      {/* Search + Category Pills */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(
              "ابحث في القوالب بالاسم أو الكود...",
              "Search templates by name or code...",
            )}
            className={`${inputCls} ps-9`}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition ${
              category === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {tx("الكل", "All")} ({templates.length})
          </button>
          {DOCUMENT_CATEGORIES.map((cat) => {
            const count = templates.filter((t) => t.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition ${
                  category === cat.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{lang === "ar" ? cat.ar : cat.en}</span>
                <span className="tabular-nums opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((tpl) => {
          const cat = getCategoryById(tpl.category);
          return (
            <article
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition hover:border-primary/50"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="font-medium text-primary">
                    {cat ? (lang === "ar" ? cat.ar : cat.en) : tpl.category}
                  </span>
                  <span className="font-mono" dir="ltr">
                    {tpl.code} · {tpl.paperSize}
                  </span>
                </div>

                <h3 className="mt-2 text-base font-bold text-foreground">
                  {lang === "ar" ? tpl.nameAr : tpl.nameEn}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {lang === "ar" ? tpl.nameEn : tpl.nameAr}
                </p>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {lang === "ar" ? tpl.descriptionAr : tpl.descriptionEn}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    {tpl.fields.length} {tx("حقول", "fields")}
                  </span>
                  <span>
                    {tpl.tables.length} {tx("جداول", "tables")}
                  </span>
                  <span>
                    {tpl.signatures.length} {tx("توقيعات", "signatures")}
                  </span>
                  {!tpl.isSystem && (
                    <span className="font-semibold text-amber-600">{tx("مخصص", "Custom")}</span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-2">
                <Button asChild size="sm" className="h-8 text-xs whitespace-nowrap">
                  <Link to="/files/docs/create" search={{ template: tpl.id }}>
                    <FilePlus2 className="size-3.5" />
                    {tx("استخدام القالب", "Use Template")}
                  </Link>
                </Button>
                <div className="flex items-center gap-1">
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2"
                    title={tx("تعديل القالب", "Edit template")}
                  >
                    <Link to="/files/docs/editor" search={{ template: tpl.id }}>
                      <SlidersHorizontal className="size-3.5" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2"
                    onClick={() => handleDuplicate(tpl)}
                    title={tx("نسخ القالب", "Duplicate template")}
                  >
                    <Copy className="size-3.5" />
                  </Button>
                  {!tpl.isSystem && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(tpl)}
                      title={tx("حذف القالب المخصص", "Delete custom template")}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
