export type RuntimeEnvGroupId = "ai" | "whatsapp" | "daftra" | "storage" | "integrations";

export interface RuntimeEnvFieldSpec {
  key: RuntimeEnvKey;
  group: RuntimeEnvGroupId;
  secret: boolean;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  placeholder?: string;
  defaultValue?: string;
}

export const BOOTSTRAP_LOCAL_KEYS = [
  "SUPABASE_PROJECT_ID",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "VITE_SUPABASE_PROJECT_ID",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "HOST",
  "PORT",
  "PM2_INSTANCES",
  "NODE_ENV",
] as const;

export const BOOTSTRAP_LOCAL_KEY_SET: ReadonlySet<string> = new Set(BOOTSTRAP_LOCAL_KEYS);

export const RUNTIME_ENV_KEYS = [
  // AI & Multi-Provider Bot
  "GEMINI_API_KEY",
  "BOT_PRIMARY_PROVIDER",
  "BOT_PROVIDER_URL",
  "BOT_PROVIDER_API_KEY",
  "BOT_PROVIDER_MODEL",
  "BOT_PROVIDER_FORMAT",
  "AZURE_AI_FOUNDRY_ENDPOINT",
  "AZURE_AI_FOUNDRY_API_KEY",
  "AZURE_AI_FOUNDRY_API_VERSION",
  // WhatsApp Cloud API
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_SALES_TO",
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
  // Daftra ERP
  "DAFTRA_SUBDOMAIN",
  "DAFTRA_API_KEY",
  "DAFTRA_WEBHOOK_SECRET",
  "DAFTRA_SYNC_SECRET",
  // Nextcloud WebDAV
  "NEXTCLOUD_URL",
  "NEXTCLOUD_USERNAME",
  "NEXTCLOUD_PASSWORD",
  "NEXTCLOUD_WEBDAV_URL",
  "NEXTCLOUD_BASE_FOLDER",
  // External Integrations & CORS
  "MCP_ACCESS_KEY",
  "UBERFIX_API_KEY",
  "ALLOWED_ORIGINS",
] as const;

export type RuntimeEnvKey = (typeof RUNTIME_ENV_KEYS)[number];

export const RUNTIME_ENV_KEY_SET: ReadonlySet<string> = new Set(RUNTIME_ENV_KEYS);

export const RUNTIME_ENV_GROUPS: ReadonlyArray<{
  id: RuntimeEnvGroupId;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}> = [
  {
    id: "ai",
    titleAr: "الذكاء الاصطناعي والبوت",
    titleEn: "AI Engines & Bot Studio",
    descriptionAr: "مفاتيح Gemini وAzure ومزود البوت الخارجي.",
    descriptionEn: "Gemini, Azure AI Foundry, and external bot provider settings.",
  },
  {
    id: "whatsapp",
    titleAr: "واتساب كلاود API",
    titleEn: "WhatsApp Cloud API",
    descriptionAr: "إعدادات الإرسال التلقائي ورسائل المبيعات والـ Webhook.",
    descriptionEn: "Automated notifications, sales contact, and webhook verification.",
  },
  {
    id: "daftra",
    titleAr: "دفترة (Daftra ERP)",
    titleEn: "Daftra ERP",
    descriptionAr: "الربط المباشر مع API2 ومزامنة الفواتير وعروض الأسعار.",
    descriptionEn: "Direct API2 access and invoice/quote webhook sync secrets.",
  },
  {
    id: "storage",
    titleAr: "تخزين Nextcloud WebDAV",
    titleEn: "Nextcloud WebDAV Storage",
    descriptionAr: "بيانات الاتصال بتخزين الوسائط السحابي على alazab.cloud.",
    descriptionEn: "WebDAV media storage credentials for alazab.cloud.",
  },
  {
    id: "integrations",
    titleAr: "التكاملات والنطاقات المسموحة",
    titleEn: "Integrations & Allowed Origins",
    descriptionAr: "مفاتيح MCP وUberFix وقائمة النطاقات المسموح لها بالوصول.",
    descriptionEn: "MCP/UberFix API keys and allowed CORS origins.",
  },
];

export const RUNTIME_ENV_SPECS: ReadonlyArray<RuntimeEnvFieldSpec> = [
  {
    key: "GEMINI_API_KEY",
    group: "ai",
    secret: true,
    labelAr: "مفتاح Gemini API",
    labelEn: "Gemini API Key",
    descriptionAr: "يُستخدم في التصنيف الذكي للمستندات واستوديو البوت.",
    descriptionEn: "Used for document classification and Bot Studio.",
    placeholder: "AIza...",
  },
  {
    key: "BOT_PRIMARY_PROVIDER",
    group: "ai",
    secret: false,
    labelAr: "المزوّد الأساسي للبوت",
    labelEn: "Bot Primary Provider",
    descriptionAr: "اتركه فارغاً أو ضع gemini أو external_api.",
    descriptionEn: "Set to gemini or external_api (optional).",
    placeholder: "gemini",
  },
  {
    key: "BOT_PROVIDER_URL",
    group: "ai",
    secret: false,
    labelAr: "رابط مزوّد البوت الخارجي",
    labelEn: "External Bot Provider URL",
    descriptionAr: "رابط HTTPS لمزوّد خارجي متوافق مع OpenAI أو Webhook.",
    descriptionEn: "HTTPS endpoint for an OpenAI-compatible or webhook bot provider.",
    placeholder: "https://api.example.com/v1",
  },
  {
    key: "BOT_PROVIDER_API_KEY",
    group: "ai",
    secret: true,
    labelAr: "مفتاح مزوّد البوت الخارجي",
    labelEn: "External Bot API Key",
    descriptionAr: "مفتاح المصادقة لمزوّد البوت الخارجي.",
    descriptionEn: "Bearer token or API key for the external bot provider.",
  },
  {
    key: "BOT_PROVIDER_MODEL",
    group: "ai",
    secret: false,
    labelAr: "اسم نموذج البوت الخارجي",
    labelEn: "External Bot Model",
    descriptionAr: "اسم النموذج المستخدم عند اختيار مزوّد خارجي.",
    descriptionEn: "Model identifier sent to the external bot provider.",
    placeholder: "gpt-4o-mini",
  },
  {
    key: "BOT_PROVIDER_FORMAT",
    group: "ai",
    secret: false,
    labelAr: "صيغة مزوّد البوت",
    labelEn: "External Bot Format",
    descriptionAr: "openai_compatible أو webhook.",
    descriptionEn: "openai_compatible or webhook.",
    placeholder: "openai_compatible",
  },
  {
    key: "AZURE_AI_FOUNDRY_ENDPOINT",
    group: "ai",
    secret: false,
    labelAr: "رابط Azure AI Foundry",
    labelEn: "Azure AI Foundry Endpoint",
    descriptionAr: "نقطة النهاية الخاصة بمشروع Azure AI (اختياري).",
    descriptionEn: "Optional Azure AI Foundry endpoint URL.",
  },
  {
    key: "AZURE_AI_FOUNDRY_API_KEY",
    group: "ai",
    secret: true,
    labelAr: "مفتاح Azure AI Foundry",
    labelEn: "Azure AI Foundry API Key",
    descriptionAr: "مفتاح المصادقة لمشروع Azure AI (اختياري).",
    descriptionEn: "Optional API key for Azure AI Foundry.",
  },
  {
    key: "AZURE_AI_FOUNDRY_API_VERSION",
    group: "ai",
    secret: false,
    labelAr: "إصدار Azure AI API",
    labelEn: "Azure AI API Version",
    descriptionAr: "إصدار الواجهة المستخدم مع Azure AI (اختياري).",
    descriptionEn: "Optional API version for Azure AI Foundry.",
  },
  {
    key: "WHATSAPP_PHONE_NUMBER_ID",
    group: "whatsapp",
    secret: false,
    labelAr: "معرّف رقم واتساب",
    labelEn: "WhatsApp Phone Number ID",
    descriptionAr: "يُستخدم كاحتياطي إذا لم يُضف حساب نشط في قاعدة البيانات.",
    descriptionEn: "Fallback Phone Number ID when no active DB account is selected.",
  },
  {
    key: "WHATSAPP_ACCESS_TOKEN",
    group: "whatsapp",
    secret: true,
    labelAr: "رمز وصول واتساب",
    labelEn: "WhatsApp Access Token",
    descriptionAr: "System User Token لإرسال رسائل Cloud API.",
    descriptionEn: "Meta System User access token for WhatsApp Cloud API.",
  },
  {
    key: "WHATSAPP_SALES_TO",
    group: "whatsapp",
    secret: false,
    labelAr: "رقم مبيعات واتساب",
    labelEn: "WhatsApp Sales Recipient",
    descriptionAr: "الرقم الذي يستقبل تنبيهات طلبات عروض الأسعار.",
    descriptionEn: "Recipient phone number for quote inquiry notifications.",
    placeholder: "2010XXXXXXXX",
  },
  {
    key: "WHATSAPP_APP_SECRET",
    group: "whatsapp",
    secret: true,
    labelAr: "سر تطبيق Meta",
    labelEn: "WhatsApp App Secret",
    descriptionAr: "مرجعي للتحقق من توقيع Webhook (يُضبط أيضاً في أسرار Edge Functions).",
    descriptionEn: "Meta app secret for HMAC verification (also mirror in Edge Function Secrets).",
  },
  {
    key: "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
    group: "whatsapp",
    secret: true,
    labelAr: "رمز تحقق Webhook لواتساب",
    labelEn: "WhatsApp Webhook Verify Token",
    descriptionAr: "رمز التحقق المبدئي عند ربط Webhook مع Meta.",
    descriptionEn: "Verification token for Meta webhook handshake.",
  },
  {
    key: "DAFTRA_SUBDOMAIN",
    group: "daftra",
    secret: false,
    labelAr: "نطاق دفترة الفرعي",
    labelEn: "Daftra Subdomain",
    descriptionAr: "الافتراضي: alazab-co",
    descriptionEn: "Default: alazab-co",
    defaultValue: "alazab-co",
    placeholder: "alazab-co",
  },
  {
    key: "DAFTRA_API_KEY",
    group: "daftra",
    secret: true,
    labelAr: "مفتاح Daftra API",
    labelEn: "Daftra API Key",
    descriptionAr: "مفتاح الاتصال المباشر مع Daftra API2.",
    descriptionEn: "API key for direct Daftra API2 calls.",
  },
  {
    key: "DAFTRA_WEBHOOK_SECRET",
    group: "daftra",
    secret: true,
    labelAr: "سر Webhook لدفترة",
    labelEn: "Daftra Webhook Secret",
    descriptionAr: "يُستخدم للتحقق من طلبات /api/public/daftra-webhook.",
    descriptionEn: "Shared token authenticating /api/public/daftra-webhook calls.",
  },
  {
    key: "DAFTRA_SYNC_SECRET",
    group: "daftra",
    secret: true,
    labelAr: "سر مزامنة دفترة",
    labelEn: "Daftra Sync Secret",
    descriptionAr: "رمز مصادقة مهام المزامنة المجدولة مع دفترة.",
    descriptionEn: "Token used by scheduled Daftra sync jobs.",
  },
  {
    key: "NEXTCLOUD_URL",
    group: "storage",
    secret: false,
    labelAr: "رابط Nextcloud",
    labelEn: "Nextcloud URL",
    descriptionAr: "الافتراضي: https://alazab.cloud",
    descriptionEn: "Default: https://alazab.cloud",
    defaultValue: "https://alazab.cloud",
    placeholder: "https://alazab.cloud",
  },
  {
    key: "NEXTCLOUD_USERNAME",
    group: "storage",
    secret: false,
    labelAr: "مستخدم Nextcloud",
    labelEn: "Nextcloud Username",
    descriptionAr: "اسم حساب Nextcloud للوصول عبر WebDAV.",
    descriptionEn: "Account username for Nextcloud WebDAV.",
    defaultValue: "admin",
    placeholder: "admin",
  },
  {
    key: "NEXTCLOUD_PASSWORD",
    group: "storage",
    secret: true,
    labelAr: "كلمة مرور تطبيق Nextcloud",
    labelEn: "Nextcloud App Password",
    descriptionAr: "App Password المُنشأة من إعدادات أمان Nextcloud.",
    descriptionEn: "Dedicated App Password created in Nextcloud security settings.",
  },
  {
    key: "NEXTCLOUD_WEBDAV_URL",
    group: "storage",
    secret: false,
    labelAr: "رابط WebDAV لـ Nextcloud",
    labelEn: "Nextcloud WebDAV URL",
    descriptionAr: "رابط مجلد WebDAV الخاص بالحساب.",
    descriptionEn: "Full WebDAV endpoint URL for the account.",
    defaultValue: "https://alazab.cloud/remote.php/dav/files/admin/",
    placeholder: "https://alazab.cloud/remote.php/dav/files/admin/",
  },
  {
    key: "NEXTCLOUD_BASE_FOLDER",
    group: "storage",
    secret: false,
    labelAr: "المجلد الأساسي في Nextcloud",
    labelEn: "Nextcloud Base Folder",
    descriptionAr: "الافتراضي: whatsapp-media",
    descriptionEn: "Default: whatsapp-media",
    defaultValue: "whatsapp-media",
    placeholder: "whatsapp-media",
  },
  {
    key: "MCP_ACCESS_KEY",
    group: "integrations",
    secret: true,
    labelAr: "مفتاح وصول MCP",
    labelEn: "MCP Access Key",
    descriptionAr: "مفتاح مصادقة خوادم MCP الخاصة بالشركة.",
    descriptionEn: "Shared access key for MCP Edge Functions.",
  },
  {
    key: "UBERFIX_API_KEY",
    group: "integrations",
    secret: true,
    labelAr: "مفتاح UberFix API",
    labelEn: "UberFix API Key",
    descriptionAr: "مفتاح الربط مع بوابة الصيانة UberFix.",
    descriptionEn: "API key for UberFix maintenance gateway.",
  },
  {
    key: "ALLOWED_ORIGINS",
    group: "integrations",
    secret: false,
    labelAr: "النطاقات المسموحة (CORS)",
    labelEn: "Allowed Origins (CORS)",
    descriptionAr: "قائمة نطاقات مفصولة بفواصل.",
    descriptionEn: "Comma-separated list of allowed browser origins.",
    defaultValue: "https://alazab.art,https://www.alazab.art",
    placeholder: "https://alazab.art,https://www.alazab.art",
  },
];

export interface RuntimeEnvEntryStatus {
  key: RuntimeEnvKey;
  group: RuntimeEnvGroupId;
  secret: boolean;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  placeholder?: string;
  defaultValue?: string;
  configured: boolean;
  source: "supabase" | "env" | "none";
  /** For non-secret fields, the active value; for secret fields, a masked preview only. */
  displayValue: string;
  updatedAt: string | null;
}

export interface RuntimeConfigSnapshot {
  storageAvailable: boolean;
  decryptionError: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  entries: RuntimeEnvEntryStatus[];
}

export function isRuntimeEnvKey(value: string): value is RuntimeEnvKey {
  return RUNTIME_ENV_KEY_SET.has(value);
}

export function maskEnvPreview(value: string, isSecret: boolean): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!isSecret) return trimmed;
  if (trimmed.length <= 8) return "••••••••";
  return `••••••${trimmed.slice(-4)}`;
}

export interface ParsedDotEnvImport {
  values: Partial<Record<RuntimeEnvKey, string>>;
  skippedBootstrap: string[];
  skippedUnknown: string[];
}

const MAX_IMPORT_LINES = 250;
const MAX_IMPORT_LINE_LENGTH = 4500;

/**
 * Safely parses pasted KEY=VALUE lines into allowlisted runtime keys.
 * Local Supabase bootstrap keys and unrecognized keys are never imported.
 */
export function parseDotEnvImport(raw: string): ParsedDotEnvImport {
  const values: Partial<Record<RuntimeEnvKey, string>> = {};
  const skippedBootstrap: string[] = [];
  const skippedUnknown: string[] = [];

  const lines = raw.split(/\r?\n/).slice(0, MAX_IMPORT_LINES);
  for (const rawLine of lines) {
    if (rawLine.length > MAX_IMPORT_LINE_LENGTH) continue;
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;

    const key = line
      .slice(0, eqIdx)
      .replace(/^export\s+/, "")
      .trim();
    if (!/^[A-Z][A-Z0-9_]{1,80}$/.test(key)) continue;

    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }

    if (BOOTSTRAP_LOCAL_KEY_SET.has(key)) {
      skippedBootstrap.push(key);
      continue;
    }
    if (!isRuntimeEnvKey(key)) {
      skippedUnknown.push(key);
      continue;
    }
    if (!value) continue;
    values[key] = value.slice(0, 4096);
  }

  return { values, skippedBootstrap, skippedUnknown };
}
