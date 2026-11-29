import { Link } from "@tanstack/react-router";
import {
  FileText,
  FilePlus2,
  BookTemplate,
  SlidersHorizontal,
  FolderKanban,
  FileCheck2,
  Archive,
  ReceiptText,
} from "lucide-react";
import { useTx } from "@/lib/i18n";

export function DocumentWorkspaceNav() {
  const tx = useTx();

  const items = [
    {
      to: "/files/docs",
      label: tx("مركز المستندات", "Document Center"),
      icon: FileText,
      exact: true,
    },
    {
      to: "/files/docs/create",
      label: tx("إنشاء مستند", "Create Document"),
      icon: FilePlus2,
      exact: false,
    },
    {
      to: "/files/docs/templates",
      label: tx("مكتبة القوالب", "Template Library"),
      icon: BookTemplate,
      exact: true,
    },
    {
      to: "/files/docs/editor",
      label: tx("محرر القوالب", "Template Editor"),
      icon: SlidersHorizontal,
      exact: false,
    },
    {
      to: "/files/projects",
      label: tx("مستندات المشروع", "Project Documents"),
      icon: FolderKanban,
      exact: false,
    },
    {
      to: "/files/approvals",
      label: tx("الاعتمادات", "Approvals"),
      icon: FileCheck2,
      exact: false,
    },
    { to: "/files/archive", label: tx("الأرشيف", "Archive"), icon: Archive, exact: false },
    {
      to: "/azdocs",
      label: tx("فواتير دفترة", "Daftra Invoices"),
      icon: ReceiptText,
      exact: false,
    },
  ] as const;

  return (
    <nav
      aria-label={tx("أقسام مديول المستندات", "Documents module sections")}
      className="flex items-center gap-1 overflow-x-auto rounded-xl border border-border bg-card/70 p-1.5 print:hidden"
    >
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.exact }}
          className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground data-[status=active]:bg-primary data-[status=active]:font-semibold data-[status=active]:text-primary-foreground"
        >
          <item.icon className="size-3.5 shrink-0" aria-hidden="true" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
