import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useLang } from "@/lib/i18n";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { lang } = useLang();
  const isArabic = lang === "ar";

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 start-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg md:bottom-4 print:hidden"
    >
      <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
      <span>
        {isArabic
          ? "أنت الآن في وضع عدم الاتصال — يتم استخدام البيانات المحفوظة."
          : "Offline mode — using cached resources."}
      </span>
    </div>
  );
}
