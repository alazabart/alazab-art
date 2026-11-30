import { amountInArabicWords } from "@/lib/azdocs/model";
import { getCategoryById, type DocumentCategoryId } from "./categories";
import type { DocumentTemplate, StructuredDocumentPayload, TableSchema } from "./types";

export const AZDOC_TAG_PREFIX = "az-engine";

/** Generate a unique, standardized ALAZAB ART document reference number. */
export function generateDocRef(opts: {
  projectCode?: string | null | undefined;
  templateCode: string;
  sequence?: number | undefined;
  date?: Date | undefined;
}): string {
  const cleanProj =
    (opts.projectCode || "GEN")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 8) || "GEN";
  const cleanTpl =
    opts.templateCode
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 6) || "DOC";
  const year = (opts.date ?? new Date()).getFullYear();
  const seq = String(Math.max(1, Math.floor(opts.sequence ?? 1))).padStart(4, "0");
  return `AZ-${cleanProj}-${cleanTpl}-${year}-${seq}`;
}

/** Evaluates simple safe arithmetic formulas like "qty*unitPrice" or "a+b" on a table row. */
export function evaluateFormula(
  formula: string | undefined,
  row: Record<string, string | number>,
): number {
  if (!formula) return 0;
  const trimmed = formula.trim();
  const mulMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*\*\s*([a-zA-Z0-9_]+)$/);
  if (mulMatch) {
    const a = Number(row[mulMatch[1]!] ?? 0);
    const b = Number(row[mulMatch[2]!] ?? 0);
    return Number.isFinite(a * b) ? round2(a * b) : 0;
  }
  const addMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*\+\s*([a-zA-Z0-9_]+)$/);
  if (addMatch) {
    const a = Number(row[addMatch[1]!] ?? 0);
    const b = Number(row[addMatch[2]!] ?? 0);
    return Number.isFinite(a + b) ? round2(a + b) : 0;
  }
  const subMatch = trimmed.match(/^([a-zA-Z0-9_]+)\s*-\s*([a-zA-Z0-9_]+)$/);
  if (subMatch) {
    const a = Number(row[subMatch[1]!] ?? 0);
    const b = Number(row[subMatch[2]!] ?? 0);
    return Number.isFinite(a - b) ? round2(a - b) : 0;
  }
  return 0;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Recalculates computed columns across all rows of a table schema. */
export function computeTableRows(
  schema: TableSchema,
  rows: Record<string, string | number>[],
): Record<string, string | number>[] {
  return rows.map((row) => {
    const next = { ...row };
    for (const col of schema.columns) {
      if (col.type === "computed" && col.formula) {
        next[col.key] = evaluateFormula(col.formula, next);
      }
    }
    return next;
  });
}

export interface TableFinancialSummary {
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  wordsAr: string;
}

export function computeTableSummary(
  schema: TableSchema,
  rows: Record<string, string | number>[],
  vatRate: number,
  currency: string,
): TableFinancialSummary {
  const key = schema.totalColumnKey;
  if (!key) return { subtotal: 0, vatAmount: 0, grandTotal: 0, wordsAr: "" };
  const computed = computeTableRows(schema, rows);
  const subtotal = round2(
    computed.reduce((sum, r) => {
      const v = Number(r[key] ?? 0);
      return sum + (Number.isFinite(v) ? v : 0);
    }, 0),
  );
  const vatAmount = schema.enableVat ? round2((subtotal * vatRate) / 100) : 0;
  const grandTotal = round2(subtotal + vatAmount);
  const wordsAr =
    schema.enableVat || schema.columns.some((c) => c.type === "currency")
      ? amountInArabicWords(grandTotal, currency)
      : "";
  return { subtotal, vatAmount, grandTotal, wordsAr };
}

/** Build a fresh pre-populated payload from a template and optional selected project. */
export function buildInitialPayload(opts: {
  template: DocumentTemplate;
  project?: {
    id: string;
    code: string | null;
    name: string;
    client_name: string | null;
    location: string | null;
  } | null;
  sequence?: number;
  userDisplayName?: string;
}): StructuredDocumentPayload {
  const { template, project } = opts;
  const today = new Date().toISOString().slice(0, 10);
  const values: Record<string, string | number | boolean> = {};
  for (const field of template.fields) {
    if (field.defaultValue !== undefined) {
      values[field.key] = field.defaultValue;
    } else if (field.type === "date") {
      values[field.key] = today;
    } else if (field.type === "checkbox") {
      values[field.key] = false;
    } else if (field.type === "select" && field.options?.[0]) {
      values[field.key] = field.options[0].value;
    } else {
      values[field.key] = "";
    }
  }

  const tables: Record<string, Record<string, string | number>[]> = {};
  for (const tbl of template.tables) {
    tables[tbl.id] = computeTableRows(
      tbl,
      (tbl.defaultRows ?? []).map((r) => ({ ...r })),
    );
  }

  const docNumber = generateDocRef({
    projectCode: project?.code,
    templateCode: template.code,
    sequence: opts.sequence ?? 1,
  });

  return {
    schemaVersion: 1,
    engine: "alazab-art-docs",
    templateId: template.id,
    templateCode: template.code,
    category: template.category,
    docNumber,
    revision: "R00",
    issueDate: today,
    title:
      template.defaultLang === "ar"
        ? `${template.nameAr}${project ? ` — ${project.name}` : ""}`
        : `${template.nameEn}${project ? ` — ${project.name}` : ""}`,
    lang: template.defaultLang,
    paperSize: template.paperSize,
    orientation: template.orientation,
    currency: "EGP",
    vatRate: 14,
    project: {
      id: project?.id ?? "",
      code: project?.code ?? "",
      name: project?.name ?? "",
      clientName: project?.client_name ?? "",
      location: project?.location ?? "",
    },
    party: {
      role: template.category === "procurement" ? "supplier" : "client",
      name: project?.client_name ?? "",
      contact: "",
      reference: "",
    },
    values,
    tables,
    photos: [],
    linkedDocs: [],
    signatures: template.signatures.map((s) => ({
      slotId: s.id,
      roleAr: s.roleAr,
      roleEn: s.roleEn,
      name: "",
      title: "",
      signedAt: "",
      status: "pending",
    })),
    notes:
      (template.defaultLang === "ar" ? template.defaultNotesAr : template.defaultNotesEn) ?? "",
    updatedAt: new Date().toISOString(),
    updatedBy: opts.userDisplayName ?? "",
  };
}

/** Tags stored on public.documents to identify engine documents and their category/template. */
export function buildEngineDocTags(payload: StructuredDocumentPayload): string[] {
  const tags = [
    AZDOC_TAG_PREFIX,
    `cat:${payload.category}`,
    `tpl:${payload.templateId}`,
    `paper:${payload.paperSize}`,
  ];
  for (const linked of payload.linkedDocs.slice(0, 10)) {
    tags.push(`link:${linked.id}`);
  }
  return Array.from(new Set(tags));
}

export function isEngineDocument(doc: { tags?: string[] | null }): boolean {
  return Boolean(doc.tags?.includes(AZDOC_TAG_PREFIX));
}

export function getEngineDocCategory(doc: { tags?: string[] | null }): DocumentCategoryId | null {
  const tag = doc.tags?.find((t) => t.startsWith("cat:"));
  if (!tag) return null;
  const id = tag.slice(4);
  return getCategoryById(id)?.id ?? null;
}

export function getEngineDocTemplateId(doc: { tags?: string[] | null }): string | null {
  const tag = doc.tags?.find((t) => t.startsWith("tpl:"));
  return tag ? tag.slice(4) : null;
}

export function serializeDocPayload(payload: StructuredDocumentPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseDocPayload(raw: string): StructuredDocumentPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StructuredDocumentPayload>;
    if (parsed && parsed.engine === "alazab-art-docs" && parsed.schemaVersion === 1) {
      return parsed as StructuredDocumentPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatNumber(n: number | string | undefined, decimals = 2): string {
  const num = Number(n ?? 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
