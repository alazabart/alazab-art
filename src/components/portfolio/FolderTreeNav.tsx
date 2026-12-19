import { useState } from "react";
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Layers,
} from "lucide-react";
import {
  FOLDER_HINTS,
  formatBytes,
  type CloudinaryAccountKey,
  type PortfolioAccountTree,
  type PortfolioFolderNode,
  type PortfolioMediaKind,
} from "@/lib/portfolio/catalog";
import { useLang } from "@/lib/i18n";

interface FolderTreeNavProps {
  accountTrees: PortfolioAccountTree[];
  selectedCloud: CloudinaryAccountKey;
  selectedFolder: string;
  mediaMode: "all" | PortfolioMediaKind;
  selectedFormat: string;
  formatCounts: Record<string, number>;
  totalCount: number;
  imageCount: number;
  model3dCount: number;
  modelSeries: Array<{ series: string; count: number }>;
  activeSeries: string;
  onSelectFolder: (cloud: CloudinaryAccountKey, folder: string) => void;
  onSelectMediaMode: (mode: "all" | PortfolioMediaKind) => void;
  onSelectFormat: (fmt: string) => void;
  onSelectSeries: (series: string) => void;
  onReset: () => void;
  onAfterSelect?: () => void;
}

const FORMAT_ORDER = ["jpg", "webp", "png", "avif", "glb", "3ds"];

export function FolderTreeNav({
  accountTrees,
  selectedCloud,
  selectedFolder,
  mediaMode,
  selectedFormat,
  formatCounts,
  totalCount,
  imageCount,
  model3dCount,
  modelSeries,
  activeSeries,
  onSelectFolder,
  onSelectMediaMode,
  onSelectFormat,
  onSelectSeries,
  onReset,
  onAfterSelect,
}: FolderTreeNavProps) {
  const { lang, dir } = useLang();
  const isArabic = lang === "ar";
  const ClosedChevron = dir === "rtl" ? ChevronLeft : ChevronRight;

  // Expand parent folders containing nested children by default so exact structure is immediately visible
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(["dn4ne1ep1::laban-alasfour", "dxtrf2azn::materials", "dxtrf2azn::3d"]),
  );

  const toggleExpand = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const hasFilters =
    selectedCloud !== "all" ||
    selectedFolder !== "all" ||
    mediaMode !== "all" ||
    selectedFormat !== "ALL" ||
    activeSeries !== "ALL";

  const renderNode = (node: PortfolioFolderNode) => {
    const hasChildren = node.children.length > 0;
    const isOpen = expanded.has(node.key);
    const isActive = selectedCloud === node.cloudName && selectedFolder === node.path;
    const isModelFolder = node.model3dCount > 0 && node.imageCount === 0;
    const hint = FOLDER_HINTS[node.path];

    return (
      <div key={node.key}>
        <div
          className={`group flex min-h-9 items-center gap-1 rounded-lg transition-colors ${
            isActive ? "bg-[#F27D16]/15 text-[#F27D16]" : "text-foreground hover:bg-secondary/80"
          }`}
          style={{ paddingInlineStart: `${node.depth * 14 + 4}px` }}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleExpand(node.key)}
              aria-label={
                isOpen
                  ? isArabic
                    ? "طي المجلد"
                    : "Collapse"
                  : isArabic
                    ? "توسيع المجلد"
                    : "Expand"
              }
              aria-expanded={isOpen}
              className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground"
            >
              {isOpen ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ClosedChevron className="size-3.5" />
              )}
            </button>
          ) : (
            <span className="size-6 shrink-0" aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={() => {
              onSelectFolder(node.cloudName as CloudinaryAccountKey, node.path);
              onAfterSelect?.();
            }}
            className="flex min-w-0 flex-1 items-center justify-between gap-2 py-1.5 pe-2.5 text-start"
          >
            <span className="flex min-w-0 items-center gap-2">
              {isModelFolder ? (
                <Box
                  className={`size-3.5 shrink-0 ${
                    isActive ? "text-[#F27D16]" : "text-[#F27D16]/80"
                  }`}
                />
              ) : isActive || (hasChildren && isOpen) ? (
                <FolderOpen
                  className={`size-3.5 shrink-0 ${
                    isActive ? "text-[#F27D16]" : "text-muted-foreground"
                  }`}
                />
              ) : (
                <Folder className="size-3.5 shrink-0 text-muted-foreground" />
              )}

              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate font-mono text-xs ${
                    isActive ? "font-bold text-[#F27D16]" : "font-medium"
                  }`}
                  dir="ltr"
                >
                  {node.name}
                </span>
                {isArabic && hint && (
                  <span className="block truncate text-[10px] leading-tight text-muted-foreground">
                    {hint.ar}
                  </span>
                )}
              </span>
            </span>

            <span
              className={`shrink-0 font-mono text-[11px] tabular-nums ${
                isActive ? "font-bold text-[#F27D16]" : "text-muted-foreground"
              }`}
            >
              {node.totalCount.toLocaleString()}
            </span>
          </button>
        </div>

        {hasChildren && isOpen && (
          <div className="mt-0.5 space-y-0.5">
            {node.children.map((child) => renderNode(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Reset */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold text-foreground">
          {isArabic ? "فهرس المجلدات" : "Folder Explorer"}
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              onReset();
              onAfterSelect?.();
            }}
            className="text-xs font-semibold text-[#F27D16] hover:underline whitespace-nowrap"
          >
            {isArabic ? "إعادة ضبط" : "Reset"}
          </button>
        )}
      </div>

      {/* Media Mode Quick Select */}
      <div className="space-y-2">
        <p className="text-[11px] font-medium text-muted-foreground">
          {isArabic ? "نوع الوسائط" : "Media Type"}
        </p>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-secondary/50 p-1">
          {(
            [
              { id: "all", ar: "الكل", en: "All", count: totalCount },
              { id: "image", ar: "صور", en: "Photos", count: imageCount },
              { id: "model3d", ar: "3D", en: "3D", count: model3dCount },
            ] as const
          ).map((tab) => {
            const active = mediaMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectMediaMode(tab.id);
                  onAfterSelect?.();
                }}
                className={`flex flex-col items-center justify-center rounded-md px-2 py-1.5 text-xs transition-colors ${
                  active
                    ? "bg-card font-bold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{isArabic ? tab.ar : tab.en}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-70">
                  {tab.count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Exact All Assets Root Button */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            onSelectFolder("all", "all");
            onAfterSelect?.();
          }}
          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
            selectedCloud === "all" && selectedFolder === "all"
              ? "bg-[#F27D16]/15 font-bold text-[#F27D16]"
              : "text-foreground hover:bg-secondary/80"
          }`}
        >
          <span className="flex items-center gap-2">
            <Layers className="size-3.5" />
            <span>{isArabic ? "كل الحسابات والمجلدات" : "All Accounts & Folders"}</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums">{totalCount.toLocaleString()}</span>
        </button>

        {/* Exact Account -> Folder Trees */}
        {accountTrees.map((account) => {
          const accActive = selectedCloud === account.cloudName && selectedFolder === "all";
          return (
            <div key={account.cloudName} className="space-y-1.5 border-t border-border/70 pt-3">
              <button
                type="button"
                onClick={() => {
                  onSelectFolder(account.cloudName as CloudinaryAccountKey, "all");
                  onAfterSelect?.();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-start transition-colors ${
                  accActive
                    ? "bg-[#F27D16]/15 text-[#F27D16]"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <HardDrive className="size-3.5 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-[11px] font-bold" dir="ltr">
                      {account.cloudName}
                    </span>
                    <span className="block truncate text-[10px] opacity-75">
                      {account.accountName} · {formatBytes(account.bytes)}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums">
                  {account.assetCount.toLocaleString()}
                </span>
              </button>

              <div className="space-y-0.5">
                {account.folders.map((folder) => renderNode(folder))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Format Filter */}
      <div className="space-y-2 border-t border-border/70 pt-4">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <ImageIcon className="size-3.5" />
          <span>{isArabic ? "صيغة الملف" : "File Format"}</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              onSelectFormat("ALL");
              onAfterSelect?.();
            }}
            className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
              selectedFormat === "ALL"
                ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {isArabic ? "الكل" : "ALL"}
          </button>
          {FORMAT_ORDER.filter((fmt) => (formatCounts[fmt] ?? 0) > 0).map((fmt) => {
            const active = selectedFormat === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  onSelectFormat(active ? "ALL" : fmt);
                  onAfterSelect?.();
                }}
                className={`rounded-md border px-2 py-1 font-mono text-[11px] uppercase transition-colors ${
                  active
                    ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {fmt} · {formatCounts[fmt]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D Series Sub-Filter */}
      {modelSeries.length > 0 && (mediaMode === "model3d" || selectedFormat === "glb") && (
        <div className="space-y-2 border-t border-border/70 pt-4">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Box className="size-3.5 text-[#F27D16]" />
            <span>{isArabic ? "سلسلة المجسمات" : "3D Series"}</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                onSelectSeries("ALL");
                onAfterSelect?.();
              }}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                activeSeries === "ALL"
                  ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {isArabic ? "الكل" : "ALL"}
            </button>
            {modelSeries.map((s) => (
              <button
                key={s.series}
                type="button"
                onClick={() => {
                  onSelectSeries(activeSeries === s.series ? "ALL" : s.series);
                  onAfterSelect?.();
                }}
                className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                  activeSeries === s.series
                    ? "border-[#F27D16] bg-[#F27D16] font-bold text-[#111318]"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {s.series} · {s.count}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
