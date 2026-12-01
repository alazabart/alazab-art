import type { DocStatus } from "./lifecycle";

export type FieldType =
  | "signature"
  | "initials"
  | "stamp"
  | "full_name"
  | "date"
  | "job_title"
  | "company"
  | "text"
  | "checkbox"
  | "approval"
  | "qr"
  | "doc_id";

export type RecipientRole = "signer" | "approver";
export type RecipientStatus = "pending" | "sent" | "viewed" | "signed" | "declined";

export interface SignDocument {
  id: string;
  owner_id: string;
  title: string;
  doc_no: string;
  verify_code: string;
  status: DocStatus;
  original_path: string;
  original_sha256: string;
  original_name: string;
  final_path: string | null;
  final_sha256: string | null;
  page_count: number;
  sequential: boolean;
  message: string | null;
  expires_at: string | null;
  completed_at: string | null;
  last_actor: string | null;
  last_status_reason: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface SignRecipient {
  id: string;
  document_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: RecipientRole;
  sign_order: number;
  status: RecipientStatus;
  token: string;
  can_use_company_stamp: boolean;
  viewed_at: string | null;
  signed_at: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  created_at: string;
}

export interface SignField {
  id: string;
  document_id: string;
  recipient_id: string | null;
  type: FieldType;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
  label: string | null;
  value_text: string | null;
  value_image: string | null;
  filled_at: string | null;
}

export interface SignEvent {
  id: string;
  document_id: string;
  actor_user_id: string | null;
  actor_name: string | null;
  kind: string;
  from_status: DocStatus | null;
  to_status: DocStatus | null;
  reason: string | null;
  ip: string | null;
  details: Record<string, string> | null;
  created_at: string;
}

export interface SignProfile {
  user_id: string;
  full_name: string | null;
  job_title: string | null;
  company: string | null;
  signature_data: string | null;
  initials_data: string | null;
  company_stamp_data: string | null;
  updated_at: string;
}

export interface SignEnvelope {
  doc: SignDocument;
  recipients: SignRecipient[];
  fields: SignField[];
  events: SignEvent[];
}

export interface SignDocumentSummary {
  id: string;
  owner_id: string;
  title: string;
  doc_no: string;
  status: DocStatus;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
  recipients: Array<{ id: string; status: RecipientStatus }>;
}

export interface PortalField {
  id: string;
  type: FieldType;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
  label: string | null;
  mine: boolean;
  value_text: string | null;
  value_image: string | null;
}

export interface PublicSignSession {
  document: {
    title: string;
    doc_no: string;
    status: DocStatus;
    message: string | null;
    expires_at: string | null;
    verify_code: string | null;
    sequential: boolean;
    reason: string | null;
  };
  recipient: {
    id: string;
    name: string;
    role: RecipientRole;
    status: RecipientStatus;
    signed_at: string | null;
  };
  recipients: Array<{
    name: string;
    role: RecipientRole;
    status: RecipientStatus;
    sign_order: number;
    me: boolean;
  }>;
  my_turn: boolean;
  fields: PortalField[];
  company_stamp: string | null;
  pdf_url: string | null;
  final_url: string | null;
}

export interface VerifyDocumentResult {
  found: boolean;
  doc_no?: string;
  status?: DocStatus;
  title?: string | null;
  completed_at?: string | null;
  final_sha256?: string | null;
  revoked_reason?: string | null;
  signers?: Array<{ name: string; role: RecipientRole; signed_at: string | null }>;
}

export interface FieldDef {
  label: string;
  /** default size in PDF points */
  width: number;
  height: number;
  /** filled by the system, not assigned to a party */
  system?: boolean;
  hint: string;
}

export const FIELD_DEFS: Record<FieldType, FieldDef> = {
  signature: { label: "التوقيع", width: 160, height: 50, hint: "توقيع الطرف" },
  initials: { label: "الأحرف الأولى", width: 60, height: 40, hint: "توقيع مختصر" },
  stamp: { label: "ختم الشركة", width: 110, height: 110, hint: "ختم الجهة" },
  full_name: { label: "الاسم الكامل", width: 160, height: 24, hint: "اسم الموقّع" },
  date: { label: "التاريخ", width: 90, height: 22, hint: "يُملأ تلقائياً عند التوقيع" },
  job_title: { label: "المسمى الوظيفي", width: 150, height: 24, hint: "وظيفة الموقّع" },
  company: { label: "اسم الشركة", width: 170, height: 24, hint: "جهة الموقّع" },
  text: { label: "نص مخصص", width: 170, height: 24, hint: "أي نص يكتبه الطرف" },
  checkbox: { label: "مربع اختيار", width: 18, height: 18, hint: "إقرار أو اختيار" },
  approval: { label: "الاعتماد", width: 130, height: 46, hint: "ختم «معتمد» باسم الطرف" },
  qr: { label: "رمز التحقق QR", width: 72, height: 72, system: true, hint: "يضيفه النظام للتحقق" },
  doc_id: { label: "معرف المستند", width: 130, height: 18, system: true, hint: "يضيفه النظام" },
};

export const FIELD_TYPES = Object.keys(FIELD_DEFS) as FieldType[];
export const IMAGE_FIELDS: FieldType[] = ["signature", "initials", "stamp"];
export const TEXT_FIELDS: FieldType[] = ["full_name", "job_title", "company", "text"];

export const STATUS_LABEL: Record<DocStatus, string> = {
  draft: "مسودة",
  prepared: "جاهز للإرسال",
  sent: "مُرسل",
  viewed: "تم الاطلاع",
  partially_signed: "موقّع جزئياً",
  completed: "مكتمل",
  archived: "مؤرشف",
  declined: "مرفوض",
  expired: "منتهي المهلة",
  cancelled: "ملغى",
  revoked: "مُبطل",
  failed: "فشل الإصدار",
};

export type Tone = "neutral" | "info" | "warning" | "success" | "danger";
export const STATUS_TONE: Record<DocStatus, Tone> = {
  draft: "neutral",
  prepared: "info",
  sent: "info",
  viewed: "warning",
  partially_signed: "warning",
  completed: "success",
  archived: "neutral",
  declined: "danger",
  expired: "danger",
  cancelled: "danger",
  revoked: "danger",
  failed: "danger",
};

export const RECIPIENT_STATUS_LABEL: Record<string, string> = {
  pending: "لم يُرسل بعد",
  sent: "بانتظاره",
  viewed: "اطّلع",
  signed: "وقّع",
  declined: "رفض",
};
export const ROLE_LABEL: Record<string, string> = { signer: "موقّع", approver: "معتمِد" };

export const EVENT_LABEL: Record<string, string> = {
  created: "إنشاء المستند",
  status_changed: "تغيير الحالة",
  recipient_viewed: "اطّلع الطرف على المستند",
  recipient_signed: "وقّع الطرف",
  recipient_declined: "رفض الطرف",
  final_issued: "إصدار النسخة النهائية",
  link_copied: "نسخ رابط التوقيع",
  downloaded: "تنزيل المستند",
};

/** Distinct colours for the parties in the editor (data colours, not theme colours). */
export const RECIPIENT_COLORS = [
  "212 80% 45%",
  "152 60% 32%",
  "280 55% 48%",
  "18 80% 46%",
  "190 75% 34%",
  "335 65% 45%",
];
export const SYSTEM_COLOR = "216 12% 40%";

export const signUrl = (token: string) =>
  typeof window !== "undefined" ? `${window.location.origin}/sign/${token}` : `/sign/${token}`;

export const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(iso),
      )
    : "—";
