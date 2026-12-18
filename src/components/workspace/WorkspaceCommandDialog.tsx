import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Archive,
  Bot,
  CheckSquare,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderKanban,
  Globe,
  HardDrive,
  Images,
  Languages,
  LayoutGrid,
  MessageSquare,
  Moon,
  PenTool,
  ReceiptText,
  Search,
  Share2,
  ShieldCheck,
  Sun,
  Users,
  Layers,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLang, useTx } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

interface CommandItem {
  id: string;
  label: string;
  keywords: string;
  group: "navigation" | "create" | "preferences";
  icon: typeof LayoutGrid;
  show: boolean;
  run: () => void;
}

interface WorkspaceCommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isStaff: boolean;
  isAdmin: boolean;
}

export function WorkspaceCommandDialog({
  open,
  onOpenChange,
  isStaff,
  isAdmin,
}: WorkspaceCommandDialogProps) {
  const tx = useTx();
  const { lang, setLang } = useLang();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (to: string) => {
      onOpenChange(false);
      void navigate({ to: to as never });
    };

    const all: CommandItem[] = [
      {
        id: "home",
        label: tx("لوحة القيادة", "Workspace Home"),
        keywords: "home dashboard overview الرئيسية لوحة القيادة",
        group: "navigation",
        icon: LayoutGrid,
        show: true,
        run: () => go("/files"),
      },
      {
        id: "projects",
        label: tx("المشروعات الهندسية", "Engineering Projects"),
        keywords: "projects مشروعات مشاريع",
        group: "navigation",
        icon: FolderKanban,
        show: true,
        run: () => go("/files/projects"),
      },
      {
        id: "gallery",
        label: tx("معرض الملفات والمخططات", "Files & Drawings Gallery"),
        keywords: "gallery files drawings المعرض ملفات مخططات",
        group: "navigation",
        icon: Images,
        show: true,
        run: () => go("/files/gallery"),
      },
      {
        id: "drive",
        label: tx("ملفات Google Drive", "Google Drive Files"),
        keywords: "google drive cloud storage files جوجل درايف تخزين ملفات",
        group: "navigation",
        icon: HardDrive,
        show: true,
        run: () => go("/files/drive"),
      },
      {
        id: "contacts",
        label: tx("جهات اتصال Google", "Google Contacts"),
        keywords: "google contacts people directory phone email جهات اتصال جوجل دليل",
        group: "navigation",
        icon: Users,
        show: true,
        run: () => go("/files/contacts"),
      },
      {
        id: "gdocs",
        label: tx("مستندات Google Docs", "Google Docs"),
        keywords: "google docs document editor write مستندات جوجل محرر",
        group: "navigation",
        icon: FileText,
        show: true,
        run: () => go("/files/gdocs"),
      },
      {
        id: "tasks",
        label: tx("مهام Google Tasks", "Google Tasks"),
        keywords: "google tasks todo lists checklist مهام جوجل قائمة أعمال",
        group: "navigation",
        icon: CheckSquare,
        show: true,
        run: () => go("/files/tasks"),
      },
      {
        id: "docs",
        label: tx("مركز المستندات", "Document Center"),
        keywords: "documents docs templates مركز المستندات مستند",
        group: "navigation",
        icon: FileText,
        show: true,
        run: () => go("/files/docs"),
      },
      {
        id: "templates",
        label: tx("مكتبة القوالب", "Template Library"),
        keywords: "templates library مكتبة القوالب قوالب",
        group: "navigation",
        icon: Layers,
        show: isStaff,
        run: () => go("/files/docs/templates"),
      },
      {
        id: "sign",
        label: tx("توقيع المستندات (AZ-SIGN)", "Document Signing (AZ-SIGN)"),
        keywords: "sign signature pdf esign توقيع المستندات توقيع الكتروني",
        group: "navigation",
        icon: PenTool,
        show: isStaff,
        run: () => go("/files/sign"),
      },
      {
        id: "approvals",
        label: tx("المراجعات والاعتمادات", "Reviews & Approvals"),
        keywords: "approvals review الاعتمادات مراجعة",
        group: "navigation",
        icon: FileCheck2,
        show: true,
        run: () => go("/files/approvals"),
      },
      {
        id: "azdocs",
        label: tx("فواتير وعروض أسعار دفترة", "Daftra Invoices & Quotes"),
        keywords: "daftra invoices quotes azdocs فواتير دفترة عروض اسعار",
        group: "navigation",
        icon: ReceiptText,
        show: isStaff,
        run: () => go("/azdocs"),
      },
      {
        id: "whatsapp",
        label: tx("صندوق محادثات واتساب", "WhatsApp Staff Inbox"),
        keywords: "whatsapp chat messages واتساب محادثات رسائل",
        group: "navigation",
        icon: MessageSquare,
        show: isStaff,
        run: () => go("/files/whatsapp"),
      },
      {
        id: "agents",
        label: tx("البوت الذكي والمساعدون", "AI Bot & Specialists"),
        keywords: "bot ai gemini assistant chat بوت ذكاء مساعد دردشة",
        group: "navigation",
        icon: Bot,
        show: true,
        run: () => go("/files/agents"),
      },
      {
        id: "shares",
        label: tx("روابط المشاركة الخارجية", "External Share Links"),
        keywords: "shares links مشاركات روابط",
        group: "navigation",
        icon: Share2,
        show: isStaff,
        run: () => go("/files/shares"),
      },
      {
        id: "archive",
        label: tx("أرشيف المستندات", "Document Archive"),
        keywords: "archive الأرشيف ارشيف",
        group: "navigation",
        icon: Archive,
        show: isStaff,
        run: () => go("/files/archive"),
      },
      {
        id: "admin",
        label: tx("لوحة الإدارة التنفيذية", "Executive Admin Console"),
        keywords: "admin console governance audit permissions الادارة التنفيذية لوحة التحكم تدقيق",
        group: "navigation",
        icon: ShieldCheck,
        show: isStaff,
        run: () => go("/files/admin"),
      },
      {
        id: "users",
        label: tx("المستخدمون والصلاحيات", "Users & Access"),
        keywords: "users roles admin المستخدمون صلاحيات",
        group: "navigation",
        icon: Users,
        show: isAdmin,
        run: () => go("/files/users"),
      },
      {
        id: "create-doc",
        label: tx("إنشاء مستند جديد من قالب", "Create Document from Template"),
        keywords: "new create document انشاء مستند جديد",
        group: "create",
        icon: FilePlus2,
        show: isStaff,
        run: () => go("/files/docs/create"),
      },
      {
        id: "create-sign",
        label: tx("رفع ملف PDF للتوقيع الإلكتروني", "Upload PDF for E-Signature"),
        keywords: "new sign upload pdf توقيع جديد رفع",
        group: "create",
        icon: PenTool,
        show: isStaff,
        run: () => go("/files/sign/new"),
      },
      {
        id: "verify-doc",
        label: tx("التحقق من أصالة مستند موقّع", "Verify Signed Document"),
        keywords: "verify qr sha256 تحقق اصالة مستند",
        group: "create",
        icon: ShieldCheck,
        show: true,
        run: () => go("/verify"),
      },
      {
        id: "public-browser",
        label: tx("الانتقال إلى المتصفح العام", "Switch to Public Browser"),
        keywords: "public portal gateway browser المتصفح العام البوابة",
        group: "preferences",
        icon: Globe,
        show: true,
        run: () => go("/"),
      },
      {
        id: "toggle-theme",
        label:
          theme === "dark"
            ? tx("التبديل إلى الوضع النهاري", "Switch to Day Mode")
            : tx("التبديل إلى الوضع الليلي", "Switch to Night Mode"),
        keywords: "theme dark light day night الوضع النهاري الليلي مظهر",
        group: "preferences",
        icon: theme === "dark" ? Sun : Moon,
        show: true,
        run: () => {
          toggleTheme();
          onOpenChange(false);
        },
      },
      {
        id: "toggle-lang",
        label:
          lang === "ar" ? "Switch interface language to English" : "تحويل واجهة المنصة إلى العربية",
        keywords: "language arabic english اللغة عربي انجليزي",
        group: "preferences",
        icon: Languages,
        show: true,
        run: () => {
          setLang(lang === "ar" ? "en" : "ar");
          onOpenChange(false);
        },
      },
    ];

    return all.filter((item) => item.show);
  }, [isAdmin, isStaff, lang, navigate, onOpenChange, setLang, theme, toggleTheme, tx]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) => item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
    }
  };

  const groups: Array<{ key: CommandItem["group"]; label: string }> = [
    { key: "create", label: tx("إجراءات سريعة", "Quick actions") },
    { key: "navigation", label: tx("أدوات مساحة العمل", "Workspace tools") },
    { key: "preferences", label: tx("التنقل والتفضيلات", "Switch & preferences") },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl overflow-hidden p-0 gap-0">
        <DialogTitle className="sr-only">
          {tx("البحث السريع في مساحة العمل", "Workspace quick search")}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {tx(
            "انتقل بسرعة إلى أي أداة أو إجراء داخل مساحة عمل ALAZAB ART",
            "Jump to any tool or quick action inside the ALAZAB ART workspace",
          )}
        </DialogDescription>

        <div className="flex items-center gap-3 border-b border-border px-4 h-13">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={tx(
              "ابحث عن أداة، إجراء، أو صفحة داخل مساحة العمل...",
              "Search tools, quick actions, or pages...",
            )}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden sm:inline-block rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {tx("لا توجد نتائج مطابقة لبحثك.", "No matching workspace tools found.")}
            </p>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => {
                const groupItems = filtered.filter((i) => i.group === group.key);
                if (groupItems.length === 0) return null;
                return (
                  <div key={group.key}>
                    <div className="px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                      {group.label}
                    </div>
                    <div className="space-y-0.5">
                      {groupItems.map((item) => {
                        const globalIdx = filtered.indexOf(item);
                        const isActive = globalIdx === activeIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(globalIdx)}
                            onClick={item.run}
                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                              isActive
                                ? "bg-primary/10 text-primary font-medium"
                                : "text-foreground hover:bg-secondary/70"
                            }`}
                          >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
