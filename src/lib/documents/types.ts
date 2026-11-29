import type { DocumentCategoryId } from "./categories";

export type PaperSize = "A4" | "A3";
export type PageOrientation = "portrait" | "landscape";
export type DocLanguage = "ar" | "en";

export type FieldType =
  "text" | "textarea" | "number" | "currency" | "date" | "select" | "checkbox" | "party";

export interface TemplateField {
  key: string;
  labelAr: string;
  labelEn: string;
  type: FieldType;
  required?: boolean;
  width?: "half" | "full";
  placeholderAr?: string;
  placeholderEn?: string;
  options?: { value: string; ar: string; en: string }[];
  defaultValue?: string;
  section?: string;
}

export type ColumnType = "text" | "number" | "currency" | "select" | "computed";

export interface TableColumn {
  key: string;
  labelAr: string;
  labelEn: string;
  type: ColumnType;
  widthPct?: number;
  /** Simple multiplication formula e.g. "qty*unitPrice" or "prevQty+currentQty" */
  formula?: string;
  options?: string[];
}

export interface TableSchema {
  id: string;
  titleAr: string;
  titleEn: string;
  columns: TableColumn[];
  showTotals?: boolean;
  totalColumnKey?: string;
  enableVat?: boolean;
  defaultRows?: Record<string, string | number>[];
}

export interface SignatureSlot {
  id: string;
  roleAr: string;
  roleEn: string;
  required?: boolean;
}

export interface DocumentTemplate {
  id: string;
  code: string;
  category: DocumentCategoryId;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  discipline: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  defaultLang: DocLanguage;
  isSystem?: boolean;
  fields: TemplateField[];
  tables: TableSchema[];
  signatures: SignatureSlot[];
  supportsPhotos?: boolean;
  defaultNotesAr?: string;
  defaultNotesEn?: string;
}

export interface DocPhoto {
  id: string;
  url: string;
  caption: string;
  storagePath?: string;
}

export interface DocSignatureEntry {
  slotId: string;
  roleAr: string;
  roleEn: string;
  name: string;
  title: string;
  signedAt: string;
  status: "pending" | "approved" | "rejected";
}

export interface LinkedDocRef {
  id: string;
  title: string;
  docNumber: string | null;
}

export interface StructuredDocumentPayload {
  schemaVersion: 1;
  engine: "alazab-art-docs";
  templateId: string;
  templateCode: string;
  category: DocumentCategoryId;
  docNumber: string;
  revision: string;
  issueDate: string;
  title: string;
  lang: DocLanguage;
  paperSize: PaperSize;
  orientation: PageOrientation;
  currency: string;
  vatRate: number;
  project: {
    id: string;
    code: string;
    name: string;
    clientName: string;
    location: string;
  };
  party: {
    role: "client" | "supplier" | "consultant" | "contractor";
    name: string;
    contact: string;
    reference: string;
  };
  values: Record<string, string | number | boolean>;
  tables: Record<string, Record<string, string | number>[]>;
  photos: DocPhoto[];
  linkedDocs: LinkedDocRef[];
  signatures: DocSignatureEntry[];
  notes: string;
  updatedAt: string;
  updatedBy: string;
}
