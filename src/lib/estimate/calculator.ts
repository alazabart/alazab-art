export type UnitType = "apartment" | "villa" | "office" | "commercial";
export type SiteCondition = "core_shell" | "renovation" | "light_refresh";
export type FinishingTier = "economy" | "super_lux" | "ultra_lux";
export type AddonId = "design_3d" | "smart_home" | "hvac_duct" | "custom_wood";
export type ArchStyleId = "modern" | "neoclassic" | "minimal" | "commercial";

export interface EstimateInput {
  unitType: UnitType;
  condition: SiteCondition;
  areaSqm: number;
  tier: FinishingTier;
  addons: AddonId[];
  style?: ArchStyleId;
}

export interface CostBreakdownSlice {
  id: string;
  labelAr: string;
  labelEn: string;
  percent: number;
  minCost: number;
  maxCost: number;
  color: string;
}

export interface EstimateResult {
  areaSqm: number;
  perSqmMin: number;
  perSqmMax: number;
  minTotal: number;
  maxTotal: number;
  addonsMin: number;
  addonsMax: number;
  durationWeeksMin: number;
  durationWeeksMax: number;
  breakdown: CostBreakdownSlice[];
}

export const UNIT_TYPES: Array<{
  id: UnitType;
  labelAr: string;
  labelEn: string;
  multiplier: number;
  defaultArea: number;
}> = [
  {
    id: "apartment",
    labelAr: "شقة سكنية",
    labelEn: "Apartment",
    multiplier: 1.0,
    defaultArea: 160,
  },
  {
    id: "villa",
    labelAr: "فيلا / دوبلكس",
    labelEn: "Villa / Duplex",
    multiplier: 1.12,
    defaultArea: 320,
  },
  { id: "office", labelAr: "مكتب إداري", labelEn: "Office", multiplier: 1.05, defaultArea: 180 },
  {
    id: "commercial",
    labelAr: "تجاري / عيادة",
    labelEn: "Commercial / Clinic",
    multiplier: 1.18,
    defaultArea: 140,
  },
];

export const SITE_CONDITIONS: Array<{
  id: SiteCondition;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  multiplier: number;
  durationMultiplier: number;
}> = [
  {
    id: "core_shell",
    labelAr: "طوب أحمر / نصف تشطيب",
    labelEn: "Core & Shell",
    descAr: "تأسيس كامل من الصفر (سباكة، كهرباء، محارة، أرضيات)",
    descEn: "Full MEP rough-in, plastering, and complete finishing",
    multiplier: 1.0,
    durationMultiplier: 1.0,
  },
  {
    id: "renovation",
    labelAr: "تجديد وترميم شامل",
    labelEn: "Full Renovation",
    descAr: "تكسير وإزالة القديم، إعادة تأسيس وتشطيب حديث",
    descEn: "Demolition, MEP upgrades, and contemporary remodel",
    multiplier: 1.15,
    durationMultiplier: 1.15,
  },
  {
    id: "light_refresh",
    labelAr: "تحديث ديكوري سريع",
    labelEn: "Cosmetic Refresh",
    descAr: "دهانات، إضاءة، تجديد حوائط ولمسات نهائية بدون تكسير",
    descEn: "Painting, lighting, wall treatments without demolition",
    multiplier: 0.42,
    durationMultiplier: 0.5,
  },
];

/** Indicative base rates per m² in EGP — aligned with AzaBotCalculatorCard. */
export const FINISHING_TIERS: Array<{
  id: FinishingTier;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  minRate: number;
  maxRate: number;
}> = [
  {
    id: "economy",
    labelAr: "تشطيب عملي",
    labelEn: "Essential",
    descAr: "تأسيس هندسي معتمد وخامات متوازنة عالية الاعتمادية",
    descEn: "Certified MEP basics with balanced, durable materials",
    minRate: 4500,
    maxRate: 6500,
  },
  {
    id: "super_lux",
    labelAr: "سوبر لوكس",
    labelEn: "Super Lux",
    descAr: "بورسلين كبير، أسقف جبسية بإضاءة مخفية، وخامات منتقاة",
    descEn: "Large-format porcelain, concealed lighting, curated finishes",
    minRate: 7500,
    maxRate: 11000,
  },
  {
    id: "ultra_lux",
    labelAr: "ألترا لوكس",
    labelEn: "Ultra Lux",
    descAr: "تصميم مخصص، رخام وتجليد خشبي، وتفاصيل معمارية فاخرة",
    descEn: "Bespoke detailing, marble & fluted timber, luxury fittings",
    minRate: 12000,
    maxRate: 18500,
  },
];

export const ESTIMATE_ADDONS: Array<{
  id: AddonId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  minPerSqm: number;
  maxPerSqm: number;
  extraWeeks: number;
}> = [
  {
    id: "design_3d",
    labelAr: "تصميم داخلي ومجسمات 3D",
    labelEn: "Interior Design & 3D Views",
    descAr: "مخططات توزيع، لقطات واقعية، وجدول خامات معتمد",
    descEn: "Layouts, photoreal renders, and approved material boards",
    minPerSqm: 350,
    maxPerSqm: 650,
    extraWeeks: 2,
  },
  {
    id: "hvac_duct",
    labelAr: "تأسيس تكييف كونسيلد / مخفي",
    labelEn: "Concealed HVAC Rough-In",
    descAr: "مجاري هواء، عزل، وفتحات جريلات معمارية مدمجة",
    descEn: "Ducting, insulation, and recessed architectural diffusers",
    minPerSqm: 900,
    maxPerSqm: 1450,
    extraWeeks: 1,
  },
  {
    id: "smart_home",
    labelAr: "تحكم ذكي وإضاءة متكاملة",
    labelEn: "Smart Home & Lighting",
    descAr: "مفاتيح ذكية، سيناريوهات إضاءة، وتحكم عبر الهاتف",
    descEn: "Smart switches, lighting scenes, and mobile control",
    minPerSqm: 700,
    maxPerSqm: 1200,
    extraWeeks: 1,
  },
  {
    id: "custom_wood",
    labelAr: "تجليد خشبي وخزائن مخصصة",
    labelEn: "Custom Millwork & Panelling",
    descAr: "حوائط شرائح خشبية، مكتبات، وتفاصيل نجارة حسب المقاس",
    descEn: "Fluted wood walls, built-ins, and tailored cabinetry",
    minPerSqm: 1100,
    maxPerSqm: 1900,
    extraWeeks: 2,
  },
];

export const AREA_PRESETS = [100, 150, 220, 350, 500];

const BREAKDOWN_SHARES = [
  {
    id: "mep",
    labelAr: "التأسيس (سباكة وكهرباء ومحارة)",
    labelEn: "MEP & Rough-In",
    percent: 26,
    color: "#1E3A8A",
  },
  {
    id: "floors",
    labelAr: "الأرضيات والتكسيات",
    labelEn: "Flooring & Cladding",
    percent: 24,
    color: "#F27D16",
  },
  {
    id: "decor",
    labelAr: "الأسقف والدهانات والإضاءة",
    labelEn: "Ceilings, Paint & Lighting",
    percent: 20,
    color: "#D97706",
  },
  {
    id: "wood",
    labelAr: "النجارة والأبواب والألومنيوم",
    labelEn: "Doors, Joinery & Glazing",
    percent: 18,
    color: "#475569",
  },
  {
    id: "supervision",
    labelAr: "الإشراف الهندسي والضمان",
    labelEn: "Supervision & Warranty",
    percent: 12,
    color: "#0F766E",
  },
] as const;

export function clampArea(raw: number): number {
  if (!Number.isFinite(raw)) return 150;
  return Math.max(20, Math.min(5000, Math.round(raw)));
}

export function calculateProjectEstimate(input: EstimateInput): EstimateResult {
  const areaSqm = clampArea(input.areaSqm);
  const unit = UNIT_TYPES.find((u) => u.id === input.unitType) ?? UNIT_TYPES[0]!;
  const condition = SITE_CONDITIONS.find((c) => c.id === input.condition) ?? SITE_CONDITIONS[0]!;
  const tier = FINISHING_TIERS.find((t) => t.id === input.tier) ?? FINISHING_TIERS[1]!;

  const factor = unit.multiplier * condition.multiplier;
  const baseMinSqm = Math.round((tier.minRate * factor) / 50) * 50;
  const baseMaxSqm = Math.round((tier.maxRate * factor) / 50) * 50;

  let addonsMinSqm = 0;
  let addonsMaxSqm = 0;
  let extraWeeks = 0;
  const uniqueAddons = new Set(input.addons);
  for (const addon of ESTIMATE_ADDONS) {
    if (uniqueAddons.has(addon.id)) {
      addonsMinSqm += addon.minPerSqm;
      addonsMaxSqm += addon.maxPerSqm;
      extraWeeks += addon.extraWeeks;
    }
  }

  const perSqmMin = baseMinSqm + addonsMinSqm;
  const perSqmMax = baseMaxSqm + addonsMaxSqm;
  const minTotal = Math.round((areaSqm * perSqmMin) / 1000) * 1000;
  const maxTotal = Math.round((areaSqm * perSqmMax) / 1000) * 1000;
  const addonsMin = Math.round((areaSqm * addonsMinSqm) / 1000) * 1000;
  const addonsMax = Math.round((areaSqm * addonsMaxSqm) / 1000) * 1000;

  const baseWeeks = Math.max(5, Math.round((areaSqm / 28 + 4) * condition.durationMultiplier));
  const durationWeeksMin = Math.max(3, baseWeeks + Math.floor(extraWeeks * 0.6));
  const durationWeeksMax = Math.max(durationWeeksMin + 2, baseWeeks + 4 + extraWeeks);

  const breakdown: CostBreakdownSlice[] = BREAKDOWN_SHARES.map((slice) => ({
    id: slice.id,
    labelAr: slice.labelAr,
    labelEn: slice.labelEn,
    percent: slice.percent,
    minCost: Math.round((minTotal * slice.percent) / 100 / 1000) * 1000,
    maxCost: Math.round((maxTotal * slice.percent) / 100 / 1000) * 1000,
    color: slice.color,
  }));

  return {
    areaSqm,
    perSqmMin,
    perSqmMax,
    minTotal,
    maxTotal,
    addonsMin,
    addonsMax,
    durationWeeksMin,
    durationWeeksMax,
    breakdown,
  };
}

export function formatEgp(amount: number, lang: "ar" | "en"): string {
  return amount.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", {
    maximumFractionDigits: 0,
  });
}

export function buildEstimateSummary(
  input: EstimateInput,
  result: EstimateResult,
  lang: "ar" | "en",
): string {
  const unit = UNIT_TYPES.find((u) => u.id === input.unitType) ?? UNIT_TYPES[0]!;
  const condition = SITE_CONDITIONS.find((c) => c.id === input.condition) ?? SITE_CONDITIONS[0]!;
  const tier = FINISHING_TIERS.find((t) => t.id === input.tier) ?? FINISHING_TIERS[1]!;
  const addonNames = ESTIMATE_ADDONS.filter((a) => input.addons.includes(a.id)).map((a) =>
    lang === "ar" ? a.labelAr : a.labelEn,
  );

  if (lang === "ar") {
    return [
      "ملخص تقدير مشروع — العزب ارت (ALAZAB ART)",
      `نوع الوحدة: ${unit.labelAr}`,
      `حالة الموقع: ${condition.labelAr}`,
      `المساحة: ${result.areaSqm} م²`,
      `مستوى التشطيب: ${tier.labelAr}`,
      addonNames.length > 0 ? `بنود إضافية: ${addonNames.join("، ")}` : "بنود إضافية: بدون",
      `التكلفة التقديرية: ${formatEgp(result.minTotal, "ar")} – ${formatEgp(result.maxTotal, "ar")} ج.م`,
      `المدة المتوقعة: ${result.durationWeeksMin} – ${result.durationWeeksMax} أسبوعاً`,
      "أرغب في تحديد موعد معاينة هندسية وعرض سعر تفصيلي.",
    ].join("\n");
  }

  return [
    "Project Estimate Summary — ALAZAB ART",
    `Unit Type: ${unit.labelEn}`,
    `Condition: ${condition.labelEn}`,
    `Area: ${result.areaSqm} m²`,
    `Finishing Tier: ${tier.labelEn}`,
    addonNames.length > 0 ? `Add-ons: ${addonNames.join(", ")}` : "Add-ons: None",
    `Estimated Range: ${formatEgp(result.minTotal, "en")} – ${formatEgp(result.maxTotal, "en")} EGP`,
    `Estimated Timeline: ${result.durationWeeksMin} – ${result.durationWeeksMax} weeks`,
    "I would like to schedule an engineering site visit and detailed quotation.",
  ].join("\n");
}
