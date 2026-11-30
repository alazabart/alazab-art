import type { Tables } from "@/integrations/supabase/types";
import type { DocStatus } from "./lifecycle";

export type SignDocument = Tables<"sign_documents"> & { status: DocStatus };
export type SignRecipient = Tables<"sign_recipients">;
export type SignField = Tables<"sign_fields">;
export type SignEvent = Tables<"sign_events">;
export type SignProfile = Tables<"sign_profiles">;

export type FieldType =
  | "signature" | "initials" | "stamp" | "full_name" | "date" | "job_title"
  | "company" | "text" | "checkbox" | "approval" | "qr" | "doc_id";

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
  draft: "neutral", prepared: "info", sent: "info", viewed: "warning", partially_signed: "warning",
  completed: "success", archived: "neutral", declined: "danger", expired: "danger",
  cancelled: "danger", revoked: "danger", failed: "danger",
};

export const RECIPIENT_STATUS_LABEL: Record<string, string> = {
  pending: "لم يُرسل بعد", sent: "بانتظاره", viewed: "اطّلع", signed: "وقّع", declined: "رفض",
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
export const RECIPIENT_COLORS = ["212 80% 45%", "152 60% 32%", "280 55% 48%", "18 80% 46%", "190 75% 34%", "335 65% 45%"];
export const SYSTEM_COLOR = "216 12% 40%";

export const signUrl = (token: string) => `${window.location.origin}/sign/${token}`;
export const fmtDateTime = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—";
