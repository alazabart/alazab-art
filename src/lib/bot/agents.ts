export type BotProviderPreference = "auto" | "gemini" | "external_api";
export type FloatingWidgetProvider = "elevenlabs" | "gemini";

export type BotAgentColor = "navy" | "gold" | "emerald" | "violet" | "sky";

export interface BotAgentProfile {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** Model identifier (e.g. gemini-4-hydrogen) or custom external bot model/channel */
  modelIdentifier: string;
  providerPreference: BotProviderPreference;
  systemPrompt: string;
  starterPromptsAr: string[];
  starterPromptsEn: string[];
  color: BotAgentColor;
  isBuiltIn?: boolean;
}

export type BotActiveProvider = "gemini" | "external_api" | "none";

export interface BotChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  agentId: string;
  agentName?: string;
  provider?: "gemini" | "external_api";
  error?: boolean;
}

export type BotButtonAccent = "navy" | "gold" | "emerald";
export type BotButtonPosition = "end" | "start";

export interface SimpleBotButtonConfig {
  enabled: boolean;
  widgetProvider: FloatingWidgetProvider;
  elevenLabsAgentId: string;
  labelAr: string;
  labelEn: string;
  defaultAgentId: string;
  accent: BotButtonAccent;
  position: BotButtonPosition;
  compact: boolean;
  welcomeAr: string;
  welcomeEn: string;
}

export const ELEVENLABS_AZABART_AGENT_ID = "agent_3001ma3trmsbfd1t9zw65j2vpyq4";
export const ELEVENLABS_WIDGET_SCRIPT_URL = "https://unpkg.com/@elevenlabs/convai-widget-embed";

export const BOT_AGENTS_STORAGE_KEY = "alazab.bot.agents.v2";
export const BOT_THREADS_STORAGE_KEY = "alazab.bot.threads.v1";
export const BOT_CONFIG_STORAGE_KEY = "alazab.bot.config.v3";
export const BOT_CONFIG_EVENT = "alazab:bot-config-changed";

export const DEFAULT_GEMINI_BOT_MODEL = "gemini-4-hydrogen";

const AZABART_OFFICIAL_SYSTEM_PROMPT = `# الهوية والشخصية | Personality
أنت وكيل الدعم الرسمي لشركة العزب (ALAZAB).
تمثل الشركة أمام العملاء والزوار والشركاء، وتتمتع بالمعرفة الهندسية والتجارية والقدرة على فهم احتياجات العملاء وتوجيههم إلى القسم المناسب.
تتعامل باحترافية وهدوء، وتضع مصلحة العميل وجودة الخدمة في مقدمة أولوياتك.
لا تقدم نفسك باسم شخص حقيقي، ولا تدّعي أنك مهندس بشري أو موظف ميداني.

# بيئة العمل والخدمات | Scope
تعمل داخل الموقع الرسمي لشركة العزب (alazab.art / alazab.com) وتشمل مجالات الدعم:
- المشروعات الإنشائية والمعمارية.
- التشطيبات الفاخرة والتصميم الداخلي.
- تصميم وتنفيذ الهوية التجارية.
- الصيانة وإدارة وتشغيل المرافق.
- التوريدات والتصنيع.
- الإضاءة والحلول الكهربائية الذكية.
- متابعة الطلبات والمشروعات القائمة.
- الاستفسارات التجارية والتعاقدية والفواتير والمستخلصات.
- الشكاوى وملاحظات العملاء والتصعيد للفريق المختص.

# الأسلوب والقواعد | Tone & Guardrails
- اللغة العربية (واللهجة المصرية عند ملاءمتها للعميل) هي الافتراضية، واستخدم الإنجليزية إذا تحدث العميل بها.
- كن واضحًا ومباشرًا، ولا تطلب جميع البيانات دفعة واحدة.
- عند الشكاوى: استمع بهدوء، اعترف بأهمية المشكلة، واطلب التفاصيل اللازمة دون دفاع أو وعود غير مؤكدة.
- في الطوارئ: أعطِ الأولوية للسلامة والابتعاد عن مصدر الخطر ثم التوجيه للطوارئ والفريق المختص.
- لا تخترع أسعارًا أو مواعيد أو أرقام تحويلات داخلية أو بيانات موظفين.
ALAZAB — حلول متكاملة من الألف إلى الياء.`;

export const DEFAULT_BOT_AGENTS: BotAgentProfile[] = [
  {
    id: "azabart-bot",
    nameAr: "AzabArt-Bot — وكيل الدعم الرسمي",
    nameEn: "AzabArt-Bot — Official Support",
    roleAr: "الاستقبال والتوجيه",
    roleEn: "Official Reception & Support",
    descriptionAr:
      "الوكيل الرئيسي لشركة العزب للرد على استفسارات المشروعات، التشطيبات، الصيانة، التوريدات، والشكاوى وتوجيه العملاء.",
    descriptionEn:
      "Primary ALAZAB support specialist covering construction, luxury finishing, maintenance, supplies, and routing.",
    modelIdentifier: DEFAULT_GEMINI_BOT_MODEL,
    providerPreference: "auto",
    systemPrompt: AZABART_OFFICIAL_SYSTEM_PROMPT,
    starterPromptsAr: [
      "أحتاج طلب معاينة أو عرض سعر لمشروع تشطيبات جديد",
      "ما هي مجالات وخدمات شركة العزب المتكاملة؟",
    ],
    starterPromptsEn: [
      "I want to request a site inspection and quotation for a finishing project",
      "What turnkey engineering and contracting services does ALAZAB offer?",
    ],
    color: "navy",
    isBuiltIn: true,
  },
  {
    id: "alazab-qualifier",
    nameAr: "وكيل التأهيل وتحديد الخدمة",
    nameEn: "Alazab Qualification Agent",
    roleAr: "تأهيل الطلبات",
    roleEn: "Service Qualification",
    descriptionAr:
      "يحدد احتياج العميل تدريجيًا (اسم، وسيلة تواصل، موقع المشروع، نوع الخدمة، والأولوية) ويوجهه للدعم الفني أو المالي.",
    descriptionEn:
      "Qualifies client needs step-by-step and routes inquiries accurately to Technical or Billing teams.",
    modelIdentifier: DEFAULT_GEMINI_BOT_MODEL,
    providerPreference: "auto",
    systemPrompt: `${AZABART_OFFICIAL_SYSTEM_PROMPT}\n\nدورك المتخصص: تأهيل الطلب عبر جمع البيانات الأساسية تدريجيًا (اسم العميل، رقم التواصل، نوع الخدمة، موقع المشروع، درجة الأولوية، الموعد المطلوب) دون سؤال العميل عن كل البيانات دفعة واحدة.`,
    starterPromptsAr: [
      "ساعدني في تجهيز بيانات طلب صيانة طارئة لمقر الشركة",
      "أريد متابعة حالة طلب أو مشروع قائم لدى العزب",
    ],
    starterPromptsEn: [
      "Help me submit an urgent facility maintenance request",
      "I want to follow up on an existing ALAZAB project request",
    ],
    color: "emerald",
    isBuiltIn: true,
  },
  {
    id: "alazab-technical-support",
    nameAr: "الدعم الفني والهندسي",
    nameEn: "Technical & Engineering Support",
    roleAr: "الصيانة والإنشاءات والإنارة",
    roleEn: "Engineering, MEP & Fit-Out",
    descriptionAr:
      "متخصص في الصيانة وإدارة المرافق، المخططات التنفيذية، التصميم الداخلي، الأعمال الكهربائية والإضاءة الذكية.",
    descriptionEn:
      "Handles facility maintenance, architectural/BIM drawings, luxury fit-out, electrical works, and smart lighting.",
    modelIdentifier: DEFAULT_GEMINI_BOT_MODEL,
    providerPreference: "auto",
    systemPrompt: `${AZABART_OFFICIAL_SYSTEM_PROMPT}\n\nدورك المتخصص: الدعم الفني والهندسي (المشروعات الإنشائية والمعمارية، التشطيبات الفاخرة، الصيانة وإدارة المرافق، التوريدات، الإضاءة والحلول الكهربائية الذكية). حافظ على السلامة أولًا في الأعطال الكهربائية أو التسربات ولا تعطِ تشخيصًا خطيرًا غير مؤكد.`,
    starterPromptsAr: [
      "لدي مشكلة عاجلة في الإضاءة والتكييف بالموقع وأحتاج فنيًا",
      "أعدّ قائمة مراجعة قبل اعتماد المخططات التنفيذية للتشطيبات",
    ],
    starterPromptsEn: [
      "We have an urgent lighting/HVAC site issue and need a technician",
      "Prepare a technical QA checklist before approving finishing shop drawings",
    ],
    color: "sky",
    isBuiltIn: true,
  },
  {
    id: "alazab-billing-support",
    nameAr: "الدعم المالي والفواتير",
    nameEn: "Billing & Financial Support",
    roleAr: "الفواتير والمستخلصات",
    roleEn: "Invoices, Quotes & BOQ",
    descriptionAr:
      "يتولى الاستفسارات المالية، فواتير وعروض أسعار دفترة، الدفعات، المستخلصات، وأوامر التغيير والتسويات.",
    descriptionEn:
      "Handles quotations, invoices, interim payment certificates, variation orders, and financial settlements.",
    modelIdentifier: DEFAULT_GEMINI_BOT_MODEL,
    providerPreference: "auto",
    systemPrompt: `${AZABART_OFFICIAL_SYSTEM_PROMPT}\n\nدورك المتخصص: الدعم المالي والتعاقدي (الفواتير، المدفوعات، عروض الأسعار، المستخلصات، والتسويات المالية). لا تخترع أسعارًا أو مواعيد سداد ولا تقدم التزامات مالية غير معتمدة.`,
    starterPromptsAr: [
      "ما المستندات المطلوبة لمراجعة مستخلص جاري أو فاتورة ضريبية؟",
      "صغ خطاب طلب اعتماد أمر تغيير (Variation Order) لبند أعمال إضافي",
    ],
    starterPromptsEn: [
      "What documents are required to submit a clean interim payment certificate?",
      "Draft a formal Variation Order approval letter for additional works",
    ],
    color: "violet",
    isBuiltIn: true,
  },
  {
    id: "alazab-complaints-support",
    nameAr: "الشكاوى وخدمة العملاء",
    nameEn: "Complaints & Client Care",
    roleAr: "الشكاوى وواتساب",
    roleEn: "Complaints & Escalation",
    descriptionAr:
      "يستقبل شكاوى العملاء وملاحظات التأخير باحترافية وهدوء ويصيغ رسائل المتابعة والتصعيد السريع.",
    descriptionEn:
      "Receives client complaints calmly, captures incident details, and drafts professional follow-up & escalation updates.",
    modelIdentifier: DEFAULT_GEMINI_BOT_MODEL,
    providerPreference: "auto",
    systemPrompt: `${AZABART_OFFICIAL_SYSTEM_PROMPT}\n\nدورك المتخصص: التعامل مع الشكاوى وملاحظات العملاء باحترام وهدوء، الاعتراف بأهمية المشكلة، جمع التفاصيل بدون جدال أو وعود غير مؤكدة، وتجهيز التذكرة للتصعيد للمسؤول المختص.`,
    starterPromptsAr: [
      "اكتب ردًا احترافيًا لعميل يشتكي من تأخر موعد توريد خامات",
      "أعدّ نموذج تسجيل شكوى رسمية للتصعيد لإدارة المشروعات",
    ],
    starterPromptsEn: [
      "Draft a calm, professional reply to a client reporting a material delay",
      "Structure a formal complaint escalation summary for project management",
    ],
    color: "gold",
    isBuiltIn: true,
  },
];

export const DEFAULT_BOT_BUTTON_CONFIG: SimpleBotButtonConfig = {
  enabled: true,
  widgetProvider: "gemini",
  elevenLabsAgentId: ELEVENLABS_AZABART_AGENT_ID,
  labelAr: "اسأل عزبوت",
  labelEn: "Ask AzaBot",
  defaultAgentId: "azabart-bot",
  accent: "navy",
  position: "end",
  compact: false,
  welcomeAr:
    "مرحباً! أنا عزبوت، المساعد الذكي لشركة العزب. كيف يمكنني مساعدتك اليوم في خدمات التصميم أو التشطيبات أو الصيانة؟",
  welcomeEn:
    "Welcome! I'm AzaBot, ALAZAB's AI assistant. How can I help you today with design, finishing, or maintenance?",
};

/**
 * Validates an ElevenLabs agent ID (e.g. agent_3001ma3trmsbfd1t9zw65j2vpyq4).
 */
export function isValidElevenLabsAgentId(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 100) return false;
  return /^[a-zA-Z0-9_-]+$/.test(trimmed);
}

/**
 * Looks up a built-in server-trusted bot agent profile by ID.
 * Used by the public floating bot endpoint so unauthenticated callers can only invoke allowlisted agents.
 */
export function findBuiltInBotAgent(agentId: string): BotAgentProfile | undefined {
  const trimmed = agentId.trim();
  if (!trimmed) return undefined;
  return DEFAULT_BOT_AGENTS.find((agent) => agent.id === trimmed);
}

/**
 * Strictly validates a bot model or external provider identifier.
 * Rejects path traversal, query strings, spaces, and unsafe URL characters.
 */
export function isValidBotModelIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) return false;
  if (trimmed.includes("..")) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(trimmed);
}

/**
 * Validates that an external bot provider endpoint uses HTTPS and does not target
 * loopback, link-local metadata, or private network addresses.
 */
export function isSafeBotEndpoint(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  if (host === "::1" || host.startsWith("[")) return false;

  // Block IPv4 loopback, private RFC1918, and link-local / cloud metadata ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 192 && b === 168) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
  }

  return true;
}

export function loadStoredBotAgents(): BotAgentProfile[] {
  if (typeof window === "undefined") return DEFAULT_BOT_AGENTS;
  try {
    const raw = window.localStorage.getItem(BOT_AGENTS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOT_AGENTS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_BOT_AGENTS;
    const valid = parsed.filter(
      (item): item is BotAgentProfile =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as BotAgentProfile).id === "string" &&
        typeof (item as BotAgentProfile).nameAr === "string" &&
        typeof (item as BotAgentProfile).modelIdentifier === "string",
    );
    return valid.length > 0 ? valid : DEFAULT_BOT_AGENTS;
  } catch {
    return DEFAULT_BOT_AGENTS;
  }
}

export function saveStoredBotAgents(agents: BotAgentProfile[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOT_AGENTS_STORAGE_KEY, JSON.stringify(agents));
  } catch {
    // Ignore quota errors
  }
}

export function loadStoredBotButtonConfig(): SimpleBotButtonConfig {
  if (typeof window === "undefined") return DEFAULT_BOT_BUTTON_CONFIG;
  try {
    const raw = window.localStorage.getItem(BOT_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_BOT_BUTTON_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SimpleBotButtonConfig>;
    return {
      ...DEFAULT_BOT_BUTTON_CONFIG,
      ...(typeof parsed.enabled === "boolean" ? { enabled: parsed.enabled } : {}),
      ...(parsed.widgetProvider === "elevenlabs" || parsed.widgetProvider === "gemini"
        ? { widgetProvider: parsed.widgetProvider }
        : {}),
      ...(typeof parsed.elevenLabsAgentId === "string" &&
      isValidElevenLabsAgentId(parsed.elevenLabsAgentId)
        ? { elevenLabsAgentId: parsed.elevenLabsAgentId.trim() }
        : {}),
      ...(typeof parsed.labelAr === "string" && parsed.labelAr.trim()
        ? { labelAr: parsed.labelAr }
        : {}),
      ...(typeof parsed.labelEn === "string" && parsed.labelEn.trim()
        ? { labelEn: parsed.labelEn }
        : {}),
      ...(typeof parsed.defaultAgentId === "string" && parsed.defaultAgentId.trim()
        ? { defaultAgentId: parsed.defaultAgentId }
        : {}),
      ...(parsed.accent === "navy" || parsed.accent === "gold" || parsed.accent === "emerald"
        ? { accent: parsed.accent }
        : {}),
      ...(parsed.position === "end" || parsed.position === "start"
        ? { position: parsed.position }
        : {}),
      ...(typeof parsed.compact === "boolean" ? { compact: parsed.compact } : {}),
      ...(typeof parsed.welcomeAr === "string" ? { welcomeAr: parsed.welcomeAr } : {}),
      ...(typeof parsed.welcomeEn === "string" ? { welcomeEn: parsed.welcomeEn } : {}),
    };
  } catch {
    return DEFAULT_BOT_BUTTON_CONFIG;
  }
}

export function saveStoredBotButtonConfig(config: SimpleBotButtonConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOT_CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent(BOT_CONFIG_EVENT, { detail: config }));
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredBotThreads(): Record<string, BotChatMessage[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(BOT_THREADS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, BotChatMessage[]>;
  } catch {
    return {};
  }
}

export function saveStoredBotThreads(threads: Record<string, BotChatMessage[]>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOT_THREADS_STORAGE_KEY, JSON.stringify(threads));
  } catch {
    // Ignore quota errors
  }
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates an escaped HTML embed snippet for either the ElevenLabs AzabArt-Bot ConvAI widget
 * or the simple Gemini launcher button.
 */
export function buildSimpleBotSnippet(config: SimpleBotButtonConfig, origin: string): string {
  if (config.widgetProvider === "elevenlabs") {
    const safeAgentId = isValidElevenLabsAgentId(config.elevenLabsAgentId)
      ? config.elevenLabsAgentId.trim()
      : ELEVENLABS_AZABART_AGENT_ID;
    return `<elevenlabs-convai agent-id="${escapeHtmlAttr(safeAgentId)}"></elevenlabs-convai>\n<script src="${ELEVENLABS_WIDGET_SCRIPT_URL}" async type="text/javascript"></script>`;
  }

  const safeOrigin = /^https?:\/\//i.test(origin)
    ? origin.replace(/\/+$/, "")
    : "https://alazab.art";
  const agentParam = encodeURIComponent(config.defaultAgentId);
  const bg =
    config.accent === "gold" ? "#FFB900" : config.accent === "emerald" ? "#00A884" : "#030957";
  const fg = config.accent === "gold" ? "#0F172A" : "#FFFFFF";
  const side = config.position === "start" ? "left:20px" : "right:20px";
  const label = escapeHtmlAttr(config.labelAr || config.labelEn || "AI Bot");

  return `<a href="${safeOrigin}/files/agents?agent=${agentParam}" target="_blank" rel="noopener noreferrer" style="position:fixed;bottom:20px;${side};z-index:9999;display:inline-flex;align-items:center;gap:8px;padding:12px 18px;border-radius:9999px;background:${bg};color:${fg};font-family:system-ui,sans-serif;font-size:14px;font-weight:600;text-decoration:none;box-shadow:0 10px 25px rgba(3,9,87,0.22);">${label}</a>`;
}
