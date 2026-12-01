export type WANotificationEvent =
  "sign_request" | "sign_completed" | "sign_declined" | "approval_decision" | "share_link_created";

export type WADeliveryMode = "text" | "template";

export interface WANotificationRule {
  enabled: boolean;
  mode: WADeliveryMode;
  templateName: string;
  templateLanguage: string;
  messageTemplate: string;
}

export interface WANotificationSettings {
  enabled: boolean;
  accountId: string | null;
  defaultAdminPhone: string;
  rules: Record<WANotificationEvent, WANotificationRule>;
  updatedAt: string;
}

export interface WANotificationLog {
  id: string;
  createdAt: string;
  event: WANotificationEvent;
  recipientName: string | null;
  phone: string;
  mode: WADeliveryMode;
  templateName: string | null;
  preview: string;
  status: "sent" | "failed" | "skipped";
  waMessageId: string | null;
  error: string | null;
  trigger: "auto" | "manual" | "test";
  actorName: string | null;
  refId: string | null;
}

export interface WAConnectionStatus {
  configured: boolean;
  source: "database" | "env" | "none";
  accountId: string | null;
  displayName: string | null;
  displayPhone: string | null;
  phoneNumberIdMasked: string | null;
}

export interface WANotificationEventMeta {
  id: WANotificationEvent;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  variables: Array<{ key: string; labelAr: string; sample: string }>;
  templateParamOrder: string[];
}

export const WA_NOTIFICATION_EVENTS: WANotificationEventMeta[] = [
  {
    id: "sign_request",
    labelAr: "طلب توقيع مستند (AZ-SIGN)",
    labelEn: "E-Signature Request",
    descAr:
      "يُرسل تلقائياً للطرف الموقّع عند إرسال المستند أو حلول دوره في التوقيع المتسلسل مع رابط التوقيع الشخصي.",
    descEn:
      "Automatically sent to signers with their personal signing link when a document is dispatched or their sequential turn starts.",
    variables: [
      { key: "recipient_name", labelAr: "اسم الموقّع", sample: "م. أحمد المنصور" },
      { key: "doc_title", labelAr: "عنوان المستند", sample: "عقد تنفيذ أعمال تشطيبات — برج العزب" },
      { key: "doc_no", labelAr: "رقم المستند", sample: "AZS-2026-0042" },
      { key: "link", labelAr: "رابط التوقيع", sample: "https://alazab.art/sign/demo-token" },
    ],
    templateParamOrder: ["recipient_name", "doc_title", "doc_no", "link"],
  },
  {
    id: "sign_completed",
    labelAr: "اكتمال التوقيع وإصدار النسخة النهائية",
    labelEn: "Signature Completed",
    descAr:
      "يُرسل تلقائياً للأطراف أو لرقم الإدارة عند اكتمال جميع التوقيعات وختم النسخة النهائية برمز التحقق.",
    descEn:
      "Sent automatically once all parties have signed and the final sealed PDF with verification code is issued.",
    variables: [
      { key: "recipient_name", labelAr: "اسم المستلم", sample: "إدارة المشاريع" },
      { key: "doc_title", labelAr: "عنوان المستند", sample: "عقد تنفيذ أعمال تشطيبات — برج العزب" },
      { key: "doc_no", labelAr: "رقم المستند", sample: "AZS-2026-0042" },
      { key: "verify_code", labelAr: "رمز التحقق", sample: "A1B2C3D4E5F6" },
      { key: "link", labelAr: "رابط التحقق", sample: "https://alazab.art/verify/A1B2C3D4E5F6" },
    ],
    templateParamOrder: ["recipient_name", "doc_title", "doc_no", "verify_code", "link"],
  },
  {
    id: "sign_declined",
    labelAr: "رفض توقيع مستند",
    labelEn: "Signature Declined",
    descAr: "ينبّه مسؤول الإدارة فوراً عند رفض أحد الأطراف التوقيع على المستند مع إرفاق السبب.",
    descEn:
      "Alerts management immediately when any recipient declines to sign, including the reason.",
    variables: [
      { key: "recipient_name", labelAr: "اسم الطرف الرافض", sample: "م. خالد العتيبي" },
      { key: "doc_title", labelAr: "عنوان المستند", sample: "محضر استلام أعمال المرحلة الثانية" },
      { key: "doc_no", labelAr: "رقم المستند", sample: "AZS-2026-0045" },
      { key: "reason", labelAr: "سبب الرفض", sample: "مراجعة كمية البند رقم 4 قبل الاعتماد" },
    ],
    templateParamOrder: ["recipient_name", "doc_title", "doc_no", "reason"],
  },
  {
    id: "approval_decision",
    labelAr: "قرار مركز الاعتمادات",
    labelEn: "Approval Decision",
    descAr: "يرسل إشعار واتساب فوري عند اعتماد أو رفض إصدار أو طلب تعديلات من مركز الاعتمادات.",
    descEn:
      "Dispatches a WhatsApp update when a document revision is approved, rejected, or needs changes.",
    variables: [
      { key: "status_label", labelAr: "القرار", sample: "معتمد (APPROVED)" },
      { key: "doc_title", labelAr: "اسم المستند", sample: "المخطط المعماري الدور الأرضي" },
      { key: "revision", labelAr: "الإصدار", sample: "R03" },
      { key: "note", labelAr: "ملاحظات القرار", sample: "معتمد للتنفيذ بالموقع وفق المواصفات" },
    ],
    templateParamOrder: ["status_label", "doc_title", "revision", "note"],
  },
  {
    id: "share_link_created",
    labelAr: "مشاركة ملف عبر رابط خارجي",
    labelEn: "External Share Link",
    descAr: "يتيح إرسال رابط المشاركة المؤقت للمستفيد مباشرة عبر واتساب Cloud API فور إنشائه.",
    descEn:
      "Sends a newly generated time-limited share link straight to the recipient over WhatsApp.",
    variables: [
      { key: "recipient_name", labelAr: "اسم المستفيد", sample: "الاستشاري الهندسي" },
      { key: "doc_title", labelAr: "عنوان المستند", sample: "جدول الكميات والمواصفات BOQ" },
      { key: "link", labelAr: "رابط المشاركة", sample: "https://alazab.art/share/demo-link" },
      { key: "note", labelAr: "رسالة مرفقة", sample: "يرجى الاطلاع وإبداء الملاحظات خلال 3 أيام" },
    ],
    templateParamOrder: ["recipient_name", "doc_title", "link", "note"],
  },
];

export const DEFAULT_NOTIFICATION_RULES: Record<WANotificationEvent, WANotificationRule> = {
  sign_request: {
    enabled: true,
    mode: "text",
    templateName: "alazab_sign_request",
    templateLanguage: "ar",
    messageTemplate:
      "مرحباً {{recipient_name}}،\nلديكم مستند بانتظار التوقيع الإلكتروني من شركة العزب للمقاولات (ALAZAB ART):\n• المستند: {{doc_title}}\n• الرقم المرجعي: {{doc_no}}\nرابط التوقيع الخاص بكم:\n{{link}}",
  },
  sign_completed: {
    enabled: true,
    mode: "text",
    templateName: "alazab_sign_completed",
    templateLanguage: "ar",
    messageTemplate:
      "تم اكتمال توقيع المستند وختمه رسمياً عبر AZ-SIGN:\n• المستند: {{doc_title}}\n• الرقم المرجعي: {{doc_no}}\n• رمز التحقق: {{verify_code}}\nيمكنكم التحقق من النسخة النهائية عبر:\n{{link}}",
  },
  sign_declined: {
    enabled: true,
    mode: "text",
    templateName: "alazab_sign_declined",
    templateLanguage: "ar",
    messageTemplate:
      "تنبيه من منظومة AZ-SIGN:\nقام {{recipient_name}} برفض توقيع المستند:\n• المستند: {{doc_title}} ({{doc_no}})\n• السبب: {{reason}}",
  },
  approval_decision: {
    enabled: true,
    mode: "text",
    templateName: "alazab_approval_decision",
    templateLanguage: "ar",
    messageTemplate:
      "تحديث من مركز اعتمادات ALAZAB ART:\n• القرار: {{status_label}}\n• المستند: {{doc_title}} (الإصدار {{revision}})\n• ملاحظات: {{note}}",
  },
  share_link_created: {
    enabled: true,
    mode: "text",
    templateName: "alazab_share_link",
    templateLanguage: "ar",
    messageTemplate:
      "مرحباً {{recipient_name}}،\nتمت مشاركة مستند معكم عبر بوابة ALAZAB ART:\n• المستند: {{doc_title}}\n• ملاحظة: {{note}}\nرابط الوصول الآمن:\n{{link}}",
  },
};

export const STARTER_META_TEMPLATES = [
  {
    name: "alazab_sign_request",
    category: "UTILITY",
    language: "ar",
    body: "مرحباً {{1}}، لديكم مستند بانتظار التوقيع الإلكتروني من شركة العزب: {{2}} (رقم {{3}}). رابط التوقيع: {{4}}",
  },
  {
    name: "alazab_sign_completed",
    category: "UTILITY",
    language: "ar",
    body: "مرحباً {{1}}، اكتمل توقيع المستند {{2}} (رقم {{3}}) بنجاح. رمز التحقق: {{4}} — رابط التحقق: {{5}}",
  },
  {
    name: "alazab_approval_decision",
    category: "UTILITY",
    language: "ar",
    body: "تحديث مركز الاعتمادات — ALAZAB ART: القرار {{1}} للمستند {{2}} (الإصدار {{3}}). ملاحظات: {{4}}",
  },
] as const;

export function createDefaultNotificationSettings(): WANotificationSettings {
  return {
    enabled: true,
    accountId: null,
    defaultAdminPhone: "",
    rules: {
      sign_request: { ...DEFAULT_NOTIFICATION_RULES.sign_request },
      sign_completed: { ...DEFAULT_NOTIFICATION_RULES.sign_completed },
      sign_declined: { ...DEFAULT_NOTIFICATION_RULES.sign_declined },
      approval_decision: { ...DEFAULT_NOTIFICATION_RULES.approval_decision },
      share_link_created: { ...DEFAULT_NOTIFICATION_RULES.share_link_created },
    },
    updatedAt: new Date(0).toISOString(),
  };
}

/**
 * Normalizes a phone string into WhatsApp Cloud API digits-only international format (8–15 digits).
 * Supports "+", "00" international prefix, Arabic-Indic numerals, and common local EG (01x) / SA (05x) inputs.
 */
export function normalizeWhatsAppPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const ascii = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  let digits = ascii.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) {
    digits = digits.slice(1);
  }
  digits = digits.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  // Convenience normalization for Egypt mobile (01XXXXXXXXX -> 201XXXXXXXXX)
  if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `20${digits.slice(1)}`;
  }
  // Convenience normalization for Saudi mobile (05XXXXXXXX -> 9665XXXXXXXX)
  else if (/^05\d{8}$/.test(digits)) {
    digits = `966${digits.slice(1)}`;
  }

  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) {
    return null;
  }
  return digits;
}

/**
 * Replaces {{key}} placeholders in a notification template with provided values.
 */
export function renderNotificationMessage(
  template: string,
  vars: Record<string, string | null | undefined>,
): string {
  const rendered = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_full, key: string) => {
    const val = vars[key]?.trim();
    return val ? val : "—";
  });
  return rendered.replace(/\n{3,}/g, "\n\n").trim();
}

export function getEventMeta(event: WANotificationEvent): WANotificationEventMeta {
  return WA_NOTIFICATION_EVENTS.find((e) => e.id === event) ?? WA_NOTIFICATION_EVENTS[0]!;
}

export function getSampleVarsForEvent(event: WANotificationEvent): Record<string, string> {
  const meta = getEventMeta(event);
  const out: Record<string, string> = {};
  for (const v of meta.variables) {
    out[v.key] = v.sample;
  }
  return out;
}
