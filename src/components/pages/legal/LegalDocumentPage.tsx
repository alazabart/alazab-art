import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Mail, MapPin, Phone, Printer, RotateCcw, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/azdocs/company";
import { useLang } from "@/lib/i18n";
import {
  DEFAULT_COOKIE_PREFERENCES,
  LEGAL_DOCUMENTS,
  LEGAL_DOC_ORDER,
  loadCookiePreferences,
  resetCookiePreferencesStorage,
  saveCookiePreferences,
  type CookiePreferences,
  type LegalDocKey,
} from "@/lib/legal/policies";

interface LegalDocumentPageProps {
  docKey: LegalDocKey;
}

export default function LegalDocumentPage({ docKey }: LegalDocumentPageProps) {
  const { lang, setLang } = useLang();
  const isArabic = lang === "ar";
  const doc = LEGAL_DOCUMENTS[docKey];

  // Hydrate browser cookie/storage preferences after mount per SSR rule
  const [cookiePrefs, setCookiePrefs] = useState<CookiePreferences>(DEFAULT_COOKIE_PREFERENCES);
  useEffect(() => {
    if (docKey === "cookies") {
      setCookiePrefs(loadCookiePreferences());
    }
  }, [docKey]);

  const handleSavePrefs = () => {
    const next: CookiePreferences = {
      ...cookiePrefs,
      essential: true,
      updatedAt: new Date().toISOString(),
    };
    saveCookiePreferences(next);
    setCookiePrefs(next);
    toast.success(
      isArabic
        ? "تم حفظ تفضيلات الكوكيز والتخزين المحلي بنجاح."
        : "Your cookie and local storage preferences have been saved.",
    );
  };

  const handleResetPrefs = () => {
    const fresh = resetCookiePreferencesStorage();
    setCookiePrefs(fresh);
    toast.success(
      isArabic
        ? "تمت استعادة الإعدادات الافتراضية للتخزين المحلي."
        : "Default storage preferences restored.",
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-[#F27D16]/25">
      <PublicHeader />

      {/* Editorial Legal Hero Band */}
      <section className="border-b border-border bg-[#0E1015] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
                <span className="font-semibold text-[#F27D16]">
                  {isArabic ? "العزب ارت · ALAZAB ART" : "ALAZAB ART · العزب ارت"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isArabic ? "الحوكمة والسياسات القانونية" : "Legal & Compliance Center"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isArabic
                    ? `آخر تحديث: ${doc.effectiveDateAr}`
                    : `Effective: ${doc.effectiveDateEn}`}
                </span>
              </div>

              <h1
                className="font-display font-bold leading-tight tracking-tight text-white text-balance"
                style={{ fontSize: "clamp(1.85rem, 3.2vw, 2.75rem)" }}
              >
                {isArabic ? doc.titleAr : doc.titleEn}
              </h1>

              <p className="max-w-2xl text-sm leading-7 text-white/80 sm:text-base">
                {isArabic ? doc.summaryAr : doc.summaryEn}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 print:hidden">
              <ThemeToggle size="sm" className="h-9 w-9 rounded-lg border-white/20 text-white" />
              <button
                type="button"
                onClick={() => setLang(lang === "ar" ? "en" : "ar")}
                className="h-9 rounded-lg border border-white/20 bg-white/5 px-3 text-xs font-semibold text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
              >
                {lang === "ar" ? "EN" : "ع"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 text-xs font-medium text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>{isArabic ? "طباعة" : "Print"}</span>
              </button>
            </div>
          </div>

          {/* Interactive Legal Suite Navigation Tabs */}
          <nav
            aria-label={isArabic ? "تصفح الصفحات القانونية" : "Legal pages navigation"}
            className="mt-8 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-black/35 p-1.5 print:hidden"
          >
            {LEGAL_DOC_ORDER.map((key) => {
              const item = LEGAL_DOCUMENTS[key];
              const active = key === docKey;
              return (
                <Link
                  key={key}
                  to={item.path}
                  className={`inline-flex h-9 items-center rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#F27D16] font-bold text-[#111318]"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {isArabic ? item.navLabelAr : item.navLabelEn}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Main Editorial Two-Column Layout */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Sticky Table of Contents & Compliance Contact */}
          <aside className="space-y-6 lg:col-span-4 print:hidden">
            <div className="rounded-xl border border-border bg-card p-6 lg:sticky lg:top-24">
              <h2 className="font-display text-sm font-bold text-foreground">
                {isArabic ? "محتويات الوثيقة" : "Document Contents"}
              </h2>
              <ol className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
                {doc.sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className="flex items-baseline gap-2.5 text-muted-foreground transition-colors hover:text-[#F27D16]"
                    >
                      <span className="font-mono text-xs font-bold tabular-nums text-[#F27D16]">
                        {sec.num}.
                      </span>
                      <span className="leading-snug">{isArabic ? sec.titleAr : sec.titleEn}</span>
                    </a>
                  </li>
                ))}
              </ol>

              <div className="mt-6 space-y-2.5 border-t border-border pt-5 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">
                  {isArabic
                    ? `${COMPANY.brandAr} — ${COMPANY.legalEntityAr}`
                    : `${COMPANY.brandEn} — ${COMPANY.legalEntityEn}`}
                </p>
                <div className="flex items-center gap-2">
                  <Mail className="size-3.5 shrink-0 text-[#F27D16]" aria-hidden="true" />
                  <a href={`mailto:${COMPANY.email}`} className="hover:text-foreground" dir="ltr">
                    {COMPANY.email}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="size-3.5 shrink-0 text-[#F27D16]" aria-hidden="true" />
                  <a
                    href={`tel:${COMPANY.phone}`}
                    className="font-mono tabular-nums hover:text-foreground"
                    dir="ltr"
                  >
                    {COMPANY.phone}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="size-3.5 shrink-0 text-[#F27D16]" aria-hidden="true" />
                  <span dir="ltr">{COMPANY.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-3.5 shrink-0 text-[#F27D16]" aria-hidden="true" />
                  <span className="font-mono tabular-nums" dir="ltr">
                    Tax ID: {COMPANY.taxNumber}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Document Body */}
          <article className="space-y-10 lg:col-span-8">
            {/* Interactive Cookie / Local Storage Preferences Control (only on /cookies) */}
            {docKey === "cookies" && (
              <section
                aria-labelledby="cookie-controls-heading"
                className="rounded-xl border border-border bg-card p-6 sm:p-7 print:hidden"
              >
                <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2
                      id="cookie-controls-heading"
                      className="font-display text-lg font-bold text-foreground"
                    >
                      {isArabic
                        ? "إدارة تفضيلات الكوكيز والتخزين المحلي"
                        : "Manage Cookie & Local Storage Preferences"}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isArabic
                        ? "تحكم في فئات التخزين المحفوظة داخل متصفحك على منصة العزب ارت."
                        : "Control optional browser storage categories used on ALAZAB ART."}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                    {cookiePrefs.updatedAt.slice(0, 10)}
                  </span>
                </div>

                <div className="mt-5 divide-y divide-border">
                  <div className="flex items-start justify-between gap-4 py-4 first:pt-0">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-foreground">
                        {isArabic
                          ? "ملفات ضرورية وأمنية (مفعّلة دائمًا)"
                          : "Strictly Necessary & Security (Always Active)"}
                      </div>
                      <p className="text-xs leading-6 text-muted-foreground">
                        {isArabic
                          ? "مطلوبة لتسجيل الدخول، حماية الجلسات، والتحقق الأمني في مساحة العمل وبوابة التوقيع."
                          : "Required for authentication, session integrity, and security guards."}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked
                      disabled
                      aria-label={isArabic ? "ملفات ضرورية" : "Essential storage"}
                      className="mt-1 size-4 accent-[#F27D16]"
                    />
                  </div>

                  <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-foreground">
                        {isArabic
                          ? "تفضيلات الواجهة (اللغة والمظهر)"
                          : "Interface Preferences (Language & Theme)"}
                      </div>
                      <p className="text-xs leading-6 text-muted-foreground">
                        {isArabic
                          ? "تحفظ اختيار اللغة العربية/الإنجليزية والوضع النهاري أو الليلي وحالة القائمة الجانبية."
                          : "Remembers Arabic/English selection, light/dark mode, and sidebar state."}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={cookiePrefs.preferences}
                      onChange={(e) =>
                        setCookiePrefs((prev) => ({ ...prev, preferences: e.target.checked }))
                      }
                      className="mt-1 size-4 cursor-pointer accent-[#F27D16]"
                    />
                  </label>

                  <label className="flex cursor-pointer items-start justify-between gap-4 py-4 last:pb-0">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-foreground">
                        {isArabic
                          ? "قائمة اختيارات المعرض ودليل الخدمات"
                          : "Portfolio Shortlist & Local Directory"}
                      </div>
                      <p className="text-xs leading-6 text-muted-foreground">
                        {isArabic
                          ? "تحفظ العناصر التي تضيفها لقائمة المفضلة في معرض الأعمال 3D أو خدماتك المخصصة."
                          : "Saves items added to your 3D portfolio quote shortlist and custom directory."}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={cookiePrefs.shortlist}
                      onChange={(e) =>
                        setCookiePrefs((prev) => ({ ...prev, shortlist: e.target.checked }))
                      }
                      className="mt-1 size-4 cursor-pointer accent-[#F27D16]"
                    />
                  </label>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
                  <Button type="button" variant="outline" size="sm" onClick={handleResetPrefs}>
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>{isArabic ? "استعادة الافتراضي" : "Reset Default"}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSavePrefs}
                    className="bg-[#F27D16] font-bold text-[#111318] hover:bg-[#ff8e2b]"
                  >
                    <Save className="size-3.5" aria-hidden="true" />
                    <span>{isArabic ? "حفظ التفضيلات" : "Save Preferences"}</span>
                  </Button>
                </div>
              </section>
            )}

            {/* Structured Policy Sections */}
            <div className="divide-y divide-border">
              {doc.sections.map((section) => {
                const paragraphs = isArabic ? section.paragraphsAr : section.paragraphsEn;
                const bullets = isArabic ? section.bulletsAr : section.bulletsEn;
                return (
                  <section
                    key={section.id}
                    id={section.id}
                    className="scroll-mt-24 py-8 first:pt-0 last:pb-0"
                  >
                    <div className="max-w-[72ch] space-y-4">
                      <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                        <span className="font-mono text-base tabular-nums text-[#F27D16] me-2.5">
                          {section.num}.
                        </span>
                        {isArabic ? section.titleAr : section.titleEn}
                      </h2>

                      <div className="space-y-3 text-sm leading-8 text-muted-foreground sm:text-[15px]">
                        {paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>

                      {bullets && bullets.length > 0 && (
                        <ul className="space-y-2.5 pt-1 text-sm leading-7 text-foreground/90 sm:text-[15px]">
                          {bullets.map((bullet, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-2.5 size-1.5 shrink-0 rounded-full bg-[#F27D16]"
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </article>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
