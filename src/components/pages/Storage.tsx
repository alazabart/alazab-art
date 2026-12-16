import { useCallback, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Cloud,
  HardDrive,
  Box,
  Server,
  ExternalLink,
  Search,
  ArrowRight,
  FolderOpen,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AlazabTriangleMark } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { GoogleDriveExplorer } from "@/components/drive/GoogleDriveExplorer";
import { useLang } from "@/lib/i18n";

type Provider = {
  id: string;
  name: string;
  descAr: string;
  descEn: string;
  url: string;
  icon: typeof Cloud;
  integrated?: boolean;
};

const PROVIDERS: Provider[] = [
  {
    id: "gdrive",
    name: "Google Drive",
    descAr: "ربط مباشر لتصفح ورفع وتنزيل ملفات ومخططات جوجل درايف داخل المنصة",
    descEn: "Direct integration to browse, upload, and download Google Drive project files",
    url: "#google-drive-workspace",
    icon: HardDrive,
    integrated: true,
  },
  {
    id: "onedrive",
    name: "OneDrive",
    descAr: "تخزين مايكروسوفت الشخصي والعمل",
    descEn: "Microsoft personal & business cloud storage",
    url: "https://onedrive.live.com",
    icon: Cloud,
  },
  {
    id: "terabox",
    name: "TeraBox",
    descAr: "مساحة تخزين كبيرة للأرشيف والوسائط",
    descEn: "High-capacity archive & media storage",
    url: "https://www.terabox.com",
    icon: Box,
  },
  {
    id: "azure",
    name: "Microsoft Azure",
    descAr: "حاويات Azure Blob Storage",
    descEn: "Azure Blob Storage containers",
    url: "https://portal.azure.com/#browse/Microsoft.Storage%2FStorageAccounts",
    icon: Server,
  },
];

export default function Storage() {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const [q, setQ] = useState("");
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveEmail, setDriveEmail] = useState<string | undefined>(undefined);

  const handleDriveConnection = useCallback((connected: boolean, email?: string) => {
    setDriveConnected(connected);
    setDriveEmail(email);
  }, []);

  const list = PROVIDERS.filter((p) =>
    (p.name + p.descAr + p.descEn).toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="section-container py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlazabTriangleMark className="size-8 shrink-0" />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-primary flex items-center gap-2">
                <FolderOpen className="w-5 h-5" />{" "}
                {isArabic ? "العزب ارت — إدارة المخازن السحابية" : "ALAZAB ART — Cloud Storage Hub"}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                {isArabic
                  ? "ربط مباشر مع Google Drive وبقية مساحات التخزين السحابية في واجهة واحدة"
                  : "Live Google Drive integration and all cloud storage workspaces in one interface"}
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

      <main className="section-container flex-1 py-8 space-y-8">
        <div id="google-drive-workspace">
          <GoogleDriveExplorer onConnectionChange={handleDriveConnection} />
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-foreground">
              {isArabic ? "دليل مزودي التخزين السحابي" : "Cloud Storage Providers"}
            </h2>
            <div className="relative w-full max-w-xs">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={isArabic ? "ابحث عن مخزن..." : "Search storage provider..."}
                className="w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((p) => {
              const Icon = p.icon;
              const isDrive = p.id === "gdrive";
              const statusLabel = isDrive
                ? driveConnected
                  ? isArabic
                    ? `متصل (${driveEmail ?? "Google"})`
                    : `Connected (${driveEmail ?? "Google"})`
                  : isArabic
                    ? "متكامل — بانتظار تسجيل الدخول"
                    : "Integrated — Sign in above"
                : isArabic
                  ? "بوابة خارجية"
                  : "External portal";

              return (
                <div
                  key={p.id}
                  className={`rounded-xl border bg-card p-5 flex flex-col gap-4 transition hover:shadow-lg hover:-translate-y-0.5 ${
                    isDrive && driveConnected
                      ? "border-emerald-500/50"
                      : isDrive
                        ? "border-primary/40"
                        : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span
                      className={`text-xs truncate ${
                        isDrive && driveConnected
                          ? "font-semibold text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-semibold">{p.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {isArabic ? p.descAr : p.descEn}
                    </p>
                  </div>
                  {isDrive ? (
                    <a
                      href={p.url}
                      className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground py-2 text-sm font-medium hover:opacity-90"
                    >
                      {driveConnected
                        ? isArabic
                          ? "إدارة ملفات Drive"
                          : "Manage Drive Files"
                        : isArabic
                          ? "ربط Google Drive"
                          : "Connect Google Drive"}
                    </a>
                  ) : (
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-secondary/40 text-foreground py-2 text-sm font-medium hover:bg-secondary"
                    >
                      {isArabic ? "فتح المخزن" : "Open Storage"}{" "}
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
