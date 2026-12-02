import { useState } from "react";
import { ArrowLeft, ArrowRight, Wrench } from "lucide-react";

export interface WorkScopeItem {
  id: string;
  num: string;
  iconSrc: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  highlightAr?: string;
  highlightEn?: string;
}

export const GENERAL_WORK_SCOPES: readonly WorkScopeItem[] = [
  {
    id: "civil",
    num: "01",
    iconSrc: "/assets/aistudio/civil_5771a20d.png",
    titleAr: "الأعمال المدنية",
    titleEn: "Civil Works",
    summaryAr: "الهياكل الإنشائية والأساسات وأعمال المباني والتجهيزات الموقعية بدقة هندسية كاملة.",
    summaryEn: "Structural frameworks, foundations, masonry, and site civil engineering works.",
    highlightAr: "يشمل الأعمال الخرسانية والمعدنية",
    highlightEn: "Including steel and concrete works",
  },
  {
    id: "finishing",
    num: "02",
    iconSrc: "/assets/aistudio/high-end_finishing_3e8371ad.png",
    titleAr: "التشطيبات الفاخرة",
    titleEn: "High-End Finishing",
    summaryAr:
      "أعمال الرخام والأخشاب والدهانات والديكورات المعمارية وفق أعلى معايير الجودة والجمال.",
    summaryEn: "Architectural stone, joinery, specialist coatings, and bespoke interior fit-outs.",
  },
  {
    id: "landscape",
    num: "03",
    iconSrc: "/assets/aistudio/landscape_15d530d3.png",
    titleAr: "أعمال تنسيق المواقع (اللاندسكيب)",
    titleEn: "Landscape Works",
    summaryAr: "تصميم وتنفيذ المساحات الخارجية والحدائق والممرات والإضاءة الخارجية وشبكات الري.",
    summaryEn: "Hardscape, softscape, pathways, architectural exterior lighting, and irrigation.",
  },
  {
    id: "networking",
    num: "04",
    iconSrc: "/assets/aistudio/networking_2e3eb004.png",
    titleAr: "شبكات الاتصالات والبيانات",
    titleEn: "Networking Works",
    summaryAr: "تأسيس شبكات الألياف الضوئية والبيانات والتيار الخفيف وغرف الخوادم وأنظمة المراقبة.",
    summaryEn: "Structured cabling, fiber-optic backbones, low-current systems, and server rooms.",
  },
  {
    id: "electrical",
    num: "05",
    iconSrc: "/assets/aistudio/electrical_5508f3a8.png",
    titleAr: "الأعمال الكهربائية",
    titleEn: "Electrical Works",
    summaryAr:
      "لوحات التوزيع، وتمديدات القوى، والإنارة المعمارية، وأنظمة التأريض والطاقة الاحتياطية.",
    summaryEn: "Power distribution panels, architectural lighting, earthing, and backup power.",
    highlightAr: "يشمل حلول ترشيد استهلاك الطاقة",
    highlightEn: "Including energy saving solutions",
  },
  {
    id: "plumbing",
    num: "06",
    iconSrc: "/assets/aistudio/plumbing_771b32c7.png",
    titleAr: "أعمال السباكة",
    titleEn: "Plumbing Works",
    summaryAr: "شبكات التغذية والصرف الصحي ومحطات الرفع وأنظمة معالجة وتسخين المياه المعتمدة.",
    summaryEn: "Water supply, drainage networks, booster pumps, and certified sanitary systems.",
  },
  {
    id: "hvac",
    num: "07",
    iconSrc: "/assets/aistudio/hvac_a7c17a27.png",
    titleAr: "أنظمة التدفئة والتهوية وتكييف الهواء (HVAC)",
    titleEn: "HVAC Works",
    summaryAr:
      "تصميم وتركيب التكييف المركزي وVRF ومجاري الهواء والتهوية الميكانيكية عالية الكفاءة.",
    summaryEn: "Central chilled water, VRF/VRV, ducting, and high-efficiency ventilation systems.",
  },
  {
    id: "fire-fighting",
    num: "08",
    iconSrc: "/assets/aistudio/fire-fighting_3786cc74.png",
    titleAr: "أنظمة مكافحة الحريق",
    titleEn: "Fire Fighting Works",
    summaryAr: "شبكات الرش الآلي، ومضخات الحريق، وأنظمة الإنذار المبكر والإطفاء بالغاز وفق الكود.",
    summaryEn:
      "Automatic sprinklers, fire pumps, early detection alarms, and clean-agent suppression.",
  },
  {
    id: "smart-home",
    num: "09",
    iconSrc: "/assets/aistudio/smart-home_123b6337.png",
    titleAr: "حلول المنازل الذكية",
    titleEn: "Smart Home Solutions",
    summaryAr:
      "أتمتة الإضاءة والتكييف والستائر والأمان والتحكم الذكي المتكامل لرفع الراحة وكفاءة الطاقة.",
    summaryEn:
      "Integrated lighting, climate, shading, access automation, and smart energy control.",
  },
] as const;

function ScopeIconTile({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="grid size-16 shrink-0 place-items-center rounded-xl border border-border/80 bg-secondary/45 p-2.5 transition-colors duration-200 group-hover:border-[#F27D16]/50 group-hover:bg-[#F27D16]/10">
      {failed ? (
        <Wrench className="size-7 text-foreground/80" aria-hidden="true" />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-11 object-contain transition-transform duration-200 group-hover:scale-105 dark:invert"
        />
      )}
    </span>
  );
}

export function ServicesScopeSection({
  isArabic,
  dir,
  onRequestQuote,
}: {
  isArabic: boolean;
  dir: "rtl" | "ltr";
  onRequestQuote: (serviceTitle?: string) => void;
}) {
  const DirArrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="border-b border-border bg-card py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Part 1: Comprehensive Services & "What We Deliver" Editorial Split */}
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Start Column: Headline + 17+ Years Proof Anchor */}
          <div className="space-y-5 lg:col-span-5">
            <p className="text-xs font-semibold text-[#F27D16]">
              {isArabic ? "ماذا نقدم؟" : "What We Deliver"}
            </p>
            <h2
              id="services-heading"
              className="font-display text-3xl font-bold leading-tight tracking-tight text-foreground text-balance sm:text-4xl"
            >
              {isArabic ? "خدمات متكاملة وشاملة" : "Comprehensive Integrated Services"}
            </h2>
            <p className="text-base leading-8 text-muted-foreground">
              {isArabic
                ? "بدءاً من مشاريع التجديد ووصولاً إلى الإنشاءات الجديدة بالكامل، تُعد «العزب» (Alazab) شريكك الأمثل في قطاع الإنشاءات. دعنا نبتكر معاً مساحةً تعكس هويتك وثقافتك!"
                : "From renovation projects to ground-up new construction, Alazab is your trusted construction partner. Let's create a space together that reflects your identity and culture."}
            </p>

            <div className="border-t border-border pt-6">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-4xl font-bold tabular-nums text-[#F27D16]">
                  17+
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {isArabic
                    ? "عاماً من الخبرة في إدارة وتنفيذ المشاريع الإنشائية"
                    : "Years of construction management & execution expertise"}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {isArabic
                  ? "ما قبل الإنشاء · تشطيبات فاخرة · تسليم في الموعد المحدد"
                  : "Pre-construction · High-end finishes · On-schedule handover"}
              </p>
            </div>
          </div>

          {/* End Column: Full Corporate Narrative & Execution Formula */}
          <div className="space-y-5 lg:col-span-7">
            <p className="text-base leading-8 text-foreground/90">
              {isArabic
                ? "في شركة «العزب» للإنشاءات، نصيغ ملامح مستقبل إدارة المشاريع الإنشائية في الوقت الراهن. نحن نقدم خدمات إنشائية متكاملة — بدءاً من مرحلة ما قبل الإنشاء ووصولاً إلى تسليم المشروع في الموعد المحدد — لنكون بذلك شركاء أعمالك، لا مجرد منفذين لمشاريعك."
                : "At Alazab Construction, we are shaping the future of construction project management today. We deliver turnkey construction services — from pre-construction planning to on-schedule handover — standing as your business partners, not merely project contractors."}
            </p>

            <p className="text-base leading-8 text-muted-foreground">
              {isArabic
                ? "بفضل خبرتنا الممتدة لأكثر من 17 عاماً في هذا المجال، نضمن تسريع وتيرة إنجاز مشاريعك، مع الالتزام التام بتلبية كافة متطلباتك بدقة عالية. نقدم لك تشطيبات فاخرة وحلولاً مبتكرة، مع الحرص على تقديم تجربة استثنائية للعميل طوال مراحل العمل."
                : "Backed by over 17 years of industry expertise, we accelerate project delivery while meeting every technical requirement with precision. We provide high-end finishes and innovative solutions, ensuring an exceptional client experience at every stage."}
            </p>

            <div className="border-t border-border pt-6 space-y-3">
              <h3 className="font-display text-xl font-bold tracking-tight text-foreground">
                {isArabic
                  ? "تميزٌ وكفاءةٌ في كل خطوة من خطوات التنفيذ."
                  : "Excellence and efficiency at every stage of execution."}
              </h3>
              <p className="text-sm leading-7 text-muted-foreground">
                {isArabic
                  ? "توفر «العزب» مجموعة واسعة من الخدمات التي تشكل معاً معادلةً ناجحةً لإدارة وتنفيذ مشاريعك الإنشائية بكفاءة عالية."
                  : "Alazab brings together a comprehensive suite of disciplines that form a proven formula for managing and executing your construction projects efficiently."}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onRequestQuote(
                      isArabic ? "مقاولات عامة متكاملة (تسليم مفتاح)" : "Full Turnkey Contracting",
                    )
                  }
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#111318] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#F27D16] hover:text-[#111318] dark:bg-[#F27D16] dark:text-[#111318] dark:hover:bg-[#ff8e2b] whitespace-nowrap"
                >
                  <span>{isArabic ? "اطلب عرض سعر لمشروعك" : "Request a Project Quote"}</span>
                  <DirArrow className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Part 2: General Work Scope (9 Specialized Disciplines + 2 Overarching Standards) */}
        <div className="mt-14 border-t border-border pt-12">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#F27D16]">
                {isArabic ? "نطاق أعمالنا العام" : "General Work Scope"}
              </p>
              <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {isArabic ? "نطاق أعمالنا العام يشمل:" : "Our general work scope includes:"}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
              <span className="text-foreground font-semibold">
                {isArabic
                  ? "* يشمل الأعمال الخرسانية والمعدنية"
                  : "* Including steel and concrete works"}
              </span>
              <span aria-hidden="true" className="text-border">
                ·
              </span>
              <span className="text-foreground font-semibold">
                {isArabic ? "حلول ترشيد استهلاك الطاقة" : "Including energy saving solutions"}
              </span>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {GENERAL_WORK_SCOPES.map((item) => {
              const primaryTitle = isArabic ? item.titleAr : item.titleEn;
              const secondaryTitle = isArabic ? item.titleEn : item.titleAr;
              const summary = isArabic ? item.summaryAr : item.summaryEn;
              const highlight = isArabic ? item.highlightAr : item.highlightEn;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onRequestQuote(primaryTitle)}
                  className="group flex flex-col justify-between rounded-xl border border-border bg-background p-6 text-start transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F27D16]/70 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <ScopeIconTile src={item.iconSrc} alt={primaryTitle} />
                      <span className="font-mono text-xs font-semibold tabular-nums text-muted-foreground transition-colors group-hover:text-[#F27D16]">
                        {item.num}
                      </span>
                    </div>

                    <h4 className="mt-5 font-display text-lg font-bold text-foreground">
                      {primaryTitle}
                    </h4>
                    <p
                      className="mt-0.5 text-xs font-medium text-muted-foreground"
                      dir={isArabic ? "ltr" : "rtl"}
                    >
                      {secondaryTitle}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{summary}</p>

                    {highlight && (
                      <p className="mt-2.5 text-xs font-semibold text-[#F27D16]">* {highlight}</p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-semibold text-muted-foreground transition-colors group-hover:text-[#F27D16]">
                    <span>
                      {isArabic ? "اطلب تسعير هذا التخصص" : "Request quote for this scope"}
                    </span>
                    <DirArrow className="size-3.5" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
