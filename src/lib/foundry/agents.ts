export type FoundryAgentMode = "foundry_inference" | "foundry_assistant";

export type FoundryAgentColor = "navy" | "gold" | "emerald" | "violet" | "sky";

export interface FoundryAgentProfile {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** Azure AI Foundry Assistant ID (e.g. asst_...) or Model Deployment Name (e.g. gpt-4o) */
  foundryIdentifier: string;
  mode: FoundryAgentMode;
  systemPrompt: string;
  starterPromptsAr: string[];
  starterPromptsEn: string[];
  color: FoundryAgentColor;
  isBuiltIn?: boolean;
}

export interface FoundryChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  agentId: string;
  agentName?: string;
  provider?: "azure_foundry" | "gemini" | "lovable_gateway";
  error?: boolean;
}

export type BotButtonAccent = "navy" | "gold" | "emerald";
export type BotButtonPosition = "end" | "start";

export interface SimpleBotButtonConfig {
  enabled: boolean;
  labelAr: string;
  labelEn: string;
  defaultAgentId: string;
  accent: BotButtonAccent;
  position: BotButtonPosition;
  compact: boolean;
  welcomeAr: string;
  welcomeEn: string;
}

export const FOUNDRY_AGENTS_STORAGE_KEY = "alazab.foundry.agents.v1";
export const FOUNDRY_THREADS_STORAGE_KEY = "alazab.foundry.threads.v1";
export const FOUNDRY_BOT_CONFIG_STORAGE_KEY = "alazab.foundry.bot_config.v1";
export const FOUNDRY_BOT_CONFIG_EVENT = "alazab:foundry-bot-config-changed";

export const DEFAULT_FOUNDRY_AGENTS: FoundryAgentProfile[] = [
  {
    id: "alazab-orchestrator",
    nameAr: "منسّق وكلاء فوندري",
    nameEn: "Foundry Orchestrator",
    roleAr: "المنسق العام",
    roleEn: "Lead Coordinator",
    descriptionAr:
      "ينسّق الاستفسارات الهندسية والإدارية ويوجهك للوكيل المختص ويصيغ خطط العمل والمراسلات السريعة.",
    descriptionEn:
      "Coordinates engineering and administrative inquiries, drafts action plans, and guides multi-agent workflows.",
    foundryIdentifier: "gpt-4o",
    mode: "foundry_inference",
    systemPrompt:
      "You are the Lead AI Orchestrator for ALAZAB ART (Architecture, Engineering & Project Management). Answer clearly and concisely in the user's language (Arabic or English). Structure complex recommendations with clear numbered steps.",
    starterPromptsAr: [
      "لخّص خطوات تسليم مشروع معماري جديد من البداية حتى الاعتماد النهائي",
      "اقترح جدول متابعة أسبوعي لفريق التصميم والتنفيذ والمشتريات",
    ],
    starterPromptsEn: [
      "Summarize the end-to-end handover steps for an architectural project",
      "Draft a weekly coordination checklist for design, site, and procurement teams",
    ],
    color: "navy",
    isBuiltIn: true,
  },
  {
    id: "foundry-arch-agent",
    nameAr: "وكيل التصميم والهندسة",
    nameEn: "Architecture & BIM Agent",
    roleAr: "المخططات والمواصفات",
    roleEn: "Drawings & Specs",
    descriptionAr:
      "متخصص في مراجعة المخططات التنفيذية والرسومات المعمارية وملفات DXF/IFC والمواصفات الفنية.",
    descriptionEn:
      "Specializes in shop drawings review, architectural specs, DXF/IFC coordination, and technical submittals.",
    foundryIdentifier: "alazab-arch-agent",
    mode: "foundry_inference",
    systemPrompt:
      "You are ALAZAB ART's Senior Architectural & BIM AI Agent running on Foundry. Help engineers review technical specifications, shop drawings checklists, RFI responses, and material submittals with precision. Respond in the user's language.",
    starterPromptsAr: [
      "أعدّ قائمة مراجعة فنية قبل اعتماد الرسومات التنفيذية للأعمال المعمارية",
      "صغ استفسارًا فنيًا (RFI) حول تعارض ارتفاع السقف المستعار مع مجاري التكييف",
    ],
    starterPromptsEn: [
      "Create a QA checklist before approving architectural shop drawings",
      "Draft a formal RFI for ceiling plenum clash with HVAC ducts",
    ],
    color: "sky",
    isBuiltIn: true,
  },
  {
    id: "foundry-pm-agent",
    nameAr: "وكيل إدارة المشروعات",
    nameEn: "Project Control Agent",
    roleAr: "الجدول الزمني والتقارير",
    roleEn: "Schedule & Reports",
    descriptionAr:
      "يساعد في صياغة تقارير الإنجاز اليومية والأسبوعية ومحاضر الاجتماعات وتقييم المخاطر الميدانية.",
    descriptionEn:
      "Assists with daily/weekly site reports, meeting minutes, risk logs, and milestone tracking.",
    foundryIdentifier: "alazab-pm-agent",
    mode: "foundry_inference",
    systemPrompt:
      "You are ALAZAB ART's Project Management & Site Control AI Agent on Foundry. Help project managers write crisp meeting minutes, daily progress reports, risk mitigation plans, and site instructions. Respond in the user's language.",
    starterPromptsAr: [
      "اكتب مسودة محضر اجتماع تنسيقي مع الاستشاري حول تأخر توريد الرخام",
      "أنشئ نموذج تقرير إنجاز أسبوعي مختصر للعميل",
    ],
    starterPromptsEn: [
      "Draft meeting minutes with the consultant regarding marble delivery delay",
      "Create a concise executive weekly progress update for a client",
    ],
    color: "gold",
    isBuiltIn: true,
  },
  {
    id: "foundry-finance-agent",
    nameAr: "وكيل العقود والمستخلصات",
    nameEn: "Commercial & BOQ Agent",
    roleAr: "المالية وأوامر التغيير",
    roleEn: "BOQ & Variation Orders",
    descriptionAr:
      "يدعم إعداد جداول الكميات، مراجعة المستخلصات، صياغة أوامر التغيير والمطالبات التعاقدية.",
    descriptionEn:
      "Supports BOQ drafting, interim payment certificates, variation orders, and commercial letters.",
    foundryIdentifier: "alazab-commercial-agent",
    mode: "foundry_inference",
    systemPrompt:
      "You are ALAZAB ART's Quantity Surveying, Contracts & Commercial AI Agent on Foundry. Assist with BOQ line structures, variation order justifications, payment certificate summaries, and formal contract correspondence. Respond in the user's language.",
    starterPromptsAr: [
      "صغ خطاب طلب اعتماد أمر تغيير (Variation Order) لإضافة بند أعمال إنارة",
      "ما هي المستندات المطلوبة لرفع مستخلص جاري بدون ملاحظات؟",
    ],
    starterPromptsEn: [
      "Draft a Variation Order approval letter for additional lighting works",
      "List required supporting documents for a clean interim payment certificate",
    ],
    color: "violet",
    isBuiltIn: true,
  },
  {
    id: "foundry-support-agent",
    nameAr: "وكيل خدمة العملاء",
    nameEn: "Client Relations Agent",
    roleAr: "الردود وواتساب",
    roleEn: "Client Replies & WA",
    descriptionAr:
      "يصيغ ردود واتساب الاحترافية وقوالب المتابعة وتحديثات العملاء ورسائل ما بعد التسليم.",
    descriptionEn:
      "Drafts professional WhatsApp responses, client follow-up templates, and maintenance updates.",
    foundryIdentifier: "alazab-support-agent",
    mode: "foundry_inference",
    systemPrompt:
      "You are ALAZAB ART's Client Experience & WhatsApp Communications AI Agent on Foundry. Write polite, clear, concise client messages and WhatsApp templates that maintain ALAZAB ART's executive hospitality tone. Respond in the user's language.",
    starterPromptsAr: [
      "اكتب رسالة واتساب مهذبة لإبلاغ العميل بجاهزية عينة الدهانات للاعتماد",
      "اقترح 3 قوالب رد سريع لاستفسارات مواعيد التسليم",
    ],
    starterPromptsEn: [
      "Write a polite WhatsApp update notifying the client that paint samples are ready",
      "Suggest 3 concise quick-reply templates for delivery schedule inquiries",
    ],
    color: "emerald",
    isBuiltIn: true,
  },
];

export const DEFAULT_BOT_BUTTON_CONFIG: SimpleBotButtonConfig = {
  enabled: true,
  labelAr: "وكلاء الذكاء",
  labelEn: "AI Agents",
  defaultAgentId: "alazab-orchestrator",
  accent: "navy",
  position: "end",
  compact: false,
  welcomeAr: "مرحبًا بك في مساعد وكلاء فوندري — اختر الوكيل المناسب وابدأ المحادثة مباشرة.",
  welcomeEn: "Welcome to Foundry AI Agents — pick an agent and start chatting right away.",
};

/**
 * Looks up a built-in server-trusted Foundry agent profile by ID.
 * Used by the public bot endpoint so unauthenticated callers can only invoke allowlisted agents.
 */
export function findBuiltInFoundryAgent(agentId: string): FoundryAgentProfile | undefined {
  const trimmed = agentId.trim();
  if (!trimmed) return undefined;
  return DEFAULT_FOUNDRY_AGENTS.find((agent) => agent.id === trimmed);
}

/**
 * Strictly validates an Azure AI Foundry agent ID or model deployment identifier.
 * Rejects path traversal, slashes, query strings, and whitespace.
 */
export function isValidFoundryIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) return false;
  if (trimmed.includes("..")) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(trimmed);
}

/**
 * Validates that a configured Azure AI Foundry endpoint URL uses HTTPS and does not target
 * loopback, link-local metadata, or private network addresses.
 */
export function isSafeFoundryEndpoint(rawUrl: string): boolean {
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

export function loadStoredFoundryAgents(): FoundryAgentProfile[] {
  if (typeof window === "undefined") return DEFAULT_FOUNDRY_AGENTS;
  try {
    const raw = window.localStorage.getItem(FOUNDRY_AGENTS_STORAGE_KEY);
    if (!raw) return DEFAULT_FOUNDRY_AGENTS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_FOUNDRY_AGENTS;
    const valid = parsed.filter(
      (item): item is FoundryAgentProfile =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as FoundryAgentProfile).id === "string" &&
        typeof (item as FoundryAgentProfile).nameAr === "string" &&
        typeof (item as FoundryAgentProfile).foundryIdentifier === "string",
    );
    return valid.length > 0 ? valid : DEFAULT_FOUNDRY_AGENTS;
  } catch {
    return DEFAULT_FOUNDRY_AGENTS;
  }
}

export function saveStoredFoundryAgents(agents: FoundryAgentProfile[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FOUNDRY_AGENTS_STORAGE_KEY, JSON.stringify(agents));
  } catch {
    // Ignore quota errors
  }
}

export function loadStoredBotButtonConfig(): SimpleBotButtonConfig {
  if (typeof window === "undefined") return DEFAULT_BOT_BUTTON_CONFIG;
  try {
    const raw = window.localStorage.getItem(FOUNDRY_BOT_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_BOT_BUTTON_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SimpleBotButtonConfig>;
    return {
      ...DEFAULT_BOT_BUTTON_CONFIG,
      ...(typeof parsed.enabled === "boolean" ? { enabled: parsed.enabled } : {}),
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
    window.localStorage.setItem(FOUNDRY_BOT_CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent(FOUNDRY_BOT_CONFIG_EVENT, { detail: config }));
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredThreads(): Record<string, FoundryChatMessage[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(FOUNDRY_THREADS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, FoundryChatMessage[]>;
  } catch {
    return {};
  }
}

export function saveStoredThreads(threads: Record<string, FoundryChatMessage[]>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FOUNDRY_THREADS_STORAGE_KEY, JSON.stringify(threads));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Generates a clean, escaped HTML launcher button snippet pointing to the Foundry chat workspace.
 */
export function buildSimpleBotSnippet(config: SimpleBotButtonConfig, origin: string): string {
  const safeOrigin = /^https?:\/\//i.test(origin)
    ? origin.replace(/\/+$/, "")
    : "https://alazab.art";
  const agentParam = encodeURIComponent(config.defaultAgentId);
  const bg =
    config.accent === "gold" ? "#FFB900" : config.accent === "emerald" ? "#00A884" : "#030957";
  const fg = config.accent === "gold" ? "#0F172A" : "#FFFFFF";
  const side = config.position === "start" ? "left:20px" : "right:20px";
  const label = (config.labelAr || config.labelEn || "AI Bot")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  return `<a href="${safeOrigin}/files/agents?agent=${agentParam}" target="_blank" rel="noopener noreferrer" style="position:fixed;bottom:20px;${side};z-index:9999;display:inline-flex;align-items:center;gap:8px;padding:12px 18px;border-radius:9999px;background:${bg};color:${fg};font-family:system-ui,sans-serif;font-size:14px;font-weight:600;text-decoration:none;box-shadow:0 10px 25px rgba(3,9,87,0.22);">${label}</a>`;
}
