import { useState } from "react";
import { Box, Check, Copy, Heart, Link2, MessageCircle, Send, Trash2, X } from "lucide-react";
import {
  buildShortlistShareUrl,
  buildWhatsAppInquiryText,
  buildWhatsAppUrl,
  type PortfolioItem,
} from "@/lib/portfolio/catalog";
import { useLang } from "@/lib/i18n";

interface ShortlistDrawerProps {
  open: boolean;
  items: PortfolioItem[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onSelectItem: (item: PortfolioItem) => void;
  onRequestQuote: () => void;
}

export function ShortlistDrawer({
  open,
  items,
  onClose,
  onRemove,
  onClearAll,
  onSelectItem,
  onRequestQuote,
}: ShortlistDrawerProps) {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open) return null;

  const shareUrl = buildShortlistShareUrl(items);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppInquiryText(items, isArabic, shareUrl));
      setCopiedCodes(true);
      window.setTimeout(() => setCopiedCodes(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isArabic ? "قائمة اختياراتي" : "My Shortlist"}
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-s border-border bg-card text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg bg-[#F27D16]/15 text-[#F27D16]">
              <Heart className="size-4 fill-current" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold">
                {isArabic ? "قائمة اختياراتي" : "My Shortlist"}
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {isArabic
                  ? `${items.length} عنصر مختار لطلب عرض السعر`
                  : `${items.length} curated items selected`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isArabic ? "إغلاق" : "Close"}
            className="grid size-10 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-[#F27D16] hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <Heart className="size-10 text-muted-foreground/40" />
              <p className="mt-4 font-display text-sm font-bold">
                {isArabic ? "قائمة الاختيارات فارغة حاليًا" : "Your shortlist is empty"}
              </p>
              <p className="mt-1.5 max-w-xs text-xs leading-6 text-muted-foreground">
                {isArabic
                  ? "اضغط على أيقونة القلب على أي صورة أو مجسم 3D لحفظه هنا ومشاركة رابط اختياراتك مع فريقنا أو عملائك."
                  : "Tap the heart icon on any project photo or 3D model to build a shareable shortlist and request a tailored quote."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background p-2.5 transition-colors hover:border-[#F27D16]/50"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectItem(item);
                    }}
                    className="size-14 shrink-0 overflow-hidden rounded-lg bg-secondary"
                  >
                    {item.kind === "image" ? (
                      <img
                        src={item.thumbUrl}
                        alt={item.code}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center bg-[#151820] text-[#F27D16]">
                        <Box className="size-6" />
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectItem(item);
                      }}
                      className="block truncate font-mono text-xs font-bold text-foreground hover:text-[#F27D16]"
                      dir="ltr"
                    >
                      {item.code}
                    </button>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground" dir="ltr">
                      {item.folder} · <span className="font-mono uppercase">{item.ext}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={isArabic ? "إزالة من القائمة" : "Remove item"}
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {items.length > 0 && (
          <div className="space-y-2.5 border-t border-border bg-secondary/30 p-5">
            <a
              href={buildWhatsAppUrl(items, isArabic, undefined, shareUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F27D16] px-4 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b]"
            >
              <MessageCircle className="size-4" />
              <span>
                {isArabic
                  ? `إرسال ${items.length} عناصر عبر واتساب`
                  : `Send ${items.length} items via WhatsApp`}
              </span>
            </a>

            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestQuote();
              }}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
            >
              <Send className="size-3.5" />
              <span>{isArabic ? "تقديم طلب عرض سعر بالموقع" : "Submit Quote Request Form"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-[#F27D16] hover:text-[#F27D16]"
            >
              {copiedLink ? (
                <>
                  <Check className="size-3.5 text-emerald-500" />
                  <span>{isArabic ? "تم نسخ رابط القائمة للمشاركة" : "Shareable link copied"}</span>
                </>
              ) : (
                <>
                  <Link2 className="size-3.5" />
                  <span>
                    {isArabic ? "نسخ رابط اختياراتي للمشاركة" : "Copy Shareable Shortlist Link"}
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {copiedCodes ? (
                  <>
                    <Check className="size-3.5 text-emerald-500" />
                    <span>{isArabic ? "تم النسخ" : "Copied"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>{isArabic ? "نسخ الأكواد والرابط" : "Copy Codes"}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                <span>{isArabic ? "تفريغ" : "Clear"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
