import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Archive,
  Bot,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderKanban,
  Globe,
  HardDrive,
  Images,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Plus,
  ReceiptText,
  Search,
  Share2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/files/queries";
import { useLang, useTx } from "@/lib/i18n";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { WorkspaceCommandDialog } from "@/components/workspace/WorkspaceCommandDialog";
import { AlazabTriangleMark } from "@/components/layout/PublicHeader";
import { PWAInstallButton } from "@/components/pwa/PWAInstallButton";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  exact?: boolean;
  show: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const SIDEBAR_STORAGE_KEY = "alazab_workspace_sidebar_collapsed";

export default function WorkspaceShell() {
  const { data: me } = useSuspenseQuery(meQuery());
  const tx = useTx();
  const { lang, setLang, dir } = useLang();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Hydrate sidebar preference after mount per SSR safety rule.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") setCollapsed(true);
    } catch {
      // ignore storage access issues
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage access issues
      }
      return next;
    });
  };

  // Global Cmd/Ctrl+K command palette shortcut inside workspace.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close mobile sidebar drawer on route change.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.invalidate();
    void navigate({ to: "/auth", search: {}, replace: true });
  }

  const isStaff = me?.isStaff ?? false;
  const isAdmin = me?.isAdmin ?? false;
  const isClient = me?.isClient ?? false;

  const navGroups = useMemo<NavGroup[]>(() => {
    const groups: NavGroup[] = [
      {
        id: "core",
        label: tx("الأساسي والمشروعات", "Core & Projects"),
        items: [
          {
            to: "/files",
            label: tx("لوحة القيادة", "Dashboard"),
            icon: LayoutGrid,
            exact: true,
            show: true,
          },
          {
            to: "/files/projects",
            label: tx("المشروعات", "Projects"),
            icon: FolderKanban,
            show: true,
          },
          {
            to: "/files/gallery",
            label: tx("معرض الملفات", "File Gallery"),
            icon: Images,
            show: true,
          },
          {
            to: "/files/drive",
            label: tx("Google Drive", "Google Drive"),
            icon: HardDrive,
            show: true,
          },
          {
            to: "/files/contacts",
            label: tx("جهات اتصال Google", "Google Contacts"),
            icon: Users,
            show: true,
          },
          {
            to: "/files/gdocs",
            label: tx("مستندات Google Docs", "Google Docs"),
            icon: FileText,
            show: true,
          },
          {
            to: "/files/tasks",
            label: tx("مهام Google Tasks", "Google Tasks"),
            icon: CheckSquare,
            show: true,
          },
          {
            to: "/portfolio",
            label: tx("معرض الأعمال للعملاء", "Client Portfolio 3D"),
            icon: Globe,
            show: true,
          },
        ],
      },
      {
        id: "documents",
        label: tx("المستندات والتوقيع", "Documents & Signing"),
        items: [
          {
            to: "/files/docs",
            label: tx("مركز المستندات", "Document Center"),
            icon: FileText,
            exact: true,
            show: true,
          },
          {
            to: "/files/docs/create",
            label: tx("إنشاء مستند", "Create Document"),
            icon: FilePlus2,
            show: isStaff,
          },
          {
            to: "/files/docs/templates",
            label: tx("مكتبة القوالب", "Templates"),
            icon: Layers,
            show: isStaff,
          },
          {
            to: "/files/sign",
            label: tx("توقيع المستندات", "AZ-SIGN"),
            icon: PenTool,
            show: isStaff,
          },
          {
            to: "/files/approvals",
            label: tx("الاعتمادات", "Approvals"),
            icon: FileCheck2,
            show: true,
          },
        ],
      },
      {
        id: "operations",
        label: tx("المالية والتواصل والذكاء", "Finance, Comms & AI"),
        items: [
          {
            to: "/azdocs",
            label: tx("فواتير دفترة", "Daftra Invoices"),
            icon: ReceiptText,
            show: isStaff,
          },
          {
            to: "/files/whatsapp",
            label: tx("محادثات واتساب", "WhatsApp Inbox"),
            icon: MessageSquare,
            show: isStaff,
          },
          {
            to: "/files/agents",
            label: tx("البوت الذكي", "AI Bot Studio"),
            icon: Bot,
            show: true,
          },
        ],
      },
      {
        id: "governance",
        label: tx("الحوكمة والأرشيف", "Governance & Archive"),
        items: [
          {
            to: "/files/shares",
            label: tx("المشاركات", "Share Links"),
            icon: Share2,
            show: isStaff,
          },
          {
            to: "/files/archive",
            label: tx("الأرشيف", "Archive"),
            icon: Archive,
            show: isStaff,
          },
          {
            to: "/files/admin",
            label: tx("الإدارة التنفيذية", "Admin Console"),
            icon: ShieldCheck,
            show: isStaff,
          },
          {
            to: "/files/users",
            label: tx("المستخدمون", "Users"),
            icon: Users,
            show: isAdmin,
          },
        ],
      },
    ];

    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => i.show) }))
      .filter((g) => g.items.length > 0);
  }, [isAdmin, isStaff, tx]);

  const breadcrumb = useMemo(() => {
    const p = location.pathname;
    const root = tx("مساحة العمل", "Workspace");
    if (p === "/files" || p === "/files/") return [root, tx("لوحة القيادة", "Dashboard")];
    if (p.startsWith("/files/projects")) return [root, tx("المشروعات", "Projects")];
    if (p.startsWith("/files/gallery")) return [root, tx("معرض الملفات", "File Gallery")];
    if (p.startsWith("/files/drive")) return [root, "Google Drive"];
    if (p.startsWith("/files/contacts")) return [root, tx("جهات اتصال Google", "Google Contacts")];
    if (p.startsWith("/files/gdocs")) return [root, "Google Docs"];
    if (p.startsWith("/files/tasks")) return [root, "Google Tasks"];
    if (p.startsWith("/files/documents")) return [root, tx("تفاصيل المستند", "Document Details")];
    if (p.startsWith("/files/docs/create"))
      return [root, tx("المستندات", "Documents"), tx("إنشاء مستند", "Create")];
    if (p.startsWith("/files/docs/templates"))
      return [root, tx("المستندات", "Documents"), tx("مكتبة القوالب", "Templates")];
    if (p.startsWith("/files/docs/editor"))
      return [root, tx("المستندات", "Documents"), tx("محرر القوالب", "Template Editor")];
    if (p.startsWith("/files/docs")) return [root, tx("مركز المستندات", "Document Center")];
    if (p.startsWith("/files/sign/new"))
      return [root, tx("توقيع المستندات", "AZ-SIGN"), tx("مستند جديد", "New PDF")];
    if (p.includes("/files/sign/") && p.endsWith("/edit"))
      return [root, tx("توقيع المستندات", "AZ-SIGN"), tx("محرر الحقول", "Field Editor")];
    if (p.startsWith("/files/sign")) return [root, tx("توقيع المستندات", "AZ-SIGN")];
    if (p.startsWith("/files/approvals")) return [root, tx("الاعتمادات", "Approvals")];
    if (p.startsWith("/azdocs")) return [root, tx("فواتير دفترة", "Daftra Invoices")];
    if (p.startsWith("/files/whatsapp")) return [root, tx("محادثات واتساب", "WhatsApp Inbox")];
    if (p.startsWith("/files/agents")) return [root, tx("البوت الذكي", "AI Bot Studio")];
    if (p.startsWith("/files/shares")) return [root, tx("روابط المشاركة", "Share Links")];
    if (p.startsWith("/files/archive")) return [root, tx("الأرشيف", "Archive")];
    if (p.startsWith("/files/admin")) return [root, tx("الإدارة التنفيذية", "Admin Console")];
    if (p.startsWith("/files/users")) return [root, tx("المستخدمون", "Users")];
    return [root];
  }, [location.pathname, tx]);

  const displayName = me?.profile?.full_name || me?.email || "";
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AZ";

  const roleLabel = isAdmin
    ? tx("مدير النظام", "Administrator")
    : isStaff
      ? tx("موظف", "Staff")
      : isClient
        ? tx("عميل", "Client")
        : tx("بانتظار التفعيل", "Awaiting access");

  const CrumbSep = dir === "rtl" ? ChevronLeft : ChevronRight;

  const renderSidebarNav = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      {/* Sidebar brand row */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-4">
        <Link
          to="/files"
          className="flex items-center gap-2.5 min-w-0 font-display font-bold tracking-tight text-sidebar-foreground whitespace-nowrap"
        >
          <AlazabTriangleMark className="size-7 shrink-0" />
          {!isCompact && (
            <span className="truncate text-base">
              {lang === "ar" ? (
                <>
                  العزب <span className="text-[#F27D16]">ارت</span>
                </>
              ) : (
                <>
                  ALAZAB <span className="text-[#F27D16]">ART</span>
                </>
              )}
            </span>
          )}
        </Link>
        {!mobileOpen && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={
              isCompact
                ? tx("توسيع القائمة الجانبية", "Expand sidebar")
                : tx("طي القائمة الجانبية", "Collapse sidebar")
            }
            title={
              isCompact
                ? tx("توسيع القائمة", "Expand sidebar")
                : tx("طي القائمة", "Collapse sidebar")
            }
            className="hidden lg:grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            {isCompact ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </button>
        )}
        {mobileOpen && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={tx("إغلاق القائمة", "Close menu")}
            className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-sidebar-accent lg:hidden"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Grouped productivity tools */}
      {me?.hasAccess && (
        <nav
          aria-label={tx("أدوات مساحة العمل", "Workspace navigation")}
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        >
          {navGroups.map((group) => (
            <div key={group.id}>
              {!isCompact && (
                <div className="mb-1.5 px-2.5 text-[11px] font-medium text-muted-foreground">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to as never}
                      activeOptions={{ exact: Boolean(item.exact) }}
                      title={isCompact ? item.label : undefined}
                      className={`group flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground data-[status=active]:bg-primary/12 data-[status=active]:text-primary data-[status=active]:font-semibold ${
                        isCompact ? "justify-center px-0" : ""
                      }`}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      )}

      {/* Sidebar bottom rail: install PWA + switch to public track + compact account */}
      <div className="mt-auto border-t border-sidebar-border p-3 space-y-2">
        {!isCompact && <PWAInstallButton variant="sidebar" />}
        <Link
          to="/"
          title={isCompact ? tx("المتصفح العام", "Public Browser") : undefined}
          className={`flex h-9 items-center gap-2.5 rounded-lg border border-border/80 bg-background/60 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${
            isCompact ? "justify-center px-0" : ""
          }`}
        >
          <Globe className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {!isCompact && <span className="truncate">{tx("المتصفح العام", "Public Browser")}</span>}
        </Link>

        {!isCompact && (
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
              {initials}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-semibold text-sidebar-foreground">
                {displayName}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">{roleLabel}</div>
            </div>
            <button
              type="button"
              onClick={signOut}
              aria-label={tx("تسجيل الخروج", "Sign out")}
              title={tx("تسجيل الخروج", "Sign out")}
              className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col border-e border-sidebar-border bg-sidebar/95 sticky top-0 h-screen transition-[width] duration-200 print:hidden ${
          collapsed ? "w-[72px]" : "w-[260px]"
        }`}
      >
        {renderSidebarNav(collapsed)}
      </aside>

      {/* Mobile slide-over sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-e border-sidebar-border bg-sidebar shadow-xl">
            {renderSidebarNav(false)}
          </aside>
        </div>
      )}

      {/* Main workspace column: sticky top header + content viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 h-16 glass-header print:hidden">
          <div className="flex h-full items-center justify-between gap-4 px-4 lg:px-6">
            {/* Header Start: mobile trigger + contextual breadcrumbs */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={tx("فتح القائمة الجانبية", "Open navigation menu")}
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground lg:hidden"
              >
                <Menu className="size-4" />
              </button>

              <nav
                aria-label={tx("مسار الصفحة", "Breadcrumb")}
                className="flex min-w-0 items-center gap-1.5 text-sm"
              >
                {breadcrumb.map((part, idx) => {
                  const isLast = idx === breadcrumb.length - 1;
                  return (
                    <span key={`${part}-${idx}`} className="flex min-w-0 items-center gap-1.5">
                      {idx > 0 && (
                        <CrumbSep
                          className="size-3.5 shrink-0 text-muted-foreground/70"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`truncate ${
                          isLast
                            ? "font-semibold text-foreground"
                            : "hidden sm:inline text-muted-foreground"
                        }`}
                      >
                        {part}
                      </span>
                    </span>
                  );
                })}
              </nav>
            </div>

            {/* Header End: Quick Command Search + Quick Create + Theme/Lang + Account Menu */}
            <div className="flex shrink-0 items-center gap-2">
              {me?.hasAccess && (
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="inline-flex h-9 items-center gap-2.5 rounded-lg border border-border bg-card/80 px-3 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground whitespace-nowrap shrink-0"
                >
                  <Search className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">
                    {tx("بحث سريع في الأدوات...", "Quick search tools...")}
                  </span>
                  <kbd className="hidden sm:inline-block rounded border border-border bg-secondary/70 px-1.5 py-0.5 font-mono text-[10px]">
                    ⌘K
                  </kbd>
                </button>
              )}

              {me?.hasAccess && isStaff && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-all hover:brightness-110 whitespace-nowrap shrink-0"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>{tx("إنشاء", "New")}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      {tx("إجراء إنتاجي سريع", "Quick create")}
                    </DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link to="/files/docs/create" search={{}} className="gap-2 cursor-pointer">
                        <FilePlus2 className="size-4 text-primary" />
                        <span>{tx("مستند جديد من قالب", "Document from template")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/files/sign/new" className="gap-2 cursor-pointer">
                        <PenTool className="size-4 text-primary" />
                        <span>{tx("توقيع مستند PDF جديد", "New PDF for signing")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/files/projects" className="gap-2 cursor-pointer">
                        <FolderKanban className="size-4 text-primary" />
                        <span>{tx("إدارة المشروعات", "Manage projects")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/verify" className="gap-2 cursor-pointer">
                        <ShieldCheck className="size-4 text-muted-foreground" />
                        <span>{tx("التحقق من مستند موقّع", "Verify signed document")}</span>
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <ThemeToggle className="size-9 rounded-lg" />

              <button
                type="button"
                onClick={() => setLang(lang === "ar" ? "en" : "ar")}
                aria-label={tx("تبديل اللغة", "Switch language")}
                className="h-9 px-2.5 rounded-lg border border-border bg-card/70 text-xs font-semibold transition-colors hover:border-primary/60 hover:text-primary whitespace-nowrap shrink-0"
              >
                {lang === "ar" ? "EN" : "ع"}
              </button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={tx("قائمة الحساب", "Account menu")}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card/70 ps-1.5 pe-2.5 text-xs font-medium transition-colors hover:border-primary/50 whitespace-nowrap shrink-0"
                  >
                    <span className="grid size-6 place-items-center rounded-md bg-primary/12 text-[11px] font-bold text-primary">
                      {initials}
                    </span>
                    <span className="hidden xl:inline max-w-28 truncate">{displayName}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="text-xs font-semibold truncate">{displayName}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {me?.email} · {roleLabel}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/" className="gap-2 cursor-pointer">
                      <Globe className="size-4" />
                      <span>{tx("المتصفح العام", "Public Browser")}</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/verify" className="gap-2 cursor-pointer">
                      <ShieldCheck className="size-4" />
                      <span>{tx("التحقق من مستند", "Verify Document")}</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={signOut}
                    className="gap-2 text-destructive focus:text-destructive cursor-pointer"
                  >
                    <LogOut className="size-4" />
                    <span>{tx("تسجيل الخروج", "Sign out")}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 pb-20 sm:p-6 sm:pb-20 lg:p-8 lg:pb-8 print:p-0">
          {me?.hasAccess ? (
            <Outlet />
          ) : (
            <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-border bg-card p-8 text-center">
              <Clock className="mx-auto size-10 text-primary" />
              <h1 className="mt-4 text-xl font-bold">
                {tx("حسابك بانتظار التفعيل", "Your account is awaiting access")}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {tx(
                  "تم إنشاء حسابك بنجاح. سيقوم مدير النظام في العزب بتحديد صلاحياتك (موظف أو عميل) وربطك بمشروعاتك، ثم يمكنك الدخول لمساحة العمل.",
                  "Your account was created. An Alazab administrator will set your access (staff or client) and assign your projects.",
                )}
              </p>
              <p className="mt-4 text-xs font-mono text-muted-foreground">{me?.email}</p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <Link
                  to="/"
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-xs font-medium hover:border-primary/50"
                >
                  <Globe className="size-3.5" />
                  {tx("العودة للمتصفح العام", "Back to Public Browser")}
                </Link>
              </div>
            </div>
          )}
        </main>

        {/* Mobile field navigation bar (<= 15% sticky height budget) */}
        {me?.hasAccess && (
          <nav
            aria-label={tx("التنقل السريع على الهاتف", "Mobile field navigation")}
            className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur-md lg:hidden print:hidden pb-[env(safe-area-inset-bottom)]"
          >
            <div className="grid h-13 grid-cols-4 items-center px-1">
              {[
                {
                  to: "/files",
                  label: tx("الرئيسية", "Home"),
                  icon: LayoutGrid,
                  exact: true,
                },
                {
                  to: "/files/gallery",
                  label: tx("المعرض", "Gallery"),
                  icon: Images,
                  exact: false,
                },
                {
                  to: "/files/tasks",
                  label: tx("المهام", "Tasks"),
                  icon: CheckSquare,
                  exact: false,
                },
                {
                  to: "/files/gdocs",
                  label: tx("المستندات", "Docs"),
                  icon: FileText,
                  exact: false,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to as never}
                    activeOptions={{ exact: item.exact }}
                    className="flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors data-[status=active]:text-primary data-[status=active]:font-semibold"
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>

      <WorkspaceCommandDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        isStaff={isStaff}
        isAdmin={isAdmin}
      />
    </div>
  );
}
