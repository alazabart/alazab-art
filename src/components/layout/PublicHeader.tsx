import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Menu, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLang } from "@/lib/i18n";
import { PWAInstallButton } from "@/components/pwa/PWAInstallButton";

import { AlazabIconMark, AlazabWordmark } from "@/components/brand/AlazabBrand";

interface PublicHeaderProps {
  onOpenQuote?: () => void;
}

export function AlazabTriangleMark({ className = "size-8" }: { className?: string }) {
  return <AlazabIconMark className={className} surface="auto" />;
}

export function PublicHeader({ onOpenQuote }: PublicHeaderProps) {
  const { lang, dir } = useLang();
  const isArabic = lang === "ar";
  const location = useLocation();
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  const isHome = location.pathname === "/";
  const isPortfolio = location.pathname.startsWith("/portfolio");
  const isEstimate = location.pathname.startsWith("/estimate");
  const isVerify = location.pathname.startsWith("/verify");

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setSignedIn(Boolean(data.user));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setSignedIn(Boolean(session?.user));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    if (!isHome) {
      void navigate({ to: "/" }).then(() => {
        window.setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
        }, 120);
      });
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#111318]/95 text-white backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Clean single-line architectural wordmark */}
        <Link
          to="/"
          aria-label={isArabic ? "العزب ارت — الصفحة الرئيسية" : "ALAZAB ART — Home"}
          className="flex items-center whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
        >
          <AlazabWordmark surface="dark" className="h-8 w-auto" />
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label={isArabic ? "التنقل الرئيسي" : "Main navigation"}
          className="hidden md:flex items-center gap-7 text-sm font-medium text-white/80"
        >
          <Link
            to="/"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isHome ? "border-b-2 border-[#F27D16] text-[#F27D16]" : "hover:text-white"
            }`}
          >
            {isArabic ? "الرئيسية" : "Home"}
          </Link>
          <Link
            to="/portfolio"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isPortfolio ? "border-b-2 border-[#F27D16] text-[#F27D16]" : "hover:text-white"
            }`}
          >
            {isArabic ? "معرض الأعمال" : "Portfolio"}
          </Link>
          <a
            href="#services"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("services");
            }}
            className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-white"
          >
            {isArabic ? "الخدمات" : "Services"}
          </a>
          <Link
            to="/estimate"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isEstimate ? "border-b-2 border-[#F27D16] text-[#F27D16]" : "hover:text-white"
            }`}
          >
            {isArabic ? "حاسبة التشطيب" : "Estimator"}
          </Link>
          <Link
            to="/verify"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isVerify ? "border-b-2 border-[#F27D16] text-[#F27D16]" : "hover:text-white"
            }`}
          >
            {isArabic ? "التحقق" : "Verify"}
          </Link>
        </nav>

        {/* Zone 3: Single primary CTA + mobile drawer button */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" className="hidden sm:inline-flex" />
          {signedIn ? (
            <Link
              to="/files"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-sm font-semibold text-[#111318] transition-all hover:bg-[#ff8e2b] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <span>{isArabic ? "مساحة العمل" : "Workspace"}</span>
              <Arrow className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/auth"
              search={{}}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-sm font-semibold text-[#111318] transition-all hover:bg-[#ff8e2b] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <span>{isArabic ? "دخول مساحة العمل" : "Sign In"}</span>
              <Arrow className="size-4" aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={isArabic ? "قائمة التنقل" : "Toggle navigation"}
            aria-expanded={mobileOpen}
            className="grid size-10 place-items-center rounded-lg border border-white/15 text-white md:hidden"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label={isArabic ? "قائمة الجوال" : "Mobile navigation"}
          className="border-t border-white/10 bg-[#151820] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1 text-sm font-medium text-white/90">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={`rounded-lg px-3 py-2.5 hover:bg-white/10 ${
                isHome ? "text-[#F27D16] font-semibold" : ""
              }`}
            >
              {isArabic ? "الرئيسية" : "Home"}
            </Link>
            <Link
              to="/portfolio"
              onClick={() => setMobileOpen(false)}
              className={`rounded-lg px-3 py-2.5 hover:bg-white/10 ${
                isPortfolio ? "text-[#F27D16] font-semibold" : ""
              }`}
            >
              {isArabic ? "معرض الأعمال والنماذج 3D" : "Portfolio & 3D Gallery"}
            </Link>
            <Link
              to="/estimate"
              onClick={() => setMobileOpen(false)}
              className={`rounded-lg px-3 py-2.5 hover:bg-white/10 ${
                isEstimate ? "text-[#F27D16] font-semibold" : ""
              }`}
            >
              {isArabic ? "حاسبة التشطيب والتخطيط" : "Cost Estimator & Styles"}
            </Link>
            <a
              href="#services"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("services");
              }}
              className="rounded-lg px-3 py-2.5 hover:bg-white/10"
            >
              {isArabic ? "الخدمات" : "Services"}
            </a>
            <a
              href="#directory"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("directory");
              }}
              className="rounded-lg px-3 py-2.5 hover:bg-white/10"
            >
              {isArabic ? "دليل المنصات" : "Directory"}
            </a>
            <Link
              to="/verify"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-white/10"
            >
              {isArabic ? "التحقق من مستند" : "Verify Document"}
            </Link>
            {onOpenQuote && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenQuote();
                }}
                className="mt-1 rounded-lg bg-[#F27D16]/15 px-3 py-2.5 text-start font-semibold text-[#F27D16]"
              >
                {isArabic ? "اطلب عرض سعر الآن" : "Request a Quote"}
              </button>
            )}
            <div className="pt-2">
              <PWAInstallButton variant="header" className="w-full justify-center" />
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
