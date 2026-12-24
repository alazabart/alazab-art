import { useState } from "react";
import { useLang } from "@/lib/i18n";

interface JourneyStep {
  num: string;
  titleAr: string;
  titleEn: string;
  durationAr: string;
  durationEn: string;
  summaryAr: string;
  summaryEn: string;
  deliverableAr: string;
  deliverableEn: string;
}

const JOURNEY_STEPS: JourneyStep[] = [
  {
    num: "01",
    titleAr: "المعاينة والاستماع",
    titleEn: "Site Visit & Brief",
    durationAr: "خلال 48 ساعة",
    durationEn: "Within 48 hours",
    summaryAr:
      "زيارة هندسية للموقع لرفع المقاسات الفعلية، فحص التأسيسات، وفهم أسلوب حياتك وميزانيتك.",
    summaryEn:
      "On-site survey to measure exact dimensions, inspect MEP systems, and map your lifestyle goals.",
    deliverableAr: "تقرير حالة الموقع + مقترح خطة العمل",
    deliverableEn: "Site condition note + preliminary scope plan",
  },
  {
    num: "02",
    titleAr: "التصميم والمجسم 3D",
    titleEn: "Concept & 3D Views",
    durationAr: "2–3 أسابيع",
    durationEn: "2–3 weeks",
    summaryAr:
      "توزيع معماري مدروس للمساحات مع لقطات ثلاثية الأبعاد واقعية ولوحة خامات ملموسة قبل بدء أي تكسير.",
    summaryEn:
      "Optimized floor plans paired with photorealistic 3D renders and approved material palettes.",
    deliverableAr: "مخططات معتمدة + لقطات 3D تفاعلية",
    deliverableEn: "Approved drawings + interactive 3D views",
  },
  {
    num: "03",
    titleAr: "المقايسة والجدول الزمني",
    titleEn: "BOQ & Contract",
    durationAr: "أسبوع واحد",
    durationEn: "1 week",
    summaryAr:
      "جدول كميات ومواصفات واضح بالبنود والأسعار، مرتبط بجدول دفعات ومراحل تسليم زمنية محددة.",
    summaryEn:
      "Line-item bill of quantities tied to transparent milestones, pricing, and warranty terms.",
    deliverableAr: "عقد هندسي مفصّل + جدول زمني ملزم",
    deliverableEn: "Itemized contract + fixed milestone schedule",
  },
  {
    num: "04",
    titleAr: "التنفيذ والإشراف الهندسي",
    titleEn: "Build & Supervision",
    durationAr: "حسب المساحة",
    durationEn: "Scope-based",
    summaryAr: "تنفيذ منضبط بفرق متخصصة مع تقارير مصوّرة دورية وتوثيق كامل داخل بوابة ملفات مشروعك.",
    summaryEn:
      "Disciplined site execution with photo progress logs archived inside your project portal.",
    deliverableAr: "تقارير إنجاز أسبوعية + فحص جودة بكل مرحلة",
    deliverableEn: "Weekly progress reports + stage QA checks",
  },
  {
    num: "05",
    titleAr: "الاستلام والضمان",
    titleEn: "Handover & Warranty",
    durationAr: "تسليم مفتاح",
    durationEn: "Turnkey",
    summaryAr:
      "مراجعة نهائية دقيقة لكل تفصيلة مع تسليم ملف المخططات التنفيذية وشهادة الضمان المعتمدة.",
    summaryEn:
      "Detailed snagging walkthrough followed by as-built documentation and certified warranty.",
    deliverableAr: "محضر استلام + ملف As-Built + ضمان",
    deliverableEn: "Handover record + as-built set + warranty",
  },
];

export function ProjectJourneyStrip() {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const [activeIndex, setActiveIndex] = useState(0);
  const current = JOURNEY_STEPS[activeIndex] ?? JOURNEY_STEPS[0]!;

  return (
    <section
      id="journey"
      aria-labelledby="journey-heading"
      className="border-t border-border bg-background-alt/60"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2
            id="journey-heading"
            className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl text-balance"
          >
            {isArabic
              ? "كيف يبدأ مشروعك حتى استلام المفتاح"
              : "From first visit to turnkey handover"}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            {isArabic
              ? "خمس مراحل واضحة وموثّقة تمنحك رؤية كاملة للتكلفة والوقت والجودة في كل خطوة."
              : "Five documented stages giving you full visibility into cost, schedule, and quality."}
          </p>
        </div>

        {/* Horizontal Step Selector */}
        <div
          role="tablist"
          aria-label={isArabic ? "مراحل تنفيذ المشروع" : "Project delivery stages"}
          className="mt-8 grid gap-2 sm:grid-cols-5"
        >
          {JOURNEY_STEPS.map((step, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={step.num}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIndex(idx)}
                className={`flex flex-col items-start rounded-xl border p-4 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16] ${
                  active
                    ? "border-[#F27D16] bg-card"
                    : "border-border/80 bg-transparent hover:bg-card/60"
                }`}
              >
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    active ? "text-[#F27D16]" : "text-muted-foreground"
                  }`}
                >
                  {step.num}
                </span>
                <span className="mt-1.5 text-sm font-bold text-foreground">
                  {isArabic ? step.titleAr : step.titleEn}
                </span>
                <span className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {isArabic ? step.durationAr : step.durationEn}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Stage Detail Panel */}
        <div className="mt-5 grid gap-6 rounded-2xl border border-border bg-card p-6 sm:grid-cols-12 sm:items-center sm:p-8">
          <div className="sm:col-span-8 space-y-2">
            <p className="font-mono text-xs font-semibold tabular-nums text-[#F27D16]">
              {current.num}. {isArabic ? current.durationAr : current.durationEn}
            </p>
            <h3 className="text-xl font-bold text-foreground">
              {isArabic ? current.titleAr : current.titleEn}
            </h3>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
              {isArabic ? current.summaryAr : current.summaryEn}
            </p>
          </div>
          <div className="sm:col-span-4 border-t border-border pt-4 sm:border-t-0 sm:border-s sm:pt-0 sm:ps-6">
            <p className="text-xs text-muted-foreground">
              {isArabic ? "المخرجات المعتمدة" : "Key deliverable"}
            </p>
            <p className="mt-1 text-sm font-semibold leading-6 text-foreground">
              {isArabic ? current.deliverableAr : current.deliverableEn}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
