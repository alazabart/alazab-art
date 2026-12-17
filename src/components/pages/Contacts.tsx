import { Link } from "@tanstack/react-router";
import { ArrowRight, Users } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AlazabTriangleMark } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { GoogleContactsExplorer } from "@/components/contacts/GoogleContactsExplorer";
import { useLang } from "@/lib/i18n";

export default function Contacts() {
  const { lang } = useLang();
  const isArabic = lang === "ar";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="section-container py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlazabTriangleMark className="size-8 shrink-0" />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-primary flex items-center gap-2">
                <Users className="w-5 h-5" />{" "}
                {isArabic ? "العزب ارت — جهات اتصال جوجل" : "ALAZAB ART — Google Contacts"}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                {isArabic
                  ? "ربط مباشر مع Google Contacts لإدارة دليل العملاء والشركاء والوصول السريع"
                  : "Live Google Contacts integration for managing client & partner directories"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/"
              className="text-sm text-primary inline-flex items-center gap-1 hover:underline"
            >
              <ArrowRight className="w-4 h-4" /> {isArabic ? "البوابة" : "Portal"}
            </Link>
          </div>
        </div>
      </header>

      <main className="section-container flex-1 py-8">
        <GoogleContactsExplorer />
      </main>

      <PublicFooter />
    </div>
  );
}
