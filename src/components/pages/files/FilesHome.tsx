import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  Bot,
  Box,
  Building2,
  CheckCircle2,
  Clock3,
  Download,
  DraftingCompass,
  FileCheck2,
  FilePlus2,
  FileText,
  Files,
  FolderKanban,
  MessageSquare,
  Package,
  PenTool,
  Plus,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { useLang, useTx } from "@/lib/i18n";
import { approvalsQuery, documentsQuery, meQuery, projectsQuery } from "@/lib/files/queries";
import { formatDate, labelOf, PROJECT_STATUSES } from "@/lib/files/constants";
import DocumentsView from "@/components/files/DocumentsView";
import { EmptyState, StatusBadge } from "@/components/files/ui";
import { Button } from "@/components/ui/button";
import { createProjectReportCsv, projectReportFilename } from "@/lib/files/report";

const CATEGORY_CARDS = [
  { id: "shop_drawing", en: "Shop drawings", ar: "المخططات التنفيذية", icon: DraftingCompass },
  { id: "render_3d", en: "3D visualization", ar: "التصميمات ثلاثية الأبعاد", icon: Box },
  { id: "product", en: "Products", ar: "الوحدات والمنتجات", icon: Package },
  { id: "construction_doc", en: "Construction", ar: "الوثائق الإنشائية", icon: Building2 },
  { id: "document", en: "Technical docs", ar: "المستندات الفنية", icon: FileText },
];

export default function FilesHome() {
  const tx = useTx();
  const { lang, dir } = useLang();
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: projects } = useSuspenseQuery(projectsQuery());
  const { data: docs } = useSuspenseQuery(documentsQuery());
  const { data: approvals } = useSuspenseQuery(approvalsQuery());

  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const pending = approvals.filter((approval) => approval.status === "pending");
  const myPending = pending.filter((approval) => approval.reviewer_id === me?.id);
  const approved = docs.filter((doc) => doc.status === "approved").length;
  const firstName = me?.profile?.full_name?.split(" ")[0] ?? "";
  const activeProjects = projects.filter((project) => project.status === "active");
  const latestProjects = projects.slice(0, 3);
  const isStaff = me?.isStaff ?? false;

  const todayFormatted = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const exportProjectReport = () => {
    const blob = new Blob([createProjectReportCsv(projects, approvals, lang)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = projectReportFilename();
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const stats = [
    {
      label: tx("المشروعات النشطة", "Active projects"),
      value: activeProjects.length,
      sub: tx(`من إجمالي ${projects.length}`, `of ${projects.length} total`),
      icon: FolderKanban,
      to: "/files/projects" as const,
    },
    {
      label: tx("إجمالي الملفات", "Total files"),
      value: docs.length,
      sub: tx("مخططات ومستندات", "Drawings & documents"),
      icon: Files,
      to: "/files/gallery" as const,
    },
    {
      label: tx("ملفات معتمدة", "Approved files"),
      value: approved,
      sub: tx("جاهزة للتسليم", "Released & verified"),
      icon: CheckCircle2,
      to: "/files/gallery" as const,
    },
    {
      label: tx("بانتظار الاعتماد", "Pending approvals"),
      value: pending.length,
      sub: myPending.length
        ? tx(`${myPending.length} بانتظار قرارك`, `${myPending.length} assigned to you`)
        : tx("لا توجد مهام معلقة لك", "None assigned to you"),
      icon: Clock3,
      to: "/files/approvals" as const,
    },
  ];

  const productivityTools = [
    {
      id: "docs",
      to: "/files/docs",
      icon: FileText,
      title: tx("مركز المستندات", "Document Center"),
      desc: tx("25 قالبًا هندسيًا وإداريًا وماليًا", "25 engineering, admin & financial templates"),
      show: true,
    },
    {
      id: "sign",
      to: "/files/sign",
      icon: PenTool,
      title: tx("توقيع المستندات AZ-SIGN", "AZ-SIGN E-Signature"),
      desc: tx("توقيع PDF متعدد الأطراف ورمز QR", "Multi-party PDF signing & QR seal"),
      show: isStaff,
    },
    {
      id: "projects",
      to: "/files/projects",
      icon: FolderKanban,
      title: tx("إدارة المشروعات", "Projects & Folders"),
      desc: tx(`${projects.length} مشروع مسجّل بالمنصة`, `${projects.length} registered projects`),
      show: true,
    },
    {
      id: "approvals",
      to: "/files/approvals",
      icon: FileCheck2,
      title: tx("المراجعات والاعتمادات", "Reviews & Approvals"),
      desc: tx(`${pending.length} طلب قيد المراجعة`, `${pending.length} awaiting decision`),
      show: true,
    },
    {
      id: "daftra",
      to: "/azdocs",
      icon: ReceiptText,
      title: tx("فواتير وعروض دفترة", "Daftra Invoices"),
      desc: tx("مزامنة وطباعة فواتير A4 رسمية", "Sync & print official A4 sales docs"),
      show: isStaff,
    },
    {
      id: "whatsapp",
      to: "/files/whatsapp",
      icon: MessageSquare,
      title: tx("محادثات واتساب", "WhatsApp Staff Inbox"),
      desc: tx("الرد المباشر على العملاء وقوالب Meta", "Live client threads & Meta templates"),
      show: isStaff,
    },
    {
      id: "agents",
      to: "/files/agents",
      icon: Bot,
      title: tx("البوت الذكي والمساعدون", "AI Bot Studio"),
      desc: tx("مساعدون متخصصون عبر Gemini أو مزوّد خارجي", "Multi-provider AI bot workspace"),
      show: true,
    },
    {
      id: "admin",
      to: "/files/admin",
      icon: ShieldCheck,
      title: tx("لوحة الإدارة التنفيذية", "Executive Admin Console"),
      desc: tx(
        "الصلاحيات، سجل التدقيق، الحوكمة والمالية",
        "RBAC, audit logs, share governance & finance",
      ),
      show: isStaff,
    },
    {
      id: "verify",
      to: "/verify",
      icon: ShieldCheck,
      title: tx("التحقق من مستند", "Document Verification"),
      desc: tx("فحص رمز التحقق أو بصمة SHA-256", "Verify by code or PDF SHA-256 hash"),
      show: true,
    },
  ].filter((tool) => tool.show);

  return (
    <div className="mx-auto max-w-[1440px] space-y-8">
      {/* Executive Command Header */}
      <section className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">{todayFormatted}</p>
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            {tx(
              `مرحبًا${firstName ? `، ${firstName}` : ""} — لوحة القيادة الإنتاجية`,
              `Welcome${firstName ? `, ${firstName}` : ""} — Productivity Workspace`,
            )}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {tx(
              "تابع المشروعات والملفات، أنشئ المستندات ووقّعها إلكترونيًا، وأدر الاعتمادات والتواصل مع العملاء من مساحة عمل واحدة.",
              "Manage projects and files, author and e-sign documents, and handle approvals and client communications in one workspace.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isStaff ? (
            <>
              <Button asChild className="h-10 font-semibold whitespace-nowrap">
                <Link to="/files/docs/create" search={{}}>
                  <FilePlus2 className="size-4" aria-hidden="true" />
                  <span>{tx("إنشاء مستند", "Create Document")}</span>
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-10 whitespace-nowrap">
                <Link to="/files/sign/new">
                  <PenTool className="size-4" aria-hidden="true" />
                  <span>{tx("توقيع PDF", "Sign PDF")}</span>
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10 whitespace-nowrap"
                onClick={exportProjectReport}
                disabled={projects.length === 0}
              >
                <Download className="size-4" aria-hidden="true" />
                <span>{tx("تقرير CSV", "Export CSV")}</span>
              </Button>
            </>
          ) : (
            <Button asChild className="h-10 font-semibold whitespace-nowrap">
              <Link to="/files/projects">
                <FolderKanban className="size-4" aria-hidden="true" />
                <span>{tx("استعراض المشروعات", "Browse Projects")}</span>
              </Link>
            </Button>
          )}
        </div>
      </section>

      {/* 4-Column Tabular KPI Strip */}
      <section
        aria-label={tx("ملخص الأداء", "Workspace metrics")}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              to={stat.to}
              className="group flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
            >
              <div className="min-w-0">
                <span className="block text-xs font-medium text-muted-foreground">
                  {stat.label}
                </span>
                <span className="mt-2 block text-3xl font-bold leading-none tabular-nums text-foreground">
                  {stat.value}
                </span>
                <span className="mt-2 block truncate text-xs text-muted-foreground">
                  {stat.sub}
                </span>
              </div>
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="size-5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </section>

      {/* Productivity Tools Launcher */}
      <section aria-labelledby="tools-launcher-heading">
        <SectionHeading title={tx("أدوات مساحة العمل", "Workspace Tools")} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {productivityTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.id}
                to={tool.to as never}
                className="group flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/55"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-9 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <ArrowUpLeft
                    className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground group-hover:text-primary">
                    {tool.title}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{tool.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Active Work Split: Projects & Recent Files + Side Rail */}
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <section>
            <SectionHeading
              title={tx("المشروعات الأخيرة", "Recent projects")}
              actionLabel={tx("كل المشروعات", "All projects")}
              to="/files/projects"
            />
            {latestProjects.length ? (
              <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {latestProjects.map((project) => (
                  <Link
                    key={project.id}
                    to="/files/projects/$projectId"
                    params={{ projectId: project.id }}
                    className="group flex min-h-36 flex-col rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/55"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        {project.code || "PRJ"}
                      </span>
                      <span>{labelOf(PROJECT_STATUSES, project.status, lang)}</span>
                    </div>
                    <div className="mt-3 min-w-0">
                      <div className="truncate font-semibold text-foreground group-hover:text-primary">
                        {project.name}
                      </div>
                      <div className="mt-1 truncate text-xs text-muted-foreground">
                        {project.client_name || tx("مشروع العزب", "Alazab project")}
                      </div>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {project.docCount} {tx("ملف", "files")}
                      </span>
                      <Arrow className="size-3.5 transition-transform group-hover:text-primary" />
                    </div>
                  </Link>
                ))}
                {isStaff && (
                  <Link
                    to="/files/projects"
                    className="flex min-h-36 flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border bg-card/40 p-4 text-center text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
                  >
                    <Plus className="size-5" aria-hidden="true" />
                    <span className="text-sm font-medium">
                      {tx("فتح إدارة المشروعات", "Manage projects")}
                    </span>
                  </Link>
                )}
              </div>
            ) : (
              <EmptyState
                icon={<FolderKanban className="size-6" />}
                title={tx("لا توجد مشروعات بعد", "No projects yet")}
                body={tx(
                  "ستظهر المشروعات المضافة إلى حسابك هنا.",
                  "Projects shared with your account will appear here.",
                )}
              />
            )}
          </section>

          <section>
            <SectionHeading
              title={tx("أحدث الملفات المحدّثة", "Recently updated files")}
              actionLabel={tx("تصفح المعرض", "Browse gallery")}
              to="/files/gallery"
            />
            {docs.length ? (
              <DocumentsView docs={docs.slice(0, 4)} view="grid" />
            ) : (
              <EmptyState
                icon={<Files className="size-6" />}
                title={tx("لا توجد ملفات بعد", "No files yet")}
                body={
                  isStaff
                    ? tx(
                        "أنشئ مشروعًا ثم ارفع المخططات والمستندات داخله.",
                        "Create a project, then upload drawings and documents into it.",
                      )
                    : tx(
                        "ستظهر هنا الملفات التي يتيحها لك فريق العزب.",
                        "Files released to your account will appear here.",
                      )
                }
              />
            )}
          </section>
        </div>

        {/* Right/End Contextual Rail */}
        <aside className="space-y-8">
          <section>
            <SectionHeading title={tx("تصفح حسب النوع", "Browse by type")} />
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {CATEGORY_CARDS.map((category) => {
                const count = docs.filter((doc) => doc.doc_type === category.id).length;
                const Icon = category.icon;
                return (
                  <Link
                    key={category.id}
                    to="/files/gallery"
                    search={{ type: category.id }}
                    className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/60"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {lang === "ar" ? category.ar : category.en}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {count}
                    </span>
                    <Arrow className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </section>

          {myPending.length > 0 && (
            <section>
              <SectionHeading
                title={tx("بانتظار قرارك", "Awaiting your decision")}
                actionLabel={tx("كل الاعتمادات", "All approvals")}
                to="/files/approvals"
              />
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {myPending.slice(0, 5).map((approval) => {
                  const doc = approval.document as {
                    id: string;
                    title: string;
                    project: { name: string } | null;
                  } | null;
                  if (!doc) return null;
                  return (
                    <li key={approval.id}>
                      <Link
                        to="/files/documents/$documentId"
                        params={{ documentId: doc.id }}
                        className="block p-3.5 transition-colors hover:bg-secondary/50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">
                              {doc.title}
                            </div>
                            <div className="mt-1 truncate text-xs text-muted-foreground">
                              {doc.project?.name} · {formatDate(approval.created_at, lang)}
                            </div>
                          </div>
                          <StatusBadge status={approval.status} kind="approval" />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  actionLabel,
  to,
}: {
  title: string;
  actionLabel?: string;
  to?: "/files/projects" | "/files/gallery" | "/files/approvals";
}) {
  const { dir } = useLang();
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  return (
    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {actionLabel && to && (
        <Link
          to={to}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap"
        >
          <span>{actionLabel}</span>
          <Arrow className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
