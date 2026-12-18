import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GoogleDocsExplorer } from "@/components/docs/GoogleDocsExplorer";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AlazabTriangleMark } from "@/components/layout/PublicHeader";
import { useLang } from "@/lib/i18n";

export default function Docs() {
  const { lang } = useLang();
  const isArabic = lang === "ar";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="section-container flex items-center justify-between gap-4 py-5">
          <div className="flex items-center gap-3">
            <AlazabTriangleMark className="size-8 shrink-0" />
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-primary sm:text-2xl">
                <FileText className="size-5" aria-hidden="true" />
                <span>{isArabic ? "العزب ارت — مستندات جوجل" : "ALAZAB ART — Google Docs"}</span>
              </h1>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {isArabic
                  ? "ربط مباشر مع Google Docs لقراءة وإنشاء وتحرير المستندات الفنية والعقود"
                  : "Live Google Docs integration for reading, creating, and editing documents"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              <ArrowRight className="size-4" aria-hidden="true" /> {isArabic ? "البوابة" : "Portal"}
            </Link>
          </div>
        </div>
      </header>

      <main className="section-container flex-1 py-8">
        <GoogleDocsExplorer />
      </main>

      <PublicFooter />
    </div>
  );
}
