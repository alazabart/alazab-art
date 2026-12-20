import { cn } from "@/lib/utils";

/**
 * Official ALAZAB ART (al-azab.co) brand asset registry.
 * Uses tightly trimmed, zero-padding retina exports in /brand/ (originals preserved in /public).
 * Color system: Midnight Navy #030957 + Architectural Gold #FFB900 + White.
 */
export const BRAND_ASSETS = {
  /** Wordmarks — `al-azab.co` with architectural roofline & window (tight 3.65:1 trim) */
  wordmarkLight: "/brand/wordmark-light.png", // Navy + Gold (for light web UI)
  wordmarkDark: "/brand/wordmark-dark.png", // White + Gold (for dark web UI)
  wordmarkLightPrint: "/brand/wordmark-light-print.png", // High-res Navy + Gold (A4 print/PDF)

  /** Signature Icon — "made in alazab" folding drafting ruler / compass (unboxed, transparent) */
  iconLight: "/brand/icon-light.png", // Navy + Gold compass (for light surfaces)
  iconDark: "/brand/icon-dark.png", // White + Gold compass (for dark surfaces)
  iconNavyHiRes: "/assets/aistudio/ib_9402ebb9.png", // Master navy compass for print watermarks / stamps

  /** Specialized Division Wordmarks (tightly trimmed from /public/5..11.png) */
  divisions: {
    luxuryFinishing: {
      light: "/brand/div-luxury-light.png",
      dark: "/brand/div-luxury-dark.png",
      titleAr: "التشطيبات الفاخرة",
      titleEn: "Luxury Finishing",
      descAr: "تصميم داخلي وتنفيذ فاخر للرخام والأخشاب والإنارة المعمارية.",
      descEn: "Bespoke interiors, marble, millwork, and architectural lighting.",
    },
    brandIdentity: {
      light: "/brand/div-identity-light.png",
      dark: "/brand/div-identity-dark.png",
      titleAr: "الهوية البصرية",
      titleEn: "Brand Identity",
      descAr: "تصميم الشعارات والأنظمة البصرية والعلامات التجارية المتكاملة.",
      descEn: "Logos, visual identity systems, and corporate brand guidelines.",
    },
    uberfix: {
      light: "/brand/div-uberfix-light.png",
      dark: "/brand/div-uberfix-dark.png",
      titleAr: "أوبر فيكس — الصيانة والتشغيل",
      titleEn: "UberFix — Facility Maintenance",
      descAr: "بلاغات الصيانة الوقائية والتصحيحية للمباني والمنشآت بسرعة استجابة عالية.",
      descEn: "Preventive and reactive facility maintenance with tracked SLAs.",
    },
    azcctv: {
      light: "/brand/div-azcctv-light.png",
      dark: "/brand/div-azcctv-light.png",
      titleAr: "AZCCTV — الأنظمة الأمنية الذكية",
      titleEn: "AZCCTV — Intelligent Security",
      descAr: "حلول المراقبة المرئية والشبكات والذكاء الاصطناعي للمشروعات.",
      descEn: "Video surveillance, networking, and applied site intelligence.",
    },
  },
} as const;

interface AlazabIconProps {
  className?: string;
  /** "dark" renders white/gold compass, "light" renders navy/gold compass, "auto" follows theme. */
  surface?: "dark" | "light" | "auto";
  alt?: string;
}

/**
 * Official unboxed "made in alazab" drafting compass icon mark.
 * Renders directly on dark or light surfaces with no artificial white sticker box.
 */
export function AlazabIconMark({
  className = "size-8",
  surface = "auto",
  alt = "أيقونة العزب ارت — made in alazab",
}: AlazabIconProps) {
  if (surface === "dark") {
    return (
      <img
        src={BRAND_ASSETS.iconDark}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("object-contain select-none", className)}
      />
    );
  }
  if (surface === "light") {
    return (
      <img
        src={BRAND_ASSETS.iconLight}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("object-contain select-none", className)}
      />
    );
  }
  return (
    <>
      <img
        src={BRAND_ASSETS.iconLight}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("object-contain select-none dark:hidden", className)}
      />
      <img
        src={BRAND_ASSETS.iconDark}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("hidden object-contain select-none dark:block", className)}
      />
    </>
  );
}

interface AlazabWordmarkProps {
  /** Use "dark" on dark navbars/footers/banners, "light" on white/paper surfaces, or "auto" to swap with Day/Night mode. */
  surface?: "dark" | "light" | "auto";
  className?: string;
  alt?: string;
}

/**
 * Official `al-azab.co` wordmark with architectural gold roofline & window.
 * Tightly trimmed so CSS height directly matches optical brand height.
 */
export function AlazabWordmark({
  surface = "auto",
  className = "h-7 w-auto",
  alt = "al-azab.co — العزب ارت",
}: AlazabWordmarkProps) {
  if (surface === "dark") {
    return (
      <img
        src={BRAND_ASSETS.wordmarkDark}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("block object-contain select-none", className)}
      />
    );
  }
  if (surface === "light") {
    return (
      <img
        src={BRAND_ASSETS.wordmarkLight}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("block object-contain select-none", className)}
      />
    );
  }
  return (
    <>
      <img
        src={BRAND_ASSETS.wordmarkLight}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("block object-contain select-none dark:hidden", className)}
      />
      <img
        src={BRAND_ASSETS.wordmarkDark}
        alt={alt}
        referrerPolicy="no-referrer"
        className={cn("hidden object-contain select-none dark:block", className)}
      />
    </>
  );
}

/**
 * Division logo rendered cleanly inside uniform light studio plates so all 4
 * specialized brands (Luxury Finishing, Brand Identity, UberFix, AZCCTV) share
 * consistent contrast, visual weight, and zero mixed pill/transparent mismatches.
 */
export function DivisionLogo({
  lightSrc,
  alt,
  className = "max-h-9 max-w-[180px] w-auto",
}: {
  lightSrc: string;
  darkSrc?: string;
  alt: string;
  className?: string;
}) {
  return (
    <img
      src={lightSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className={cn("block object-contain select-none", className)}
    />
  );
}
