import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { PublicHeader, AlazabTriangleMark } from "@/components/layout/PublicHeader";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Model3DViewer } from "@/components/portfolio/Model3DViewer";
import { PortfolioLightbox } from "@/components/portfolio/PortfolioLightbox";
import { ShortlistDrawer } from "@/components/portfolio/ShortlistDrawer";
import {
  buildWhatsAppInquiryText,
  buildWhatsAppUrl,
  filterPortfolioItems,
  getFeaturedHeroItems,
  getModelSeriesSummary,
  getPortfolioCollections,
  getPortfolioItems,
  getPortfolioStats,
  loadShortlistIds,
  saveShortlistIds,
  type PortfolioCollectionId,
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
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#151820] p-4 text-center text-white/70">
            <ImageIcon className="size-7 text-[#F27D16]/75" />
            <span className="mt-2 font-mono text-xs font-semibold">{item.code}</span>
          </div>
        )}

        {/* Measured bottom gradient caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3.5 pb-3 pt-10 text-white opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-bold tracking-tight" dir="ltr">
              {item.code}
            </p>
            <p className="truncate text-[11px] text-white/75">
              {isArabic ? item.collectionLabelAr : item.collectionLabelEn}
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

function PortfolioModel3DCard({
  item,
  saved,
  isArabic,
  onOpen,
  onToggleSave,
}: {
  item: PortfolioItem;
  saved: boolean;
  isArabic: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
}) {
  return (
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-[#111318] text-white transition-all hover:-translate-y-0.5 hover:border-[#F27D16]/70">
      <button
        type="button"
        onClick={onOpen}
        className="relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden bg-[#141720] p-5 text-center"
      >
        {/* Architectural CAD Wireframe Grid Backdrop */}
        <svg
          viewBox="0 0 240 180"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25 transition-opacity group-hover:opacity-40"
          aria-hidden="true"
        >
          <defs>
            <pattern id={`grid-${item.index}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.22"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect width="240" height="180" fill={`url(#grid-${item.index})`} />
        </svg>

        {/* Isometric 3D Wireframe Cube Emblem */}
        <div className="relative z-10 grid size-16 place-items-center rounded-2xl border border-[#F27D16]/40 bg-[#1B1F2A] text-[#F27D16] transition-transform duration-300 group-hover:scale-105">
          <Box className="size-8 stroke-[1.6]" />
        </div>

        <span className="relative z-10 mt-3 font-mono text-[11px] uppercase tracking-widest text-[#F27D16]">
          {item.isGlb ? (isArabic ? "عرض 360° تفاعلي" : "Interactive 360°") : "CAD · 3DS"}
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#0D0F14] px-4 py-3">
        <button type="button" onClick={onOpen} className="min-w-0 text-start">
          <p
            className="truncate font-mono text-sm font-bold text-white group-hover:text-[#F27D16]"
            dir="ltr"
          >
            {item.code}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-white/60">
            {item.modelSeries ? `${isArabic ? "سلسلة" : "Series"} ${item.modelSeries}` : "3D"}
            {" · "}
            <span className="font-mono uppercase">{item.ext}</span>
          </p>
        </button>

        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white transition-colors group-hover:border-[#F27D16] group-hover:bg-[#F27D16] group-hover:text-[#111318] whitespace-nowrap shrink-0"
        >
          <span>{isArabic ? "فحص 3D" : "Inspect"}</span>
        </button>
      </div>

      {/* Quick Save Heart */}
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
        className={`absolute end-2.5 top-2.5 z-10 grid size-9 place-items-center rounded-full border transition-colors ${
          saved
            ? "border-[#F27D16] bg-[#F27D16] text-[#111318]"
            : "border-white/15 bg-[#111318]/80 text-white/85 hover:border-[#F27D16] hover:text-white"
        }`}
      >
        <Heart className={`size-4 ${saved ? "fill-current" : ""}`} />
      </button>
    </article>
  );
}

export default function PortfolioPage() {
  const { lang, setLang, dir } = useLang();
  const isArabic = lang === "ar";
  const DirArrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  const allItems = useMemo(() => getPortfolioItems(), []);
  const collections = useMemo(() => getPortfolioCollections(), []);
  const stats = useMemo(() => getPortfolioStats(), []);
  const modelSeries = useMemo(() => getModelSeriesSummary(), []);
  const heroFeatured = useMemo(() => getFeaturedHeroItems(), []);

  const itemsById = useMemo(() => {
    const map = new Map<string, PortfolioItem>();
    for (const item of allItems) map.set(item.id, item);
    return map;
  }, [allItems]);

  // Filtering & Display State
  const [mediaMode, setMediaMode] = useState<"all" | PortfolioMediaKind>("all");
  const [activeCollection, setActiveCollection] = useState<"all" | PortfolioCollectionId>("all");
  const [activeSeries, setActiveSeries] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [density, setDensity] = useState<"editorial" | "compact">("editorial");
  const [page, setPage] = useState(1);

  // Interactive Viewers & Drawers
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeModel3D, setActiveModel3D] = useState<PortfolioItem | null>(null);
  const [embedded3DActive, setEmbedded3DActive] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);

  // Client Shortlist (hydrated after mount inside useEffect per SSR rule)
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);
  useEffect(() => {
    setShortlistIds(loadShortlistIds());
  }, []);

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
      setQuoteNotes(buildWhatsAppInquiryText(selected, isArabic));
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

  const selectCollection = (colId: "all" | PortfolioCollectionId) => {
    setActiveCollection(colId);
    setPage(1);
    if (colId === "models3d") {
      setMediaMode("model3d");
    } else if (colId !== "all" && mediaMode === "model3d") {
      setMediaMode("image");
    }
  };

  const selectMediaMode = (mode: "all" | PortfolioMediaKind) => {
    setMediaMode(mode);
    setPage(1);
    if (mode === "model3d") {
      setActiveCollection("models3d");
    } else if (mode === "image" && activeCollection === "models3d") {
      setActiveCollection("all");
    } else if (mode === "all") {
      setActiveCollection("all");
    }
  };

  const filteredItems = useMemo(
    () =>
      filterPortfolioItems(allItems, {
        mediaMode,
        collection: activeCollection,
        modelSeries: activeSeries,
        query,
      }),
    [allItems, mediaMode, activeCollection, activeSeries, query],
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
    if (item.kind === "model3d") {
      setActiveModel3D(item);
      return;
    }
    const idx = filteredImages.findIndex((img) => img.id === item.id);
    if (idx >= 0) {
      setLightboxIndex(idx);
    } else {
      // Item opened from Hero or Shortlist outside current filter: reset filter cleanly to show it
      setMediaMode("all");
      setActiveCollection("all");
      setQuery("");
      const allImgIdx = allItems
        .filter((i) => i.kind === "image")
        .findIndex((i) => i.id === item.id);
      if (allImgIdx >= 0) {
        setLightboxIndex(allImgIdx);
      }
    }
  };

  const jumpPage = (nextPage: number) => {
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

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-[#F27D16]/25">
      <PublicHeader onOpenQuote={() => openQuoteWithItems(shortlistItems)} />

      {/* Section 1: Asymmetric Editorial Split Hero */}
      <section className="border-b border-border bg-[#0E1015] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Start Column: Typographic Hierarchy */}
            <div className="space-y-6 lg:col-span-6">
              <p className="font-mono text-xs font-semibold tracking-wider text-[#F27D16]">
                {isArabic
                  ? "معرض الأعمال والكتالوج التفاعلي · ALAZAB ART"
                  : "CLIENT SHOWCASE & 3D ARCHIVE · ALAZAB ART"}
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
                  ? "استعرض مشاريعنا المنفذة، تجهيزات الفروع التجارية ومراكز السبا، الخامات والإضاءة، وافحص أكثر من 156 مجسمًا ثلاثي الأبعاد بزاوية 360° مباشرة من متصفحك واجمع اختياراتك لطلب عرض سعر فوري."
                  : "Explore completed architectural fit-outs, commercial retail branches, luxury spa interiors, materials, and inspect 156 interactive 360° 3D models directly in your browser—then shortlist your favorites for a tailored quote."}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    selectMediaMode("all");
                    scrollToGallery();
                  }}
                  className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#F27D16] px-6 text-sm font-bold text-[#111318] transition-all hover:bg-[#ff8e2b] active:scale-[0.98] whitespace-nowrap"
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
                      <p className="text-[11px] font-medium text-[#F27D16]">
                        {isArabic
                          ? heroFeatured.primary.collectionLabelAr
                          : heroFeatured.primary.collectionLabelEn}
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
                    <p className="truncate text-[11px] text-white/70">
                      {isArabic ? tile.collectionLabelAr : tile.collectionLabelEn}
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
                {stats.collections}
              </div>
              <div className="mt-1 text-xs text-white/65">
                {isArabic ? "مجموعات وتخصصات تنفيذية" : "Specialized Collections"}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {shortlistItems.length}
              </div>
              <div className="mt-1 text-xs text-white/65">
                {isArabic ? "في قائمة اختياراتك الحالية" : "Saved in Your Shortlist"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Curated Collections Visual Strip */}
      <section className="border-b border-border bg-card/60 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {isArabic ? "تصفح حسب المجموعة والتخصص" : "Browse by Curated Collection"}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                {isArabic
                  ? "اختر أي مجموعة للانتقال مباشرة إلى صورها ونماذجها المصنّفة بعناية."
                  : "Select any collection to jump directly into its curated photographs or 3D models."}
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
            {collections.map((col) => {
              const active = activeCollection === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    selectCollection(col.id);
                    scrollToGallery();
                  }}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border text-start transition-all ${
                    active
                      ? "border-[#F27D16] ring-2 ring-[#F27D16]/25"
                      : "border-border bg-card hover:border-[#F27D16]/55"
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#151820]">
                    {col.kind === "model3d" ? (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#151820] via-[#1c2130] to-[#0f1117]">
                        <Box className="size-9 text-[#F27D16] transition-transform duration-300 group-hover:scale-110" />
                      </div>
                    ) : (
                      <img
                        src={col.coverUrl}
                        alt={isArabic ? col.labelAr : col.labelEn}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <span className="absolute bottom-2 end-2.5 font-mono text-xs font-bold tabular-nums text-white">
                      {col.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="truncate font-display text-xs font-bold text-foreground sm:text-sm">
                      {isArabic ? col.labelAr : col.labelEn}
                    </p>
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
                    <p className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#F27D16]">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      <span>
                        {isArabic
                          ? "استوديو المعاينة ثلاثية الأبعاد المباشر · WebGL"
                          : "LIVE INTERACTIVE 3D STUDIO · WEBGL"}
                      </span>
                    </p>
                    <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                      {isArabic
                        ? "جرّب فحص المجسمات ثلاثية الأبعاد بزاوية 360° وتغيير الإضاءة والزوايا"
                        : "Inspect 3D Furniture & Architectural Models in Real-Time 360°"}
                    </h2>
                    <p className="text-sm leading-7 text-white/75">
                      {isArabic
                        ? `يضم المعرض ${stats.glbCount} نموذجًا هندسيًا بصيغة GLB جاهزًا للمعاينة الحية مع تبديل إضاءة الاستوديو وعرض الشبكة الهندسية.`
                        : `Explore ${stats.glbCount} interactive GLB models with studio lighting presets, orthographic angles, and wireframe geometry inspection.`}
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
                          ? `تشغيل معاينة ${heroFeatured.spotlight3d.code}`
                          : `Launch Live ${heroFeatured.spotlight3d.code}`}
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

      {/* Section 4: Main Filterable Gallery Explorer */}
      <section ref={gallerySectionRef} className="flex-1 py-10">
        {/* Compact Sticky Filter Bar (respecting < 15% mobile height) */}
        <div className="sticky top-16 z-30 border-y border-border bg-background/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            {/* Media Mode Segmented Control */}
            <div
              role="tablist"
              aria-label={isArabic ? "نوع المعروضات" : "Media type"}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/60 p-1"
            >
              {(
                [
                  { id: "all", ar: "الكل", en: "All", count: stats.total },
                  { id: "image", ar: "الصور", en: "Photos", count: stats.images },
                  { id: "model3d", ar: "مجسمات 3D", en: "3D Models", count: stats.models3d },
                ] as const
              ).map((tab) => {
                const active = mediaMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectMediaMode(tab.id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "bg-card font-bold text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span>{isArabic ? tab.ar : tab.en}</span>
                    <span className="font-mono text-[11px] tabular-nums opacity-70">
                      {tab.count.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input + Density + Shortlist Trigger */}
            <div className="flex flex-1 items-center justify-end gap-2 sm:flex-initial">
              <div className="relative flex-1 sm:w-64">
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
                  placeholder={
                    isArabic
                      ? "ابحث بالكود أو المجموعة (مثال: PRJ, AM01)..."
                      : "Search code or collection (PRJ, AM01)..."
                  }
                  className="h-9 w-full rounded-lg border border-border bg-card ps-9 pe-8 text-xs outline-none transition-colors focus:border-[#F27D16] focus:ring-2 focus:ring-[#F27D16]/20"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setPage(1);
                    }}
                    aria-label={isArabic ? "مسح البحث" : "Clear"}
                    className="absolute end-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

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

              <button
                type="button"
                onClick={() => setShortlistOpen(true)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  shortlistItems.length > 0
                    ? "border-[#F27D16] bg-[#F27D16] text-[#111318] hover:bg-[#ff8e2b]"
                    : "border-border bg-card text-foreground hover:border-[#F27D16]"
                }`}
              >
                <Heart className={`size-3.5 ${shortlistItems.length > 0 ? "fill-current" : ""}`} />
                <span className="hidden md:inline">{isArabic ? "اختياراتي" : "Shortlist"}</span>
                <span className="font-mono tabular-nums">{shortlistItems.length}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          {/* Active Collection Horizontal Navigation Tabs */}
          <div className="flex items-center gap-5 overflow-x-auto border-b border-border pb-3 text-xs">
            <button
              type="button"
              onClick={() => selectCollection("all")}
              className={`shrink-0 pb-1 font-medium transition-colors whitespace-nowrap ${
                activeCollection === "all"
                  ? "border-b-2 border-[#F27D16] font-bold text-[#F27D16]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {isArabic ? "جميع المجموعات" : "All Collections"}
            </button>
            {collections.map((col) => {
              const active = activeCollection === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => selectCollection(col.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 pb-1 font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "border-b-2 border-[#F27D16] font-bold text-[#F27D16]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>{isArabic ? col.labelAr : col.labelEn}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-65">{col.count}</span>
                </button>
              );
            })}
          </div>

          {/* 3D Series Sub-Filter (shown when browsing 3D models) */}
          {mediaMode === "model3d" && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-border/70 pb-4 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground me-1">
                <Layers className="size-3.5 text-[#F27D16]" />
                <span>{isArabic ? "السلسلة الهندسية:" : "3D Series:"}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveSeries("ALL");
                  setPage(1);
                }}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  activeSeries === "ALL"
                    ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {isArabic ? "الكل" : "ALL"} ({stats.models3d})
              </button>
              {modelSeries.map((s) => (
                <button
                  key={s.series}
                  type="button"
                  onClick={() => {
                    setActiveSeries(s.series);
                    setPage(1);
                  }}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    activeSeries === s.series
                      ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s.series} · {s.count}
                </button>
              ))}
            </div>
          )}

          {/* Results Status Summary */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {filteredItems.length.toLocaleString()}
              </span>
              <span>{isArabic ? "عنصر مطابق" : "matching items"}</span>
              {totalPages > 1 && (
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

            {(query ||
              activeCollection !== "all" ||
              mediaMode !== "all" ||
              activeSeries !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setMediaMode("all");
                  setActiveCollection("all");
                  setActiveSeries("ALL");
                  setPage(1);
                }}
                className="font-semibold text-[#F27D16] hover:underline"
              >
                {isArabic ? "إعادة ضبط الفلاتر" : "Reset Filters"}
              </button>
            )}
          </div>

          {/* Gallery Grid */}
          {paginatedItems.length > 0 ? (
            <div
              className={`mt-6 grid gap-4 ${
                density === "editorial"
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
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
                    <PortfolioModel3DCard
                      key={item.id}
                      item={item}
                      saved={shortlistSet.has(item.id)}
                      isArabic={isArabic}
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
          ) : (
            <div className="mt-8 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
              <Search className="mx-auto size-10 text-muted-foreground/50" />
              <p className="mt-4 font-display text-base font-bold text-foreground">
                {isArabic ? "لا توجد عناصر مطابقة للبحث" : "No matching assets found"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                {isArabic
                  ? "جرّب البحث بكود آخر أو تصفح إحدى المجموعات الجاهزة."
                  : "Try another code or browse one of our curated collections."}
              </p>
            </div>
          )}

          {/* Clean Numbered Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label={isArabic ? "ترقيم صفحات المعرض" : "Gallery pagination"}
              className="mt-10 flex flex-wrap items-center justify-center gap-2"
            >
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => jumpPage(safePage - 1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16] disabled:pointer-events-none disabled:opacity-40"
              >
                {dir === "rtl" ? (
                  <ChevronRight className="size-4" />
                ) : (
                  <ChevronLeft className="size-4" />
                )}
                <span>{isArabic ? "السابق" : "Previous"}</span>
              </button>

              {pageNumbers[0] && pageNumbers[0] > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => jumpPage(1)}
                    className="grid size-10 place-items-center rounded-lg border border-border bg-card font-mono text-xs font-semibold hover:border-[#F27D16]"
                  >
                    1
                  </button>
                  {pageNumbers[0] > 2 && <span className="px-1 text-muted-foreground">…</span>}
                </>
              )}

              {pageNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => jumpPage(num)}
                  aria-current={num === safePage ? "page" : undefined}
                  className={`grid size-10 place-items-center rounded-lg border font-mono text-xs font-bold tabular-nums transition-colors ${
                    num === safePage
                      ? "border-[#F27D16] bg-[#F27D16] text-[#111318]"
                      : "border-border bg-card text-foreground hover:border-[#F27D16]"
                  }`}
                >
                  {num}
                </button>
              ))}

              {pageNumbers[pageNumbers.length - 1] &&
                pageNumbers[pageNumbers.length - 1]! < totalPages && (
                  <>
                    {pageNumbers[pageNumbers.length - 1]! < totalPages - 1 && (
                      <span className="px-1 text-muted-foreground">…</span>
                    )}
                    <button
                      type="button"
                      onClick={() => jumpPage(totalPages)}
                      className="grid size-10 place-items-center rounded-lg border border-border bg-card font-mono text-xs font-semibold hover:border-[#F27D16]"
                    >
                      {totalPages}
                    </button>
                  </>
                )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => jumpPage(safePage + 1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16] disabled:pointer-events-none disabled:opacity-40"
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
      </section>

      {/* Bottom Client Consultation CTA */}
      <section className="border-t border-border bg-card py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              {isArabic
                ? "هل أعجبك تصميم أو نموذج معين لمشروعك القادم؟"
                : "Found a reference or 3D model for your upcoming project?"}
            </h2>
            <p className="mt-1.5 text-sm leading-7 text-muted-foreground">
              {isArabic
                ? "شارك قائمة اختياراتك مباشرة مع الفريق الهندسي لشركة العزب للحصول على دراسة فنية وعرض سعر مخصص."
                : "Share your shortlist directly with Alazab Contracting's engineering team for a tailored technical proposal and quote."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={buildWhatsAppUrl(shortlistItems, isArabic)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#F27D16] px-5 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap"
            >
              <MessageCircle className="size-4" />
              <span>{isArabic ? "تواصل عبر واتساب الآن" : "Chat on WhatsApp"}</span>
            </a>
            <button
              type="button"
              onClick={() => openQuoteWithItems(shortlistItems)}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-background px-5 text-sm font-semibold text-foreground transition-colors hover:border-[#F27D16] hover:text-[#F27D16] whitespace-nowrap"
            >
              <span>{isArabic ? "اطلب عرض سعر رسمي" : "Request Official Quote"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Corporate Footer */}
      <footer className="border-t border-white/10 bg-[#111318] text-white/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <AlazabTriangleMark className="size-7 shrink-0" />
            <span className="font-semibold text-white">
              © 2026 {isArabic ? "شركة العزب للمقاولات" : "Alazab Contracting"}
            </span>
            <span aria-hidden="true" className="text-white/30">
              |
            </span>
            <span>
              {isArabic ? "معرض الأعمال والنماذج ثلاثية الأبعاد" : "Portfolio & 3D Archive"}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-[#F27D16] transition-colors">
              {isArabic ? "الرئيسية" : "Home"}
            </Link>
            <Link to="/verify" className="hover:text-[#F27D16] transition-colors">
              {isArabic ? "التحقق من مستند" : "Verify"}
            </Link>
            <Link to="/auth" search={{}} className="hover:text-[#F27D16] transition-colors">
              {isArabic ? "دخول مساحة العمل" : "Workspace"}
            </Link>
          </div>
        </div>
      </footer>

      {/* Full-Screen Editorial Image Lightbox */}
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

      {/* Full-Screen Interactive 3D Studio Modal */}
      {activeModel3D && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isArabic ? activeModel3D.titleAr : activeModel3D.titleEn}
          className="fixed inset-0 z-50 flex flex-col bg-[#0B0C10]"
        >
          <Model3DViewer
            item={activeModel3D}
            isShortlisted={shortlistSet.has(activeModel3D.id)}
            onToggleShortlist={toggleShortlist}
            onClose={() => setActiveModel3D(null)}
          />
        </div>
      )}

      {/* Client Shortlist / Moodboard Drawer */}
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
            <DialogTitle className="font-display text-lg">
              {isArabic ? "طلب عرض سعر من معرض الأعمال" : "Portfolio Quote Request"}
            </DialogTitle>
            <DialogDescription>
              {isArabic
                ? "أدخل بيانات التواصل وسيتواصل معك فريق المبيعات والهندسة بتفاصيل التنفيذ والتسعير."
                : "Share your contact info and our engineering team will send a tailored estimate."}
            </DialogDescription>
          </DialogHeader>

          {quoteRef ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
              <div>
                <p className="font-display text-base font-bold">
                  {isArabic ? "تم استلام طلبك بنجاح" : "Quote Request Received"}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground" dir="ltr">
                  REF: {quoteRef}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {quoteWaUrl && (
                  <a
                    href={quoteWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 w-full items-center justify-center rounded-md bg-[#25D366] px-4 text-sm font-semibold text-[#0B1F13] transition-colors hover:bg-[#22c55e]"
                  >
                    {isArabic ? "متابعة فورية عبر واتساب" : "Follow up on WhatsApp"}
                  </a>
                )}
                <Button variant="outline" onClick={() => setQuoteOpen(false)} className="w-full">
                  {isArabic ? "العودة للمعرض" : "Back to Portfolio"}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submitQuote} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-quote-name">{isArabic ? "الاسم الكامل" : "Full Name"}</Label>
                <Input
                  id="p-quote-name"
                  value={quoteName}
                  onChange={(e) => setQuoteName(e.target.value)}
                  placeholder={isArabic ? "م. أحمد العزب" : "Eng. Ahmed Alazab"}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-quote-contact">
                  {isArabic ? "رقم الهاتف أو البريد الإلكتروني" : "Phone or Email"}
                </Label>
                <Input
                  id="p-quote-contact"
                  value={quoteContact}
                  onChange={(e) => setQuoteContact(e.target.value)}
                  placeholder="+20 100 400 6620"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-quote-notes">
                  {isArabic ? "الأكواد المختارة وتفاصيل المشروع" : "Selected Codes & Project Notes"}
                </Label>
                <Textarea
                  id="p-quote-notes"
                  rows={5}
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder={
                    isArabic
                      ? "اذكر المساحة التقريبية والموقع والأكواد المطلوبة..."
                      : "Share approximate area, location, and preferred design codes..."
                  }
                />
              </div>

              {quoteError && <p className="text-xs font-medium text-destructive">{quoteError}</p>}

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
