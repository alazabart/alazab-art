import { cn } from "@/lib/utils";
import { AlazabIconMark } from "@/components/brand/AlazabBrand";

export function BrandMark({ className }: { className?: string }) {
  return <AlazabIconMark className={cn("h-9 w-9 shrink-0", className)} surface="auto" />;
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
