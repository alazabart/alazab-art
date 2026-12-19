import bootstrapData from "@/data/portfolio-bootstrap.json";

export type PortfolioMediaKind = "image" | "model3d";

export type CloudinaryAccountKey = "all" | "dn4ne1ep1" | "dxtrf2azn";

export interface RawCloudinaryAsset {
  account: string;
  cloud_name: string;
  asset_id: string;
  public_id: string;
  asset_folder?: string;
  filename?: string;
  display_name?: string;
  format: string;
  created_at?: string;
  bytes?: number;
  width?: number;
  height?: number;
  secure_url: string;
}

export interface RawCloudinaryAccount {
  account: string;
  cloud_name: string;
  asset_count: number;
  bytes: number;
  folders?: Array<{ name: string; path: string }>;
}

export interface RawCloudinaryInventory {
  schema_version?: string;
  snapshot_date?: string;
  count?: number;
  summary?: {
    asset_count?: number;
    bytes?: number;
    models_3d?: number;
    format_counts?: Record<string, number>;
  };
  accounts?: RawCloudinaryAccount[];
  assets?: RawCloudinaryAsset[];
}

export interface PortfolioFolderSummary {
  key: string;
  cloudName: string;
  accountName: string;
  path: string;
  count: number;
  imageCount: number;
  model3dCount: number;
  glbCount: number;
  bytes: number;
  coverUrl: string;
}

export interface PortfolioFolderNode {
  key: string;
  cloudName: string;
  accountName: string;
  path: string;
  name: string;
  depth: number;
  directCount: number;
  totalCount: number;
  imageCount: number;
  model3dCount: number;
  glbCount: number;
  bytes: number;
  coverUrl: string;
  children: PortfolioFolderNode[];
}

export interface PortfolioAccountTree {
  cloudName: string;
  accountName: string;
  assetCount: number;
  bytes: number;
  folders: PortfolioFolderNode[];
}

export interface PortfolioItem {
  id: string;
  shortId: string;
  index: number;
  cloudName: string;
  accountName: string;
  folder: string;
  folderLabelAr: string;
  folderLabelEn: string;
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
  width: number | null;
  height: number | null;
  bytes: number;
  createdAt: string;
  modelSeries?: string;
}

export interface PortfolioStats {
  total: number;
  images: number;
  models3d: number;
  glbCount: number;
  accounts: number;
  folders: number;
  totalBytes: number;
  formatCounts: Record<string, number>;
  snapshotDate: string;
}

export interface PortfolioCatalogData {
  items: PortfolioItem[];
  folders: PortfolioFolderSummary[];
  accountTrees: PortfolioAccountTree[];
  stats: PortfolioStats;
  modelSeries: Array<{ series: string; count: number }>;
  hero: {
    primary: PortfolioItem | undefined;
    secondary: PortfolioItem[];
    spotlight3d: PortfolioItem | undefined;
  };
}

export const SHORTLIST_STORAGE_KEY = "alazab_portfolio_shortlist_v1";
export const CATALOG_JSON_URL = "/data/cloudinary_url.json";

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "webp", "avif"]);
const MODEL_EXTS = new Set(["glb", "3ds"]);
const RANDOM_HASH_RE = /^[a-z0-9]{18,24}$/i;

/** Optional bilingual human-friendly subtitle for top-level exact Cloudinary folder paths. */
export const FOLDER_HINTS: Record<string, { ar: string; en: string }> = {
  "luxury-finishing": { ar: "تشطيبات فاخرة", en: "Luxury Finishing" },
  "brand-identity": { ar: "الهوية البصرية", en: "Brand Identity" },
  "collwood-azws": { ar: "كول وود AZWS", en: "Collwood AZWS" },
  "collwood-azw": { ar: "كول وود AZW", en: "Collwood AZW" },
  "laban-alasfour": { ar: "لبن العصفور", en: "Laban Alasfour" },
  "laban-alasfour/fireplace": { ar: "مدافئ", en: "Fireplaces" },
  "laban-alasfour/3d": { ar: "مجسمات 3D", en: "3D Models" },
  logo: { ar: "الشعارات", en: "Logos" },
  modern: { ar: "تصاميم مودرن", en: "Modern Designs" },
  az: { ar: "مشاريع AZ", en: "AZ Projects" },
  materials: { ar: "الخامات", en: "Materials" },
  "materials/marble": { ar: "رخام", en: "Marble" },
  "materials/marble-a": { ar: "رخام A", en: "Marble A" },
  "materials/wood-a": { ar: "أخشاب A", en: "Wood A" },
  "materials/wood-s": { ar: "أخشاب S", en: "Wood S" },
  "3d": { ar: "مجسمات 3D", en: "3D Studio" },
  "3d/optimizations": { ar: "نماذج محسّنة", en: "Optimizations" },
  img: { ar: "صور عامة", en: "Images" },
  meta: { ar: "أرشيف الكتالوج", en: "Catalog Meta" },
  "smart-lights": { ar: "إضاءة ذكية", en: "Smart Lights" },
  philips: { ar: "إضاءة فيليبس", en: "Philips Lighting" },
  uberfix: { ar: "أوبر فيكس", en: "UberFix" },
  "(root)": { ar: "المجلد الرئيسي", en: "Root Folder" },
};

export function getFolderDisplayLabel(folderPath: string, isArabic: boolean): string {
  const hint = FOLDER_HINTS[folderPath];
  if (!hint) return folderPath;
  return isArabic ? `${hint.ar} (${folderPath})` : `${hint.en}`;
}

/**
 * Safely injects Cloudinary delivery transformations ONLY for raster images.
 * Never alters .glb, .3ds, already-transformed URLs, or non-Cloudinary URLs.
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

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

function stripCloudinarySuffix(baseName: string): string {
  return baseName.replace(/_[a-z0-9]{6}$/i, "");
}

function formatAssetCode(rawName: string, folder: string, ext: string, shortId: string): string {
  const cleaned = stripCloudinarySuffix(rawName)
    .replace(/^projects[_-]?/i, "PRJ-")
    .replace(/^spamakers[_-]?/i, "SPM-")
    .replace(/^abuauf[_-]?/i, "AUF-")
    .replace(/^auf[_-]?/i, "AUF-")
    .replace(/^designs[_-]?/i, "DSN-")
    .replace(/^catalog1[_-]?/i, "CAT-")
    .replace(/^shelves[_-]?/i, "SHL-")
    .replace(/^materials[_-]?/i, "MAT-")
    .replace(/^ECO-LEATHER[_-]?/i, "ECO-")
    .replace(/[_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");

  // Random Cloudinary public IDs look like "qu3gw0yobylpcc0rzo7p" -> make a cleaner scannable code
  if (!cleaned || RANDOM_HASH_RE.test(cleaned)) {
    const folderPrefix = folder
      .split("/")
      .pop()
      ?.replace(/[^a-z0-9]/gi, "")
      .slice(0, 4)
      .toUpperCase();
    const tag = ext === "glb" || ext === "3ds" ? "3D" : folderPrefix || "AZ";
    return `${tag}-${shortId.slice(0, 6).toUpperCase()}`;
  }

  return cleaned.length > 26 ? cleaned.slice(0, 26).toUpperCase() : cleaned.toUpperCase();
}

function extractModelSeries(rawName: string, folder: string): string {
  if (folder === "laban-alasfour/3d") return "LABAN";
  if (folder === "3d/optimizations") return "OPT";

  const clean = stripCloudinarySuffix(rawName).toLowerCase();
  const prefixMatch = /^([a-z]+)/.exec(clean);
  const prefix = prefixMatch?.[1] ?? "";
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

function toPortfolioItem(asset: RawCloudinaryAsset, index: number): PortfolioItem | null {
  const url = asset.secure_url;
  if (typeof url !== "string" || !url.startsWith("http")) return null;

  const ext = (asset.format || "").toLowerCase();
  const isModel = MODEL_EXTS.has(ext);
  const kind: PortfolioMediaKind = isModel ? "model3d" : "image";
  const folder =
    asset.asset_folder && asset.asset_folder.trim() ? asset.asset_folder.trim() : "(root)";
  const shortId = asset.asset_id.slice(0, 10);
  const urlFilename = url.split("/").pop() ?? `${asset.public_id}.${ext}`;
  const rawName = asset.display_name || asset.filename || asset.public_id || `asset-${index}`;
  const code = formatAssetCode(rawName, folder, ext, shortId);
  const folderLabelAr = getFolderDisplayLabel(folder, true);
  const folderLabelEn = getFolderDisplayLabel(folder, false);

  const titleAr = isModel
    ? `مجسم ثلاثي الأبعاد · ${code} · ${folder}`
    : `${folderLabelAr} · ${code}`;
  const titleEn = isModel
    ? `3D Model · ${code} (${ext.toUpperCase()})`
    : `${folderLabelEn} · ${code}`;

  const item: PortfolioItem = {
    id: asset.asset_id,
    shortId,
    index,
    cloudName: asset.cloud_name,
    accountName: asset.account,
    folder,
    folderLabelAr,
    folderLabelEn,
    url,
    thumbUrl: kind === "image" ? toCloudinaryImageUrl(url, 640, "auto") : url,
    fullUrl: kind === "image" ? toCloudinaryImageUrl(url, 1600, "auto:good") : url,
    filename: urlFilename,
    rawName,
    code,
    titleAr,
    titleEn,
    ext,
    kind,
    isGlb: ext === "glb",
    width: typeof asset.width === "number" ? asset.width : null,
    height: typeof asset.height === "number" ? asset.height : null,
    bytes: typeof asset.bytes === "number" ? asset.bytes : 0,
    createdAt: asset.created_at ?? "",
    ...(isModel ? { modelSeries: extractModelSeries(rawName, folder) } : {}),
  };

  return item;
}

/**
 * Builds nested exact Cloudinary folder trees per account, preserving parent folders
 * (like `materials`, `laban-alasfour`, `3d`) and rolling up descendant counts.
 */
export function buildAccountFolderTrees(
  folders: PortfolioFolderSummary[],
  accountsMeta: Array<{ name: string; cloudName: string; assetCount: number; bytes: number }>,
): PortfolioAccountTree[] {
  const byAccount = new Map<string, PortfolioFolderSummary[]>();
  for (const f of folders) {
    const list = byAccount.get(f.cloudName) ?? [];
    list.push(f);
    byAccount.set(f.cloudName, list);
  }

  return accountsMeta.map((acc) => {
    const accFolders = byAccount.get(acc.cloudName) ?? [];
    const nodeMap = new Map<string, PortfolioFolderNode>();

    const ensureNode = (path: string, summary?: PortfolioFolderSummary): PortfolioFolderNode => {
      const existing = nodeMap.get(path);
      if (existing) {
        if (summary) {
          existing.directCount = summary.count;
          existing.imageCount = summary.imageCount;
          existing.model3dCount = summary.model3dCount;
          existing.glbCount = summary.glbCount;
          existing.bytes = summary.bytes;
          existing.coverUrl = summary.coverUrl;
        }
        return existing;
      }
      const segments = path === "(root)" ? ["(root)"] : path.split("/");
      const name = segments[segments.length - 1] ?? path;
      const node: PortfolioFolderNode = {
        key: `${acc.cloudName}::${path}`,
        cloudName: acc.cloudName,
        accountName: acc.name,
        path,
        name,
        depth: path === "(root)" ? 0 : segments.length - 1,
        directCount: summary?.count ?? 0,
        totalCount: summary?.count ?? 0,
        imageCount: summary?.imageCount ?? 0,
        model3dCount: summary?.model3dCount ?? 0,
        glbCount: summary?.glbCount ?? 0,
        bytes: summary?.bytes ?? 0,
        coverUrl: summary?.coverUrl ?? "",
        children: [],
      };
      nodeMap.set(path, node);
      return node;
    };

    for (const summary of accFolders) {
      if (summary.path === "(root)") {
        ensureNode("(root)", summary);
        continue;
      }
      const parts = summary.path.split("/");
      for (let i = 1; i <= parts.length; i += 1) {
        const subPath = parts.slice(0, i).join("/");
        ensureNode(subPath, i === parts.length ? summary : undefined);
      }
    }

    const roots: PortfolioFolderNode[] = [];
    for (const node of nodeMap.values()) {
      if (node.path === "(root)" || !node.path.includes("/")) {
        roots.push(node);
      } else {
        const parentPath = node.path.slice(0, node.path.lastIndexOf("/"));
        const parent = nodeMap.get(parentPath);
        if (parent) {
          parent.children.push(node);
        } else {
          roots.push(node);
        }
      }
    }

    const rollup = (node: PortfolioFolderNode): void => {
      node.children.sort((a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name));
      let total = node.directCount;
      let images = node.imageCount;
      let models = node.model3dCount;
      let glbs = node.glbCount;
      let bytes = node.bytes;
      let cover = node.coverUrl;

      for (const child of node.children) {
        rollup(child);
        total += child.totalCount;
        images += child.imageCount;
        models += child.model3dCount;
        glbs += child.glbCount;
        bytes += child.bytes;
        if (!cover && child.coverUrl) {
          cover = child.coverUrl;
        }
      }

      node.totalCount = total;
      node.imageCount = images;
      node.model3dCount = models;
      node.glbCount = glbs;
      node.bytes = bytes;
      node.coverUrl = cover;
    };

    for (const root of roots) rollup(root);
    roots.sort((a, b) => {
      if (a.path === "(root)") return 1;
      if (b.path === "(root)") return -1;
      return b.totalCount - a.totalCount || a.name.localeCompare(b.name);
    });

    return {
      cloudName: acc.cloudName,
      accountName: acc.name,
      assetCount: acc.assetCount,
      bytes: acc.bytes,
      folders: roots,
    };
  });
}

export function parseCloudinaryInventory(raw: RawCloudinaryInventory): PortfolioCatalogData {
  const rawAssets = Array.isArray(raw.assets) ? raw.assets : [];
  const items: PortfolioItem[] = [];
  const folderMap = new Map<string, PortfolioFolderSummary>();
  const seriesCounts = new Map<string, number>();
  const formatCounts: Record<string, number> = {};

  let imageCount = 0;
  let model3dCount = 0;
  let glbCount = 0;
  let totalBytes = 0;

  for (let i = 0; i < rawAssets.length; i += 1) {
    const rawAsset = rawAssets[i];
    if (!rawAsset) continue;
    const item = toPortfolioItem(rawAsset, i);
    if (!item) continue;
    items.push(item);

    totalBytes += item.bytes;
    formatCounts[item.ext] = (formatCounts[item.ext] ?? 0) + 1;

    if (item.kind === "image") imageCount += 1;
    else {
      model3dCount += 1;
      if (item.isGlb) glbCount += 1;
      if (item.modelSeries) {
        seriesCounts.set(item.modelSeries, (seriesCounts.get(item.modelSeries) ?? 0) + 1);
      }
    }

    const fKey = `${item.cloudName}::${item.folder}`;
    let fSummary = folderMap.get(fKey);
    if (!fSummary) {
      fSummary = {
        key: fKey,
        cloudName: item.cloudName,
        accountName: item.accountName,
        path: item.folder,
        count: 0,
        imageCount: 0,
        model3dCount: 0,
        glbCount: 0,
        bytes: 0,
        coverUrl: "",
      };
      folderMap.set(fKey, fSummary);
    }
    fSummary.count += 1;
    fSummary.bytes += item.bytes;
    if (item.kind === "image") {
      fSummary.imageCount += 1;
      if (!fSummary.coverUrl && (item.width ?? 0) >= 400) {
        fSummary.coverUrl = item.thumbUrl;
      }
    } else {
      fSummary.model3dCount += 1;
      if (item.isGlb) fSummary.glbCount += 1;
    }
  }

  // Fallback cover for folders whose images are all small thumbnails
  for (const item of items) {
    if (item.kind !== "image") continue;
    const fSummary = folderMap.get(`${item.cloudName}::${item.folder}`);
    if (fSummary && !fSummary.coverUrl) {
      fSummary.coverUrl = item.thumbUrl;
    }
  }

  const folders = Array.from(folderMap.values());
  const accountsMeta =
    raw.accounts && raw.accounts.length > 0
      ? raw.accounts.map((a) => ({
          name: a.account,
          cloudName: a.cloud_name,
          assetCount: a.asset_count,
          bytes: a.bytes,
        }))
      : Array.from(
          new Map(
            items.map((i) => [
              i.cloudName,
              { name: i.accountName, cloudName: i.cloudName, assetCount: 0, bytes: 0 },
            ]),
          ).values(),
        ).map((acc) => ({
          ...acc,
          assetCount: items.filter((i) => i.cloudName === acc.cloudName).length,
          bytes: items
            .filter((i) => i.cloudName === acc.cloudName)
            .reduce((sum, x) => sum + x.bytes, 0),
        }));

  const accountTrees = buildAccountFolderTrees(folders, accountsMeta);

  const modelSeries = Array.from(seriesCounts.entries())
    .map(([series, count]) => ({ series, count }))
    .sort((a, b) => {
      if (a.series === "SPECIAL") return 1;
      if (b.series === "SPECIAL") return -1;
      return b.count - a.count;
    });

  const primaryHero =
    items.find(
      (i) =>
        i.kind === "image" &&
        i.folder === "luxury-finishing" &&
        (i.width ?? 0) >= 1000 &&
        (i.height ?? 0) > 0 &&
        (i.width ?? 0) / (i.height ?? 1) >= 1.15,
    ) ?? items.find((i) => i.kind === "image");

  const modernHero = items.find(
    (i) => i.kind === "image" && i.folder === "modern" && (i.width ?? 0) >= 1000,
  );
  const azHero = items.find(
    (i) => i.kind === "image" && i.folder === "az" && (i.width ?? 0) >= 1000,
  );
  const secondary = [modernHero, azHero].filter((x): x is PortfolioItem => Boolean(x));

  const spotlight3d =
    items.find(
      (i) =>
        i.isGlb &&
        i.cloudName === "dxtrf2azn" &&
        /bookcase|modern_shelf|sono|am01/i.test(i.rawName),
    ) ?? items.find((i) => i.isGlb);

  return {
    items,
    folders,
    accountTrees,
    stats: {
      total: items.length,
      images: imageCount,
      models3d: model3dCount,
      glbCount,
      accounts: accountsMeta.length,
      folders: folders.filter((f) => f.count > 0).length,
      totalBytes,
      formatCounts,
      snapshotDate: raw.snapshot_date ?? "",
    },
    modelSeries,
    hero: {
      primary: primaryHero,
      secondary,
      spotlight3d,
    },
  };
}

let cachedCatalog: PortfolioCatalogData | null = null;
let inflightLoad: Promise<PortfolioCatalogData> | null = null;

/**
 * Lazy-loads the full 5,270-asset Cloudinary v2 JSON catalog once on the client
 * and caches it in memory without bloating the initial JS bundle.
 */
export async function loadPortfolioCatalog(): Promise<PortfolioCatalogData> {
  if (cachedCatalog) return cachedCatalog;
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    const res = await fetch(CATALOG_JSON_URL, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`Failed to load portfolio catalog (${res.status})`);
    }
    const raw = (await res.json()) as RawCloudinaryInventory;
    const parsed = parseCloudinaryInventory(raw);
    cachedCatalog = parsed;
    return parsed;
  })();

  try {
    return await inflightLoad;
  } finally {
    inflightLoad = null;
  }
}

export interface PortfolioBootstrap {
  stats: PortfolioStats;
  accountTrees: PortfolioAccountTree[];
  folders: PortfolioFolderSummary[];
  hero: {
    primary: PortfolioItem | undefined;
    secondary: PortfolioItem[];
    spotlight3d: PortfolioItem | undefined;
  };
}

function bootstrapAssetToItem(
  raw: {
    id: string;
    shortId: string;
    cloudName: string;
    accountName: string;
    folder: string;
    displayName: string;
    publicId: string;
    format: string;
    width: number | null;
    height: number | null;
    bytes: number;
    url: string;
    thumbUrl: string;
    fullUrl: string;
  } | null,
  index: number,
): PortfolioItem | undefined {
  if (!raw) return undefined;
  const ext = raw.format.toLowerCase();
  const isModel = MODEL_EXTS.has(ext);
  const code = formatAssetCode(raw.displayName, raw.folder, ext, raw.shortId);
  return {
    id: raw.id,
    shortId: raw.shortId,
    index,
    cloudName: raw.cloudName,
    accountName: raw.accountName,
    folder: raw.folder,
    folderLabelAr: getFolderDisplayLabel(raw.folder, true),
    folderLabelEn: getFolderDisplayLabel(raw.folder, false),
    url: raw.url,
    thumbUrl: raw.thumbUrl,
    fullUrl: raw.fullUrl,
    filename: raw.url.split("/").pop() ?? `${raw.publicId}.${ext}`,
    rawName: raw.displayName,
    code,
    titleAr: isModel
      ? `مجسم ثلاثي الأبعاد · ${code} · ${raw.folder}`
      : `${getFolderDisplayLabel(raw.folder, true)} · ${code}`,
    titleEn: isModel
      ? `3D Model · ${code} (${ext.toUpperCase()})`
      : `${getFolderDisplayLabel(raw.folder, false)} · ${code}`,
    ext,
    kind: isModel ? "model3d" : "image",
    isGlb: ext === "glb",
    width: raw.width,
    height: raw.height,
    bytes: raw.bytes,
    createdAt: "",
    ...(isModel ? { modelSeries: extractModelSeries(raw.displayName, raw.folder) } : {}),
  };
}

let cachedBootstrap: PortfolioBootstrap | null = null;

/** Instant SSR-safe summary (<15 KB) matching the exact Cloudinary counts & folder tree. */
export function getPortfolioBootstrap(): PortfolioBootstrap {
  if (cachedBootstrap) return cachedBootstrap;
  const raw = bootstrapData as {
    snapshotDate: string;
    total: number;
    images: number;
    models3d: number;
    glbCount: number;
    formatCounts: Record<string, number>;
    totalBytes: number;
    accounts: Array<{ name: string; cloudName: string; assetCount: number; bytes: number }>;
    folders: PortfolioFolderSummary[];
    hero: {
      primary: Parameters<typeof bootstrapAssetToItem>[0];
      secondary: Array<NonNullable<Parameters<typeof bootstrapAssetToItem>[0]>>;
      spotlight3d: Parameters<typeof bootstrapAssetToItem>[0];
    };
  };

  const accountTrees = buildAccountFolderTrees(raw.folders, raw.accounts);
  const primary = bootstrapAssetToItem(raw.hero.primary, 0);
  const secondary = raw.hero.secondary
    .map((x, idx) => bootstrapAssetToItem(x, idx + 1))
    .filter((x): x is PortfolioItem => Boolean(x));
  const spotlight3d = bootstrapAssetToItem(raw.hero.spotlight3d, 99);

  cachedBootstrap = {
    stats: {
      total: raw.total,
      images: raw.images,
      models3d: raw.models3d,
      glbCount: raw.glbCount,
      accounts: raw.accounts.length,
      folders: raw.folders.filter((f) => f.count > 0).length,
      totalBytes: raw.totalBytes,
      formatCounts: raw.formatCounts,
      snapshotDate: raw.snapshotDate,
    },
    accountTrees,
    folders: raw.folders,
    hero: { primary, secondary, spotlight3d },
  };
  return cachedBootstrap;
}

export interface PortfolioFilterOptions {
  mediaMode: "all" | PortfolioMediaKind;
  cloudName: CloudinaryAccountKey;
  /** Exact Cloudinary folder path, parent folder path (recursive), or "all". */
  folder: string;
  format?: string;
  modelSeries?: string;
  query: string;
}

export function matchesFolderSelection(
  item: PortfolioItem,
  cloudName: CloudinaryAccountKey,
  selectedFolder: string,
): boolean {
  if (cloudName !== "all" && item.cloudName !== cloudName) {
    return false;
  }
  if (!selectedFolder || selectedFolder === "all") {
    return true;
  }
  if (item.folder === selectedFolder) {
    return true;
  }
  if (selectedFolder !== "(root)" && item.folder.startsWith(`${selectedFolder}/`)) {
    return true;
  }
  return false;
}

export function filterPortfolioItems(
  items: PortfolioItem[],
  options: PortfolioFilterOptions,
): PortfolioItem[] {
  const q = options.query.trim().toLowerCase();
  const fmt = options.format && options.format !== "ALL" ? options.format.toLowerCase() : "";

  return items.filter((item) => {
    if (options.mediaMode !== "all" && item.kind !== options.mediaMode) {
      return false;
    }
    if (!matchesFolderSelection(item, options.cloudName, options.folder)) {
      return false;
    }
    if (fmt && item.ext !== fmt) {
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
      item.folder.toLowerCase().includes(q) ||
      item.folderLabelAr.toLowerCase().includes(q) ||
      item.folderLabelEn.toLowerCase().includes(q) ||
      item.cloudName.toLowerCase().includes(q) ||
      item.ext.toLowerCase().includes(q) ||
      (item.modelSeries ? item.modelSeries.toLowerCase().includes(q) : false)
    );
  });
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

export function buildShortlistShareUrl(items: PortfolioItem[], origin?: string): string {
  const baseOrigin =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "https://alazab.art");
  if (items.length === 0) return `${baseOrigin}/portfolio`;
  const tokens = items
    .slice(0, 40)
    .map((i) => i.shortId)
    .join(",");
  return `${baseOrigin}/portfolio?shortlist=${encodeURIComponent(tokens)}`;
}

export function parseShortlistParam(search: string): string[] {
  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  const raw = params.get("shortlist");
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const clean = part.trim().toLowerCase();
    if (!clean || !/^[a-f0-9]{6,32}$/.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.slice(0, 40);
}

export function resolveShortlistTokens(tokens: string[], items: PortfolioItem[]): PortfolioItem[] {
  const exactMap = new Map<string, PortfolioItem>();
  const shortMap = new Map<string, PortfolioItem>();
  for (const item of items) {
    exactMap.set(item.id.toLowerCase(), item);
    shortMap.set(item.shortId.toLowerCase(), item);
  }
  const resolved: PortfolioItem[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const key = token.toLowerCase();
    const match = exactMap.get(key) ?? shortMap.get(key.slice(0, 10));
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      resolved.push(match);
    }
  }
  return resolved;
}

export function buildWhatsAppInquiryText(
  items: PortfolioItem[],
  isArabic: boolean,
  shareUrl?: string,
): string {
  if (items.length === 0) {
    return isArabic
      ? "مرحبًا شركة العزب للمقاولات، أرغب في الاستفسار عن أعمالكم وطلب عرض سعر."
      : "Hello Alazab Contracting, I would like to inquire about your portfolio and request a quote.";
  }

  const lines = items.slice(0, 15).map((item, idx) => {
    const tag = item.kind === "model3d" ? "3D" : "IMG";
    return `${idx + 1}. [${tag}] ${item.code} (${item.folder})`;
  });

  const extra =
    items.length > 15
      ? isArabic
        ? `\n... وعدد ${items.length - 15} عناصر إضافية.`
        : `\n... and ${items.length - 15} more items.`
      : "";

  const linkLine = shareUrl
    ? isArabic
      ? `\n\nرابط معاينة الاختيارات:\n${shareUrl}`
      : `\n\nView selected shortlist:\n${shareUrl}`
    : "";

  return isArabic
    ? `مرحبًا شركة العزب للمقاولات، قمت بتصفح معرض الأعمال وأرغب في الاستفسار وعرض سعر للنماذج التالية:\n${lines.join("\n")}${extra}${linkLine}`
    : `Hello Alazab Contracting, I explored your portfolio and would like a quote for these selected items:\n${lines.join("\n")}${extra}${linkLine}`;
}

export function buildWhatsAppUrl(
  items: PortfolioItem[],
  isArabic: boolean,
  phone = "201004006620",
  shareUrl?: string,
): string {
  const text = buildWhatsAppInquiryText(items, isArabic, shareUrl);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
