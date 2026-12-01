import rawUrls from "@/assets/cloudinary_url.json";

export type PortfolioMediaKind = "image" | "model3d";

export type PortfolioCollectionId =
  | "projects"
  | "spamakers"
  | "abuauf"
  | "safa"
  | "alazab-works"
  | "shelves"
  | "catalog"
  | "materials"
  | "models3d"
  | "archive";

export interface PortfolioCollectionMeta {
  id: PortfolioCollectionId;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  kind: PortfolioMediaKind;
  count: number;
  coverUrl: string;
}

export interface PortfolioItem {
  id: string;
  index: number;
  url: string;
  thumbUrl: string;
  fullUrl: string;
  filename: string;
  rawName: string;
  code: string;
  titleAr: string;
  titleEn: string;
  ext: string;
  kind: PortfolioMediaKind;
  isGlb: boolean;
  collection: PortfolioCollectionId;
  collectionLabelAr: string;
  collectionLabelEn: string;
  modelSeries?: string;
}

export const SHORTLIST_STORAGE_KEY = "alazab_portfolio_shortlist_v1";

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "webp", "avif"]);
const MODEL_EXTS = new Set(["glb", "3ds"]);

interface CollectionDefinition {
  id: PortfolioCollectionId;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  kind: PortfolioMediaKind;
}

export const COLLECTION_DEFINITIONS: readonly CollectionDefinition[] = [
  {
    id: "projects",
    labelAr: "مشاريع منفذة",
    labelEn: "Executed Projects",
    descriptionAr: "توثيق ميداني لمشاريع هندسية وتشطيبات متكاملة نفذتها شركة العزب",
    descriptionEn:
      "Field photography of completed contracting and architectural fit-out deliveries",
    kind: "image",
  },
  {
    id: "spamakers",
    labelAr: "مراكز السبا والعافية",
    labelEn: "Spa Makers",
    descriptionAr: "تصميم وتنفيذ ديكورات ومرافق مراكز السبا والعناية الفاخرة",
    descriptionEn: "Turnkey interior execution and bespoke finishes for luxury spa destinations",
    kind: "image",
  },
  {
    id: "abuauf",
    labelAr: "فروع أبو عوف",
    labelEn: "Abu Auf Retail",
    descriptionAr: "تجهيز الفروع التجارية ووحدات العرض الخشبية والهوية المكانية",
    descriptionEn: "Commercial retail fit-outs, display joinery, and brand environments",
    kind: "image",
  },
  {
    id: "safa",
    labelAr: "مشروع صفا",
    labelEn: "SAFA Collection",
    descriptionAr: "مجموعة أعمال وتشطيبات خاصة بمشروع صفا المعماري",
    descriptionEn: "Architectural finishes and bespoke interiors from the SAFA project",
    kind: "image",
  },
  {
    id: "alazab-works",
    labelAr: "أعمال العزب والورش",
    labelEn: "Alazab Works",
    descriptionAr: "إنتاج الورش الهندسية، النجارة المعمارية، والأعمال المعدنية المخصصة",
    descriptionEn:
      "In-house architectural carpentry, custom metalwork, and engineering fabrication",
    kind: "image",
  },
  {
    id: "shelves",
    labelAr: "أنظمة العرض والرفوف",
    labelEn: "Shelving & Display",
    descriptionAr: "حلول الرفوف التجارية ووحدات العرض المودولار للمعارض والمتاجر",
    descriptionEn: "Modular commercial shelving and tailored retail display structures",
    kind: "image",
  },
  {
    id: "catalog",
    labelAr: "كتالوج التصاميم والأثاث",
    labelEn: "Design Catalog",
    descriptionAr: "تشكيلة مختارة من قطع الأثاث الإيطالي والتصاميم الداخلية المعاصرة",
    descriptionEn:
      "Curated contemporary interior lines, Italian furnishings, and layout references",
    kind: "image",
  },
  {
    id: "materials",
    labelAr: "الخامات والجلود والإضاءة",
    labelEn: "Materials & LED",
    descriptionAr: "عينات الجلود البيئية، الخامات المعمارية، وأنظمة الإضاءة الحديثة",
    descriptionEn: "Eco-leather finishes, architectural surface samples, and LED lighting systems",
    kind: "image",
  },
  {
    id: "models3d",
    labelAr: "مجسمات 3D تفاعلية",
    labelEn: "Interactive 3D Models",
    descriptionAr: "نماذج ثلاثية الأبعاد قابلة للتدوير والفحص الهندسي المباشر بزاوية 360°",
    descriptionEn: "Interactive 360° rotatable GLB 3D architectural and furniture models",
    kind: "model3d",
  },
  {
    id: "archive",
    labelAr: "الأرشيف المصوّر الكامل",
    labelEn: "Full Visual Archive",
    descriptionAr: "أرشيف شامل يضم كافة اللقطات الميدانية والمرجعية لمشاريعنا",
    descriptionEn: "Complete photographic archive across site milestones and design references",
    kind: "image",
  },
];

const COLLECTION_MAP = new Map<PortfolioCollectionId, CollectionDefinition>(
  COLLECTION_DEFINITIONS.map((def) => [def.id, def]),
);

/**
 * Safely injects Cloudinary delivery transformations ONLY for raster images.
 * Never alters .glb, .3ds, or non-Cloudinary URLs.
 */
export function toCloudinaryImageUrl(
  url: string,
  width: number,
  quality: "auto" | "auto:good" | "auto:eco" = "auto",
): string {
  const lower = url.toLowerCase();
  const extMatch = /\.([a-z0-9]+)(?:[?#].*)?$/.exec(lower);
  const ext = extMatch?.[1] ?? "";
  if (!IMAGE_EXTS.has(ext)) {
    return url;
  }
  const marker = "/image/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1) {
    return url;
  }
  const after = url.slice(idx + marker.length);
  if (/^(f_|q_|w_|c_)/.test(after)) {
    return url;
  }
  const transform = `f_auto,q_${quality},w_${width},c_limit`;
  return `${url.slice(0, idx + marker.length)}${transform}/${after}`;
}

function stripCloudinarySuffix(baseName: string): string {
  // Cloudinary appends a random 6-char alphanumeric suffix after the last underscore
  return baseName.replace(/_[a-z0-9]{6}$/i, "");
}

function classifyCollection(cleanBase: string, ext: string): PortfolioCollectionId {
  if (MODEL_EXTS.has(ext)) {
    return "models3d";
  }
  const lower = cleanBase.toLowerCase();
  if (lower.startsWith("projects-") || lower.startsWith("projects_")) {
    return "projects";
  }
  if (lower.startsWith("spamakers")) {
    return "spamakers";
  }
  if (lower.startsWith("abuauf") || lower.startsWith("auf-") || lower.startsWith("auf_")) {
    return "abuauf";
  }
  if (lower.startsWith("safa")) {
    return "safa";
  }
  if (
    lower.startsWith("azw") ||
    lower.startsWith("az-") ||
    lower.startsWith("az_") ||
    /^az\d/.test(lower)
  ) {
    return "alazab-works";
  }
  if (lower.startsWith("shelves")) {
    return "shelves";
  }
  if (
    lower.startsWith("materials") ||
    lower.startsWith("eco-leather") ||
    lower.startsWith("eco_") ||
    lower.startsWith("led_") ||
    lower.startsWith("led-")
  ) {
    return "materials";
  }
  if (
    lower.startsWith("catalog1") ||
    lower.startsWith("idex") ||
    lower.startsWith("bianco") ||
    lower.startsWith("bassa") ||
    lower.startsWith("grigio") ||
    lower.startsWith("jacklyne") ||
    lower.startsWith("cindy") ||
    lower.startsWith("chic") ||
    lower.startsWith("altea") ||
    /^(am|bg|cm|cl|dv|el|gm)[_-]/i.test(cleanBase)
  ) {
    return "catalog";
  }
  return "archive";
}

function formatCode(cleanBase: string, collection: PortfolioCollectionId, index: number): string {
  const normalized = cleanBase
    .replace(/^JPG[_-]?/i, "AZ-")
    .replace(/^imgi[_-]?/i, "IMG-")
    .replace(/^projects[_-]?/i, "PRJ-")
    .replace(/^spamakers[_-]?/i, "SPM-")
    .replace(/^abuauf[_-]?/i, "AUF-")
    .replace(/^auf[_-]?/i, "AUF-")
    .replace(/^catalog1[_-]?/i, "CAT-")
    .replace(/^shelves[_-]?/i, "SHL-")
    .replace(/^materials[_-]?/i, "MAT-")
    .replace(/^ECO-LEATHER[_-]?/i, "ECO-")
    .replace(/[_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");

  if (!normalized) {
    return `${collection.slice(0, 3).toUpperCase()}-${String(index + 1).padStart(4, "0")}`;
  }
  return normalized.length > 26 ? normalized.slice(0, 26).toUpperCase() : normalized.toUpperCase();
}

function extractModelSeries(cleanBase: string): string {
  const lower = cleanBase.toLowerCase();
  const prefixMatch = /^([a-z]+)/.exec(lower);
  const prefix = prefixMatch?.[1] ?? "other";
  if (["am", "cm", "lm", "sm", "tv", "pm", "bg", "se", "tl", "rp", "sp", "tr"].includes(prefix)) {
    return prefix.toUpperCase();
  }
  if (
    ["bookcase", "display", "floating", "shelves", "unit", "modern", "detailed", "azab"].includes(
      prefix,
    )
  ) {
    return "BESPOKE";
  }
  return "SPECIAL";
}

function buildTitles(
  cleanBase: string,
  code: string,
  collection: PortfolioCollectionId,
  ext: string,
): { titleAr: string; titleEn: string } {
  const def = COLLECTION_MAP.get(collection)!;
  if (collection === "models3d") {
    const readable = cleanBase.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    const label = readable ? readable.toUpperCase() : code;
    return {
      titleAr: `مجسم ثلاثي الأبعاد · ${label}`,
      titleEn: `3D Model · ${label} (${ext.toUpperCase()})`,
    };
  }
  return {
    titleAr: `${def.labelAr} · ${code}`,
    titleEn: `${def.labelEn} · ${code}`,
  };
}

let cachedItems: PortfolioItem[] | null = null;
let cachedCollections: PortfolioCollectionMeta[] | null = null;

export function getPortfolioItems(): PortfolioItem[] {
  if (cachedItems) return cachedItems;

  const list = Array.isArray(rawUrls) ? (rawUrls as string[]) : [];
  const items: PortfolioItem[] = [];

  for (let i = 0; i < list.length; i += 1) {
    const url = list[i];
    if (typeof url !== "string" || !url.startsWith("http")) continue;

    const filename = url.split("/").pop() ?? `asset-${i}`;
    const dotIdx = filename.lastIndexOf(".");
    const rawName = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
    const ext = dotIdx > 0 ? filename.slice(dotIdx + 1).toLowerCase() : "";
    const isModel = MODEL_EXTS.has(ext);
    const kind: PortfolioMediaKind = isModel ? "model3d" : "image";
    const cleanBase = stripCloudinarySuffix(rawName);
    const collection = classifyCollection(cleanBase, ext);
    const def = COLLECTION_MAP.get(collection)!;
    const code = formatCode(cleanBase, collection, i);
    const { titleAr, titleEn } = buildTitles(cleanBase, code, collection, ext);

    const item: PortfolioItem = {
      id: `${collection}-${i}-${rawName}`,
      index: i,
      url,
      thumbUrl: kind === "image" ? toCloudinaryImageUrl(url, 640, "auto") : url,
      fullUrl: kind === "image" ? toCloudinaryImageUrl(url, 1600, "auto:good") : url,
      filename,
      rawName,
      code,
      titleAr,
      titleEn,
      ext,
      kind,
      isGlb: ext === "glb",
      collection,
      collectionLabelAr: def.labelAr,
      collectionLabelEn: def.labelEn,
      ...(kind === "model3d" ? { modelSeries: extractModelSeries(cleanBase) } : {}),
    };
    items.push(item);
  }

  cachedItems = items;
  return items;
}

export function getPortfolioCollections(): PortfolioCollectionMeta[] {
  if (cachedCollections) return cachedCollections;

  const items = getPortfolioItems();
  const counts = new Map<PortfolioCollectionId, number>();
  const covers = new Map<PortfolioCollectionId, string>();

  for (const item of items) {
    counts.set(item.collection, (counts.get(item.collection) ?? 0) + 1);
    if (!covers.has(item.collection) && item.kind === "image") {
      covers.set(item.collection, item.thumbUrl);
    }
  }

  // Use a clean executed project photo as fallback cover for the 3D collection card
  const fallback3DCover = covers.get("projects") ?? covers.get("catalog") ?? "";

  cachedCollections = COLLECTION_DEFINITIONS.map((def) => ({
    ...def,
    count: counts.get(def.id) ?? 0,
    coverUrl: covers.get(def.id) ?? fallback3DCover,
  })).filter((c) => c.count > 0);

  return cachedCollections;
}

export function getPortfolioStats() {
  const items = getPortfolioItems();
  let images = 0;
  let models3d = 0;
  let glbCount = 0;
  for (const item of items) {
    if (item.kind === "image") images += 1;
    else {
      models3d += 1;
      if (item.isGlb) glbCount += 1;
    }
  }
  return {
    total: items.length,
    images,
    models3d,
    glbCount,
    collections: getPortfolioCollections().length,
  };
}

export function getModelSeriesSummary(): Array<{ series: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of getPortfolioItems()) {
    if (item.kind !== "model3d" || !item.modelSeries) continue;
    counts.set(item.modelSeries, (counts.get(item.modelSeries) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([series, count]) => ({ series, count }))
    .sort((a, b) => {
      if (a.series === "SPECIAL") return 1;
      if (b.series === "SPECIAL") return -1;
      return b.count - a.count;
    });
}

export interface PortfolioFilterOptions {
  mediaMode: "all" | PortfolioMediaKind;
  collection: "all" | PortfolioCollectionId;
  modelSeries?: string;
  query: string;
}

export function filterPortfolioItems(
  items: PortfolioItem[],
  options: PortfolioFilterOptions,
): PortfolioItem[] {
  const q = options.query.trim().toLowerCase();

  return items.filter((item) => {
    if (options.mediaMode !== "all" && item.kind !== options.mediaMode) {
      return false;
    }
    if (options.collection !== "all" && item.collection !== options.collection) {
      return false;
    }
    if (
      options.modelSeries &&
      options.modelSeries !== "ALL" &&
      item.kind === "model3d" &&
      item.modelSeries !== options.modelSeries
    ) {
      return false;
    }
    if (!q) return true;
    return (
      item.code.toLowerCase().includes(q) ||
      item.rawName.toLowerCase().includes(q) ||
      item.collectionLabelAr.toLowerCase().includes(q) ||
      item.collectionLabelEn.toLowerCase().includes(q) ||
      item.ext.toLowerCase().includes(q) ||
      (item.modelSeries ? item.modelSeries.toLowerCase().includes(q) : false)
    );
  });
}

export function getFeaturedHeroItems(): {
  primary: PortfolioItem | undefined;
  secondary: PortfolioItem[];
  spotlight3d: PortfolioItem | undefined;
} {
  const items = getPortfolioItems();
  const executed = items.filter((i) => i.collection === "projects");
  const spa = items.filter((i) => i.collection === "spamakers");
  const retail = items.filter((i) => i.collection === "abuauf");
  const glbModels = items.filter((i) => i.isGlb);

  const primary = executed[0] ?? items.find((i) => i.kind === "image");
  const secondary = [executed[1] ?? spa[0], spa[2] ?? retail[0], retail[1] ?? executed[2]].filter(
    (x): x is PortfolioItem => Boolean(x),
  );
  const spotlight3d =
    glbModels.find((m) => m.code.startsWith("AM01") || m.code.startsWith("AM-01")) ??
    glbModels.find((m) => m.code.includes("SONO")) ??
    glbModels[0];

  return { primary, secondary, spotlight3d };
}

export function loadShortlistIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

export function saveShortlistIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore private browsing quota issues
  }
}

export function buildWhatsAppInquiryText(items: PortfolioItem[], isArabic: boolean): string {
  if (items.length === 0) {
    return isArabic
      ? "مرحبًا شركة العزب للمقاولات، أرغب في الاستفسار عن أعمالكم وطلب عرض سعر."
      : "Hello Alazab Contracting, I would like to inquire about your portfolio and request a quote.";
  }

  const lines = items.slice(0, 15).map((item, idx) => {
    const label = isArabic ? item.collectionLabelAr : item.collectionLabelEn;
    const tag = item.kind === "model3d" ? "3D" : "IMG";
    return `${idx + 1}. [${tag}] ${item.code} (${label})`;
  });

  const extra =
    items.length > 15
      ? isArabic
        ? `\n... وعدد ${items.length - 15} عناصر إضافية.`
        : `\n... and ${items.length - 15} more items.`
      : "";

  return isArabic
    ? `مرحبًا شركة العزب للمقاولات، قمت بتصفح معرض الأعمال وأرغب في الاستفسار وعرض سعر للنماذج التالية:\n${lines.join("\n")}${extra}`
    : `Hello Alazab Contracting, I explored your portfolio and would like a quote for these selected items:\n${lines.join("\n")}${extra}`;
}

export function buildWhatsAppUrl(
  items: PortfolioItem[],
  isArabic: boolean,
  phone = "201004006620",
): string {
  const text = buildWhatsAppInquiryText(items, isArabic);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
