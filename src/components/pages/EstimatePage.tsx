import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  MessageCircle,
  Printer,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { BeforeAfterSlider } from "@/components/estimate/BeforeAfterSlider";
import {
  ARCH_STYLE_PRESETS,
  StyleFinderSection,
  type StylePreset,
} from "@/components/estimate/StyleFinderSection";
import { ProjectJourneyStrip } from "@/components/estimate/ProjectJourneyStrip";
import { COMPANY } from "@/lib/azdocs/company";
import { useLang } from "@/lib/i18n";
import { submitQuoteInquiry } from "@/lib/inquiries/quote.functions";
import {
  AREA_PRESETS,
  ESTIMATE_ADDONS,
  FINISHING_TIERS,
  SITE_CONDITIONS,
  UNIT_TYPES,
  buildEstimateSummary,
  calculateProjectEstimate,
  clampArea,
  formatEgp,
  type AddonId,
  type ArchStyleId,
  type FinishingTier,
  type SiteCondition,
  type UnitType,
} from "@/lib/estimate/calculator";
import beforeImg from "@/assets/images/arch_renovation_before_1798051839257.jpg";
import afterImg from "@/assets/images/arch_renovation_after_1798051841268.jpg";

export default function EstimatePage() {
  const { lang, dir } = useLang();
  const isArabic = lang === "ar";
  const DirArrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  const [unitType, setUnitType] = useState<UnitType>("apartment");
  const [condition, setCondition] = useState<SiteCondition>("core_shell");
  const [areaSqm, setAreaSqm] = useState<number>(160);
  const [tier, setTier] = useState<FinishingTier>("super_lux");
  const [addons, setAddons] = useState<AddonId[]>(["design_3d"]);
  const [selectedStyle, setSelectedStyle] = useState<ArchStyleId>("modern");
  const [copied, setCopied] = useState(false);

  // Inspection / formal quotation form state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [city, setCity] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const estimateInput = useMemo(
    () => ({ unitType, condition, areaSqm, tier, addons, style: selectedStyle }),
    [addons, areaSqm, condition, selectedStyle, tier, unitType],
  );

  const result = useMemo(() => calculateProjectEstimate(estimateInput), [estimateInput]);
  const summaryText = useMemo(
    () => buildEstimateSummary(estimateInput, result, lang),
    [estimateInput, lang, result],
  );

  const activeStyle = useMemo(
    () => ARCH_STYLE_PRESETS.find((s) => s.id === selectedStyle) ?? ARCH_STYLE_PRESETS[0]!,
    [selectedStyle],
  );

  const whatsappHref = useMemo(() => {
    const digits = COMPANY.phone.replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(summaryText)}`;
  }, [summaryText]);

  const toggleAddon = (id: AddonId) => {
    setAddons((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleUnitChange = (next: UnitType) => {
    setUnitType(next);
    const meta = UNIT_TYPES.find((u) => u.id === next);
    if (meta && areaSqm === (UNIT_TYPES.find((u) => u.id === unitType)?.defaultArea ?? 160)) {
      setAreaSqm(meta.defaultArea);
    }
  };

  const handleApplyStyle = (preset: StylePreset) => {
    setSelectedStyle(preset.id);
    setTier(preset.recommendedTier);
    setUnitType(preset.recommendedUnit);
    toast.success(
      isArabic
        ? `تم تطبيق طراز «${preset.titleAr}» ومستوى «${preset.tierLabelAr}» في الحاسبة`
        : `Applied "${preset.titleEn}" (${preset.tierLabelEn}) to the estimator`,
    );
    document.getElementById("calculator")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      toast.success(isArabic ? "تم نسخ ملخص التقدير" : "Estimate summary copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(isArabic ? "تعذر النسخ التلقائي" : "Could not copy automatically");
    }
  };

  const handleBookInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = name.trim();
    const trimmedContact = contact.trim();
    if (trimmedName.length < 2) {
      setFormError(isArabic ? "يرجى كتابة الاسم الكامل." : "Please enter your full name.");
      return;
    }
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedContact);
    const validPhone = /^[+\d][\d\s()-]{6,24}$/.test(trimmedContact);
    if (!validEmail && !validPhone) {
      setFormError(
        isArabic
          ? "يرجى إدخال رقم هاتف أو بريد إلكتروني صحيح."
          : "Please enter a valid phone number or email address.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const unitLabel = UNIT_TYPES.find((u) => u.id === unitType)?.labelAr ?? unitType;
      const styleLabel = isArabic ? activeStyle.titleAr : activeStyle.titleEn;
      const res = await submitQuoteInquiry({
        data: {
          source: "homepage",
          service: `${isArabic ? "حاسبة تشطيب" : "Finishing Estimate"} · ${unitLabel} (${result.areaSqm}m²)`,
          name: trimmedName,
          contact: trimmedContact,
          notes: `${summaryText}\n${isArabic ? "الطراز" : "Style"}: ${styleLabel}${
            city.trim() ? `\n${isArabic ? "المنطقة / المدينة" : "Location"}: ${city.trim()}` : ""
          }`,
          lang,
        },
      });
      if (!res.ok) {
        setFormError(
          res.message ||
            (isArabic
              ? "تعذر إرسال الطلب حالياً. جرّب واتساب أو أعد المحاولة."
              : "Could not submit request right now. Please try WhatsApp or retry."),
        );
        return;
      }
      setSubmittedRef(res.ref);
      setName("");
      setContact("");
      setCity("");
      toast.success(
        isArabic
          ? "تم تسجيل طلب المعاينة الهندسية بنجاح"
          : "Inspection request submitted successfully",
      );
    } catch {
      setFormError(
        isArabic
          ? "حدث خطأ غير متوقع أثناء الإرسال."
          : "An unexpected error occurred while submitting.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToCalculator = () => {
    document.getElementById("calculator")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div dir={dir} className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader
        onOpenQuote={() => {
          setBookingOpen(true);
          scrollToCalculator();
        }}
      />

      <main className="flex-1">
        {/* Section 1: Split Architectural Hero + Interactive Before/After Showcase */}
        <section className="border-b border-border bg-[#111318] text-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-16">
            <div className="space-y-6 lg:col-span-5">
              <p className="text-xs font-medium text-[#F27D16]">
                {isArabic ? "تخطيط المشاريع والتقدير المبدئي" : "Project Planning & Cost Estimator"}
              </p>
              <h1
                className="font-display font-bold leading-[1.18] tracking-tight text-white text-balance"
                style={{ fontSize: "clamp(2rem, 3.6vw, 3.1rem)" }}
              >
                {isArabic
                  ? "خطّط تشطيب وحدتك واعرف التكلفة المتوقعة بدقة"
                  : "Plan your space and estimate cost before breaking ground"}
              </h1>
              <p className="max-w-lg text-sm leading-8 text-white/75 sm:text-base">
                {isArabic
                  ? "استكشف فرق التنفيذ الفعلي، احسب الميزانية والمدة حسب المساحة والمواصفات، ثم اختر طرازك المعماري واحجز معاينة هندسية مجانية."
                  : "Compare raw site to turnkey finish, calculate budget and schedule by area and specification, pick your direction, and book a site survey."}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={scrollToCalculator}
                  className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#F27D16] px-6 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap shrink-0"
                >
                  <span>{isArabic ? "ابدأ حساب التكلفة الآن" : "Start Your Estimate"}</span>
                  <DirArrow className="size-4" aria-hidden="true" />
                </button>
                <a
                  href="#style-finder"
                  className="inline-flex h-12 items-center px-2 text-sm font-medium text-white/85 underline-offset-4 hover:text-[#F27D16] hover:underline whitespace-nowrap shrink-0"
                >
                  {isArabic ? "استكشف الأنماط المعمارية" : "Explore styles"}
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-5 text-xs text-white/65">
                <span>{isArabic ? "17+ سنة خبرة" : "17+ Years Experience"}</span>
                <span aria-hidden="true">·</span>
                <span>{isArabic ? "تنفيذ تسليم مفتاح" : "Turnkey Delivery"}</span>
                <span aria-hidden="true">·</span>
                <span>{isArabic ? "معاينة وتقارير موثّقة" : "Documented Surveys"}</span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <BeforeAfterSlider
                beforeSrc={beforeImg}
                afterSrc={afterImg}
                initialPosition={48}
                className="text-white"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Interactive Cost & Timeline Estimator */}
        <section
          id="calculator"
          aria-labelledby="calculator-heading"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16"
        >
          <div className="max-w-2xl">
            <h2
              id="calculator-heading"
              className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl text-balance"
            >
              {isArabic ? "حاسبة التكلفة والجدول الزمني" : "Cost & Timeline Estimator"}
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              {isArabic
                ? "عدّل نوع الوحدة، المساحة، ومستوى التشطيب لتحديث التقدير وتوزيع البنود فوراً."
                : "Adjust unit type, area, and specification tier to update the estimate and cost share live."}
            </p>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Controls Column */}
            <div className="space-y-8 lg:col-span-7">
              {/* 01. Unit Type */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-foreground">
                  {isArabic ? "01. نوع الوحدة" : "01. Unit type"}
                </h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {UNIT_TYPES.map((unit) => {
                    const active = unitType === unit.id;
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => handleUnitChange(unit.id)}
                        className={`h-11 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16] ${
                          active
                            ? "border-[#F27D16] bg-[#111318] text-white dark:bg-[#F27D16] dark:text-[#111318]"
                            : "border-border bg-card text-foreground hover:border-[#F27D16]/60"
                        }`}
                      >
                        {isArabic ? unit.labelAr : unit.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 02. Area Slider & Input */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="estimate-area-input"
                    className="text-sm font-bold text-foreground"
                  >
                    {isArabic ? "02. المساحة الإجمالية (م²)" : "02. Total area (m²)"}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="estimate-area-input"
                      type="number"
                      min={20}
                      max={5000}
                      value={areaSqm}
                      onChange={(e) => setAreaSqm(clampArea(Number(e.target.value)))}
                      dir="ltr"
                      className="h-10 w-24 rounded-lg border border-input bg-card px-3 text-center text-sm font-bold tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-[#F27D16]"
                    />
                    <span className="text-xs font-medium text-muted-foreground">
                      {isArabic ? "م²" : "m²"}
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  aria-label={isArabic ? "شريط اختيار المساحة" : "Area slider"}
                  min={40}
                  max={800}
                  step={10}
                  value={Math.min(800, Math.max(40, areaSqm))}
                  onChange={(e) => setAreaSqm(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-[#F27D16]"
                />
                <div className="flex flex-wrap gap-2">
                  {AREA_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAreaSqm(preset)}
                      className={`h-8 rounded-lg border px-3 text-xs font-semibold tabular-nums transition-colors ${
                        areaSqm === preset
                          ? "border-[#F27D16] bg-[#F27D16]/12 text-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {preset} {isArabic ? "م²" : "m²"}
                    </button>
                  ))}
                </div>
              </div>

              {/* 03. Current Site Condition */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-foreground">
                  {isArabic ? "03. حالة الموقع الحالية" : "03. Current site condition"}
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {SITE_CONDITIONS.map((item) => {
                    const active = condition === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCondition(item.id)}
                        className={`flex flex-col items-start rounded-xl border p-4 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16] ${
                          active
                            ? "border-[#F27D16] bg-card shadow-sm"
                            : "border-border bg-card/60 hover:border-[#F27D16]/50"
                        }`}
                      >
                        <span className="text-sm font-bold text-foreground">
                          {isArabic ? item.labelAr : item.labelEn}
                        </span>
                        <span className="mt-1.5 text-xs leading-5 text-muted-foreground">
                          {isArabic ? item.descAr : item.descEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 04. Finishing Tier */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-foreground">
                  {isArabic ? "04. مستوى التشطيب" : "04. Finishing tier"}
                </h3>
                <div className="space-y-2.5">
                  {FINISHING_TIERS.map((t) => {
                    const active = tier === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTier(t.id)}
                        className={`flex w-full flex-col gap-1 rounded-xl border p-4 text-start transition-colors sm:flex-row sm:items-center sm:justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16] ${
                          active
                            ? "border-[#F27D16] bg-card shadow-sm"
                            : "border-border bg-card/60 hover:border-[#F27D16]/50"
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-foreground">
                            {isArabic ? t.labelAr : t.labelEn}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {isArabic ? t.descAr : t.descEn}
                          </p>
                        </div>
                        <div className="text-xs font-bold tabular-nums text-[#D97706] dark:text-[#F27D16] whitespace-nowrap shrink-0">
                          {formatEgp(t.minRate, lang)} – {formatEgp(t.maxRate, lang)}{" "}
                          {isArabic ? "ج.م / م²" : "EGP / m²"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 05. Optional Engineering Scopes */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-foreground">
                  {isArabic
                    ? "05. بنود هندسية إضافية (اختياري)"
                    : "05. Optional engineering scopes"}
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {ESTIMATE_ADDONS.map((addon) => {
                    const checked = addons.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleAddon(addon.id)}
                        className={`flex items-start gap-3 rounded-xl border p-4 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16] ${
                          checked
                            ? "border-[#F27D16] bg-card"
                            : "border-border bg-card/60 hover:border-[#F27D16]/50"
                        }`}
                      >
                        <span
                          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded border transition-colors ${
                            checked
                              ? "border-[#F27D16] bg-[#F27D16] text-[#111318]"
                              : "border-muted-foreground/40 bg-transparent"
                          }`}
                        >
                          {checked && <Check className="size-3.5" aria-hidden="true" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-foreground">
                            {isArabic ? addon.labelAr : addon.labelEn}
                          </div>
                          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                            {isArabic ? addon.descAr : addon.descEn}
                          </p>
                          <p className="mt-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                            +{formatEgp(addon.minPerSqm, lang)} – {formatEgp(addon.maxPerSqm, lang)}{" "}
                            {isArabic ? "ج.م / م²" : "EGP / m²"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Estimate Summary Sheet */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-7 space-y-6">
                <div className="space-y-1.5 border-b border-border pb-5">
                  <p className="text-xs text-muted-foreground">
                    {isArabic ? "التكلفة الإجمالية الاسترشادية" : "Indicative total budget"}
                  </p>
                  <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
                    {formatEgp(result.minTotal, lang)} – {formatEgp(result.maxTotal, lang)}{" "}
                    <span className="text-sm font-semibold text-muted-foreground">
                      {isArabic ? "ج.م" : "EGP"}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {formatEgp(result.perSqmMin, lang)} – {formatEgp(result.perSqmMax, lang)}{" "}
                      {isArabic ? "ج.م / م²" : "EGP / m²"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CalendarClock className="size-3.5 text-[#F27D16]" aria-hidden="true" />
                      {result.durationWeeksMin} – {result.durationWeeksMax}{" "}
                      {isArabic ? "أسبوعاً" : "weeks"}
                    </span>
                  </div>
                </div>

                {/* Stacked Proportional Cost Breakdown Bar */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      {isArabic ? "توزيع الميزانية التقديري" : "Estimated cost allocation"}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {isArabic ? activeStyle.titleAr : activeStyle.titleEn}
                    </span>
                  </div>
                  <div
                    className="flex h-3 w-full overflow-hidden rounded-full bg-secondary"
                    aria-hidden="true"
                  >
                    {result.breakdown.map((slice) => (
                      <div
                        key={slice.id}
                        style={{ width: `${slice.percent}%`, backgroundColor: slice.color }}
                      />
                    ))}
                  </div>
                  <ul className="space-y-2 pt-1">
                    {result.breakdown.map((slice) => (
                      <li
                        key={slice.id}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: slice.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-foreground/85">
                            {isArabic ? slice.labelAr : slice.labelEn}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
                          {slice.percent}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Primary Actions */}
                <div className="space-y-2.5 border-t border-border pt-5 print:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRef(null);
                      setBookingOpen((v) => !v);
                    }}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F27D16] px-5 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b]"
                  >
                    <Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                    <span>
                      {bookingOpen
                        ? isArabic
                          ? "إخفاء نموذج حجز المعاينة"
                          : "Hide inspection form"
                        : isArabic
                          ? "احجز معاينة هندسية مجانية"
                          : "Book a free site inspection"}
                    </span>
                  </button>

                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 text-sm font-semibold text-foreground transition-colors hover:border-[#F27D16]"
                  >
                    <MessageCircle className="size-4 text-[#00A884]" aria-hidden="true" />
                    <span>{isArabic ? "أرسل الملخص عبر واتساب" : "Send summary via WhatsApp"}</span>
                  </a>

                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void handleCopySummary()}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {copied ? (
                        <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {copied
                          ? isArabic
                            ? "تم النسخ"
                            : "Copied"
                          : isArabic
                            ? "نسخ الملخص"
                            : "Copy brief"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Printer className="size-3.5" aria-hidden="true" />
                      <span>{isArabic ? "طباعة التقدير" : "Print brief"}</span>
                    </button>
                  </div>
                </div>

                {/* Expandable Real Inspection Form */}
                {bookingOpen && (
                  <div className="border-t border-border pt-5 print:hidden">
                    {submittedRef ? (
                      <div className="space-y-2 rounded-xl bg-secondary/60 p-4 text-center">
                        <p className="text-sm font-bold text-foreground">
                          {isArabic
                            ? "تم استلام طلب المعاينة بنجاح"
                            : "Site inspection request received"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isArabic
                            ? `رقم المتابعة: ${submittedRef} — سيتواصل معك مهندس المشروع خلال 24 ساعة.`
                            : `Reference: ${submittedRef} — Our project engineer will reach out within 24 hours.`}
                        </p>
                      </div>
                    ) : (
                      <form onSubmit={(e) => void handleBookInspection(e)} className="space-y-3">
                        <p className="text-xs font-semibold text-foreground">
                          {isArabic
                            ? "أدخل بياناتك ليرسل لك الفريق مقايسة دقيقة"
                            : "Leave your details for a formal itemized quotation"}
                        </p>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={isArabic ? "الاسم الكامل" : "Full name"}
                          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#F27D16]"
                          required
                        />
                        <input
                          type="text"
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          placeholder={
                            isArabic ? "رقم الهاتف أو البريد الإلكتروني" : "Phone number or email"
                          }
                          dir="ltr"
                          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#F27D16]"
                          required
                        />
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder={
                            isArabic ? "المنطقة / الكمبوند (اختياري)" : "City / District (optional)"
                          }
                          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#F27D16]"
                        />
                        {formError && (
                          <p className="text-xs font-medium text-destructive">{formError}</p>
                        )}
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#111318] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1f2430] disabled:opacity-60 dark:bg-white dark:text-[#111318]"
                        >
                          {submitting
                            ? isArabic
                              ? "جارٍ الإرسال..."
                              : "Submitting..."
                            : isArabic
                              ? "تأكيد طلب المعاينة"
                              : "Confirm inspection request"}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                <p className="text-[11px] leading-5 text-muted-foreground">
                  {isArabic
                    ? "الأرقام استرشادية أولية وفق متوسط أسعار التنفيذ الهندسي؛ تُحدَّد القيمة النهائية بعد المعاينة واختيار الخامات."
                    : "Indicative range based on current market averages; final pricing is confirmed after site survey and material selection."}
                </p>
              </div>
            </aside>
          </div>
        </section>

        {/* Section 3: Architectural Style Finder */}
        <StyleFinderSection selectedStyle={selectedStyle} onApplyStyle={handleApplyStyle} />

        {/* Section 4: 5-Stage Delivery Journey */}
        <ProjectJourneyStrip />
      </main>

      <PublicFooter />
    </div>
  );
}
