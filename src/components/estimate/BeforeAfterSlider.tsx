import { useCallback, useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { useLang } from "@/lib/i18n";

export interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabelAr?: string;
  beforeLabelEn?: string;
  afterLabelAr?: string;
  afterLabelEn?: string;
  altBefore?: string;
  altAfter?: string;
  className?: string;
  initialPosition?: number;
  showQuickStops?: boolean;
}

/**
 * Accessible, compositor-only Before/After architectural renovation comparison slider.
 * Supports pointer drag, touch swipe, keyboard arrow keys, and quick-stop buttons.
 */
export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabelAr = "قبل · طوب أحمر",
  beforeLabelEn = "Before · Core & Shell",
  afterLabelAr = "بعد · تسليم مفتاح",
  afterLabelEn = "After · Turnkey Finish",
  altBefore = "Unfinished core and shell living room before renovation",
  altAfter = "Finished contemporary luxury living room after renovation",
  className = "",
  initialPosition = 50,
  showQuickStops = true,
}: BeforeAfterSliderProps) {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const [position, setPosition] = useState(initialPosition);
  const [beforeError, setBeforeError] = useState(false);
  const [afterError, setAfterError] = useState(false);
  const [dragging, setDragging] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, Math.round(ratio))));
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    },
    [updateFromClientX],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    },
    [dragging, updateFromClientX],
  );

  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPosition((p) => Math.max(4, p - 5));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPosition((p) => Math.min(96, p + 5));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPosition(4);
    } else if (e.key === "End") {
      e.preventDefault();
      setPosition(96);
    }
  }, []);

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        ref={frameRef}
        dir="ltr"
        role="slider"
        tabIndex={0}
        aria-label={isArabic ? "مقارنة قبل وبعد التشطيب" : "Before and after renovation comparison"}
        aria-valuemin={4}
        aria-valuemax={96}
        aria-valuenow={position}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-[#111318] select-none touch-none cursor-ew-resize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F27D16]"
      >
        {/* Base Layer: After (finished space) */}
        {afterError ? (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#1b2136] to-[#0d101b] text-sm font-medium text-white/75">
            {isArabic ? afterLabelAr : afterLabelEn}
          </div>
        ) : (
          <img
            src={afterSrc}
            alt={altAfter}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setAfterError(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* Top Clipped Layer: Before (raw site) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          {beforeError ? (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#2a2725] to-[#171614] text-sm font-medium text-white/75">
              {isArabic ? beforeLabelAr : beforeLabelEn}
            </div>
          ) : (
            <img
              src={beforeSrc}
              alt={altBefore}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setBeforeError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>

        {/* Measured Edge Gradient Scrim for Legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
        />

        {/* Quiet Unboxed Edge Captions */}
        <span
          className="pointer-events-none absolute bottom-3.5 left-4 text-xs font-semibold tracking-wide text-white drop-shadow-sm transition-opacity duration-200"
          style={{ opacity: position > 18 ? 1 : 0 }}
        >
          {isArabic ? beforeLabelAr : beforeLabelEn}
        </span>
        <span
          className="pointer-events-none absolute bottom-3.5 right-4 text-xs font-semibold tracking-wide text-white drop-shadow-sm transition-opacity duration-200"
          style={{ opacity: position < 82 ? 1 : 0 }}
        >
          {isArabic ? afterLabelAr : afterLabelEn}
        </span>

        {/* Divider Line & Tactile Handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 z-10 flex items-center"
          style={{ left: `${position}%`, transform: "translateX(-50%)" }}
        >
          <span className="h-full w-px bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
          <span
            className={`absolute grid size-11 place-items-center rounded-full border border-white/80 bg-[#111318]/90 text-[#F27D16] shadow-lg backdrop-blur-sm transition-transform duration-150 ${
              dragging ? "scale-110" : "group-hover:scale-105"
            }`}
          >
            <MoveHorizontal className="size-4" />
          </span>
        </div>
      </div>

      {showQuickStops && (
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground">
            {isArabic
              ? "اسحب الخط للمقارنة بين مراحل التنفيذ"
              : "Drag the handle to compare stages"}
          </span>
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5 shrink-0">
            {[
              { value: 88, labelAr: "قبل", labelEn: "Before" },
              { value: 50, labelAr: "منتصف", labelEn: "Split" },
              { value: 12, labelAr: "بعد", labelEn: "After" },
            ].map((stop) => {
              const active = Math.abs(position - stop.value) <= 12;
              return (
                <button
                  key={stop.value}
                  type="button"
                  onClick={() => setPosition(stop.value)}
                  className={`h-7 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[#111318] text-white dark:bg-[#F27D16] dark:text-[#111318]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isArabic ? stop.labelAr : stop.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
