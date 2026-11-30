import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-9 w-9", className)} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-primary" />
      <path d="M14 44c6-2 9-22 14-22s3 20 8 20 6-12 14-14" fill="none" className="stroke-accent" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 52h36" className="stroke-primary-foreground" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="leading-tight">
        <span className="block text-base font-bold tracking-wide" dir="ltr">AZ-SIGN</span>
        <span className="block text-[11px] text-muted-foreground">العزب للمقاولات وإدارة المشروعات</span>
      </span>
    </span>
  );
}
