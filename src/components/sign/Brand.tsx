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
        alt="شعار شركة العزب للمقاولات"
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
        <span className="block text-base font-bold tracking-wide" dir="ltr">
          AZ-SIGN
        </span>
        <span className="block text-[11px] text-muted-foreground">
          العزب للمقاولات وإدارة المشروعات
        </span>
      </span>
    </span>
  );
}
