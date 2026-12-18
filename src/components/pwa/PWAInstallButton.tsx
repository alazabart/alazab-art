import { useState } from "react";
import { Download, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { useLang } from "@/lib/i18n";

interface PWAInstallButtonProps {
  variant?: "header" | "sidebar" | "outline";
  className?: string;
}

export function PWAInstallButton({ variant = "outline", className = "" }: PWAInstallButtonProps) {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  // Automatically suppress install affordance once running inside standalone PWA.
  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
      return;
    }

    if (isIOS) {
      setIosGuideOpen(true);
    }
  };

  const label = isInstallable
    ? isArabic
      ? "تثبيت التطبيق"
      : "Install App"
    : isArabic
      ? "تثبيت على الهاتف"
      : "Install on Phone";

  const buttonClasses =
    variant === "header"
      ? `inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/8 px-3 text-xs font-semibold text-white transition-colors hover:border-[#F27D16] hover:text-[#F27D16] whitespace-nowrap shrink-0 ${className}`
      : variant === "sidebar"
        ? `flex h-9 w-full items-center gap-2.5 rounded-lg border border-primary/35 bg-primary/10 px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 whitespace-nowrap ${className}`
        : `inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary whitespace-nowrap shrink-0 ${className}`;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        disabled={installing}
        className={buttonClasses}
      >
        {isIOS && !isInstallable ? (
          <Smartphone className="size-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Download className="size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>

      <Dialog open={iosGuideOpen} onOpenChange={setIosGuideOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {isArabic
                ? "تثبيت العزب ارت على iPhone / iPad"
                : "Install ALAZAB ART on iPhone / iPad"}
            </DialogTitle>
            <DialogDescription>
              {isArabic
                ? "أضف المنصة إلى الشاشة الرئيسية للوصول السريع مثل التطبيقات الأصلية."
                : "Add ALAZAB ART to your Home Screen for full-screen standalone access."}
            </DialogDescription>
          </DialogHeader>

          <ol className="space-y-3 text-sm text-foreground">
            <li className="flex items-start gap-3 rounded-lg border border-border bg-background/60 p-3">
              <Share className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {isArabic
                  ? "1. اضغط على زر «مشاركة» (Share) في شريط متصفح Safari."
                  : "1. Tap the Share button in Safari’s toolbar."}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-lg border border-border bg-background/60 p-3">
              <PlusSquare className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {isArabic
                  ? "2. مرّر للأسفل واختر «إضافة إلى الصفحة الرئيسية» (Add to Home Screen)."
                  : "2. Scroll down and tap Add to Home Screen."}
              </span>
            </li>
          </ol>

          <DialogFooter>
            <Button type="button" onClick={() => setIosGuideOpen(false)} className="w-full">
              {isArabic ? "فهمت" : "Got it"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
