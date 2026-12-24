import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  Award,
  Bot,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  HardDrive,
  HardHat,
  LayoutGrid,
  List,
  PenTool,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import portalHeroImg from "@/assets/images/alazab_portal_hero_1796055165955.jpg";
import authAtelierImg from "@/assets/images/alazab_auth_atelier_1796055165243.jpg";
import renovationBeforeImg from "@/assets/images/arch_renovation_before_1798051839257.jpg";
import renovationAfterImg from "@/assets/images/arch_renovation_after_1798051841268.jpg";
import { BeforeAfterSlider } from "@/components/estimate/BeforeAfterSlider";
import { BRAND_ASSETS, DivisionLogo } from "@/components/brand/AlazabBrand";
import { loadCatalog } from "@/lib/catalog";
import { STARTER_CATALOG, type ServiceItem } from "@/data/catalog";
import { useLang } from "@/lib/i18n";
import ServiceIcon from "@/components/ServiceIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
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
import { COMPANY } from "@/lib/azdocs/company";
import { submitQuoteInquiry } from "@/lib/inquiries/quote.functions";
import {
  GENERAL_WORK_SCOPES,
  ServicesScopeSection,
} from "@/components/landing/ServicesScopeSection";

const TABS = ["all", "public", "private", "frappe"] as const;
type Tab = (typeof TABS)[number];

function extractHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function buildDirectHref(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

export default function Index() {
  const { t, lang, setLang, dir } = useLang();
  const isArabic = lang === "ar";
  const DirArrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  // Service directory loaded after mount so SSR and first browser render match.
  const [catalog, setCatalog] = useState<ServiceItem[]>(STARTER_CATALOG);
  useEffect(() => {
    void loadCatalog().then(setCatalog);
  }, []);

  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Interactive Quote Request Modal state
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteService, setQuoteService] = useState("مقاولات عامة متكاملة (تسليم مفتاح)");
  const [quoteName, setQuoteName] = useState("");
  const [quoteContact, setQuoteContact] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteRef, setQuoteRef] = useState<string | null>(null);
  const [quoteWaUrl, setQuoteWaUrl] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const webLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const counts = useMemo(
    () => ({
      all: catalog.length,
      public: catalog.filter((s) => s.category === "public").length,
      private: catalog.filter((s) => s.category === "private").length,
      frappe: catalog.filter((s) => s.category === "frappe").length,
    }),
    [catalog],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((s) => {
      if (tab !== "all" && s.category !== tab) return false;
      if (!q) return true;
      return [s.name, s.nameEn, s.description, s.descriptionEn, s.url]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [catalog, query, tab]);

  const directHref = useMemo(() => buildDirectHref(query), [query]);
  const externalActionHref = directHref
    ? directHref
    : `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`;

  const tabLabel: Record<Tab, string> = {
    all: t.tabs.all,
    public: t.tabs.public,
    private: t.tabs.private,
    frappe: t.tabs.frappe,
  };

  const categoryText = (cat: ServiceItem["category"]) => {
    if (cat === "private") return t.badges.private;
    if (cat === "frappe") return t.badges.frappe;
    return t.tabs.public;
  };

  const openQuoteWithService = (serviceTitle?: string) => {
    if (serviceTitle) setQuoteService(serviceTitle);
    setQuoteError(null);
    setQuoteRef(null);
    setQuoteWaUrl(null);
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
          : "Please enter a valid email address or phone number.",
      );
      return;
    }
    setQuoteError(null);
    setQuoteSubmitting(true);
    try {
      const result = await submitQuoteInquiry({
        data: {
          source: "homepage",
          service: quoteService,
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
          ? "تعذر إرسال الطلب حاليًا. يرجى المحاولة مجددًا أو التواصل معنا عبر واتساب."
          : "Unable to submit your request right now. Please try again or reach us on WhatsApp.",
      );
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const quoteServiceOptions = [
    {
      id: "turnkey",
      title: isArabic ? "مقاولات عامة متكاملة (تسليم مفتاح)" : "Full Turnkey Contracting",
    },
    ...GENERAL_WORK_SCOPES.map((item) => ({
      id: item.id,
      title: isArabic ? item.titleAr : item.titleEn,
    })),
  ];

  const featuredProjects = [
    {
      id: "p1",
      image: portalHeroImg,
      sector: isArabic ? "تجاري وإداري · 18,500 م²" : "Commercial HQ · 18,500 m²",
      title: isArabic ? "مجمع العزب الإداري والتجاري" : "Alazab Business & Design Pavilion",
      outcome: isArabic
        ? "تسليم كامل خلال 14 شهرًا بنسبة التزام 100% بالجدول الزمني"
        : "Delivered in 14 months with 100% schedule adherence",
    },
    {
      id: "p2",
      image: authAtelierImg,
      sector: isArabic ? "تشطيبات هندسية فاخرة · 6,200 م²" : "Architectural Fit-Out · 6,200 m²",
      title: isArabic ? "أجنحة الاستوديو والمقر التنفيذي" : "Executive Architectural Suites",
      outcome: isArabic
        ? "تنفيذ دقيق للرخام والإنارة المعمارية والأنظمة الذكية"
        : "Precision stone cladding, architectural lighting & smart building controls",
    },
    {
      id: "p3",
      image: "/images/alazab-workspace-hero.webp",
      sector: isArabic ? "تطوير عمراني متكامل · 42 وحدة" : "Mixed-Use Complex · 42 Units",
      title: isArabic ? "مشروع الواجهة السكنية المتكاملة" : "Integrated Residential Quarter",
      outcome: isArabic
        ? "إشراف هندسي شامل مع توثيق رقمي لكل مرحلة عبر ALAZAB ART"
        : "Full site supervision backed by digital milestone approvals in ALAZAB ART",
    },
  ];

  const workspaceModules = [
    {
      num: "01",
      span: "lg:col-span-2",
      icon: FileText,
      title: isArabic
        ? "مركز المستندات الهندسية والمالية"
        : "Engineering & Financial Document Center",
      summary: isArabic
        ? "إصدار ومراجعة المستندات عبر 25 قالبًا جاهزًا و12 تصنيفًا لدورة حياة المشروع بهوية العزب الرسمية مع تصدير PDF وDOCX وXLSX."
        : "Generate and manage project documentation across 25 templates and 12 lifecycle categories with PDF, DOCX, and XLSX export.",
      meta: isArabic ? "25 قالبًا · 12 تصنيفًا · طباعة A4 و A3" : "25 templates · 12 categories",
    },
    {
      num: "02",
      span: "lg:col-span-1",
      icon: PenTool,
      title: isArabic ? "التوقيع الإلكتروني AZ-SIGN" : "AZ-SIGN Electronic Signing",
      summary: isArabic
        ? "توزيع حقول التوقيع وختم الشركة ورمز QR على ملفات PDF مع توثيق كل نسخة نهائية ببصمة SHA-256."
        : "Place interactive signature, stamp, and QR fields on PDFs with SHA-256 integrity sealing.",
      meta: isArabic ? "توقيع متعدد الأطراف · تحقق QR" : "Multi-party signing · QR seal",
    },
    {
      num: "03",
      span: "lg:col-span-1",
      icon: FolderKanban,
      title: isArabic ? "المشروعات، المعرض والاعتمادات" : "Projects, Gallery & Approvals",
      summary: isArabic
        ? "إدارة المخططات التنفيذية والرسومات ثلاثية الأبعاد، مسارات اعتماد منظمة، وروابط مشاركة مؤقتة."
        : "Organize shop drawings and 3D renders with structured approvals and time-limited shares.",
      meta: isArabic ? "إصدارات غير قابلة للتعديل · صلاحيات دقيقة" : "Immutable revisions · RBAC",
    },
    {
      num: "04",
      span: "lg:col-span-2",
      icon: Bot,
      title: isArabic ? "فواتير دفترة، واتساب والبوت الذكي" : "Daftra Invoices, WhatsApp & AI Bot",
      summary: isArabic
        ? "مساحة تشغيلية واحدة تضم مزامنة فواتير وعروض أسعار دفترة، وصندوق محادثات واتساب للرد المباشر بقوالب Meta، وبوت ذكاء اصطناعي متعدد المصادر."
        : "One operational shell uniting Daftra sales docs, live WhatsApp staff inbox, and a multi-provider AI assistant.",
      meta: isArabic ? "دفترة · واتساب للأعمال · بوت Gemini" : "Daftra · WhatsApp · Gemini AI Bot",
    },
  ];

  const heroMetrics = [
    {
      value: "17+",
      label: isArabic ? "سنة خبرة" : "Years Experience",
      icon: Award,
    },
    {
      value: "120+",
      label: isArabic ? "مشروع مكتمل" : "Completed Projects",
      icon: HardHat,
    },
    {
      value: "50+",
      label: isArabic ? "عميل راضٍ" : "Satisfied Clients",
      icon: Users,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-[#F27D16]/25">
      <PublicHeader onOpenQuote={() => openQuoteWithService()} />

      {/* Full-Bleed Construction Hero matching user visual reference */}
      <section id="hero" className="relative isolate overflow-hidden bg-[#111318] text-white">
        {!heroImgFailed ? (
          <img
            src="/images/alazab-workspace-hero.webp"
            alt={
              isArabic
                ? "موقع إنشاءات ومشروعات شركة العزب للمقاولات"
                : "Alazab Contracting active engineering and construction site"
            }
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className={`absolute inset-0 -z-20 h-full w-full object-cover object-center ${
              dir === "rtl" ? "-scale-x-100" : ""
            }`}
          />
        ) : (
          <div
            className="absolute inset-0 -z-20 bg-gradient-to-br from-[#111318] via-[#1b2232] to-[#0d1016]"
            aria-hidden="true"
          />
        )}

        {/* Measured directional scrim ensuring > 10:1 text legibility over photography */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background:
              dir === "rtl"
                ? "linear-gradient(270deg, rgba(14,16,21,0.96) 0%, rgba(14,16,21,0.86) 44%, rgba(14,16,21,0.42) 74%, rgba(14,16,21,0.22) 100%)"
                : "linear-gradient(90deg, rgba(14,16,21,0.96) 0%, rgba(14,16,21,0.86) 44%, rgba(14,16,21,0.42) 74%, rgba(14,16,21,0.22) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="max-w-2xl space-y-6">
            <h1
              className="font-display font-bold leading-[1.16] tracking-tight text-white text-balance"
              style={{ fontSize: "clamp(2.25rem, 4.2vw, 3.6rem)" }}
            >
              {isArabic
                ? "نبني مستقبلك بثقة واحترافية"
                : "Building your future with confidence and precision"}
            </h1>

            <p className="max-w-xl text-base leading-8 text-white/85 sm:text-lg">
              {isArabic
                ? "العزب ارت (ALAZAB ART) — شريكك الأمثل في المقاولات والتصميم الهندسي بخبرة تمتد لأكثر من 17 عامًا في الإنشاءات الجديدة والتجديد والتشطيبات الفاخرة حتى التسليم في الموعد."
                : "ALAZAB ART — your trusted engineering & contracting partner with over 17 years of expertise delivering ground-up construction, renovations, and high-end finishes on schedule."}
            </p>

            {/* Primary + Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => openQuoteWithService()}
                className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-[#F27D16] px-6 text-sm font-bold text-[#111318] transition-all hover:bg-[#ff8e2b] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <DirArrow className="size-4" aria-hidden="true" />
                <span>{isArabic ? "اطلب عرض سعر الآن" : "Request a Quote Now"}</span>
              </button>

              <Link
                to="/portfolio"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/45 bg-black/35 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-[#F27D16] hover:bg-[#F27D16]/15 whitespace-nowrap shrink-0"
              >
                <span>{isArabic ? "استكشف معرض الأعمال و 3D" : "Explore Portfolio & 3D"}</span>
              </Link>

              <a
                href="#directory"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("directory")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex h-12 items-center gap-1.5 px-2 text-sm font-medium text-white/85 underline-offset-4 transition-colors hover:text-[#F27D16] hover:underline whitespace-nowrap shrink-0"
              >
                <span>{isArabic ? "دليل المنصات العامة" : "Public Directory"}</span>
              </a>
            </div>

            {/* 3 Translucent Dark Metric Cards matching the visual mockup */}
            <div className="grid max-w-xl grid-cols-3 gap-3 pt-4">
              {heroMetrics.map((metric) => {
                const Icon = metric.icon;
                return (
                  <div
                    key={metric.label}
                    className="flex items-center gap-3 rounded-xl border border-white/15 bg-black/45 px-3.5 py-3 backdrop-blur-md sm:px-4"
                  >
                    <Icon
                      className="hidden sm:block size-5 shrink-0 text-[#F27D16]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-lg font-bold leading-none tabular-nums text-white sm:text-xl">
                        {metric.value}
                      </div>
                      <div className="mt-1 truncate text-xs text-white/75">{metric.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Comprehensive Services, What We Deliver & General Work Scope */}
      <ServicesScopeSection isArabic={isArabic} dir={dir} onRequestQuote={openQuoteWithService} />

      {/* Section 3: Featured Contracting Projects Proof */}
      <section
        id="projects"
        aria-labelledby="projects-heading"
        className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="projects-heading"
              className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              {isArabic ? "مشاريع مختارة من أعمالنا" : "Selected Contracting Projects"}
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {isArabic
                ? "نماذج من التنفيذ الهندسي والمعماري الموثّق بمعايير الجودة والسلامة."
                : "Representative engineering and architectural deliveries backed by full documentation."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/portfolio"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap"
            >
              <span>
                {isArabic
                  ? "تصفح المعرض الكامل (4,962 صورة · 308 مجسم 3D)"
                  : "Browse Full Showcase (4,962 Photos · 308 3D Models)"}
              </span>
              <DirArrow className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => openQuoteWithService()}
              className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-[#F27D16] hover:underline whitespace-nowrap"
            >
              <span>{isArabic ? "ناقش مشروعك القادم" : "Discuss your next project"}</span>
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {featuredProjects.map((project) => (
            <article
              key={project.id}
              className="overflow-hidden rounded-2xl border border-border bg-card flex flex-col"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-secondary">
                <img
                  src={project.image}
                  alt={project.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                <div>
                  <p className="text-xs text-muted-foreground">{project.sector}</p>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-foreground">
                    {project.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{project.outcome}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Section 3B: Interactive Before & After Transformation + Cost Estimator Invite */}
      <section
        id="transformation"
        aria-labelledby="transformation-heading"
        className="border-t border-border bg-[#111318] text-white"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8">
          <div className="space-y-5 lg:col-span-5">
            <p className="text-xs font-semibold text-[#F27D16]">
              {isArabic
                ? "تحوّل حقيقي · من الطوب الأحمر للمفتاح"
                : "Real Transformation · Shell to Turnkey"}
            </p>
            <h2
              id="transformation-heading"
              className="font-display text-2xl font-bold leading-snug tracking-tight text-white sm:text-3xl text-balance"
            >
              {isArabic
                ? "شاهد فرق التنفيذ واحسب تكلفة مشروعك قبل البداية"
                : "See the craft and estimate your project before you begin"}
            </h2>
            <p className="text-sm leading-7 text-white/75">
              {isArabic
                ? "اسحب المقارنة التفاعلية لمعاينة تحوّل المساحة بالكامل، ثم استخدم حاسبة التشطيب الذكية لتقدير الميزانية، المدة الزمنية، والطراز المعماري الأنسب لوحدتك."
                : "Slide to compare raw construction with turnkey execution, then launch the interactive estimator to calculate budget, schedule, and architectural style."}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/estimate"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#F27D16] px-5 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap shrink-0"
              >
                <span>
                  {isArabic ? "افتح حاسبة التشطيب والأنماط" : "Open Estimator & Style Finder"}
                </span>
                <DirArrow className="size-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() =>
                  openQuoteWithService(isArabic ? "تشطيب متكامل" : "Turnkey Finishing")
                }
                className="inline-flex h-11 items-center px-3 text-sm font-medium text-white/85 underline-offset-4 hover:text-[#F27D16] hover:underline whitespace-nowrap shrink-0"
              >
                {isArabic ? "احجز معاينة هندسية" : "Book a site survey"}
              </button>
            </div>
          </div>
          <div className="lg:col-span-7">
            <BeforeAfterSlider
              beforeSrc={renovationBeforeImg}
              afterSrc={renovationAfterImg}
              initialPosition={50}
            />
          </div>
        </div>
      </section>

      {/* Section 4: Public Browser Service Directory (Track 1 Core) */}
      <section
        id="directory"
        aria-labelledby="directory-heading"
        className="border-t border-border bg-card/55 py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 border-b border-border pb-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F27D16]">
                  {isArabic ? "المسار الأول · المتصفح العام" : "Track 01 · Public Browser"}
                </p>
                <h2
                  id="directory-heading"
                  className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl"
                >
                  {isArabic ? "دليل منصات وخدمات العزب" : "Alazab Digital Services Browser"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isArabic
                    ? "ابحث في جميع الخدمات المتاحة للجميع، افتح أي رابط مباشر، أو انتقل للبحث السريع دون تسجيل دخول."
                    : "Search public portals, launch any direct URL, or filter Alazab platforms without signing in."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Link
                  to="/verify"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 font-medium text-foreground transition-colors hover:border-[#F27D16]/60 hover:text-[#F27D16] whitespace-nowrap"
                >
                  <ShieldCheck className="size-3.5 text-[#F27D16]" aria-hidden="true" />
                  <span>{isArabic ? "التحقق من مستند" : "Verify Document"}</span>
                </Link>
                <Link
                  to="/storage"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 font-medium text-muted-foreground transition-colors hover:text-foreground whitespace-nowrap"
                >
                  <HardDrive className="size-3.5" aria-hidden="true" />
                  <span>{isArabic ? "التخزين السحابي" : "Cloud Storage"}</span>
                </Link>
                <Link
                  to="/settings"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 font-medium text-muted-foreground transition-colors hover:text-foreground whitespace-nowrap"
                >
                  <SettingsIcon className="size-3.5" aria-hidden="true" />
                  <span>{isArabic ? "تخصيص الدليل" : "Customize"}</span>
                </Link>
                <ThemeToggle size="sm" className="h-9 w-9 rounded-lg" />
                <button
                  type="button"
                  onClick={() => setLang(lang === "ar" ? "en" : "ar")}
                  className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16]/60 hover:text-[#F27D16] whitespace-nowrap"
                >
                  {lang === "ar" ? "EN" : "ع"}
                </button>
              </div>
            </div>

            {/* Browser Omni-Bar + Category Filter Tabs + View Switch */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex flex-1 max-w-xl items-center">
                <Search
                  className="pointer-events-none absolute start-3.5 size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && query.trim()) {
                      e.preventDefault();
                      webLinkRef.current?.click();
                    }
                  }}
                  placeholder={
                    isArabic
                      ? "ابحث في دليل العزب، أو اكتب رابط موقع أو عبارة بحث..."
                      : "Search Alazab directory, enter a URL, or search the web..."
                  }
                  className="h-11 w-full rounded-xl border border-border bg-background ps-10 pe-28 text-sm outline-none transition-colors focus:border-[#F27D16] focus:ring-2 focus:ring-[#F27D16]/20 placeholder:text-muted-foreground/75"
                />
                <div className="absolute end-1.5 flex items-center gap-1">
                  {query ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setQuery("")}
                        aria-label={isArabic ? "مسح البحث" : "Clear search"}
                        className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <X className="size-4" />
                      </button>
                      <a
                        ref={webLinkRef}
                        href={externalActionHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F27D16] px-3 text-xs font-bold text-[#111318] whitespace-nowrap shrink-0 hover:bg-[#ff8e2b]"
                      >
                        <Compass className="size-3.5" aria-hidden="true" />
                        <span>
                          {directHref ? (isArabic ? "فتح" : "Open") : isArabic ? "ويب" : "Web"}
                        </span>
                      </a>
                    </>
                  ) : (
                    <kbd className="hidden sm:inline-block rounded-md border border-border bg-secondary/70 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                      ⌘K
                    </kbd>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  role="tablist"
                  aria-label={isArabic ? "تصفية الخدمات" : "Filter services"}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/60 p-1"
                >
                  {TABS.map((tabId) => {
                    const active = tab === tabId;
                    return (
                      <button
                        key={tabId}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTab(tabId)}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-card text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span>{tabLabel[tabId]}</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-70">
                          {counts[tabId]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex items-center rounded-lg border border-border bg-card p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    aria-label={isArabic ? "عرض شبكي" : "Grid view"}
                    aria-pressed={viewMode === "grid"}
                    className={`grid size-8 place-items-center rounded-md transition-colors ${
                      viewMode === "grid"
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <LayoutGrid className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    aria-label={isArabic ? "عرض قائمة" : "List view"}
                    aria-pressed={viewMode === "list"}
                    className={`grid size-8 place-items-center rounded-md transition-colors ${
                      viewMode === "list"
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <List className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            {filtered.length > 0 ? (
              viewMode === "grid" ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((s) => {
                    const title = lang === "en" && s.nameEn ? s.nameEn : s.name;
                    const desc = lang === "en" && s.descriptionEn ? s.descriptionEn : s.description;
                    return (
                      <a
                        key={s.id}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex flex-col justify-between gap-5 rounded-xl border border-border bg-card p-5 transition-colors hover:border-[#F27D16]/65"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-[#F27D16] group-hover:text-white">
                              <ServiceIcon icon={s.icon} className="size-5" />
                            </span>
                            <ExternalLink
                              className="size-4 text-muted-foreground transition-colors group-hover:text-[#F27D16]"
                              aria-hidden="true"
                            />
                          </div>
                          <div>
                            <h3 className="font-display text-base font-semibold text-foreground transition-colors group-hover:text-[#F27D16]">
                              {title}
                            </h3>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-muted-foreground sm:text-sm">
                              {desc}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                          <span>{categoryText(s.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-mono text-[11px]" dir="ltr">
                            {extractHost(s.url)}
                          </span>
                        </div>
                      </a>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                  {filtered.map((s) => {
                    const title = lang === "en" && s.nameEn ? s.nameEn : s.name;
                    const desc = lang === "en" && s.descriptionEn ? s.descriptionEn : s.description;
                    return (
                      <a
                        key={s.id}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-secondary/50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                          <ServiceIcon icon={s.icon} className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-foreground group-hover:text-[#F27D16]">
                            {title}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">{desc}</div>
                        </div>
                        <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                          <span>{categoryText(s.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px]" dir="ltr">
                            {extractHost(s.url)}
                          </span>
                        </div>
                        <ExternalLink
                          className="size-4 shrink-0 text-muted-foreground group-hover:text-[#F27D16]"
                          aria-hidden="true"
                        />
                      </a>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
                <Globe className="mx-auto size-10 text-muted-foreground/60" aria-hidden="true" />
                <p className="mt-4 text-base font-semibold">{t.noResults}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isArabic
                    ? `لم يتم العثور على خدمة مطابقة لـ "${query.trim()}" داخل الدليل.`
                    : `No service matched "${query.trim()}" inside the directory.`}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setTab("all");
                    }}
                    className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:border-[#F27D16]/60"
                  >
                    {isArabic ? "عرض كل الخدمات" : "Show all services"}
                  </button>
                  {query.trim() && (
                    <a
                      href={externalActionHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-sm font-bold text-[#111318] hover:bg-[#ff8e2b]"
                    >
                      <Search className="size-4" aria-hidden="true" />
                      <span>
                        {directHref
                          ? isArabic
                            ? `فتح ${directHref}`
                            : `Open ${directHref}`
                          : t.webSearchFor(query.trim())}
                      </span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 5: Track 2 Bridge — Authenticated Productivity Workspace */}
      <section
        id="workspace"
        aria-labelledby="workspace-heading"
        className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#F27D16]">
              {isArabic ? "المسار الثاني · بعد المصادقة" : "Track 02 · Authenticated Workspace"}
            </p>
            <h2
              id="workspace-heading"
              className="mt-1.5 font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl"
            >
              {isArabic
                ? "مساحة العمل الإنتاجية لفريق العزب والعملاء"
                : "Integrated productivity workspace for staff & clients"}
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              {isArabic
                ? "بعد تسجيل الدخول، تنتقل إلى واجهة عمل متكاملة بقائمة جانبية مقسّمة وهيدر ذكي تضم كافة أدوات الإنتاج والإدارة."
                : "After signing in, enter a dedicated sidebar-and-header workspace housing every operational, document, and AI tool."}
            </p>
          </div>
          <Link
            to="/files"
            className="inline-flex h-11 items-center gap-2 self-start rounded-lg bg-[#111318] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#F27D16] hover:text-[#111318] dark:bg-[#F27D16] dark:text-[#111318] dark:hover:bg-[#ff8e2b] whitespace-nowrap shrink-0 md:self-auto"
          >
            <span>{isArabic ? "الدخول إلى مساحة العمل" : "Enter Workspace"}</span>
            <DirArrow className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {workspaceModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.num}
                className={`flex flex-col justify-between gap-6 rounded-xl border border-border bg-card p-6 ${mod.span}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#F27D16]">{mod.num}.</span>
                    <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground">{mod.title}</h3>
                  <p className="text-sm leading-7 text-muted-foreground">{mod.summary}</p>
                </div>
                <div className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                  {mod.meta}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {isArabic
                ? "تحقق من أصالة أي مستند موقّع إلكترونياً من شركة العزب"
                : "Verify the authenticity of any Alazab signed PDF"}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {isArabic
                ? "استخدم رمز التحقق المطبوع أو ارفع ملف PDF لمقارنة بصمته الرقمية SHA-256 فورًا دون تسجيل دخول."
                : "Enter the verification code or upload a PDF to match its SHA-256 fingerprint publicly."}
            </p>
          </div>
          <Link
            to="/verify"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:border-[#F27D16] hover:text-[#F27D16] whitespace-nowrap shrink-0"
          >
            <span>{isArabic ? "بوابة التحقق العامة" : "Open Verification"}</span>
            <ArrowUpLeft className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Section 5: Specialized Divisions & Sub-Brands */}
      <section
        id="divisions"
        aria-labelledby="divisions-heading"
        className="border-t border-border bg-card/45 py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-[#F27D16]">
                {isArabic ? "منظومة العلامات التخصصية" : "Specialized Divisions"}
              </p>
              <h2
                id="divisions-heading"
                className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground"
              >
                {isArabic ? "قطاعات العزب المتكاملة" : "Integrated Alazab Divisions"}
              </h2>
            </div>
            <Link
              to="/portfolio"
              className="text-sm font-semibold text-[#F27D16] hover:underline whitespace-nowrap"
            >
              {isArabic ? "استكشف الأعمال والمشروعات" : "Explore Projects & Works"}
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                {
                  key: "luxury",
                  ...BRAND_ASSETS.divisions.luxuryFinishing,
                  to: "/portfolio" as const,
                },
                {
                  key: "identity",
                  ...BRAND_ASSETS.divisions.brandIdentity,
                  to: "/portfolio" as const,
                },
                {
                  key: "uberfix",
                  ...BRAND_ASSETS.divisions.uberfix,
                  href: "#directory",
                },
                {
                  key: "azcctv",
                  ...BRAND_ASSETS.divisions.azcctv,
                  href: "#services",
                },
              ] as const
            ).map((div) => {
              const cardContent = (
                <>
                  <div className="flex h-16 items-center justify-center rounded-xl bg-white px-5 py-2.5 border border-black/8 shadow-2xs">
                    <DivisionLogo
                      lightSrc={div.light}
                      alt={isArabic ? div.titleAr : div.titleEn}
                      className="max-h-10 max-w-[185px] w-auto"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-foreground">
                      {isArabic ? div.titleAr : div.titleEn}
                    </h3>
                    <p className="text-xs leading-6 text-muted-foreground">
                      {isArabic ? div.descAr : div.descEn}
                    </p>
                  </div>
                </>
              );

              return "to" in div ? (
                <Link
                  key={div.key}
                  to={div.to}
                  className="group flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#F27D16]/65"
                >
                  {cardContent}
                </Link>
              ) : (
                <a
                  key={div.key}
                  href={div.href}
                  className="group flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#F27D16]/65"
                >
                  {cardContent}
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* Corporate Footer with Legal Suite */}
      <PublicFooter />

      {/* Interactive Request Quote Modal */}
      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {isArabic ? "طلب عرض سعر — العزب ارت" : "Request a Quote — ALAZAB ART"}
            </DialogTitle>
            <DialogDescription>
              {isArabic
                ? "أدخل بيانات مشروعك وسيتواصل معك فريق الهندسة والتسعير خلال 24 ساعة عمل."
                : "Share your project details and our engineering estimating team will respond within 1 business day."}
            </DialogDescription>
          </DialogHeader>

          {quoteRef ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="mx-auto size-11 text-emerald-500" aria-hidden="true" />
              <h3 className="text-lg font-bold">
                {isArabic ? "تم استلام طلبك بنجاح" : "Quote request received"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {isArabic
                  ? `رقم المرجع الخاص بطلبك هو ${quoteRef} لخدمة «${quoteService}».`
                  : `Your reference number is ${quoteRef} for "${quoteService}".`}
              </p>
              <div className="pt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
                {quoteWaUrl && (
                  <a
                    href={quoteWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center rounded-md bg-[#25D366] px-4 text-sm font-semibold text-[#0B1F13] transition-colors hover:bg-[#22c55e]"
                  >
                    {isArabic ? "متابعة فورية عبر واتساب" : "Follow up on WhatsApp"}
                  </a>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuoteOpen(false);
                    setQuoteName("");
                    setQuoteContact("");
                    setQuoteNotes("");
                    setQuoteRef(null);
                    setQuoteWaUrl(null);
                  }}
                >
                  {isArabic ? "إغلاق" : "Done"}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submitQuote} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="quote-service">{isArabic ? "نوع الخدمة" : "Service Type"}</Label>
                <select
                  id="quote-service"
                  value={quoteService}
                  onChange={(e) => setQuoteService(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                >
                  {quoteServiceOptions.map((s) => (
                    <option key={s.id} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quote-name">
                  {isArabic ? "الاسم الكامل / الشركة" : "Full Name / Company"}
                </Label>
                <Input
                  id="quote-name"
                  required
                  value={quoteName}
                  onChange={(e) => setQuoteName(e.target.value)}
                  placeholder={isArabic ? "مثال: م. خالد المنصور" : "e.g., Eng. Khaled Al-Mansour"}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quote-contact">
                  {isArabic ? "رقم الهاتف أو البريد الإلكتروني" : "Phone or Email"}
                </Label>
                <Input
                  id="quote-contact"
                  required
                  dir="ltr"
                  value={quoteContact}
                  onChange={(e) => setQuoteContact(e.target.value)}
                  placeholder={`${COMPANY.phone} / ${COMPANY.email}`}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quote-notes">
                  {isArabic ? "نبذة عن المشروع والمساحة التقريبية" : "Project Scope & Location"}
                </Label>
                <Textarea
                  id="quote-notes"
                  rows={3}
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder={
                    isArabic
                      ? "الموقع، نوع المبنى، المرحلة الحالية، وأي متطلبات هندسية..."
                      : "Location, building type, timeline, and engineering requirements..."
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
                  className="bg-[#F27D16] text-[#111318] font-bold hover:bg-[#ff8e2b]"
                >
                  {quoteSubmitting
                    ? isArabic
                      ? "جارٍ الإرسال..."
                      : "Sending..."
                    : isArabic
                      ? "إرسال طلب عرض السعر"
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
