import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Folder,
  Grid2X2,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FolderTreeNav } from "@/components/portfolio/FolderTreeNav";
import { Model3DCard } from "@/components/portfolio/Model3DCard";
import { Model3DViewer } from "@/components/portfolio/Model3DViewer";
import { PortfolioLightbox } from "@/components/portfolio/PortfolioLightbox";
import { ShortlistDrawer } from "@/components/portfolio/ShortlistDrawer";
import {
  buildShortlistShareUrl,
  buildWhatsAppInquiryText,
  filterPortfolioItems,
  FOLDER_HINTS,
  formatBytes,
  getPortfolioBootstrap,
  loadPortfolioCatalog,
  loadShortlistIds,
  parseShortlistParam,
  resolveShortlistTokens,
  saveShortlistIds,
  type CloudinaryAccountKey,
  type PortfolioCatalogData,
  type PortfolioItem,
  type PortfolioMediaKind,
} from "@/lib/portfolio/catalog";
import { useLang } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitQuoteInquiry } from "@/lib/inquiries/quote.functions";

const PAGE_SIZE = 36;

function PortfolioImageCard({
  item,
  saved,
  isArabic,
  featured = false,
  onOpen,
  onToggleSave,
}: {
  item: PortfolioItem;
  saved: boolean;
  isArabic: boolean;
  featured?: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-[#F27D16]/60 ${
        featured ? "sm:col-span-2 sm:row-span-2" : ""
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={isArabic ? item.titleAr : item.titleEn}
        className={`relative block w-full overflow-hidden bg-secondary text-start ${
          featured ? "aspect-[4/3] sm:h-full sm:min-h-[380px] sm:aspect-auto" : "aspect-[4/3]"
        }`}
      >
        {!failed ? (
          <img
            src={item.thumbUrl}
            alt={isArabic ? item.titleAr : item.titleEn}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#151820] p-4 text-center text-white/75">
            <ImageIcon className="size-7 text-[#F27D16]/75" />
            <span className="mt-2 font-mono text-xs font-semibold">{item.code}</span>
            <span className="mt-0.5 font-mono text-[10px] text-white/50">{item.folder}</span>
          </div>
        )}

        {/* Measured bottom gradient caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3.5 pb-3 pt-10 text-white opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-bold tracking-tight" dir="ltr">
              {item.code}
            </p>
            <p className="truncate text-[11px] text-white/75" dir="ltr">
              {item.folder} · {item.ext.toUpperCase()}
            </p>
          </div>
        </div>
      </button>

      {/* Quick Save Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSave();
        }}
        aria-label={
          saved
            ? isArabic
              ? "إزالة من اختياراتي"
              : "Remove from shortlist"
            : isArabic
              ? "إضافة إلى اختياراتي"
              : "Add to shortlist"
        }
        aria-pressed={saved}
        className={`absolute end-2.5 top-2.5 z-10 grid size-9 place-items-center rounded-full border transition-all ${
          saved
            ? "border-[#F27D16] bg-[#F27D16] text-[#111318] shadow-sm"
            : "border-white/25 bg-black/55 text-white opacity-90 hover:border-[#F27D16] hover:bg-black/80 sm:opacity-0 sm:group-hover:opacity-100"
        }`}
      >
        <Heart className={`size-4 ${saved ? "fill-current" : ""}`} />
      </button>
    </article>
  );
}

function GallerySkeletonGrid({ density }: { density: "editorial" | "compact" }) {
  return (
    <div
      aria-busy="true"
      className={`mt-6 grid gap-4 ${
        density === "editorial"
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
      }`}
    >
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="aspect-[4/3] animate-pulse rounded-2xl border border-border bg-secondary/70"
        />
      ))}
    </div>
  );
}

export default function PortfolioPage() {
  const { lang, setLang, dir } = useLang();
  const isArabic = lang === "ar";
  const DirArrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  // Instant SSR-safe bootstrap (<15 KB) with exact counts, hero images, and folder trees
  const bootstrap = useMemo(() => getPortfolioBootstrap(), []);

  // Lazy-loaded full 5,270-asset catalog
  const [catalog, setCatalog] = useState<PortfolioCatalogData | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const fetchCatalog = () => {
    setCatalogLoading(true);
    setCatalogError(null);
    loadPortfolioCatalog()
      .then((data) => {
        setCatalog(data);
        setCatalogLoading(false);
      })
      .catch(() => {
        setCatalogError(
          isArabic
            ? "تعذر تحميل فهرس الأعمال الكامل حاليًا. يرجى إعادة المحاولة."
            : "Could not load the full portfolio catalog right now. Please retry.",
        );
        setCatalogLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    loadPortfolioCatalog()
      .then((data) => {
        if (!active) return;
        setCatalog(data);
        setCatalogLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setCatalogError("Could not load the full portfolio catalog right now. Please retry.");
        setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allItems = useMemo(() => catalog?.items ?? [], [catalog?.items]);
  const stats = catalog?.stats ?? bootstrap.stats;
  const accountTrees = catalog?.accountTrees ?? bootstrap.accountTrees;
  const modelSeries = catalog?.modelSeries ?? [];
  const heroFeatured = catalog?.hero ?? bootstrap.hero;

  // Top-level exact Cloudinary folder showcase cards (across both accounts)
  const featuredFolders = useMemo(
    () =>
      accountTrees
        .flatMap((acc) => acc.folders)
        .filter((node) => node.path !== "(root)" && node.totalCount > 0)
        .sort((a, b) => b.totalCount - a.totalCount)
        .slice(0, 10),
    [accountTrees],
  );

  const itemsById = useMemo(() => {
    const map = new Map<string, PortfolioItem>();
    for (const item of allItems) map.set(item.id, item);
    return map;
  }, [allItems]);

  // Filtering & Display State
  const [mediaMode, setMediaMode] = useState<"all" | PortfolioMediaKind>("all");
  const [selectedCloud, setSelectedCloud] = useState<CloudinaryAccountKey>("all");
  const [selectedFolder, setSelectedFolder] = useState<string>("all");
  const [selectedFormat, setSelectedFormat] = useState<string>("ALL");
  const [activeSeries, setActiveSeries] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [density, setDensity] = useState<"editorial" | "compact">("editorial");
  const [page, setPage] = useState(1);

  // Mobile Filter Drawer & Desktop Sidebar Collapse
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Single-active inline 3D WebGL preview on card grid
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);

  // Interactive Viewers & Drawers
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeModel3D, setActiveModel3D] = useState<PortfolioItem | null>(null);
  const [embedded3DActive, setEmbedded3DActive] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [copiedBannerLink, setCopiedBannerLink] = useState(false);

  // Client Shortlist (hydrated after mount inside useEffect per SSR rule)
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);
  const [sharedTokens, setSharedTokens] = useState<string[]>([]);
  const [sharedBannerDismissed, setSharedBannerDismissed] = useState(false);

  useEffect(() => {
    setShortlistIds(loadShortlistIds());
    setSharedTokens(parseShortlistParam(window.location.search));
  }, []);

  // Resolve shared shortlist link items once the full catalog finishes loading
  const sharedItems = useMemo(
    () =>
      catalog && sharedTokens.length > 0 ? resolveShortlistTokens(sharedTokens, catalog.items) : [],
    [catalog, sharedTokens],
  );

  const shortlistSet = useMemo(() => new Set(shortlistIds), [shortlistIds]);
  const shortlistItems = useMemo(
    () =>
      shortlistIds
        .map((id) => itemsById.get(id))
        .filter((item): item is PortfolioItem => Boolean(item)),
    [shortlistIds, itemsById],
  );

  const toggleShortlist = (id: string) => {
    setShortlistIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      saveShortlistIds(next);
      return next;
    });
  };

  const applySharedToShortlist = () => {
    if (sharedItems.length === 0) return;
    setShortlistIds((prev) => {
      const merged = Array.from(new Set([...sharedItems.map((i) => i.id), ...prev]));
      saveShortlistIds(merged);
      return merged;
    });
    setSharedBannerDismissed(true);
    setShortlistOpen(true);
  };

  const clearShortlist = () => {
    setShortlistIds([]);
    saveShortlistIds([]);
  };

  // Quote Request Dialog State
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteName, setQuoteName] = useState("");
  const [quoteContact, setQuoteContact] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteRef, setQuoteRef] = useState<string | null>(null);
  const [quoteWaUrl, setQuoteWaUrl] = useState<string | null>(null);

  const openQuoteWithItems = (selected: PortfolioItem[]) => {
    setQuoteError(null);
    setQuoteRef(null);
    setQuoteWaUrl(null);
    if (selected.length > 0) {
      const shareUrl = buildShortlistShareUrl(selected);
      setQuoteNotes(buildWhatsAppInquiryText(selected, isArabic, shareUrl));
    } else {
      setQuoteNotes("");
    }
    setQuoteOpen(true);
  };

  const submitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quoteSubmitting) return;
    const cleanName = quoteName.trim();
    const cleanContact = quoteContact.trim();
    if (cleanName.length < 2) {
      setQuoteError(isArabic ? "يرجى إدخال الاسم الكامل." : "Please enter your full name.");
      return;
    }
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContact);
    const validPhone = /^[+\d][\d\s()-]{6,}$/.test(cleanContact);
    if (!validEmail && !validPhone) {
      setQuoteError(
        isArabic
          ? "يرجى إدخال بريد إلكتروني أو رقم هاتف صحيح."
          : "Please enter a valid email or phone number.",
      );
      return;
    }
    setQuoteError(null);
    setQuoteSubmitting(true);
    try {
      const result = await submitQuoteInquiry({
        data: {
          source: "portfolio",
          service: isArabic ? "معرض الأعمال والنماذج ثلاثية الأبعاد" : "Portfolio & 3D Showcase",
          name: cleanName,
          contact: cleanContact,
          notes: quoteNotes.trim(),
          lang,
        },
      });
      if (!result.ok) {
        setQuoteError(result.message);
        return;
      }
      setQuoteRef(result.ref);
      setQuoteWaUrl(result.whatsappFollowUpUrl);
    } catch {
      setQuoteError(
        isArabic
          ? "تعذر إرسال الطلب حاليًا. يرجى المحاولة مجددًا أو التواصل عبر واتساب."
          : "Unable to submit your request right now. Please try again or reach us on WhatsApp.",
      );
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const gallerySectionRef = useRef<HTMLElement>(null);

  const scrollToGallery = () => {
    gallerySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const selectFolder = (cloud: CloudinaryAccountKey, folder: string) => {
    setSelectedCloud(cloud);
    setSelectedFolder(folder);
    setActivePreviewId(null);
    setPage(1);
    if (folder === "3d" || folder.endsWith("/3d") || folder.startsWith("3d/")) {
      setMediaMode("model3d");
    } else if (folder !== "all" && mediaMode === "model3d") {
      setMediaMode("all");
    }
  };

  const selectMediaMode = (mode: "all" | PortfolioMediaKind) => {
    setMediaMode(mode);
    setActivePreviewId(null);
    setPage(1);
    if (mode !== "model3d") {
      setActiveSeries("ALL");
    }
  };

  const resetFilters = () => {
    setQuery("");
    setMediaMode("all");
    setSelectedCloud("all");
    setSelectedFolder("all");
    setSelectedFormat("ALL");
    setActiveSeries("ALL");
    setActivePreviewId(null);
    setPage(1);
  };

  const activeFilterCount =
    (selectedCloud !== "all" ? 1 : 0) +
    (selectedFolder !== "all" ? 1 : 0) +
    (mediaMode !== "all" ? 1 : 0) +
    (selectedFormat !== "ALL" ? 1 : 0) +
    (activeSeries !== "ALL" ? 1 : 0) +
    (query.trim() ? 1 : 0);

  const filteredItems = useMemo(
    () =>
      filterPortfolioItems(allItems, {
        mediaMode,
        cloudName: selectedCloud,
        folder: selectedFolder,
        format: selectedFormat,
        modelSeries: activeSeries,
        query,
      }),
    [allItems, mediaMode, selectedCloud, selectedFolder, selectedFormat, activeSeries, query],
  );

  // Image-only subset of current filter for seamless Lightbox prev/next navigation
  const filteredImages = useMemo(
    () => filteredItems.filter((item) => item.kind === "image"),
    [filteredItems],
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const openItemPreview = (item: PortfolioItem) => {
    setActivePreviewId(null);
    if (item.kind === "model3d") {
      setActiveModel3D(item);
      return;
    }
    if (!catalog) {
      setLightboxIndex(null);
      return;
    }
    const idx = filteredImages.findIndex((img) => img.id === item.id);
    if (idx >= 0) {
      setLightboxIndex(idx);
    } else {
      resetFilters();
      const allImgIdx = allItems
        .filter((i) => i.kind === "image")
        .findIndex((i) => i.id === item.id);
      if (allImgIdx >= 0) {
        setLightboxIndex(allImgIdx);
      }
    }
  };

  const jumpPage = (nextPage: number) => {
    setActivePreviewId(null);
    setPage(nextPage);
    scrollToGallery();
  };

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    const arr: number[] = [];
    for (let p = start; p <= end; p += 1) arr.push(p);
    return arr;
  }, [safePage, totalPages]);

  const handleCopyCurrentShortlist = async () => {
    try {
      await navigator.clipboard.writeText(buildShortlistShareUrl(shortlistItems));
      setCopiedBannerLink(true);
      window.setTimeout(() => setCopiedBannerLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-[#F27D16]/25">
      <PublicHeader onOpenQuote={() => openQuoteWithItems(shortlistItems)} />

      {/* Section 1: Asymmetric Editorial Split Hero */}
      <section className="border-b border-border bg-[#0E1015] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            {/* Start Column: Typographic Hierarchy */}
            <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
              <p className="font-mono text-xs font-medium text-[#F27D16]">
                {isArabic
                  ? "العزب ارت · معرض الأعمال الكامل واستوديو 3D"
                  : "Alazab Art · Full Portfolio & 3D Studio"}
              </p>

              <h1
                className="font-display font-bold leading-[1.15] tracking-tight text-white text-balance"
                style={{ fontSize: "clamp(2.1rem, 3.9vw, 3.35rem)" }}
              >
                {isArabic
                  ? "أعمالنا المنفذة ومجسمات التصميم ثلاثية الأبعاد"
                  : "Executed Works & Interactive 3D Design Showcase"}
              </h1>

              <p className="max-w-xl text-sm leading-8 text-white/78 sm:text-base">
                {isArabic
                  ? `استعرض ${stats.total.toLocaleString()} عنصرًا مصنفًا حسب هيكل مجلدات Cloudinary الكامل عبر حسابي الشركة: التشطيبات الفاخرة، الخامات، الإضاءة، و${stats.glbCount} مجسمًا ثلاثي الأبعاد جاهزًا للمعاينة الحية بزاوية 360° ومشاركة قائمة اختياراتك.`
                  : `Browse all ${stats.total.toLocaleString()} assets organized by our exact Cloudinary folder structure across luxury finishing, architectural materials, lighting, and ${stats.glbCount} interactive 360° GLB 3D models—with shareable shortlists.`}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    selectMediaMode("all");
                    scrollToGallery();
                  }}
                  className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#F27D16] px-6 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap"
                >
                  <span>{isArabic ? "تصفح المعرض الكامل" : "Browse Full Gallery"}</span>
                  <DirArrow className="size-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    selectMediaMode("model3d");
                    scrollToGallery();
                  }}
                  className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16] whitespace-nowrap"
                >
                  <Box className="size-4 text-[#F27D16]" aria-hidden="true" />
                  <span>
                    {isArabic
                      ? `استوديو مجسمات 3D (${stats.models3d})`
                      : `3D Model Studio (${stats.models3d})`}
                  </span>
                </button>
              </div>
            </div>

            {/* End Column: Curated Real Architectural Showcase Mosaic */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6">
              {heroFeatured.primary && (
                <button
                  type="button"
                  onClick={() => openItemPreview(heroFeatured.primary!)}
                  className="group relative col-span-2 aspect-[16/10] overflow-hidden rounded-2xl border border-white/15 bg-[#171B24] text-start"
                >
                  <img
                    src={heroFeatured.primary.thumbUrl}
                    alt={isArabic ? heroFeatured.primary.titleAr : heroFeatured.primary.titleEn}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4">
                    <div>
                      <p className="font-mono text-[11px] font-medium text-[#F27D16]" dir="ltr">
                        {heroFeatured.primary.folder}
                      </p>
                      <p className="font-mono text-sm font-bold text-white" dir="ltr">
                        {heroFeatured.primary.code}
                      </p>
                    </div>
                    <span className="text-xs text-white/80 underline-offset-4 group-hover:underline">
                      {isArabic ? "معاينة كاملة" : "View Full"}
                    </span>
                  </div>
                </button>
              )}

              {heroFeatured.secondary.slice(0, 2).map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => openItemPreview(tile)}
                  className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/15 bg-[#171B24] text-start"
                >
                  <img
                    src={tile.thumbUrl}
                    alt={isArabic ? tile.titleAr : tile.titleEn}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                    <p className="truncate font-mono text-xs font-bold text-white" dir="ltr">
                      {tile.code}
                    </p>
                    <p className="truncate font-mono text-[11px] text-white/75" dir="ltr">
                      {tile.folder}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Full-Width Horizontal Editorial Metric Strip Below Split */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-t border-white/10 pt-8 sm:grid-cols-4">
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {stats.images.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-white/65">
                {isArabic ? "صورة ومشروع موثّق" : "Curated Project Photos"}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#F27D16] sm:text-3xl">
                {stats.glbCount}
              </div>
              <div className="mt-1 text-xs text-white/65">
                {isArabic ? "مجسم 3D تفاعلي 360°" : "Interactive 360° GLB Models"}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {stats.folders}
              </div>
              <div className="mt-1 text-xs text-white/65">
                {isArabic
                  ? `مجلدًا في ${stats.accounts} حسابات`
                  : `Folders across ${stats.accounts} Accounts`}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {formatBytes(stats.totalBytes)}
              </div>
              <div className="mt-1 text-xs text-white/65">
                {isArabic ? "إجمالي أرشيف الوسائط" : "Total Media Archive"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Top Cloudinary Folders Visual Strip */}
      <section className="border-b border-border bg-card/60 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {isArabic ? "المجلدات الرئيسية في Cloudinary" : "Explore Cloudinary Folders"}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                {isArabic
                  ? "هيكل مطابق تمامًا للمجلدات الفعلية عبر حسابي dn4ne1ep1 و dxtrf2azn."
                  : "Exact mirror of live folder hierarchies across dn4ne1ep1 and dxtrf2azn."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle size="sm" className="h-9 w-9 rounded-lg" />
              <button
                type="button"
                onClick={() => setLang(lang === "ar" ? "en" : "ar")}
                className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
              >
                {lang === "ar" ? "EN" : "عربي"}
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {featuredFolders.map((folder) => {
              const active = selectedCloud === folder.cloudName && selectedFolder === folder.path;
              const isModelOnly = folder.model3dCount > 0 && folder.imageCount === 0;
              const hint = FOLDER_HINTS[folder.path];

              return (
                <button
                  key={folder.key}
                  type="button"
                  onClick={() => {
                    selectFolder(folder.cloudName as CloudinaryAccountKey, folder.path);
                    scrollToGallery();
                  }}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border text-start transition-colors ${
                    active
                      ? "border-[#F27D16] ring-2 ring-[#F27D16]/25"
                      : "border-border bg-card hover:border-[#F27D16]/55"
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#151820]">
                    {isModelOnly || !folder.coverUrl ? (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#151820] via-[#1c2130] to-[#0f1117]">
                        <Box className="size-9 text-[#F27D16] transition-transform duration-300 group-hover:scale-110" />
                      </div>
                    ) : (
                      <img
                        src={folder.coverUrl}
                        alt={folder.path}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <span className="absolute bottom-2 end-2.5 font-mono text-xs font-bold tabular-nums text-white">
                      {folder.totalCount.toLocaleString()}
                    </span>
                    <span
                      className="absolute bottom-2 start-2.5 font-mono text-[10px] text-white/75"
                      dir="ltr"
                    >
                      {folder.cloudName}
                    </span>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="truncate font-mono text-xs font-bold text-foreground" dir="ltr">
                      {folder.path}
                    </p>
                    {hint && (
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {isArabic ? hint.ar : hint.en}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Interactive 3D Live Studio Spotlight */}
      {heroFeatured.spotlight3d && (
        <section className="border-b border-border bg-background py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-2xl border border-border bg-[#111318] text-white">
              {!embedded3DActive ? (
                <div className="flex flex-col items-start justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
                  <div className="max-w-2xl space-y-2.5">
                    <p className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#F27D16]">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      <span>
                        {isArabic
                          ? "استوديو المعاينة ثلاثية الأبعاد المباشر · WebGL"
                          : "Live Interactive 3D Studio · WebGL"}
                      </span>
                    </p>
                    <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                      {isArabic
                        ? `افحص ${stats.glbCount} مجسمًا ثلاثي الأبعاد مباشرة من البطاقة أو بملء الشاشة`
                        : `Inspect ${stats.glbCount} Interactive 3D Models Inline or in Full Studio`}
                    </h2>
                    <p className="text-sm leading-7 text-white/75">
                      {isArabic
                        ? "كل بطاقة مجسم تدعم المعاينة الحية التفاعلية أو فتح الاستوديو الكامل مع إضاءة نهارية ودافئة وداكنة وعرض الشبكة الهندسية."
                        : "Toggle live 360° preview right inside any GLB card, or open the full studio with daylight, warm, and dark presets plus wireframe inspection."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEmbedded3DActive(true)}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#F27D16] px-5 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap"
                    >
                      <Box className="size-4" />
                      <span>
                        {isArabic
                          ? `معاينة ${heroFeatured.spotlight3d.code}`
                          : `Launch ${heroFeatured.spotlight3d.code}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        selectMediaMode("model3d");
                        scrollToGallery();
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:border-[#F27D16] whitespace-nowrap"
                    >
                      <span>{isArabic ? "عرض كل المجسمات" : "View All 3D Models"}</span>
                      <DirArrow className="size-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3 sm:p-4">
                  <Model3DViewer
                    item={heroFeatured.spotlight3d}
                    isShortlisted={shortlistSet.has(heroFeatured.spotlight3d.id)}
                    onToggleShortlist={toggleShortlist}
                    onClose={() => setEmbedded3DActive(false)}
                    embedded
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Section 4: Main Explorer (Exact Folder Tree Sidebar + Clean Mobile Filter Drawer) */}
      <section ref={gallerySectionRef} className="flex-1 py-8">
        {/* Ultra-compact Single-Row Sticky Toolbar (respects 15% mobile sticky cap) */}
        <div className="sticky top-16 z-30 border-y border-border bg-background/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
            {/* Search Input */}
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={isArabic ? "ابحث بالكود أو اسم المجلد..." : "Search code or folder..."}
                className="h-10 w-full rounded-lg border border-border bg-card ps-9 pe-8 text-xs outline-none transition-colors focus:border-[#F27D16] focus:ring-2 focus:ring-[#F27D16]/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setPage(1);
                  }}
                  aria-label={isArabic ? "مسح البحث" : "Clear search"}
                  className="absolute end-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile Filter Sheet Trigger */}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16] lg:hidden whitespace-nowrap"
              >
                <SlidersHorizontal className="size-4 text-[#F27D16]" />
                <span>{isArabic ? "الفلاتر" : "Filters"}</span>
                {activeFilterCount > 0 && (
                  <span className="font-mono text-[11px] font-bold text-[#F27D16] tabular-nums">
                    ({activeFilterCount})
                  </span>
                )}
              </button>

              {/* Desktop Density Switch */}
              <div className="hidden sm:inline-flex items-center rounded-lg border border-border bg-card p-0.5">
                <button
                  type="button"
                  onClick={() => setDensity("editorial")}
                  aria-label={isArabic ? "عرض مريح" : "Editorial density"}
                  aria-pressed={density === "editorial"}
                  className={`grid size-8 place-items-center rounded-md transition-colors ${
                    density === "editorial"
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Grid2X2 className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDensity("compact")}
                  aria-label={isArabic ? "عرض مكثف" : "Compact density"}
                  aria-pressed={density === "compact"}
                  className={`grid size-8 place-items-center rounded-md transition-colors ${
                    density === "compact"
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Grid3X3 className="size-4" />
                </button>
              </div>

              {/* Shortlist Share Quick Action (desktop when items exist) */}
              {shortlistItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleCopyCurrentShortlist()}
                  className="hidden md:inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-[#F27D16] whitespace-nowrap"
                >
                  {copiedBannerLink ? (
                    <Check className="size-3.5 text-emerald-500" />
                  ) : (
                    <Link2 className="size-3.5 text-[#F27D16]" />
                  )}
                  <span>
                    {copiedBannerLink
                      ? isArabic
                        ? "تم نسخ الرابط"
                        : "Link Copied"
                      : isArabic
                        ? "مشاركة الرابط"
                        : "Share Link"}
                  </span>
                </button>
              )}

              {/* Shortlist Drawer Trigger */}
              <button
                type="button"
                onClick={() => setShortlistOpen(true)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  shortlistItems.length > 0
                    ? "border-[#F27D16] bg-[#F27D16] text-[#111318] hover:bg-[#ff8e2b]"
                    : "border-border bg-card text-foreground hover:border-[#F27D16]"
                }`}
              >
                <Heart className={`size-4 ${shortlistItems.length > 0 ? "fill-current" : ""}`} />
                <span className="hidden sm:inline">{isArabic ? "اختياراتي" : "Shortlist"}</span>
                <span className="font-mono tabular-nums">{shortlistItems.length}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          {/* Shared Shortlist Link Banner (only appears when URL contains ?shortlist=...) */}
          {sharedItems.length > 0 && !sharedBannerDismissed && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F27D16]/40 bg-[#F27D16]/10 px-4 py-3.5">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                <Link2 className="size-4 shrink-0 text-[#F27D16]" />
                <span className="font-medium text-foreground">
                  {isArabic
                    ? `تم فتح قائمة مشاركة تضم ${sharedItems.length} عناصر مختارة من المعرض.`
                    : `Shared shortlist loaded with ${sharedItems.length} selected items.`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={applySharedToShortlist}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F27D16] px-3.5 text-xs font-bold text-[#111318] hover:bg-[#ff8e2b] whitespace-nowrap"
                >
                  <Heart className="size-3.5" />
                  <span>{isArabic ? "حفظ في اختياراتي" : "Save to My Shortlist"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openQuoteWithItems(sharedItems)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-[#F27D16] whitespace-nowrap"
                >
                  <span>{isArabic ? "طلب عرض سعر لها" : "Request Quote"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSharedBannerDismissed(true)}
                  aria-label={isArabic ? "إغلاق" : "Dismiss"}
                  className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
          )}

          {/* Main 2-Column Layout: Desktop Folder Tree + Content Grid */}
          <div className="grid gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
            {/* Desktop Exact Cloudinary Folder Sidebar */}
            <aside className="hidden lg:block">
              <div className="sticky top-[132px] max-h-[calc(100vh-156px)] overflow-y-auto rounded-2xl border border-border bg-card/70 p-4">
                <FolderTreeNav
                  accountTrees={accountTrees}
                  selectedCloud={selectedCloud}
                  selectedFolder={selectedFolder}
                  mediaMode={mediaMode}
                  selectedFormat={selectedFormat}
                  formatCounts={stats.formatCounts}
                  totalCount={stats.total}
                  imageCount={stats.images}
                  model3dCount={stats.models3d}
                  modelSeries={modelSeries}
                  activeSeries={activeSeries}
                  onSelectFolder={selectFolder}
                  onSelectMediaMode={selectMediaMode}
                  onSelectFormat={(fmt) => {
                    setSelectedFormat(fmt);
                    setPage(1);
                  }}
                  onSelectSeries={(s) => {
                    setActiveSeries(s);
                    setPage(1);
                  }}
                  onReset={resetFilters}
                />
              </div>
            </aside>

            {/* Right Results Column */}
            <div className="min-w-0">
              {/* Clean Active Path Breadcrumb + Count Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-foreground"
                    dir="ltr"
                  >
                    <Folder className="size-3.5 text-[#F27D16]" />
                    <span>
                      {selectedCloud === "all" ? "all-accounts" : selectedCloud}
                      {selectedFolder !== "all" ? ` / ${selectedFolder}` : ""}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    {catalogLoading
                      ? stats.total.toLocaleString()
                      : filteredItems.length.toLocaleString()}
                  </span>
                  <span>{isArabic ? "عنصر" : "items"}</span>
                  {selectedFormat !== "ALL" && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono uppercase">{selectedFormat}</span>
                    </>
                  )}
                  {!catalogLoading && totalPages > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {isArabic
                          ? `صفحة ${safePage} من ${totalPages}`
                          : `Page ${safePage} of ${totalPages}`}
                      </span>
                    </>
                  )}
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="font-semibold text-[#F27D16] hover:underline whitespace-nowrap"
                  >
                    {isArabic ? "إعادة ضبط الفلاتر" : "Reset Filters"}
                  </button>
                )}
              </div>

              {/* Error State */}
              {catalogError && !catalogLoading && (
                <div className="mt-6 rounded-2xl border border-destructive/30 bg-card p-8 text-center">
                  <AlertCircle className="mx-auto size-9 text-destructive" />
                  <p className="mt-3 font-display text-sm font-bold text-foreground">
                    {catalogError}
                  </p>
                  <button
                    type="button"
                    onClick={fetchCatalog}
                    className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-xs font-bold text-[#111318]"
                  >
                    <RefreshCw className="size-4" />
                    <span>{isArabic ? "إعادة المحاولة" : "Retry"}</span>
                  </button>
                </div>
              )}

              {/* Loading Skeleton State */}
              {catalogLoading && <GallerySkeletonGrid density={density} />}

              {/* Live Filtered Asset Grid */}
              {!catalogLoading && !catalogError && paginatedItems.length > 0 && (
                <div
                  className={`mt-6 grid gap-4 ${
                    density === "editorial"
                      ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                      : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5"
                  }`}
                >
                  {paginatedItems.map((item, idx) => {
                    const isFeaturedBento =
                      density === "editorial" &&
                      item.kind === "image" &&
                      idx === 0 &&
                      safePage === 1 &&
                      !query;

                    if (item.kind === "model3d") {
                      return (
                        <Model3DCard
                          key={item.id}
                          item={item}
                          saved={shortlistSet.has(item.id)}
                          isArabic={isArabic}
                          previewActive={activePreviewId === item.id}
                          onTogglePreview={(id) =>
                            setActivePreviewId((prev) => (prev === id ? null : id))
                          }
                          onOpen={() => openItemPreview(item)}
                          onToggleSave={() => toggleShortlist(item.id)}
                        />
                      );
                    }

                    return (
                      <PortfolioImageCard
                        key={item.id}
                        item={item}
                        saved={shortlistSet.has(item.id)}
                        isArabic={isArabic}
                        featured={isFeaturedBento}
                        onOpen={() => openItemPreview(item)}
                        onToggleSave={() => toggleShortlist(item.id)}
                      />
                    );
                  })}
                </div>
              )}

              {/* Empty Search State */}
              {!catalogLoading && !catalogError && paginatedItems.length === 0 && (
                <div className="mt-8 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
                  <Search className="mx-auto size-10 text-muted-foreground/50" />
                  <p className="mt-4 font-display text-base font-bold text-foreground">
                    {isArabic ? "لا توجد عناصر مطابقة للبحث" : "No matching assets found"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    {isArabic
                      ? "جرّب البحث بكود آخر أو اختيار مجلد مختلف من القائمة."
                      : "Try another code or pick a different folder from the tree."}
                  </p>
                </div>
              )}

              {/* Clean Numbered Pagination */}
              {!catalogLoading && !catalogError && totalPages > 1 && (
                <nav
                  aria-label={isArabic ? "ترقيم صفحات المعرض" : "Gallery pagination"}
                  className="mt-10 flex flex-wrap items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => jumpPage(safePage - 1)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-[#F27D16] disabled:opacity-40"
                  >
                    {dir === "rtl" ? (
                      <ChevronRight className="size-4" />
                    ) : (
                      <ChevronLeft className="size-4" />
                    )}
                    <span>{isArabic ? "السابق" : "Prev"}</span>
                  </button>

                  {pageNumbers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => jumpPage(p)}
                      aria-current={p === safePage ? "page" : undefined}
                      className={`grid size-10 place-items-center rounded-lg border font-mono text-xs tabular-nums transition-colors ${
                        p === safePage
                          ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                          : "border-border bg-card text-foreground hover:border-[#F27D16]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => jumpPage(safePage + 1)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-[#F27D16] disabled:opacity-40"
                  >
                    <span>{isArabic ? "التالي" : "Next"}</span>
                    {dir === "rtl" ? (
                      <ChevronLeft className="size-4" />
                    ) : (
                      <ChevronRight className="size-4" />
                    )}
                  </button>
                </nav>
              )}
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />

      {/* Mobile Slide-Over Folder & Filter Sheet */}
      {mobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isArabic ? "فلاتر المجلدات والوسائط" : "Folder & Media Filters"}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 lg:hidden"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xs flex-col border-s border-border bg-card text-foreground shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <h2 className="font-display text-sm font-bold">
                {isArabic ? "المجلدات والفلاتر" : "Folders & Filters"}
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label={isArabic ? "إغلاق" : "Close"}
                className="grid size-10 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <FolderTreeNav
                accountTrees={accountTrees}
                selectedCloud={selectedCloud}
                selectedFolder={selectedFolder}
                mediaMode={mediaMode}
                selectedFormat={selectedFormat}
                formatCounts={stats.formatCounts}
                totalCount={stats.total}
                imageCount={stats.images}
                model3dCount={stats.models3d}
                modelSeries={modelSeries}
                activeSeries={activeSeries}
                onSelectFolder={selectFolder}
                onSelectMediaMode={selectMediaMode}
                onSelectFormat={(fmt) => {
                  setSelectedFormat(fmt);
                  setPage(1);
                }}
                onSelectSeries={(s) => {
                  setActiveSeries(s);
                  setPage(1);
                }}
                onReset={resetFilters}
                onAfterSelect={() => setMobileFiltersOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxIndex !== null && filteredImages[lightboxIndex] && (
        <PortfolioLightbox
          items={filteredImages}
          currentIndex={lightboxIndex}
          shortlistSet={shortlistSet}
          onNavigate={setLightboxIndex}
          onToggleShortlist={toggleShortlist}
          onRequestQuote={(item) => {
            setLightboxIndex(null);
            openQuoteWithItems([item]);
          }}
          onClose={() => setLightboxIndex(null)}
        />
      )}

      {/* Fullscreen 3D Model Studio Modal */}
      {activeModel3D && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isArabic ? activeModel3D.titleAr : activeModel3D.titleEn}
          className="fixed inset-0 z-50 bg-[#0B0D12]"
        >
          <Model3DViewer
            item={activeModel3D}
            isShortlisted={shortlistSet.has(activeModel3D.id)}
            onToggleShortlist={toggleShortlist}
            onClose={() => setActiveModel3D(null)}
          />
        </div>
      )}

      {/* Shortlist Drawer */}
      <ShortlistDrawer
        open={shortlistOpen}
        items={shortlistItems}
        onClose={() => setShortlistOpen(false)}
        onRemove={toggleShortlist}
        onClearAll={clearShortlist}
        onSelectItem={openItemPreview}
        onRequestQuote={() => openQuoteWithItems(shortlistItems)}
      />

      {/* Quote Request Dialog */}
      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              {isArabic ? "طلب عرض سعر من معرض الأعمال" : "Portfolio Quote Request"}
            </DialogTitle>
            <DialogDescription>
              {isArabic
                ? "أرسل تفاصيلك وسيتواصل معك فريق المبيعات الهندسية بعرض سعر مفصل ورابط اختياراتك."
                : "Share your contact details and our engineering team will follow up with a tailored quote and your shortlist."}
            </DialogDescription>
          </DialogHeader>

          {quoteRef ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
              <div>
                <p className="font-display text-base font-bold text-foreground">
                  {isArabic ? "تم استلام طلبك بنجاح" : "Request received"}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground" dir="ltr">
                  {quoteRef}
                </p>
              </div>
              {quoteWaUrl && (
                <a
                  href={quoteWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F27D16] px-4 text-sm font-bold text-[#111318] hover:bg-[#ff8e2b]"
                >
                  <MessageCircle className="size-4" />
                  <span>{isArabic ? "متابعة سريعة عبر واتساب" : "Follow up on WhatsApp"}</span>
                </a>
              )}
              <Button variant="outline" className="w-full" onClick={() => setQuoteOpen(false)}>
                {isArabic ? "العودة للمعرض" : "Back to Portfolio"}
              </Button>
            </div>
          ) : (
            <form onSubmit={(e) => void submitQuote(e)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="quote-name">{isArabic ? "الاسم الكامل" : "Full Name"}</Label>
                <Input
                  id="quote-name"
                  value={quoteName}
                  onChange={(e) => setQuoteName(e.target.value)}
                  placeholder={isArabic ? "مثال: أحمد محمد" : "e.g. Ahmed Mohamed"}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quote-contact">
                  {isArabic ? "رقم الهاتف أو البريد الإلكتروني" : "Phone or Email"}
                </Label>
                <Input
                  id="quote-contact"
                  value={quoteContact}
                  onChange={(e) => setQuoteContact(e.target.value)}
                  placeholder={isArabic ? "0100XXXXXXX أو name@example.com" : "+20 100... or email"}
                  dir="ltr"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quote-notes">
                  {isArabic
                    ? "تفاصيل الطلب والأكواد المختارة"
                    : "Inquiry Notes & Shortlisted Items"}
                </Label>
                <Textarea
                  id="quote-notes"
                  rows={5}
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder={
                    isArabic
                      ? "اكتب ملاحظاتك حول المشروع أو المساحة المطلوبة..."
                      : "Describe your project scope or shortlisted items..."
                  }
                />
              </div>

              {quoteError && (
                <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {quoteError}
                </p>
              )}

              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setQuoteOpen(false)}>
                  {isArabic ? "إلغاء" : "Cancel"}
                </Button>
                <Button
                  type="submit"
                  disabled={quoteSubmitting}
                  className="bg-[#F27D16] font-bold text-[#111318] hover:bg-[#ff8e2b]"
                >
                  {quoteSubmitting
                    ? isArabic
                      ? "جارٍ الإرسال..."
                      : "Sending..."
                    : isArabic
                      ? "إرسال الطلب"
                      : "Submit Request"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
