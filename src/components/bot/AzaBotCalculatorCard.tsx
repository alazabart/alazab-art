import { useMemo, useState } from "react";
import { ArrowRight, Calculator, Send } from "lucide-react";
import { useLang, useTx } from "@/lib/i18n";

export interface AzaBotCalculatorCardProps {
  onRequestQuote: (summaryPrompt: string) => void;
  onClose: () => void;
}

type FinishingTier = "economy" | "super_lux" | "ultra_lux";

const AREA_PRESETS = [100, 150, 220, 350];

const TIER_RATES: Record<
  FinishingTier,
  { min: number; max: number; labelAr: string; labelEn: string; descAr: string; descEn: string }
> = {
  economy: {
    min: 4500,
    max: 6500,
    labelAr: "تشطيب عملي",
    labelEn: "Essential",
    descAr: "تأسيس جيد وخامات متوازنة عملية",
    descEn: "Solid MEP & balanced materials",
  },
  super_lux: {
    min: 7500,
    max: 11000,
    labelAr: "سوبر لوكس",
    labelEn: "Super Lux",
    descAr: "تشطيب راقٍ وخامات معتمدة وإضاءة حديثة",
    descEn: "Refined finishes & modern lighting",
  },
  ultra_lux: {
    min: 12000,
    max: 18500,
    labelAr: "ألترا لوكس",
    labelEn: "Ultra Lux",
    descAr: "تصميم مخصص، رخام، وإضاءة ذكية متكاملة",
    descEn: "Bespoke design, marble & smart lighting",
  },
};

export function AzaBotCalculatorCard({ onRequestQuote, onClose }: AzaBotCalculatorCardProps) {
  const tx = useTx();
  const { lang } = useLang();
  const [area, setArea] = useState("150");
  const [tier, setTier] = useState<FinishingTier>("super_lux");

  const numericArea = useMemo(() => {
    const n = Number(area);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 50000) : 0;
  }, [area]);

  const estimate = useMemo(() => {
    const rates = TIER_RATES[tier];
    return {
      min: Math.round(numericArea * rates.min),
      max: Math.round(numericArea * rates.max),
      rates,
    };
  }, [numericArea, tier]);

  const formatEgp = (val: number) =>
    val.toLocaleString(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0 });

  const handleSubmit = () => {
    if (numericArea <= 0) return;
    const prompt =
      lang === "ar"
        ? `أريد عرض سعر تفصيلي لمشروع تشطيب بمساحة ${numericArea} م² ومستوى «${estimate.rates.labelAr}» (التقدير الاسترشادي المبدئي: من ${formatEgp(estimate.min)} إلى ${formatEgp(estimate.max)} ج.م).`
        : `I'd like a formal finishing quotation for a ${numericArea} m² space at "${estimate.rates.labelEn}" tier (indicative range: ${formatEgp(estimate.min)} – ${formatEgp(estimate.max)} EGP).`;
    onRequestQuote(prompt);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#FAF9F5] dark:bg-[#0A0E24]">
      {/* Sub-panel Top Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#111738] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Calculator className="size-4 text-[#FFB900] shrink-0" />
          <h3 className="text-xs font-bold text-[#060A52] dark:text-white truncate">
            {tx("حاسبة تكلفة التشطيب", "Finishing Cost Estimator")}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
        >
          <ArrowRight className="size-3.5 ltr:rotate-180" />
          {tx("المحادثة", "Back")}
        </button>
      </div>

      {/* Scrollable Estimator Form */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="azabot-calc-area"
              className="text-xs font-semibold text-[#060A52] dark:text-white"
            >
              {tx("المساحة الإجمالية (م²)", "Total Area (m²)")}
            </label>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {tx("اختر أو اكتب", "Pick or enter")}
            </span>
          </div>
          <input
            id="azabot-calc-area"
            type="number"
            min={10}
            max={50000}
            value={area}
            onChange={(e) => setArea(e.target.value)}
            dir="ltr"
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141A3A] px-3.5 text-sm font-bold tabular-nums text-[#060A52] dark:text-white focus:outline-none focus:border-[#FFB900]"
          />
          <div className="grid grid-cols-4 gap-1.5">
            {AREA_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setArea(String(preset))}
                className={`h-8 rounded-lg text-[11px] font-semibold tabular-nums border transition-colors ${
                  Number(area) === preset
                    ? "border-[#FFB900] bg-[#FFF9E6] dark:bg-[#FFB900]/15 text-[#060A52] dark:text-[#FFB900]"
                    : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141A3A] text-slate-600 dark:text-slate-300 hover:border-[#FFB900]/60"
                }`}
              >
                {preset} {tx("م²", "m²")}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#060A52] dark:text-white">
            {tx("مستوى التشطيب", "Finishing Tier")}
          </p>
          <div className="space-y-2">
            {(Object.keys(TIER_RATES) as FinishingTier[]).map((key) => {
              const info = TIER_RATES[key];
              const active = tier === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTier(key)}
                  className={`w-full rounded-xl border p-3 text-start transition-colors ${
                    active
                      ? "border-[#FFB900] bg-[#FFF9E6] dark:bg-[#FFB900]/12"
                      : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141A3A] hover:border-[#FFB900]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#060A52] dark:text-white">
                      {lang === "ar" ? info.labelAr : info.labelEn}
                    </span>
                    <span className="text-[11px] font-semibold text-[#B37E00] dark:text-[#FFB900] tabular-nums">
                      {formatEgp(info.min)} – {formatEgp(info.max)} / {tx("م²", "m²")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === "ar" ? info.descAr : info.descEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Result Footer */}
      <div className="p-3.5 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D122B] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {tx("التكلفة التقديرية الاسترشادية", "Indicative Estimate")}
            </p>
            <p className="text-sm font-bold text-[#060A52] dark:text-[#FFB900] tabular-nums truncate">
              {numericArea > 0
                ? `${formatEgp(estimate.min)} – ${formatEgp(estimate.max)} ${tx("ج.م", "EGP")}`
                : tx("أدخل مساحة صحيحة", "Enter valid area")}
            </p>
          </div>
          <button
            type="button"
            disabled={numericArea <= 0}
            onClick={handleSubmit}
            className="h-10 px-4 rounded-full bg-[#FFB900] hover:bg-[#E5A700] text-[#060A52] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
          >
            <Send className="size-3.5 rtl:-scale-x-100" />
            {tx("طلب عرض سعر", "Request quote")}
          </button>
        </div>
        <p className="text-[10px] text-slate-400 text-center">
          {tx(
            "أرقام استرشادية أولية وتختلف حسب التصميم والخامات والمعاينة الهندسية.",
            "Indicative range only; final quote follows design specs and inspection.",
          )}
        </p>
      </div>
    </div>
  );
}
