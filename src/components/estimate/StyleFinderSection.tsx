import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useLang } from "@/lib/i18n";
import type { ArchStyleId, FinishingTier, UnitType } from "@/lib/estimate/calculator";
import modernImg from "@/assets/images/arch_style_modern_1798051841895.jpg";
import neoclassicImg from "@/assets/images/arch_style_neoclassic_1798051839666.jpg";
import minimalImg from "@/assets/images/arch_style_minimal_1798051840798.jpg";
import commercialImg from "@/assets/images/arch_style_commercial_1798051841807.jpg";

export interface StylePreset {
  id: ArchStyleId;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  materialsAr: string;
  materialsEn: string;
  recommendedTier: FinishingTier;
  recommendedUnit: UnitType;
  tierLabelAr: string;
  tierLabelEn: string;
  leadWeeksAr: string;
  leadWeeksEn: string;
  image: string;
}

export const ARCH_STYLE_PRESETS: StylePreset[] = [
  {
    id: "modern",
    titleAr: "مودرن دافئ",
    titleEn: "Warm Modern",
    subtitleAr: "خطوط معمارية نظيفة مع خامات طبيعية دافئة وإضاءة غامرة",
    subtitleEn: "Clean architectural lines balanced with natural timber and warm daylight",
    materialsAr: "ترافرتين مصقول · جوز طبيعي · برونز مطفأ",
    materialsEn: "Honed travertine · Walnut millwork · Brushed bronze",
    recommendedTier: "super_lux",
    recommendedUnit: "villa",
    tierLabelAr: "سوبر لوكس",
    tierLabelEn: "Super Lux",
    leadWeeksAr: "12–16 أسبوعاً",
    leadWeeksEn: "12–16 weeks",
    image: modernImg,
  },
  {
    id: "neoclassic",
    titleAr: "نيو كلاسيك معاصر",
    titleEn: "Contemporary Neo-Classic",
    subtitleAr: "توازن راقٍ بين البانوهات الهادئة والنسب الكلاسيكية المتجددة",
    subtitleEn: "Timeless wall molding proportions paired with bright, airy finishes",
    materialsAr: "بانوهات جبس · باركيه هيرينجبون · رخام كريمي",
    materialsEn: "Plaster boiserie · Herringbone oak · Cream marble",
    recommendedTier: "ultra_lux",
    recommendedUnit: "apartment",
    tierLabelAr: "ألترا لوكس",
    tierLabelEn: "Ultra Lux",
    leadWeeksAr: "14–18 أسبوعاً",
    leadWeeksEn: "14–18 weeks",
    image: neoclassicImg,
  },
  {
    id: "minimal",
    titleAr: "مينيمال هادئ",
    titleEn: "Architectural Minimal",
    subtitleAr: "مساحات صافية وأقواس منحوتة تعزّز الهدوء والضوء الطبيعي",
    subtitleEn: "Sculptural arches and calm monochrome surfaces shaped by sunlight",
    materialsAr: "مايكروسمنت · دهان جيري · كتان طبيعي",
    materialsEn: "Microcement · Limewash plaster · Natural bouclé",
    recommendedTier: "super_lux",
    recommendedUnit: "apartment",
    tierLabelAr: "سوبر لوكس",
    tierLabelEn: "Super Lux",
    leadWeeksAr: "10–14 أسبوعاً",
    leadWeeksEn: "10–14 weeks",
    image: minimalImg,
  },
  {
    id: "commercial",
    titleAr: "تجاري وإداري فاخر",
    titleEn: "Executive & Commercial",
    subtitleAr: "هوية مكانية واثقة للمكاتب والعيادات والمساحات التجارية",
    subtitleEn: "Confident spatial identity tailored for offices, clinics, and studios",
    materialsAr: "شرائح بلوط مدخن · حجر منحوت · حديد أسود مطفأ",
    materialsEn: "Smoked oak slats · Sculpted stone · Matte steel",
    recommendedTier: "ultra_lux",
    recommendedUnit: "commercial",
    tierLabelAr: "ألترا لوكس",
    tierLabelEn: "Ultra Lux",
    leadWeeksAr: "10–15 أسبوعاً",
    leadWeeksEn: "10–15 weeks",
    image: commercialImg,
  },
];

interface StyleFinderSectionProps {
  selectedStyle: ArchStyleId;
  onApplyStyle: (preset: StylePreset) => void;
}

export function StyleFinderSection({ selectedStyle, onApplyStyle }: StyleFinderSectionProps) {
  const { lang, dir } = useLang();
  const isArabic = lang === "ar";
  const DirArrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activePreset =
    ARCH_STYLE_PRESETS.find((s) => s.id === selectedStyle) ?? ARCH_STYLE_PRESETS[0]!;

  return (
    <section
      id="style-finder"
      aria-labelledby="style-finder-heading"
      className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h2
            id="style-finder-heading"
            className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl text-balance"
          >
            {isArabic
              ? "اختر الطابع المعماري الأقرب لذوقك"
              : "Choose the architectural direction that fits your vision"}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            {isArabic
              ? "اضغط على أي طراز لمعرفة الخامات المقترحة وتطبيقه تلقائياً في حاسبة التكلفة أعلاه."
              : "Select any direction to inspect its material palette and apply it directly to the estimator."}
          </p>
        </div>
        <Link
          to="/portfolio"
          className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-[#F27D16] hover:underline whitespace-nowrap shrink-0"
        >
          <span>{isArabic ? "شاهد مشاريع مشابهة في المعرض" : "Explore similar works"}</span>
          <DirArrow className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {/* 4 Editorial Style Cards */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {ARCH_STYLE_PRESETS.map((preset) => {
          const isSelected = preset.id === selectedStyle;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyStyle(preset)}
              aria-pressed={isSelected}
              className={`group flex flex-col overflow-hidden rounded-2xl border text-start transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16] ${
                isSelected
                  ? "border-[#F27D16] bg-card shadow-md"
                  : "border-border bg-card hover:border-[#F27D16]/60"
              }`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                {failedImages[preset.id] ? (
                  <div className="grid h-full w-full place-items-center bg-gradient-to-br from-muted to-secondary text-sm font-semibold text-foreground/70">
                    {isArabic ? preset.titleAr : preset.titleEn}
                  </div>
                ) : (
                  <img
                    src={preset.image}
                    alt={isArabic ? preset.titleAr : preset.titleEn}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, [preset.id]: true }))}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                )}
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    {isArabic ? preset.titleAr : preset.titleEn}
                  </h3>
                  {isSelected && (
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[#F27D16] text-[#111318]">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
                  {isArabic ? preset.subtitleAr : preset.subtitleEn}
                </p>
                <div className="mt-auto flex items-center gap-2 pt-3 text-xs text-muted-foreground">
                  <span>{isArabic ? preset.tierLabelAr : preset.tierLabelEn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {isArabic ? preset.leadWeeksAr : preset.leadWeeksEn}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quiet Editorial Summary Strip for Selected Style */}
      <div className="mt-6 flex flex-col gap-4 border-t border-b border-border py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            {isArabic ? "الطابع المختار حالياً" : "Selected architectural direction"}
          </p>
          <p className="text-base font-semibold text-foreground">
            {isArabic ? activePreset.titleAr : activePreset.titleEn}
            <span className="mx-2 text-muted-foreground" aria-hidden="true">
              ·
            </span>
            <span className="text-sm font-normal text-muted-foreground">
              {isArabic ? activePreset.materialsAr : activePreset.materialsEn}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onApplyStyle(activePreset)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111318] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1f2430] dark:bg-[#F27D16] dark:text-[#111318] dark:hover:bg-[#ff8e2b] whitespace-nowrap shrink-0"
        >
          <span>{isArabic ? "تطبيق في حاسبة التكلفة" : "Apply to estimator"}</span>
          <DirArrow className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
