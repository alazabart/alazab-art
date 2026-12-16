import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1 shadow-xs ring-1 ring-black/10",
        className,
      )}
    >
      <img
        src="/assets/aistudio/a_6cbaf517.png"
        alt="شعار العزب ارت"
        referrerPolicy="no-referrer"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="leading-tight">
        <span className="block text-base font-bold tracking-wide">
          العزب ارت <span className="text-muted-foreground font-normal">· AZ-SIGN</span>
        </span>
        <span className="block text-[11px] text-muted-foreground">
          ALAZAB ART — بوابة التوقيع والمشروعات
        </span>
      </span>
    </span>
  );
}
