import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "@/lib/theme";
import { useTx } from "@/lib/i18n";

export interface ThemeToggleProps {
  /** Compact square button for headers or labeled button */
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Clean single-click toggle between Day Mode (Light) and Night Mode (Dark).
 */
export function ThemeToggle({ showLabel = false, size = "md", className }: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const tx = useTx();
  const isDark = resolvedTheme === "dark";

  const label = isDark
    ? tx("التبديل إلى الوضع النهاري", "Switch to Day Mode")
    : tx("التبديل إلى الوضع الليلي", "Switch to Night Mode");

  const shortText = isDark ? tx("نهاري", "Day") : tx("ليلي", "Night");
  const sizeCls = size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-xs";
  const iconOnlyCls = size === "sm" ? "w-8 h-8" : "w-9 h-9";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-secondary/40 text-foreground hover:border-primary/60 hover:text-primary transition-all active:scale-95 shrink-0 whitespace-nowrap ${
        showLabel ? sizeCls : iconOnlyCls
      } ${className ?? ""}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#FFB900]" />
      ) : (
        <Moon className="w-4 h-4 text-primary" />
      )}
      {showLabel && <span className="font-semibold">{shortText}</span>}
    </button>
  );
}

/**
 * 3-way segmented theme control (Day / Night / System) for Settings.
 */
export function ThemeSegmentedControl() {
  const { theme, setTheme } = useTheme();
  const tx = useTx();

  const options: ReadonlyArray<{
    id: ThemePreference;
    label: string;
    icon: typeof Sun;
  }> = [
    { id: "light", label: tx("الوضع النهاري", "Day Mode"), icon: Sun },
    { id: "dark", label: tx("الوضع الليلي", "Night Mode"), icon: Moon },
    { id: "system", label: tx("تلقائي (النظام)", "System"), icon: Monitor },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={tx("اختيار مظهر التطبيق", "Select application theme")}
      className="inline-grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/50 p-1"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(opt.id)}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
