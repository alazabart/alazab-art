import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  MessageCircle,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { buildWhatsAppUrl, formatBytes, type PortfolioItem } from "@/lib/portfolio/catalog";
import { useLang } from "@/lib/i18n";

interface PortfolioLightboxProps {
  items: PortfolioItem[];
  currentIndex: number;
  shortlistSet: Set<string>;
  onNavigate: (nextIndex: number) => void;
  onToggleShortlist: (id: string) => void;
  onRequestQuote: (item: PortfolioItem) => void;
  onClose: () => void;
}

export function PortfolioLightbox({
  items,
  currentIndex,
  shortlistSet,
  onNavigate,
  onToggleShortlist,
  onRequestQuote,
  onClose,
}: PortfolioLightboxProps) {
  const { lang, dir } = useLang();
  const isArabic = lang === "ar";
  const item = items[currentIndex];
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setZoomed(false);
    setImgFailed(false);
  }, [currentIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const delta = dir === "rtl" ? -1 : 1;
        const next = (currentIndex + delta + items.length) % items.length;
        onNavigate(next);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const delta = dir === "rtl" ? 1 : -1;
        const next = (currentIndex + delta + items.length) % items.length;
        onNavigate(next);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentIndex, dir, items.length, onClose, onNavigate]);

  if (!item) return null;

  const isSaved = shortlistSet.has(item.id);
  const goPrev = () => onNavigate((currentIndex - 1 + items.length) % items.length);
  const goNext = () => onNavigate((currentIndex + 1) % items.length);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(`${item.code} — ${item.url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isArabic ? item.titleAr : item.titleEn}
      className="fixed inset-0 z-50 flex flex-col bg-[#090A0E]/96 text-white"
    >
      {/* Top Editorial Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-white/60">
            <span className="font-mono tabular-nums text-[#F27D16]">
              {String(currentIndex + 1).padStart(2, "0")} / {items.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate font-mono" dir="ltr">
              {item.folder}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono uppercase">{item.ext}</span>
            {item.width && item.height && (
              <>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline font-mono tabular-nums" dir="ltr">
                  {item.width}×{item.height}
                </span>
              </>
            )}
            {item.bytes > 0 && (
              <>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline font-mono tabular-nums" dir="ltr">
                  {formatBytes(item.bytes)}
                </span>
              </>
            )}
          </div>
          <h2
            className="mt-0.5 truncate font-mono text-sm font-bold text-white sm:text-base"
            dir="ltr"
          >
            {item.code}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? (isArabic ? "تصغير" : "Zoom out") : isArabic ? "تكبير" : "Zoom in"}
            className="grid size-9 place-items-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
          >
            {zoomed ? <ZoomOut className="size-4" /> : <ZoomIn className="size-4" />}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyCode()}
            aria-label={isArabic ? "نسخ كود العمل" : "Copy code"}
            className="grid size-9 place-items-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
          >
            {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
          </button>

          <a
            href={item.url}
            download={item.filename}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={isArabic ? "فتح الصورة الأصلية" : "Open original image"}
            className="grid size-9 place-items-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
          >
            <Download className="size-4" />
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label={isArabic ? "إغلاق العارض" : "Close viewer"}
            className="grid size-9 place-items-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:border-[#F27D16] hover:bg-[#F27D16] hover:text-[#111318]"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>

      {/* Main Media Canvas */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8">
        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={isArabic ? "السابق" : "Previous"}
              className="absolute start-3 sm:start-6 z-10 grid size-11 place-items-center rounded-full border border-white/15 bg-[#111318]/90 text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
            >
              {dir === "rtl" ? (
                <ChevronRight className="size-5" />
              ) : (
                <ChevronLeft className="size-5" />
              )}
            </button>

            <button
              type="button"
              onClick={goNext}
              aria-label={isArabic ? "التالي" : "Next"}
              className="absolute end-3 sm:end-6 z-10 grid size-11 place-items-center rounded-full border border-white/15 bg-[#111318]/90 text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
            >
              {dir === "rtl" ? (
                <ChevronLeft className="size-5" />
              ) : (
                <ChevronRight className="size-5" />
              )}
            </button>
          </>
        )}

        <div
          onClick={() => setZoomed((z) => !z)}
          className={`flex max-h-full max-w-full items-center justify-center overflow-auto ${
            zoomed ? "cursor-zoom-out" : "cursor-zoom-in"
          }`}
        >
          {!imgFailed ? (
            <img
              src={item.fullUrl}
              alt={isArabic ? item.titleAr : item.titleEn}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`rounded-xl object-contain transition-transform duration-200 ${
                zoomed
                  ? "max-h-none max-w-none scale-150 sm:scale-[1.75]"
                  : "max-h-[calc(100vh-190px)] max-w-[calc(100vw-96px)]"
              }`}
            />
          ) : (
            <div className="flex h-72 w-96 flex-col items-center justify-center rounded-2xl border border-white/15 bg-[#151820] p-6 text-center">
              <p className="font-mono text-sm font-bold text-[#F27D16]">{item.code}</p>
              <p className="mt-2 text-xs text-white/65">
                {isArabic
                  ? "تعذر عرض النسخة المكبرة. يمكنك فتح الملف الأصلي مباشرة."
                  : "Could not load full resolution preview. Open original file directly."}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Client Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0D0F14] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-xs text-white/65">
          <span>
            {isArabic
              ? "استخدم الأسهم للتنقل السريع أو اضغط على الصورة للتكبير"
              : "Use arrow keys to browse or click image to zoom"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleShortlist(item.id)}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              isSaved
                ? "border-[#F27D16] bg-[#F27D16]/20 text-[#F27D16]"
                : "border-white/20 bg-white/5 text-white hover:border-[#F27D16]"
            }`}
          >
            <Heart className={`size-4 ${isSaved ? "fill-current" : ""}`} />
            <span>
              {isSaved
                ? isArabic
                  ? "مضاف إلى اختياراتي"
                  : "In My Shortlist"
                : isArabic
                  ? "أضف إلى اختياراتي"
                  : "Add to Shortlist"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onRequestQuote(item)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:border-white whitespace-nowrap"
          >
            <span>{isArabic ? "طلب عرض سعر" : "Request Quote"}</span>
          </button>

          <a
            href={buildWhatsAppUrl([item], isArabic)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-xs font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap"
          >
            <MessageCircle className="size-4" />
            <span>{isArabic ? "استفسر عبر واتساب" : "WhatsApp Inquiry"}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
