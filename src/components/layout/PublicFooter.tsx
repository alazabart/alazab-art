import { Link } from "@tanstack/react-router";
import { Mail, MapPin, Phone } from "lucide-react";
import { AlazabIconMark, AlazabWordmark } from "@/components/brand/AlazabBrand";
import { COMPANY } from "@/lib/azdocs/company";
import { useLang } from "@/lib/i18n";

export function PublicFooter() {
  const { lang } = useLang();
  const isArabic = lang === "ar";

  return (
    <footer className="mt-auto border-t border-white/10 bg-[#111318] text-white/80 print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 border-b border-white/10 pb-6 md:grid-cols-12">
          {/* Primary Brand Identity */}
          <div className="space-y-3 md:col-span-5">
            <Link
              to="/"
              aria-label={isArabic ? "العزب ارت — الصفحة الرئيسية" : "ALAZAB ART — Home"}
              className="inline-flex items-center gap-3.5 hover:opacity-90 transition-opacity"
            >
              <AlazabWordmark surface="dark" className="h-9 w-auto" />
              <span className="h-7 w-px bg-white/15" aria-hidden="true" />
              <AlazabIconMark surface="dark" className="size-8 shrink-0" />
            </Link>
            <p className="max-w-md text-xs leading-6 text-white/65">
              {isArabic
                ? `${COMPANY.legalEntityAr} — المنصة الرقمية الموحدة لإدارة المشروعات، معرض الأعمال 3D، مركز المستندات، والتوقيع الإلكتروني AZ-SIGN.`
                : `${COMPANY.legalEntityEn} — Unified digital platform for engineering contracting, 3D portfolio, document center, and AZ-SIGN e-signatures.`}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs text-white/75">
              <a
                href={`mailto:${COMPANY.email}`}
                className="inline-flex items-center gap-1.5 hover:text-[#F27D16]"
                dir="ltr"
              >
                <Mail className="size-3.5 text-[#F27D16]" aria-hidden="true" />
                <span>{COMPANY.email}</span>
              </a>
              <a
                href={`tel:${COMPANY.phone}`}
                className="inline-flex items-center gap-1.5 font-mono tabular-nums hover:text-[#F27D16]"
                dir="ltr"
              >
                <Phone className="size-3.5 text-[#F27D16]" aria-hidden="true" />
                <span>{COMPANY.phone}</span>
              </a>
              <span className="inline-flex items-center gap-1.5 text-white/60" dir="ltr">
                <MapPin className="size-3.5 text-[#F27D16]" aria-hidden="true" />
                <span>{COMPANY.address}</span>
              </span>
            </div>
          </div>

          {/* Platform Links */}
          <div className="space-y-2.5 md:col-span-3">
            <h2 className="text-xs font-semibold text-white">
              {isArabic ? "بوابات العزب ارت" : "ALAZAB ART Portals"}
            </h2>
            <ul className="space-y-2 text-xs text-white/70">
              <li>
                <Link to="/" className="hover:text-[#F27D16] hover:underline underline-offset-4">
                  {isArabic ? "البوابة الرئيسية" : "Home Portal"}
                </Link>
              </li>
              <li>
                <Link
                  to="/portfolio"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "معرض الأعمال و 3D" : "Portfolio & 3D"}
                </Link>
              </li>
              <li>
                <Link
                  to="/estimate"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "حاسبة التكلفة والأنماط" : "Cost Estimator & Styles"}
                </Link>
              </li>
              <li>
                <Link
                  to="/verify"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "التحقق من مستند AZ-SIGN" : "Verify Document"}
                </Link>
              </li>
              <li>
                <Link
                  to="/storage"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "التخزين السحابي (Google Drive)" : "Cloud Storage (Google Drive)"}
                </Link>
              </li>
              <li>
                <Link
                  to="/contacts"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "جهات الاتصال (Google Contacts)" : "Directory (Google Contacts)"}
                </Link>
              </li>
              <li>
                <Link
                  to="/docs"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "المستندات (Google Docs)" : "Documents (Google Docs)"}
                </Link>
              </li>
              <li>
                <Link
                  to="/tasks"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "المهام (Google Tasks)" : "Tasks (Google Tasks)"}
                </Link>
              </li>
              <li>
                <Link
                  to="/settings"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "إعدادات البوابة" : "Gateway Settings"}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Compliance Links */}
          <div className="space-y-2.5 md:col-span-4">
            <h2 className="text-xs font-semibold text-white">
              {isArabic ? "الصفحات القانونية والحوكمة" : "Legal & Compliance"}
            </h2>
            <ul className="grid grid-cols-1 gap-2 text-xs text-white/70 sm:grid-cols-2">
              <li>
                <Link
                  to="/privacy"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "سياسة الخصوصية" : "Privacy Policy"}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "الشروط والأحكام" : "Terms & Conditions"}
                </Link>
              </li>
              <li>
                <Link
                  to="/cookies"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "سياسة الكوكيز" : "Cookies Policy"}
                </Link>
              </li>
              <li>
                <Link
                  to="/legal"
                  className="hover:text-[#F27D16] hover:underline underline-offset-4"
                >
                  {isArabic ? "الإشعار القانوني" : "Legal Notice & IP"}
                </Link>
              </li>
            </ul>
            <div className="pt-2">
              <Link
                to="/auth"
                search={{}}
                className="inline-flex items-center text-xs font-semibold text-[#F27D16] hover:underline underline-offset-4"
              >
                {isArabic ? "دخول مساحة العمل" : "Workspace Login"}
              </Link>
            </div>
          </div>
        </div>

        {/* Quiet Copyright Strip */}
        <div className="flex flex-col gap-2 pt-5 text-[11px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white/90">
              © 2026 {isArabic ? "العزب ارت (ALAZAB ART)" : "ALAZAB ART (العزب ارت)"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{isArabic ? "جميع الحقوق محفوظة" : "All rights reserved"}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums" dir="ltr">
              Tax ID: {COMPANY.taxNumber}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/privacy" className="hover:text-white">
              {isArabic ? "الخصوصية" : "Privacy"}
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms" className="hover:text-white">
              {isArabic ? "الشروط" : "Terms"}
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/cookies" className="hover:text-white">
              {isArabic ? "الكوكيز" : "Cookies"}
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/legal" className="hover:text-white">
              {isArabic ? "الإشعار القانوني" : "Legal"}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
