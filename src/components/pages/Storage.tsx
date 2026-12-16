import { useState } from "react";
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
import { useLang } from "@/lib/i18n";

type Provider = {
  id: string;
  name: string;
  desc: string;
  url: string;
  icon: typeof Cloud;
  status: "pending" | "connected";
};

const PROVIDERS: Provider[] = [
  {
    id: "gdrive",
    name: "Google Drive",
    desc: "ملفات ومستندات جوجل",
    url: "https://drive.google.com",
    icon: HardDrive,
    status: "pending",
  },
  {
    id: "onedrive",
    name: "OneDrive",
    desc: "تخزين مايكروسوفت الشخصي والعمل",
    url: "https://onedrive.live.com",
    icon: Cloud,
    status: "pending",
  },
  {
    id: "terabox",
    name: "TeraBox",
    desc: "مساحة تخزين كبيرة للأرشيف والوسائط",
    url: "https://www.terabox.com",
    icon: Box,
    status: "pending",
  },
  {
    id: "azure",
    name: "Microsoft Azure",
    desc: "حاويات Azure Blob Storage",
    url: "https://portal.azure.com/#browse/Microsoft.Storage%2FStorageAccounts",
    icon: Server,
    status: "pending",
  },
];

export default function Storage() {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const [q, setQ] = useState("");
  const list = PROVIDERS.filter((p) => (p.name + p.desc).toLowerCase().includes(q.toLowerCase()));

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
                  ? "كل مساحات التخزين السحابية في واجهة واحدة"
                  : "All cloud storage workspaces in one interface"}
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

      <main className="section-container flex-1 py-8 space-y-6">
        <div className="relative max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isArabic ? "ابحث عن مخزن..." : "Search storage provider..."}
            className="w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4 transition hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {p.status === "connected"
                      ? isArabic
                        ? "مربوط"
                        : "Connected"
                      : isArabic
                        ? "بانتظار الربط"
                        : "Ready to link"}
                  </span>
                </div>
                <div>
                  <h2 className="font-semibold">{p.name}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{p.desc}</p>
                </div>
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground py-2 text-sm font-medium hover:opacity-90"
                >
                  {isArabic ? "فتح المخزن" : "Open Storage"} <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            );
          })}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
