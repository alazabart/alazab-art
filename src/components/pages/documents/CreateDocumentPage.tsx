import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  Save,
  Printer,
  FileText,
  FileSpreadsheet,
  Plus,
  Trash2,
  ImagePlus,
  Link2,
  Eye,
  PanelLeft,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import { documentQuery, documentsQuery, meQuery, projectsQuery } from "@/lib/files/queries";
import { DOCUMENT_CATEGORIES } from "@/lib/documents/categories";
import { SYSTEM_TEMPLATES, getAllTemplates } from "@/lib/documents/templates";
import {
  buildInitialPayload,
  computeTableRows,
  computeTableSummary,
  formatNumber,
  generateDocRef,
} from "@/lib/documents/engine";
import { loadStructuredDocumentPayload, saveStructuredDocument } from "@/lib/documents/persistence";
import { downloadDocumentDocx, downloadDocumentXlsx } from "@/lib/documents/exporters";
import type {
  DocLanguage,
  DocumentTemplate,
  PageOrientation,
  PaperSize,
  StructuredDocumentPayload,
  TableSchema,
} from "@/lib/documents/types";
import { AlazabDocRenderer } from "@/components/documents/AlazabDocRenderer";
import { DocumentWorkspaceNav } from "@/components/documents/DocumentWorkspaceNav";
import { Field, PageHeader, inputCls, selectCls, textareaCls } from "@/components/files/ui";
import { Button } from "@/components/ui/button";

interface CreateDocumentProps {
  initialTemplateId?: string | undefined;
  initialProjectId?: string | undefined;
  editDocumentId?: string | undefined;
}

function nextRevisionCode(rev: string): string {
  const m = rev.match(/^R(\d+)$/i);
  if (m && m[1]) {
    const n = Number(m[1]) + 1;
    return `R${String(n).padStart(2, "0")}`;
  }
  return "R01";
}

export function CreateDocumentPage({
  initialTemplateId,
  initialProjectId,
  editDocumentId,
}: CreateDocumentProps) {
  const tx = useTx();
  const { lang } = useLang();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: me } = useQuery(meQuery());
  const { data: projects = [] } = useQuery(projectsQuery());
  const { data: existingDocDetail } = useQuery({
    ...documentQuery(editDocumentId ?? ""),
    enabled: Boolean(editDocumentId),
  });

  const [templates, setTemplates] = useState<DocumentTemplate[]>(SYSTEM_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    initialTemplateId || SYSTEM_TEMPLATES[0]!.id,
  );
  const [payload, setPayload] = useState<StructuredDocumentPayload>(() =>
    buildInitialPayload({
      template: SYSTEM_TEMPLATES.find((t) => t.id === initialTemplateId) ?? SYSTEM_TEMPLATES[0]!,
    }),
  );
  const [clientVisible, setClientVisible] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [viewMode, setViewMode] = useState<"split" | "edit" | "preview">("split");
  const [saving, setSaving] = useState(false);
  const [loadedEditId, setLoadedEditId] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState("");

  useEffect(() => {
    const all = getAllTemplates();
    setTemplates(all);
    if (initialTemplateId) {
      const found = all.find((t) => t.id === initialTemplateId);
      if (found) {
        setSelectedTemplateId(found.id);
        setPayload((prev) =>
          editDocumentId
            ? prev
            : buildInitialPayload({
                template: found,
                userDisplayName: me?.profile?.full_name || me?.email || "",
              }),
        );
      }
    }
  }, [initialTemplateId, editDocumentId, me?.profile?.full_name, me?.email]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0]!,
    [templates, selectedTemplateId],
  );

  // Auto-select initial project once projects load (for new docs)
  useEffect(() => {
    if (editDocumentId || projects.length === 0) return;
    if (payload.project.id) return;
    const target =
      (initialProjectId ? projects.find((p) => p.id === initialProjectId) : undefined) ??
      projects[0];
    if (!target) return;
    setPayload((prev) => {
      const ref = generateDocRef({
        projectCode: target.code,
        templateCode: activeTemplate.code,
        sequence: Math.max(1, target.docCount + 1),
      });
      return {
        ...prev,
        docNumber: ref,
        title:
          prev.lang === "ar"
            ? `${activeTemplate.nameAr} — ${target.name}`
            : `${activeTemplate.nameEn} — ${target.name}`,
        project: {
          id: target.id,
          code: target.code ?? "",
          name: target.name,
          clientName: target.client_name ?? "",
          location: target.location ?? "",
        },
        party: {
          ...prev.party,
          name: prev.party.name || target.client_name || "",
        },
      };
    });
  }, [projects, initialProjectId, editDocumentId, payload.project.id, activeTemplate]);

  // Load existing structured document when editing a new revision
  useEffect(() => {
    if (!editDocumentId || !existingDocDetail || loadedEditId === editDocumentId) return;
    const latest = existingDocDetail.versions[0];
    if (!latest?.storage_path) return;
    let active = true;
    loadStructuredDocumentPayload(latest.storage_path)
      .then((loaded) => {
        if (!active || !loaded) return;
        setSelectedTemplateId(loaded.templateId);
        setClientVisible(existingDocDetail.doc.client_visible);
        setPayload({
          ...loaded,
          revision: nextRevisionCode(loaded.revision),
          issueDate: new Date().toISOString().slice(0, 10),
        });
        setLoadedEditId(editDocumentId);
        toast.info(
          tx(
            `تم تحميل المستند لإنشاء إصدار جديد (${nextRevisionCode(loaded.revision)})`,
            `Loaded document for new revision (${nextRevisionCode(loaded.revision)})`,
          ),
        );
      })
      .catch(() => {
        /* ignore load error */
      });
    return () => {
      active = false;
    };
  }, [editDocumentId, existingDocDetail, loadedEditId, tx]);

  // Project documents for linking
  const { data: projectDocs = [] } = useQuery({
    ...documentsQuery(payload.project.id ? { projectId: payload.project.id } : {}),
    enabled: Boolean(payload.project.id),
  });

  function handleTemplateChange(templateId: string) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(tpl.id);
    const proj = projects.find((p) => p.id === payload.project.id) ?? null;
    setPayload(
      buildInitialPayload({
        template: tpl,
        project: proj
          ? {
              id: proj.id,
              code: proj.code,
              name: proj.name,
              client_name: proj.client_name,
              location: proj.location,
            }
          : null,
        sequence: Math.max(1, (proj?.docCount ?? 0) + 1),
        userDisplayName: me?.profile?.full_name || me?.email || "",
      }),
    );
  }

  function handleProjectChange(projectId: string) {
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    setPayload((prev) => {
      const nextRef = editDocumentId
        ? prev.docNumber
        : generateDocRef({
            projectCode: proj.code,
            templateCode: activeTemplate.code,
            sequence: Math.max(1, proj.docCount + 1),
          });
      return {
        ...prev,
        docNumber: nextRef,
        title:
          prev.lang === "ar"
            ? `${activeTemplate.nameAr} — ${proj.name}`
            : `${activeTemplate.nameEn} — ${proj.name}`,
        project: {
          id: proj.id,
          code: proj.code ?? "",
          name: proj.name,
          clientName: proj.client_name ?? "",
          location: proj.location ?? "",
        },
        party: {
          ...prev.party,
          name: proj.client_name ?? prev.party.name,
        },
      };
    });
  }

  function updateField(key: string, value: string | number | boolean) {
    setPayload((prev) => ({
      ...prev,
      values: { ...prev.values, [key]: value },
    }));
  }

  function updateTableCell(table: TableSchema, rowIndex: number, colKey: string, rawVal: string) {
    setPayload((prev) => {
      const currentRows = [...(prev.tables[table.id] ?? [])];
      const existing = { ...(currentRows[rowIndex] ?? {}) };
      const col = table.columns.find((c) => c.key === colKey);
      existing[colKey] =
        col && (col.type === "number" || col.type === "currency")
          ? rawVal === ""
            ? 0
            : Number(rawVal)
          : rawVal;
      currentRows[rowIndex] = existing;
      return {
        ...prev,
        tables: {
          ...prev.tables,
          [table.id]: computeTableRows(table, currentRows),
        },
      };
    });
  }

  function addTableRow(table: TableSchema) {
    setPayload((prev) => {
      const blank: Record<string, string | number> = {};
      for (const col of table.columns) {
        blank[col.key] =
          col.type === "number" || col.type === "currency" || col.type === "computed"
            ? 0
            : col.type === "select" && col.options?.[0]
              ? col.options[0]
              : "";
      }
      const nextRows = computeTableRows(table, [...(prev.tables[table.id] ?? []), blank]);
      return {
        ...prev,
        tables: { ...prev.tables, [table.id]: nextRows },
      };
    });
  }

  function removeTableRow(table: TableSchema, rowIndex: number) {
    setPayload((prev) => {
      const nextRows = (prev.tables[table.id] ?? []).filter((_, idx) => idx !== rowIndex);
      return {
        ...prev,
        tables: { ...prev.tables, [table.id]: nextRows },
      };
    });
  }

  function handleAddPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error(tx("الحد الأقصى لحجم الصورة 4 ميجابايت", "Maximum image size is 4 MB"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const url = reader.result;
      setPayload((prev) => ({
        ...prev,
        photos: [
          ...prev.photos,
          {
            id: `ph-${Date.now()}`,
            url,
            caption: photoCaption.trim() || file.name.replace(/\.[^.]+$/, ""),
          },
        ],
      }));
      setPhotoCaption("");
      toast.success(tx("تمت إضافة الصورة للمستند", "Photo attached to document"));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function toggleLinkedDoc(doc: { id: string; title: string; doc_number: string | null }) {
    setPayload((prev) => {
      const exists = prev.linkedDocs.some((l) => l.id === doc.id);
      return {
        ...prev,
        linkedDocs: exists
          ? prev.linkedDocs.filter((l) => l.id !== doc.id)
          : [...prev.linkedDocs, { id: doc.id, title: doc.title, docNumber: doc.doc_number }],
      };
    });
  }

  function updateSignature(
    slotId: string,
    patch: Partial<StructuredDocumentPayload["signatures"][number]>,
  ) {
    setPayload((prev) => ({
      ...prev,
      signatures: prev.signatures.map((s) => (s.slotId === slotId ? { ...s, ...patch } : s)),
    }));
  }

  async function handleSave() {
    if (!payload.project.id) {
      toast.error(tx("يرجى اختيار المشروع المرتبط أولاً", "Please select a project first"));
      return;
    }
    if (!payload.title.trim()) {
      toast.error(tx("يرجى إدخال عنوان المستند", "Please enter a document title"));
      return;
    }
    setSaving(true);
    try {
      const res = await saveStructuredDocument({
        payload: {
          ...payload,
          updatedBy: me?.profile?.full_name || me?.email || "",
        },
        existingDocumentId: editDocumentId ?? null,
        discipline: activeTemplate.discipline,
        clientVisible,
        revisionNote,
      });
      await qc.invalidateQueries({ queryKey: ["files"] });
      toast.success(
        editDocumentId
          ? tx("تم حفظ الإصدار الجديد بنجاح في سجل المراجعات", "New immutable revision saved")
          : tx("تم حفظ المستند بنجاح في المشروع", "Document saved to project successfully"),
      );
      await navigate({
        to: "/files/documents/$documentId",
        params: { documentId: res.documentId },
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : tx("تعذر حفظ المستند", "Failed to save document"),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <DocumentWorkspaceNav />

      <div className="print:hidden">
        <PageHeader
          title={
            editDocumentId
              ? tx("تحرير إصدار جديد للمستند", "Edit New Document Revision")
              : tx("استوديو إنشاء المستندات — ALAZAB ART", "Document Creation Studio — ALAZAB ART")
          }
          subtitle={tx(
            "أنشئ وعدّل وعاين المستند بهوية ALAZAB الرسمية ثم احفظه في المشروع أو صدّره بصيغ PDF وDOCX وXLSX",
            "Author and live-preview branded ALAZAB ART documents, save immutable revisions, and export to PDF, DOCX, or XLSX",
          )}
          actions={
            <>
              <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("edit")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                    viewMode === "edit"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  <PanelLeft className="size-3.5" />
                  {tx("تحرير", "Edit")}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("split")}
                  className={`hidden xl:inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                    viewMode === "split"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {tx("مزدوج", "Split")}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("preview")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                    viewMode === "preview"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  <Eye className="size-3.5" />
                  {tx("معاينة", "Preview")}
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="whitespace-nowrap"
              >
                <Printer className="size-4" />
                {tx("طباعة / PDF", "Print / PDF")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadDocumentDocx(payload, activeTemplate)}
                className="whitespace-nowrap"
              >
                <FileText className="size-4" />
                DOCX
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadDocumentXlsx(payload, activeTemplate)}
                className="whitespace-nowrap"
              >
                <FileSpreadsheet className="size-4" />
                XLSX
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saving || !me?.isStaff}
                onClick={() => void handleSave()}
                className="whitespace-nowrap"
              >
                <Save className="size-4" />
                {saving
                  ? tx("جارٍ الحفظ...", "Saving...")
                  : editDocumentId
                    ? tx("حفظ إصدار جديد", "Save Revision")
                    : tx("حفظ في المشروع", "Save to Project")}
              </Button>
            </>
          }
        />
      </div>

      <div
        className={`grid gap-6 ${
          viewMode === "split" ? "grid-cols-1 xl:grid-cols-12 items-start" : "grid-cols-1"
        }`}
      >
        {/* Editor Pane */}
        <div
          className={`space-y-5 print:hidden ${
            viewMode === "preview"
              ? "hidden"
              : viewMode === "split"
                ? "xl:col-span-5"
                : "max-w-4xl mx-auto w-full"
          }`}
        >
          {/* Template & Project Auto-Fill */}
          <section className="rounded-xl border border-border bg-card p-4 space-y-4">
            <h2 className="text-sm font-bold text-foreground">
              {tx("1. القالب والمشروع والهوية", "1. Template, Project & Document Identity")}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={tx("قالب المستند", "Document Template")}>
                <select
                  value={activeTemplate.id}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  disabled={Boolean(editDocumentId)}
                  className={selectCls}
                >
                  {DOCUMENT_CATEGORIES.map((cat) => {
                    const catTemplates = templates.filter((t) => t.category === cat.id);
                    if (catTemplates.length === 0) return null;
                    return (
                      <optgroup key={cat.id} label={lang === "ar" ? cat.ar : cat.en}>
                        {catTemplates.map((t) => (
                          <option key={t.id} value={t.id}>
                            [{t.code}] {lang === "ar" ? t.nameAr : t.nameEn}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </Field>

              <Field label={tx("المشروع (تعبئة تلقائية)", "Project (Auto-Fill)")}>
                <select
                  value={payload.project.id}
                  onChange={(e) => handleProjectChange(e.target.value)}
                  disabled={Boolean(editDocumentId)}
                  className={selectCls}
                >
                  <option value="">{tx("— اختر المشروع —", "— Select Project —")}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code ? `${p.code} — ` : ""}
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label={tx("الرقم المرجعي", "Document Ref No.")}>
                <div className="flex gap-1.5">
                  <input
                    value={payload.docNumber}
                    onChange={(e) => setPayload((p) => ({ ...p, docNumber: e.target.value }))}
                    className={`${inputCls} font-mono text-xs`}
                    dir="ltr"
                  />
                  <button
                    type="button"
                    title={tx("إعادة توليد الرقم", "Regenerate ref")}
                    onClick={() =>
                      setPayload((p) => ({
                        ...p,
                        docNumber: generateDocRef({
                          projectCode: p.project.code,
                          templateCode: activeTemplate.code,
                          sequence: Math.floor(Math.random() * 900) + 100,
                        }),
                      }))
                    }
                    className="h-10 w-10 shrink-0 grid place-items-center rounded-lg border border-input hover:bg-secondary"
                  >
                    <RefreshCw className="size-3.5" />
                  </button>
                </div>
              </Field>

              <Field label={tx("تاريخ الإصدار", "Issue Date")}>
                <input
                  type="date"
                  value={payload.issueDate}
                  onChange={(e) => setPayload((p) => ({ ...p, issueDate: e.target.value }))}
                  className={inputCls}
                />
              </Field>

              <Field label={tx("رقم الإصدار", "Revision")}>
                <input
                  value={payload.revision}
                  onChange={(e) => setPayload((p) => ({ ...p, revision: e.target.value }))}
                  className={`${inputCls} font-mono`}
                  dir="ltr"
                />
              </Field>
            </div>

            <Field label={tx("عنوان المستند", "Document Title")}>
              <input
                value={payload.title}
                onChange={(e) => setPayload((p) => ({ ...p, title: e.target.value }))}
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-3 gap-3">
              <Field label={tx("لغة المستند", "Doc Language")}>
                <select
                  value={payload.lang}
                  onChange={(e) =>
                    setPayload((p) => ({ ...p, lang: e.target.value as DocLanguage }))
                  }
                  className={selectCls}
                >
                  <option value="ar">العربية (RTL)</option>
                  <option value="en">English (LTR)</option>
                </select>
              </Field>
              <Field label={tx("مقاس الورق", "Paper Size")}>
                <select
                  value={payload.paperSize}
                  onChange={(e) =>
                    setPayload((p) => ({ ...p, paperSize: e.target.value as PaperSize }))
                  }
                  className={selectCls}
                >
                  <option value="A4">A4</option>
                  <option value="A3">A3</option>
                </select>
              </Field>
              <Field label={tx("اتجاه الصفحة", "Orientation")}>
                <select
                  value={payload.orientation}
                  onChange={(e) =>
                    setPayload((p) => ({
                      ...p,
                      orientation: e.target.value as PageOrientation,
                    }))
                  }
                  className={selectCls}
                >
                  <option value="portrait">{tx("عمودي", "Portrait")}</option>
                  <option value="landscape">{tx("أفقي", "Landscape")}</option>
                </select>
              </Field>
            </div>

            {/* Party Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border">
              <Field label={tx("صفة الطرف المعني", "Party Role")}>
                <select
                  value={payload.party.role}
                  onChange={(e) =>
                    setPayload((p) => ({
                      ...p,
                      party: {
                        ...p.party,
                        role: e.target.value as StructuredDocumentPayload["party"]["role"],
                      },
                    }))
                  }
                  className={selectCls}
                >
                  <option value="client">{tx("عميل / مالك", "Client / Owner")}</option>
                  <option value="supplier">{tx("مورد", "Supplier")}</option>
                  <option value="consultant">{tx("استشاري", "Consultant")}</option>
                  <option value="contractor">{tx("مقاول باطن", "Subcontractor")}</option>
                </select>
              </Field>
              <Field label={tx("اسم العميل / المورد", "Party Name")}>
                <input
                  value={payload.party.name}
                  onChange={(e) =>
                    setPayload((p) => ({
                      ...p,
                      party: { ...p.party, name: e.target.value },
                    }))
                  }
                  className={inputCls}
                />
              </Field>
              <Field label={tx("بيانات التواصل", "Contact / Phone")}>
                <input
                  value={payload.party.contact}
                  onChange={(e) =>
                    setPayload((p) => ({
                      ...p,
                      party: { ...p.party, contact: e.target.value },
                    }))
                  }
                  className={inputCls}
                />
              </Field>
            </div>
          </section>

          {/* Dynamic Fields */}
          {activeTemplate.fields.length > 0 && (
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-bold text-foreground">
                {tx("2. حقول المستند التفصيلية", "2. Document Fields")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeTemplate.fields.map((field) => {
                  const isFull = field.width === "full" || field.type === "textarea";
                  const val = payload.values[field.key];
                  return (
                    <div key={field.key} className={isFull ? "sm:col-span-2" : ""}>
                      <Field label={lang === "ar" ? field.labelAr : field.labelEn}>
                        {field.type === "textarea" ? (
                          <textarea
                            value={String(val ?? "")}
                            onChange={(e) => updateField(field.key, e.target.value)}
                            placeholder={lang === "ar" ? field.placeholderAr : field.placeholderEn}
                            className={textareaCls}
                          />
                        ) : field.type === "select" ? (
                          <select
                            value={String(val ?? "")}
                            onChange={(e) => updateField(field.key, e.target.value)}
                            className={selectCls}
                          >
                            {(field.options ?? []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {lang === "ar" ? opt.ar : opt.en}
                              </option>
                            ))}
                          </select>
                        ) : field.type === "checkbox" ? (
                          <label className="inline-flex items-center gap-2 text-sm cursor-pointer pt-1">
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) => updateField(field.key, e.target.checked)}
                              className="size-4 accent-primary"
                            />
                            <span>{tx("مفعّل / نعم", "Checked / Yes")}</span>
                          </label>
                        ) : (
                          <input
                            type={
                              field.type === "date"
                                ? "date"
                                : field.type === "number" || field.type === "currency"
                                  ? "number"
                                  : "text"
                            }
                            step={field.type === "currency" ? "0.01" : "any"}
                            value={String(val ?? "")}
                            onChange={(e) => updateField(field.key, e.target.value)}
                            placeholder={lang === "ar" ? field.placeholderAr : field.placeholderEn}
                            className={inputCls}
                          />
                        )}
                      </Field>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Dynamic Tables */}
          {activeTemplate.tables.map((tbl) => {
            const rows = computeTableRows(tbl, payload.tables[tbl.id] ?? []);
            const summary = tbl.showTotals
              ? computeTableSummary(tbl, rows, payload.vatRate, payload.currency)
              : null;
            return (
              <section
                key={tbl.id}
                className="rounded-xl border border-border bg-card p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-foreground">
                    {lang === "ar" ? tbl.titleAr : tbl.titleEn}
                  </h2>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addTableRow(tbl)}
                  >
                    <Plus className="size-3.5" />
                    {tx("إضافة صف", "Add Row")}
                  </Button>
                </div>

                {tbl.enableVat && (
                  <div className="grid grid-cols-2 gap-3 pb-2">
                    <Field label={tx("العملة", "Currency")}>
                      <select
                        value={payload.currency}
                        onChange={(e) => setPayload((p) => ({ ...p, currency: e.target.value }))}
                        className={selectCls}
                      >
                        <option value="EGP">EGP — جنيه مصري</option>
                        <option value="SAR">SAR — ريال سعودي</option>
                        <option value="USD">USD — US Dollar</option>
                      </select>
                    </Field>
                    <Field label={tx("نسبة الضريبة %", "VAT Rate %")}>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={payload.vatRate}
                        onChange={(e) =>
                          setPayload((p) => ({ ...p, vatRate: Number(e.target.value || 0) }))
                        }
                        className={inputCls}
                      />
                    </Field>
                  </div>
                )}

                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-secondary/50 border-b border-border">
                      <tr>
                        {tbl.columns.map((col) => (
                          <th
                            key={col.key}
                            className="py-2 px-2 text-start font-medium whitespace-nowrap"
                          >
                            {lang === "ar" ? col.labelAr : col.labelEn}
                          </th>
                        ))}
                        <th className="w-9" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {tbl.columns.map((col) => (
                            <td key={col.key} className="p-1.5 min-w-[90px]">
                              {col.type === "computed" ? (
                                <div className="px-2 py-1.5 font-mono tabular-nums text-end font-semibold text-primary">
                                  {formatNumber(Number(row[col.key] ?? 0))}
                                </div>
                              ) : col.type === "select" && col.options ? (
                                <select
                                  value={String(row[col.key] ?? "")}
                                  onChange={(e) =>
                                    updateTableCell(tbl, rIdx, col.key, e.target.value)
                                  }
                                  className="w-full h-8 rounded border border-input bg-background px-1.5 text-xs"
                                >
                                  {col.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type={
                                    col.type === "number" || col.type === "currency"
                                      ? "number"
                                      : "text"
                                  }
                                  step={col.type === "currency" ? "0.01" : "any"}
                                  value={String(row[col.key] ?? "")}
                                  onChange={(e) =>
                                    updateTableCell(tbl, rIdx, col.key, e.target.value)
                                  }
                                  className="w-full h-8 rounded border border-input bg-background px-2 text-xs"
                                />
                              )}
                            </td>
                          ))}
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => removeTableRow(tbl, rIdx)}
                              className="p-1.5 text-muted-foreground hover:text-destructive"
                              aria-label={tx("حذف الصف", "Remove row")}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {summary && tbl.totalColumnKey && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/40 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">
                      {tx("الإجمالي المحسوب تلقائيًا", "Auto-calculated Total")}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-primary">
                      {formatNumber(summary.grandTotal)}{" "}
                      {tbl.enableVat || tbl.columns.some((c) => c.type === "currency")
                        ? payload.currency
                        : ""}
                    </span>
                  </div>
                )}
              </section>
            );
          })}

          {/* Photos & Evidence */}
          <section className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-bold text-foreground">
              {tx("3. الصور والمرفقات الميدانية", "3. Site Photos & Visual Attachments")}
            </h2>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[180px]">
                <Field label={tx("تعليق الصورة (اختياري)", "Photo Caption (optional)")}>
                  <input
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder={tx(
                      "مثال: واجهة الفيلا بعد المحارة",
                      "e.g., Front elevation plastering",
                    )}
                    className={inputCls}
                  />
                </Field>
              </div>
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/15 whitespace-nowrap">
                <ImagePlus className="size-4" />
                {tx("إرفاق صورة", "Attach Photo")}
                <input type="file" accept="image/*" className="hidden" onChange={handleAddPhoto} />
              </label>
            </div>
            {payload.photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {payload.photos.map((ph) => (
                  <div
                    key={ph.id}
                    className="relative rounded-lg border border-border overflow-hidden bg-background"
                  >
                    <img src={ph.url} alt={ph.caption} className="h-24 w-full object-cover" />
                    <div className="p-1.5 text-[11px] truncate">{ph.caption}</div>
                    <button
                      type="button"
                      onClick={() =>
                        setPayload((p) => ({
                          ...p,
                          photos: p.photos.filter((x) => x.id !== ph.id),
                        }))
                      }
                      className="absolute top-1 end-1 rounded bg-background/90 p-1 text-destructive shadow"
                      aria-label={tx("إزالة الصورة", "Remove photo")}
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Linked Project Documents */}
          {projectDocs.length > 0 && (
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Link2 className="size-4 text-primary" />
                {tx("4. ربط بمستندات أخرى في المشروع", "4. Link Related Project Documents")}
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pe-1">
                {projectDocs
                  .filter((d) => d.id !== editDocumentId)
                  .slice(0, 25)
                  .map((d) => {
                    const checked = payload.linkedDocs.some((l) => l.id === d.id);
                    return (
                      <label
                        key={d.id}
                        className="flex items-center gap-2 rounded-lg border border-border/70 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-secondary/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLinkedDoc(d)}
                          className="accent-primary"
                        />
                        <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                          {d.doc_number || d.id.slice(0, 6)}
                        </span>
                        <span className="truncate font-medium">{d.title}</span>
                      </label>
                    );
                  })}
              </div>
            </section>
          )}

          {/* Signatures & Approval Routing */}
          <section className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-bold text-foreground">
              {tx("5. التوقيعات ومسار الاعتماد", "5. Signatures & Approvals")}
            </h2>
            <div className="space-y-2.5">
              {payload.signatures.map((sig) => (
                <div
                  key={sig.slotId}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border border-border/80 bg-background/40 p-2.5"
                >
                  <div className="sm:col-span-3 text-xs font-semibold text-primary">
                    {lang === "ar" ? sig.roleAr : sig.roleEn}
                  </div>
                  <input
                    value={sig.name}
                    onChange={(e) => updateSignature(sig.slotId, { name: e.target.value })}
                    placeholder={tx("الاسم الكامل", "Full Name")}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  />
                  <select
                    value={sig.status}
                    onChange={(e) =>
                      updateSignature(sig.slotId, {
                        status: e.target.value as "pending" | "approved" | "rejected",
                        signedAt:
                          e.target.value === "approved" && !sig.signedAt
                            ? new Date().toISOString().slice(0, 10)
                            : sig.signedAt,
                      })
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="pending">{tx("بانتظار التوقيع", "Pending")}</option>
                    <option value="approved">{tx("معتمد / موقّع", "Approved / Signed")}</option>
                    <option value="rejected">{tx("مرفوض", "Rejected")}</option>
                  </select>
                  <input
                    type="date"
                    value={sig.signedAt}
                    onChange={(e) => updateSignature(sig.slotId, { signedAt: e.target.value })}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Notes & Release Options */}
          <section className="rounded-xl border border-border bg-card p-4 space-y-3">
            <Field label={tx("ملاحظات واشتراطات إضافية", "Notes & Conditions")}>
              <textarea
                value={payload.notes}
                onChange={(e) => setPayload((p) => ({ ...p, notes: e.target.value }))}
                className={textareaCls}
              />
            </Field>
            <Field label={tx("ملاحظة سجل الإصدار (Revision Note)", "Revision Log Note")}>
              <input
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder={tx(
                  "مثال: الإصدار الأولي للاعتماد",
                  "e.g., Initial issue for approval",
                )}
                className={inputCls}
              />
            </Field>
            <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={clientVisible}
                onChange={(e) => setClientVisible(e.target.checked)}
                className="size-4 accent-primary"
              />
              <CheckCircle2 className="size-3.5 text-primary" />
              <span>
                {tx(
                  "إتاحة هذا المستند للعميل في بوابة المشروع بعد الاعتماد",
                  "Allow client visibility in project portal once approved",
                )}
              </span>
            </label>
          </section>
        </div>

        {/* Live Branded ALAZAB ART Preview Pane */}
        <div
          className={`${
            viewMode === "edit"
              ? "hidden print:block"
              : viewMode === "split"
                ? "xl:col-span-7"
                : "w-full"
          }`}
        >
          <div className="rounded-2xl border border-border bg-secondary/40 p-4 overflow-x-auto print:border-0 print:bg-transparent print:p-0">
            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground print:hidden">
              <span>
                {tx("معاينة حية لهوية ALAZAB ART الرسمية", "Live Official ALAZAB ART Preview")} ·{" "}
                <strong className="text-foreground">{payload.paperSize}</strong> (
                {payload.orientation === "portrait"
                  ? tx("عمودي", "Portrait")
                  : tx("أفقي", "Landscape")}
                )
              </span>
              <span className="font-mono" dir="ltr">
                {payload.docNumber}
              </span>
            </div>
            <AlazabDocRenderer
              payload={payload}
              template={activeTemplate}
              compactScale={viewMode === "split"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
