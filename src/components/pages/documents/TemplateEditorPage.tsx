import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Save, Plus, Trash2, Eye, FilePlus2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import { DOCUMENT_CATEGORIES, type DocumentCategoryId } from "@/lib/documents/categories";
import { DISCIPLINES } from "@/lib/files/constants";
import { getAllTemplates, saveCustomTemplate } from "@/lib/documents/templates";
import { buildInitialPayload } from "@/lib/documents/engine";
import type {
  ColumnType,
  DocLanguage,
  DocumentTemplate,
  FieldType,
  PageOrientation,
  PaperSize,
  SignatureSlot,
  TableColumn,
  TableSchema,
  TemplateField,
} from "@/lib/documents/types";
import { AlazabDocRenderer } from "@/components/documents/AlazabDocRenderer";
import { DocumentWorkspaceNav } from "@/components/documents/DocumentWorkspaceNav";
import { Field, PageHeader, inputCls, selectCls, textareaCls } from "@/components/files/ui";
import { Button } from "@/components/ui/button";

function createBlankTemplate(): DocumentTemplate {
  return {
    id: `tpl-custom-${Date.now()}`,
    code: "CUST",
    category: "project_management",
    nameAr: "قالب مستند جديد",
    nameEn: "New Document Template",
    descriptionAr: "قالب مخصص تم إنشاؤه بمحرر قوالب ALAZAB ART.",
    descriptionEn: "Custom template built with ALAZAB ART Template Editor.",
    discipline: "general",
    paperSize: "A4",
    orientation: "portrait",
    defaultLang: "ar",
    isSystem: false,
    supportsPhotos: true,
    fields: [
      {
        key: "subject",
        labelAr: "الموضوع",
        labelEn: "Subject",
        type: "text",
        required: true,
        width: "full",
      },
      {
        key: "details",
        labelAr: "التفاصيل الفنية والإدارية",
        labelEn: "Technical & Administrative Details",
        type: "textarea",
        width: "full",
      },
    ],
    tables: [],
    signatures: [
      { id: "sig-prep", roleAr: "إعداد ومراجعة", roleEn: "Prepared By", required: true },
      { id: "sig-app", roleAr: "الاعتماد — ALAZAB ART", roleEn: "Approved By", required: true },
    ],
  };
}

export function TemplateEditorPage({
  initialTemplateId,
}: {
  initialTemplateId?: string | undefined;
}) {
  const tx = useTx();
  const { lang } = useLang();
  const navigate = useNavigate();
  const [tpl, setTpl] = useState<DocumentTemplate>(() => createBlankTemplate());
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (!initialTemplateId) return;
    const found = getAllTemplates().find((t) => t.id === initialTemplateId);
    if (found) {
      setTpl({
        ...found,
        fields: found.fields.map((f) => ({ ...f })),
        tables: found.tables.map((tb) => ({
          ...tb,
          columns: tb.columns.map((c) => ({ ...c })),
          ...(tb.defaultRows ? { defaultRows: tb.defaultRows.map((r) => ({ ...r })) } : {}),
        })),
        signatures: found.signatures.map((s) => ({ ...s })),
      });
    }
  }, [initialTemplateId]);

  const samplePayload = useMemo(
    () =>
      buildInitialPayload({
        template: tpl,
        project: {
          id: "preview",
          code: "AZ-2026-001",
          name:
            lang === "ar"
              ? "مشروع تجريبي — فيلا الشيخ زايد"
              : "Sample Project — Sheikh Zayed Villa",
          client_name: lang === "ar" ? "شركة العزب للتطوير" : "Alazab Development",
          location: lang === "ar" ? "القاهرة الجديدة" : "New Cairo, Egypt",
        },
      }),
    [tpl, lang],
  );

  function addField() {
    const idx = tpl.fields.length + 1;
    const next: TemplateField = {
      key: `field_${idx}`,
      labelAr: `حقل جديد ${idx}`,
      labelEn: `Field ${idx}`,
      type: "text",
      width: "half",
    };
    setTpl((prev) => ({ ...prev, fields: [...prev.fields, next] }));
  }

  function updateField(index: number, patch: Partial<TemplateField>) {
    setTpl((prev) => ({
      ...prev,
      fields: prev.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)),
    }));
  }

  function removeField(index: number) {
    setTpl((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, i) => i !== index),
    }));
  }

  function addTable() {
    const idx = tpl.tables.length + 1;
    const next: TableSchema = {
      id: `tbl_${idx}`,
      titleAr: `جدول البنود ${idx}`,
      titleEn: `Items Table ${idx}`,
      columns: [
        { key: "desc", labelAr: "البيان", labelEn: "Description", type: "text", widthPct: 45 },
        { key: "qty", labelAr: "الكمية", labelEn: "Qty", type: "number", widthPct: 15 },
        {
          key: "unitPrice",
          labelAr: "سعر الوحدة",
          labelEn: "Unit Price",
          type: "currency",
          widthPct: 20,
        },
        {
          key: "total",
          labelAr: "الإجمالي",
          labelEn: "Total",
          type: "computed",
          formula: "qty*unitPrice",
          widthPct: 20,
        },
      ],
      showTotals: true,
      totalColumnKey: "total",
      enableVat: true,
      defaultRows: [{ desc: "", qty: 1, unitPrice: 0, total: 0 }],
    };
    setTpl((prev) => ({ ...prev, tables: [...prev.tables, next] }));
  }

  function updateTable(tIdx: number, patch: Partial<TableSchema>) {
    setTpl((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) => (i === tIdx ? { ...t, ...patch } : t)),
    }));
  }

  function addTableColumn(tIdx: number) {
    setTpl((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) =>
        i === tIdx
          ? {
              ...t,
              columns: [
                ...t.columns,
                {
                  key: `col_${t.columns.length + 1}`,
                  labelAr: "عمود جديد",
                  labelEn: "New Column",
                  type: "text" as ColumnType,
                },
              ],
            }
          : t,
      ),
    }));
  }

  function updateColumn(tIdx: number, cIdx: number, patch: Partial<TableColumn>) {
    setTpl((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) =>
        i === tIdx
          ? {
              ...t,
              columns: t.columns.map((c, j) => (j === cIdx ? { ...c, ...patch } : c)),
            }
          : t,
      ),
    }));
  }

  function removeColumn(tIdx: number, cIdx: number) {
    setTpl((prev) => ({
      ...prev,
      tables: prev.tables.map((t, i) =>
        i === tIdx ? { ...t, columns: t.columns.filter((_, j) => j !== cIdx) } : t,
      ),
    }));
  }

  function addSignature() {
    const next: SignatureSlot = {
      id: `sig-${Date.now()}`,
      roleAr: "توقيع إضافي",
      roleEn: "Additional Signatory",
    };
    setTpl((prev) => ({ ...prev, signatures: [...prev.signatures, next] }));
  }

  function handleSave(launchAfter = false) {
    if (!tpl.nameAr.trim() || !tpl.code.trim()) {
      toast.error(tx("يرجى إدخال اسم القالب وكوده المرجعي", "Template name and code are required"));
      return;
    }
    const cleanId = tpl.isSystem ? `tpl-custom-${tpl.code.toLowerCase()}-${Date.now()}` : tpl.id;
    const saved: DocumentTemplate = {
      ...tpl,
      id: cleanId,
      code:
        tpl.code
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 6) || "DOC",
      isSystem: false,
    };
    saveCustomTemplate(saved);
    setTpl(saved);
    toast.success(tx("تم حفظ القالب في مكتبة القوالب بنجاح", "Template saved to Template Library"));
    if (launchAfter) {
      void navigate({ to: "/files/docs/create", search: { template: saved.id } });
    }
  }

  return (
    <div className="space-y-6">
      <DocumentWorkspaceNav />

      <PageHeader
        title={tx("محرر قوالب المستندات — ALAZAB ART", "Template Editor — ALAZAB ART")}
        subtitle={tx(
          "صمّم قوالب جديدة أو عدّل القوالب الحالية بحقول ديناميكية وجداول محاسبية ومسارات توقيع دون كتابة كود",
          "Build new templates or customize existing ones with dynamic fields, formula tables, and approval slots",
        )}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/files/docs/templates">
                <ArrowLeft className="size-4" />
                {tx("المكتبة", "Library")}
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((v) => !v)}
            >
              <Eye className="size-4" />
              {showPreview
                ? tx("العودة للمحرر", "Back to Editor")
                : tx("معاينة القالب", "Preview Template")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => handleSave(false)}>
              <Save className="size-4" />
              {tx("حفظ القالب", "Save Template")}
            </Button>
            <Button type="button" size="sm" onClick={() => handleSave(true)}>
              <FilePlus2 className="size-4" />
              {tx("حفظ وإنشاء مستند", "Save & Use")}
            </Button>
          </>
        }
      />

      {showPreview ? (
        <div className="rounded-2xl border border-border bg-secondary/40 p-4 overflow-x-auto">
          <AlazabDocRenderer payload={samplePayload} template={tpl} />
        </div>
      ) : (
        <div className="space-y-5 max-w-5xl">
          {/* Metadata */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-bold">
              {tx("1. البيانات الأساسية للقالب", "1. Template Metadata")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <Field label={tx("الاسم بالعربية", "Arabic Name")}>
                <input
                  value={tpl.nameAr}
                  onChange={(e) => setTpl((p) => ({ ...p, nameAr: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label={tx("الاسم بالإنجليزية", "English Name")}>
                <input
                  value={tpl.nameEn}
                  onChange={(e) => setTpl((p) => ({ ...p, nameEn: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label={tx("كود الترقيم (2–6 أحرف)", "Ref Code (2–6 chars)")}>
                <input
                  value={tpl.code}
                  onChange={(e) => setTpl((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className={`${inputCls} font-mono`}
                  dir="ltr"
                />
              </Field>
              <Field label={tx("التصنيف", "Category")}>
                <select
                  value={tpl.category}
                  onChange={(e) =>
                    setTpl((p) => ({ ...p, category: e.target.value as DocumentCategoryId }))
                  }
                  className={selectCls}
                >
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === "ar" ? c.ar : c.en}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={tx("التخصص الهندسي", "Discipline")}>
                <select
                  value={tpl.discipline}
                  onChange={(e) => setTpl((p) => ({ ...p, discipline: e.target.value }))}
                  className={selectCls}
                >
                  {DISCIPLINES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {lang === "ar" ? d.ar : d.en}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label={tx("المقاس", "Size")}>
                  <select
                    value={tpl.paperSize}
                    onChange={(e) =>
                      setTpl((p) => ({ ...p, paperSize: e.target.value as PaperSize }))
                    }
                    className={selectCls}
                  >
                    <option value="A4">A4</option>
                    <option value="A3">A3</option>
                  </select>
                </Field>
                <Field label={tx("الاتجاه", "Orient.")}>
                  <select
                    value={tpl.orientation}
                    onChange={(e) =>
                      setTpl((p) => ({ ...p, orientation: e.target.value as PageOrientation }))
                    }
                    className={selectCls}
                  >
                    <option value="portrait">{tx("عمودي", "Port.")}</option>
                    <option value="landscape">{tx("أفقي", "Land.")}</option>
                  </select>
                </Field>
                <Field label={tx("اللغة", "Lang")}>
                  <select
                    value={tpl.defaultLang}
                    onChange={(e) =>
                      setTpl((p) => ({ ...p, defaultLang: e.target.value as DocLanguage }))
                    }
                    className={selectCls}
                  >
                    <option value="ar">AR</option>
                    <option value="en">EN</option>
                  </select>
                </Field>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={tx("الوصف بالعربية", "Arabic Description")}>
                <textarea
                  value={tpl.descriptionAr}
                  onChange={(e) => setTpl((p) => ({ ...p, descriptionAr: e.target.value }))}
                  className={textareaCls}
                />
              </Field>
              <Field label={tx("الوصف بالإنجليزية", "English Description")}>
                <textarea
                  value={tpl.descriptionEn}
                  onChange={(e) => setTpl((p) => ({ ...p, descriptionEn: e.target.value }))}
                  className={textareaCls}
                />
              </Field>
            </div>
          </section>

          {/* Dynamic Fields Builder */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {tx("2. الحقول الديناميكية", "2. Dynamic Fields")}
              </h2>
              <Button type="button" variant="outline" size="sm" onClick={addField}>
                <Plus className="size-3.5" />
                {tx("إضافة حقل", "Add Field")}
              </Button>
            </div>
            <div className="space-y-2">
              {tpl.fields.map((f, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-border/80 bg-background/40 p-2.5"
                >
                  <input
                    value={f.key}
                    onChange={(e) => updateField(idx, { key: e.target.value.replace(/\s+/g, "_") })}
                    placeholder="key"
                    className="sm:col-span-2 h-9 rounded border border-input bg-background px-2 font-mono text-xs"
                    dir="ltr"
                  />
                  <input
                    value={f.labelAr}
                    onChange={(e) => updateField(idx, { labelAr: e.target.value })}
                    placeholder={tx("تسمية عربية", "Arabic label")}
                    className="sm:col-span-3 h-9 rounded border border-input bg-background px-2 text-xs"
                  />
                  <input
                    value={f.labelEn}
                    onChange={(e) => updateField(idx, { labelEn: e.target.value })}
                    placeholder="English label"
                    className="sm:col-span-3 h-9 rounded border border-input bg-background px-2 text-xs"
                  />
                  <select
                    value={f.type}
                    onChange={(e) => updateField(idx, { type: e.target.value as FieldType })}
                    className="sm:col-span-2 h-9 rounded border border-input bg-background px-2 text-xs"
                  >
                    <option value="text">Text</option>
                    <option value="textarea">Textarea</option>
                    <option value="number">Number</option>
                    <option value="currency">Currency</option>
                    <option value="date">Date</option>
                    <option value="checkbox">Checkbox</option>
                  </select>
                  <select
                    value={f.width ?? "half"}
                    onChange={(e) => updateField(idx, { width: e.target.value as "half" | "full" })}
                    className="sm:col-span-1 h-9 rounded border border-input bg-background px-1 text-xs"
                  >
                    <option value="half">½</option>
                    <option value="full">1/1</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="sm:col-span-1 h-9 grid place-items-center text-muted-foreground hover:text-destructive"
                    aria-label={tx("حذف الحقل", "Delete field")}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Dynamic Tables Builder */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {tx("3. الجداول والحسابات التلقائية", "3. Tables & Computed Formulas")}
              </h2>
              <Button type="button" variant="outline" size="sm" onClick={addTable}>
                <Plus className="size-3.5" />
                {tx("إضافة جدول", "Add Table")}
              </Button>
            </div>
            {tpl.tables.map((tbl, tIdx) => (
              <div
                key={tbl.id}
                className="rounded-lg border border-border bg-background/40 p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={tbl.titleAr}
                    onChange={(e) => updateTable(tIdx, { titleAr: e.target.value })}
                    placeholder={tx("عنوان الجدول بالعربية", "Arabic table title")}
                    className="h-9 rounded border border-input bg-background px-2.5 text-xs"
                  />
                  <input
                    value={tbl.titleEn}
                    onChange={(e) => updateTable(tIdx, { titleEn: e.target.value })}
                    placeholder="English table title"
                    className="h-9 rounded border border-input bg-background px-2.5 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(tbl.enableVat)}
                        onChange={(e) => updateTable(tIdx, { enableVat: e.target.checked })}
                      />
                      {tx("تفعيل الضريبة VAT", "Enable VAT")}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setTpl((p) => ({ ...p, tables: p.tables.filter((_, i) => i !== tIdx) }))
                      }
                      className="text-xs text-destructive hover:underline"
                    >
                      {tx("حذف الجدول", "Remove")}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {tbl.columns.map((col, cIdx) => (
                    <div
                      key={cIdx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center"
                    >
                      <input
                        value={col.key}
                        onChange={(e) => updateColumn(tIdx, cIdx, { key: e.target.value })}
                        placeholder="key"
                        className="sm:col-span-2 h-8 rounded border border-input bg-background px-2 font-mono text-xs"
                        dir="ltr"
                      />
                      <input
                        value={col.labelAr}
                        onChange={(e) => updateColumn(tIdx, cIdx, { labelAr: e.target.value })}
                        placeholder="عربي"
                        className="sm:col-span-3 h-8 rounded border border-input bg-background px-2 text-xs"
                      />
                      <input
                        value={col.labelEn}
                        onChange={(e) => updateColumn(tIdx, cIdx, { labelEn: e.target.value })}
                        placeholder="English"
                        className="sm:col-span-2 h-8 rounded border border-input bg-background px-2 text-xs"
                      />
                      <select
                        value={col.type}
                        onChange={(e) =>
                          updateColumn(tIdx, cIdx, { type: e.target.value as ColumnType })
                        }
                        className="sm:col-span-2 h-8 rounded border border-input bg-background px-1.5 text-xs"
                      >
                        <option value="text">Text</option>
                        <option value="number">Number</option>
                        <option value="currency">Currency</option>
                        <option value="computed">Computed</option>
                      </select>
                      <input
                        value={col.formula ?? ""}
                        onChange={(e) => updateColumn(tIdx, cIdx, { formula: e.target.value })}
                        placeholder="qty*unitPrice"
                        disabled={col.type !== "computed"}
                        className="sm:col-span-2 h-8 rounded border border-input bg-background px-2 font-mono text-xs disabled:opacity-40"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => removeColumn(tIdx, cIdx)}
                        className="sm:col-span-1 h-8 grid place-items-center text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => addTableColumn(tIdx)}
                  >
                    <Plus className="size-3.5" />
                    {tx("إضافة عمود", "Add Column")}
                  </Button>
                </div>
              </div>
            ))}
          </section>

          {/* Signatures Builder */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {tx("4. خانات التوقيع والاعتماد", "4. Signature Slots")}
              </h2>
              <Button type="button" variant="outline" size="sm" onClick={addSignature}>
                <Plus className="size-3.5" />
                {tx("إضافة توقيع", "Add Signatory")}
              </Button>
            </div>
            <div className="space-y-2">
              {tpl.signatures.map((sig, idx) => (
                <div key={sig.id} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                  <input
                    value={sig.roleAr}
                    onChange={(e) =>
                      setTpl((p) => ({
                        ...p,
                        signatures: p.signatures.map((s, i) =>
                          i === idx ? { ...s, roleAr: e.target.value } : s,
                        ),
                      }))
                    }
                    placeholder={tx("الصفة بالعربية", "Arabic role")}
                    className="sm:col-span-5 h-9 rounded border border-input bg-background px-2.5 text-xs"
                  />
                  <input
                    value={sig.roleEn}
                    onChange={(e) =>
                      setTpl((p) => ({
                        ...p,
                        signatures: p.signatures.map((s, i) =>
                          i === idx ? { ...s, roleEn: e.target.value } : s,
                        ),
                      }))
                    }
                    placeholder="English role"
                    className="sm:col-span-5 h-9 rounded border border-input bg-background px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTpl((p) => ({
                        ...p,
                        signatures: p.signatures.filter((_, i) => i !== idx),
                      }))
                    }
                    className="sm:col-span-1 h-9 grid place-items-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
