import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FolderKanban,
  ReceiptText,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShieldAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLang, useTx } from "@/lib/i18n";
import {
  AUDIT_LABELS,
  PROJECT_STATUSES,
  formatBytes,
  formatDate,
  formatDateTime,
  labelOf,
  shareState,
  type AppRole,
} from "@/lib/files/constants";
import {
  approvalsQuery,
  documentsQuery,
  meQuery,
  projectsQuery,
  sharesQuery,
} from "@/lib/files/queries";
import {
  adminAuditQuery,
  adminConversationsQuery,
  adminDaftraQuery,
  adminPeopleQuery,
  buildPipelineChartData,
  computeAdminMetrics,
  createAdminExecutiveCsv,
  formatMoney,
  type AdminShareRow,
  type AdminUserRow,
} from "@/lib/files/admin";
import { EmptyState } from "@/components/files/ui";
import { RuntimeConfigPanel } from "@/components/files/RuntimeConfigPanel";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type AdminTab = "overview" | "users" | "operations" | "governance" | "config";
type UserRoleFilter = "all" | "pending" | "admin" | "staff" | "client";
type ProjectStatusFilter = "all" | "active" | "on_hold" | "completed";
type AccessChoice = AppRole | "none";

interface PendingRoleChange {
  user: AdminUserRow;
  next: AccessChoice;
}

export default function AdminConsolePage() {
  const tx = useTx();
  const { lang, dir } = useLang();
  const qc = useQueryClient();

  const { data: me } = useSuspenseQuery(meQuery());
  const { data: projects } = useSuspenseQuery(projectsQuery());
  const { data: docs } = useSuspenseQuery(documentsQuery());
  const { data: approvals } = useSuspenseQuery(approvalsQuery());
  const { data: shares } = useSuspenseQuery(sharesQuery());

  const { data: people = [], isFetching: peopleLoading } = useQuery({
    ...adminPeopleQuery(),
    enabled: Boolean(me?.isStaff),
  });
  const { data: auditEvents = [], isFetching: auditLoading } = useQuery({
    ...adminAuditQuery(),
    enabled: Boolean(me?.isStaff),
  });
  const { data: daftra = { invoices: [], syncLogs: [] }, isFetching: daftraLoading } = useQuery({
    ...adminDaftraQuery(),
    enabled: Boolean(me?.isStaff),
  });
  const { data: conversations = [] } = useQuery({
    ...adminConversationsQuery(),
    enabled: Boolean(me?.isStaff),
  });

  const [tab, setTab] = useState<AdminTab>("overview");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<UserRoleFilter>("all");
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState<ProjectStatusFilter>("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("all");
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [updatingProjectId, setUpdatingProjectId] = useState<string | null>(null);
  const [pendingRoleConfirm, setPendingRoleConfirm] = useState<PendingRoleChange | null>(null);
  const [pendingRevokeShare, setPendingRevokeShare] = useState<AdminShareRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const isStaff = me?.isStaff ?? false;
  const isAdmin = me?.isAdmin ?? false;
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;

  const metrics = useMemo(
    () =>
      computeAdminMetrics({
        people,
        projects,
        docs,
        approvals,
        shares: shares as AdminShareRow[],
        invoices: daftra.invoices,
        conversations,
      }),
    [approvals, conversations, daftra.invoices, docs, people, projects, shares],
  );

  const pipelineChartData = useMemo(
    () => buildPipelineChartData(docs, approvals, lang),
    [approvals, docs, lang],
  );

  const pendingUsers = useMemo(
    () => people.filter((person) => person.roles.length === 0),
    [people],
  );

  const pendingApprovals = useMemo(
    () => approvals.filter((approval) => approval.status === "pending"),
    [approvals],
  );

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of people) {
      map.set(p.id, p.full_name || p.email);
    }
    return map;
  }, [people]);

  const filteredPeople = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return people.filter((p) => {
      if (userRoleFilter === "pending" && p.roles.length > 0) return false;
      if (userRoleFilter === "admin" && !p.roles.includes("admin")) return false;
      if (userRoleFilter === "staff" && (!p.roles.includes("staff") || p.roles.includes("admin"))) {
        return false;
      }
      if (
        userRoleFilter === "client" &&
        (!p.roles.includes("client") || p.roles.includes("staff") || p.roles.includes("admin"))
      ) {
        return false;
      }
      if (!q) return true;
      return `${p.full_name ?? ""} ${p.email} ${p.company ?? ""}`.toLowerCase().includes(q);
    });
  }, [people, userRoleFilter, userSearch]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects.filter((project) => {
      if (projectStatusFilter !== "all" && project.status !== projectStatusFilter) return false;
      if (!q) return true;
      return `${project.name} ${project.code ?? ""} ${project.client_name ?? ""} ${project.location ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [projectSearch, projectStatusFilter, projects]);

  const auditActions = useMemo(() => {
    const set = new Set<string>();
    for (const ev of auditEvents) set.add(ev.action);
    return Array.from(set);
  }, [auditEvents]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditEvents.filter((ev) => {
      if (auditActionFilter !== "all" && ev.action !== auditActionFilter) return false;
      if (!q) return true;
      const actor = ev.actor_id ? (userNameMap.get(ev.actor_id) ?? ev.actor_id) : "";
      return `${ev.action} ${actor} ${ev.document?.title ?? ""} ${ev.project?.name ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [auditActionFilter, auditEvents, auditSearch, userNameMap]);

  if (!isStaff) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-6" />}
        title={tx("هذه الواجهة الإدارية مخصصة لفريق الإدارة", "Management & Admin access only")}
        body={tx(
          "يمكنك العودة إلى لوحة مساحة العمل لاستعراض مشروعاتك وملفاتك المعتمدة.",
          "Return to your workspace dashboard to view your projects and released files.",
        )}
        action={
          <Button asChild variant="outline">
            <Link to="/files">{tx("العودة للوحة القيادة", "Back to Dashboard")}</Link>
          </Button>
        }
      />
    );
  }

  const todayFormatted = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  async function refreshAll() {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ["files"] });
      toast.success(tx("تم تحديث بيانات الإدارة", "Admin data refreshed"));
    } finally {
      setRefreshing(false);
    }
  }

  function exportExecutiveCsv() {
    const csv = createAdminExecutiveCsv(projects, people, lang);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alazab-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function applyUserRole(user: AdminUserRow, next: AccessChoice) {
    if (!isAdmin) {
      toast.error(tx("تعديل الصلاحيات متاح لمدير النظام فقط", "Only admins can modify roles"));
      return;
    }
    setUpdatingUserId(user.id);
    try {
      const toRemove = user.roles.filter((r) => r !== next);
      if (toRemove.length) {
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", user.id)
          .in("role", toRemove);
        if (error) {
          toast.error(error.message);
          return;
        }
      }
      if (next !== "none" && !user.roles.includes(next)) {
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: user.id, role: next });
        if (error) {
          toast.error(error.message);
          return;
        }
      }
      toast.success(tx("تم تحديث صلاحية الحساب بنجاح", "Account access updated"));
      await qc.invalidateQueries({ queryKey: ["files"] });
    } finally {
      setUpdatingUserId(null);
    }
  }

  function requestRoleChange(user: AdminUserRow, next: AccessChoice) {
    const involvesAdmin = user.roles.includes("admin") || next === "admin";
    if (involvesAdmin) {
      setPendingRoleConfirm({ user, next });
      return;
    }
    void applyUserRole(user, next);
  }

  async function updateProjectStatus(projectId: string, nextStatus: string) {
    setUpdatingProjectId(projectId);
    try {
      const { error } = await supabase
        .from("projects")
        .update({ status: nextStatus })
        .eq("id", projectId);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(tx("تم تحديث حالة المشروع", "Project status updated"));
      await qc.invalidateQueries({ queryKey: ["files", "projects"] });
    } finally {
      setUpdatingProjectId(null);
    }
  }

  async function confirmRevokeShare() {
    if (!pendingRevokeShare) return;
    const target = pendingRevokeShare;
    setPendingRevokeShare(null);
    const { error } = await supabase
      .from("share_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", target.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(tx("تم إلغاء رابط المشاركة فورًا", "Share link revoked"));
    await qc.invalidateQueries({ queryKey: ["files", "shares"] });
  }

  const accessOptions: Array<{ id: AccessChoice; label: string }> = [
    { id: "none", label: tx("بدون صلاحية", "No access") },
    { id: "client", label: tx("عميل", "Client") },
    { id: "staff", label: tx("موظف", "Staff") },
    { id: "admin", label: tx("مدير النظام", "Administrator") },
  ];

  const roleOf = (roles: AppRole[]): AccessChoice =>
    roles.includes("admin")
      ? "admin"
      : roles.includes("staff")
        ? "staff"
        : roles.includes("client")
          ? "client"
          : "none";

  const roleLabelText = (access: AccessChoice) => {
    const found = accessOptions.find((o) => o.id === access);
    return found ? found.label : access;
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Executive Command Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{tx("الإدارة التنفيذية", "Executive Administration")}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isAdmin
                ? tx("مدير النظام", "Administrator")
                : tx("فريق الإدارة", "Staff Operations")}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{todayFormatted}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl text-foreground">
            {tx("لوحة الإدارة والتحكم التنفيذية", "Executive Admin Console")}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {tx(
              "إشراف مركزي على الحسابات والصلاحيات، سير المشروعات والاعتمادات، الفواتير المالية، وروابط المشاركة وسجل التدقيق.",
              "Centralized governance over user permissions, project pipelines, approvals, financial ledger, external shares, and immutable audit logs.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => void refreshAll()}
            disabled={refreshing}
            className="h-10 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`size-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{tx("تحديث البيانات", "Refresh Data")}</span>
          </Button>
          <Button
            type="button"
            onClick={exportExecutiveCsv}
            className="h-10 font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>{tx("تصدير تقرير CSV", "Export CSV")}</span>
          </Button>
        </div>
      </header>

      {/* 4-Column Tabular KPI Strip (Single-Elevation, Zero Pill Enclosures) */}
      <section
        aria-label={tx("مؤشرات الإدارة الرئيسية", "Key executive metrics")}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <button
          type="button"
          onClick={() => setTab("users")}
          className="group text-start flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
        >
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">
              {tx("المستخدمون والصلاحيات", "Accounts & Access")}
            </span>
            <span className="mt-2 block text-3xl font-bold leading-none tabular-nums text-foreground">
              {metrics.totalUsers}
            </span>
            <span className="mt-2 block truncate text-xs text-muted-foreground tabular-nums">
              {metrics.pendingUsersCount > 0
                ? tx(
                    `${metrics.pendingUsersCount} بانتظار التفعيل`,
                    `${metrics.pendingUsersCount} awaiting access`,
                  )
                : tx(
                    `${metrics.adminUsersCount} مدير · ${metrics.staffUsersCount} موظف`,
                    `${metrics.adminUsersCount} admin · ${metrics.staffUsersCount} staff`,
                  )}
            </span>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <Users className="size-5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("operations")}
          className="group text-start flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
        >
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">
              {tx("المشروعات والتخزين", "Projects & Storage")}
            </span>
            <span className="mt-2 block text-3xl font-bold leading-none tabular-nums text-foreground">
              {metrics.activeProjectsCount}
              <span className="text-base font-medium text-muted-foreground">
                {" "}
                / {metrics.totalProjects}
              </span>
            </span>
            <span className="mt-2 block truncate text-xs text-muted-foreground tabular-nums">
              {metrics.totalDocs} {tx("مستند", "docs")} · {formatBytes(metrics.totalStorageBytes)}
            </span>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <FolderKanban className="size-5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("governance")}
          className="group text-start flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
        >
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">
              {tx("الاعتمادات والمشاركات", "Approvals & Shares")}
            </span>
            <span className="mt-2 block text-3xl font-bold leading-none tabular-nums text-foreground">
              {metrics.pendingApprovalsCount}
            </span>
            <span className="mt-2 block truncate text-xs text-muted-foreground tabular-nums">
              {tx(
                `اعتماد معلّق · ${metrics.activeSharesCount} رابط نشط`,
                `pending · ${metrics.activeSharesCount} active shares`,
              )}
            </span>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <FileCheck2 className="size-5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("operations")}
          className="group text-start flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
        >
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">
              {tx("الفواتير ورسائل واتساب", "Finance & Comms")}
            </span>
            <span className="mt-2 block text-2xl font-bold leading-tight tabular-nums text-foreground truncate">
              {formatMoney(metrics.daftraTotalValue, metrics.daftraCurrency, lang)}
            </span>
            <span className="mt-2 block truncate text-xs text-muted-foreground tabular-nums">
              {metrics.daftraInvoiceCount} {tx("مستند مالي", "invoices")} ·{" "}
              {metrics.unreadConversationsCount} {tx("محادثة غير مقروءة", "unread chats")}
            </span>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <ReceiptText className="size-5" aria-hidden="true" />
          </span>
        </button>
      </section>

      {/* Segmented Workspace Navigation Bar */}
      <nav
        aria-label={tx("أقسام لوحة الإدارة", "Admin sections")}
        className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/40 p-1.5"
      >
        {(
          [
            { id: "overview", label: tx("نظرة عامة", "Overview") },
            {
              id: "users",
              label:
                metrics.pendingUsersCount > 0
                  ? tx(
                      `المستخدمون والصلاحيات (${metrics.pendingUsersCount})`,
                      `Users & Roles (${metrics.pendingUsersCount})`,
                    )
                  : tx("المستخدمون والصلاحيات", "Users & Roles"),
            },
            { id: "operations", label: tx("المشروعات والمالية", "Projects & Finance") },
            { id: "governance", label: tx("سجل التدقيق والمشاركات", "Audit & Shares") },
            ...(isAdmin
              ? [
                  {
                    id: "config" as const,
                    label: tx("المتغيرات السحابية (Supabase)", "Cloud Env (Supabase)"),
                  },
                ]
              : []),
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-9 px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "bg-card text-foreground shadow-xs border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: EXECUTIVE OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-12 items-stretch">
            {/* Document & Approval Pipeline Chart */}
            <section className="xl:col-span-7 rounded-xl border border-border bg-card p-5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    {tx("توزيع سير عمل المستندات والاعتمادات", "Documents & Approvals Pipeline")}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    {tx(
                      `إجمالي ${metrics.totalDocs} مستند (${metrics.clientReleasedDocsCount} متاح للعملاء) · ${approvals.length} سجل مراجعة`,
                      `${metrics.totalDocs} total documents (${metrics.clientReleasedDocsCount} client-released) · ${approvals.length} approval records`,
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-xs bg-[var(--chart-1)]" aria-hidden="true" />
                    {tx("المستندات", "Documents")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-xs bg-[var(--chart-2)]" aria-hidden="true" />
                    {tx("الاعتمادات", "Approvals")}
                  </span>
                </div>
              </div>

              <div className="h-[260px] w-full pt-4" dir="ltr">
                {docs.length === 0 && approvals.length === 0 ? (
                  <div className="h-full grid place-items-center text-center text-xs text-muted-foreground">
                    {tx(
                      "لا توجد مستندات أو طلبات اعتماد مسجلة بعد لعرض الرسم البياني.",
                      "No documents or approval requests yet to plot.",
                    )}
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={pipelineChartData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                        axisLine={{ stroke: "var(--border)" }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--card)",
                          borderColor: "var(--border)",
                          borderRadius: "8px",
                          fontSize: "12px",
                          color: "var(--foreground)",
                        }}
                      />
                      <Bar
                        dataKey="documents"
                        name={tx("المستندات", "Documents")}
                        fill="var(--chart-1)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="approvals"
                        name={tx("الاعتمادات", "Approvals")}
                        fill="var(--chart-2)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            {/* Priority Administrative Action Queue */}
            <section className="xl:col-span-5 rounded-xl border border-border bg-card p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    {tx("قائمة الإجراءات العاجلة", "Administrative Action Queue")}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {tx(
                      "طلبات تفعيل الحسابات، الاعتمادات المعلقة، وتنبيهات النظام",
                      "Pending user activations, document approvals, and sync status",
                    )}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                  {metrics.pendingUsersCount + metrics.pendingApprovalsCount}
                </span>
              </div>

              <div className="mt-3 flex-1 divide-y divide-border/70">
                {pendingUsers.slice(0, 3).map((person) => (
                  <div
                    key={person.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {person.full_name || person.email}
                      </div>
                      <div className="text-muted-foreground truncate">
                        {tx("حساب جديد بانتظار الصلاحية", "New account awaiting role")} ·{" "}
                        <span dir="ltr">{person.email}</span>
                      </div>
                    </div>
                    {isAdmin ? (
                      <select
                        aria-label={tx("تحديد صلاحية المستخدم", "Assign user role")}
                        value="none"
                        disabled={updatingUserId === person.id}
                        onChange={(e) => requestRoleChange(person, e.target.value as AccessChoice)}
                        className="h-8 rounded-md border border-primary/50 bg-background px-2 text-xs shrink-0"
                      >
                        {accessOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-medium shrink-0">
                        {tx("يتطلب مدير", "Admin only")}
                      </span>
                    )}
                  </div>
                ))}

                {pendingApprovals.slice(0, 4).map((approval) => {
                  const doc = approval.document as {
                    id: string;
                    title: string;
                    project: { name: string } | null;
                  } | null;
                  if (!doc) return null;
                  return (
                    <Link
                      key={approval.id}
                      to="/files/documents/$documentId"
                      params={{ documentId: doc.id }}
                      className="py-3 flex items-center justify-between gap-3 text-xs hover:bg-secondary/40 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground truncate">{doc.title}</div>
                        <div className="text-muted-foreground truncate">
                          {tx("طلب اعتماد معلق", "Pending approval")} ·{" "}
                          {doc.project?.name || "ALAZAB"} ·{" "}
                          <span className="tabular-nums">
                            {formatDate(approval.created_at, lang)}
                          </span>
                        </div>
                      </div>
                      <Arrow className="size-3.5 text-muted-foreground shrink-0" />
                    </Link>
                  );
                })}

                {pendingUsers.length === 0 && pendingApprovals.length === 0 && (
                  <div className="py-10 text-center space-y-2">
                    <CheckCircle2 className="size-7 mx-auto text-[#16A34A]" aria-hidden="true" />
                    <p className="text-sm font-semibold text-foreground">
                      {tx("لا توجد إجراءات إدارية معلقة", "All queues are clear")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tx(
                        "جميع الحسابات مفعّلة ولا توجد طلبات اعتماد بانتظار المراجعة.",
                        "All registered accounts are assigned and no approvals are pending.",
                      )}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-3 mt-auto border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setTab("users")}
                  className="font-medium text-primary hover:underline whitespace-nowrap"
                >
                  {tx("إدارة جميع المستخدمين", "Manage all users")}
                </button>
                <Link
                  to="/files/approvals"
                  className="font-medium text-primary hover:underline whitespace-nowrap"
                >
                  {tx("فتح صفحة الاعتمادات", "Open approvals page")}
                </Link>
              </div>
            </section>
          </div>

          {/* Recent System Audit Trail */}
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {tx("أحدث حركات سجل التدقيق", "Recent System Audit Log")}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {tx(
                    "سجل غير قابل للتعديل لعمليات المستندات، الاعتمادات، وروابط المشاركة.",
                    "Immutable audit history across documents, versions, approvals, and share links.",
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab("governance")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline whitespace-nowrap"
              >
                <span>{tx("عرض السجل الكامل", "Full audit log")}</span>
                <Arrow className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {auditLoading ? (
              <div className="p-6 space-y-2.5">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-9 rounded-md bg-secondary/50 animate-pulse" />
                ))}
              </div>
            ) : auditEvents.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx("لا توجد أحداث تدقيق مسجلة حتى الآن.", "No audit events recorded yet.")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border bg-secondary/30 text-muted-foreground">
                    <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium whitespace-nowrap">
                      <th>{tx("الحدث", "Action")}</th>
                      <th>{tx("المستند / المشروع", "Document / Project")}</th>
                      <th>{tx("المنفّذ", "Actor")}</th>
                      <th className="text-end">{tx("التوقيت", "Timestamp")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {auditEvents.slice(0, 8).map((ev) => {
                      const labelObj = AUDIT_LABELS[ev.action];
                      const actionLabel = labelObj
                        ? lang === "ar"
                          ? labelObj.ar
                          : labelObj.en
                        : ev.action;
                      const actorName = ev.actor_id
                        ? (userNameMap.get(ev.actor_id) ?? ev.actor_id.slice(0, 8))
                        : tx("النظام", "System");
                      return (
                        <tr key={ev.id} className="hover:bg-secondary/30 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-foreground whitespace-nowrap">
                            {actionLabel}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground max-w-md truncate">
                            {ev.document ? (
                              <Link
                                to="/files/documents/$documentId"
                                params={{ documentId: ev.document.id }}
                                className="text-foreground hover:text-primary hover:underline"
                              >
                                {ev.document.title}
                              </Link>
                            ) : (
                              ev.project?.name || "—"
                            )}
                            {ev.document && ev.project ? ` · ${ev.project.name}` : ""}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                            {actorName}
                          </td>
                          <td
                            className="px-4 py-2.5 text-end font-mono tabular-nums text-muted-foreground whitespace-nowrap"
                            dir="ltr"
                          >
                            {formatDateTime(ev.created_at, lang)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: USERS & RBAC GOVERNANCE */}
      {tab === "users" && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-secondary/50">
              {(
                [
                  {
                    id: "all",
                    label: tx(`الكل (${metrics.totalUsers})`, `All (${metrics.totalUsers})`),
                  },
                  {
                    id: "pending",
                    label: tx(
                      `بانتظار التفعيل (${metrics.pendingUsersCount})`,
                      `Pending (${metrics.pendingUsersCount})`,
                    ),
                  },
                  {
                    id: "admin",
                    label: tx(
                      `مديرو النظام (${metrics.adminUsersCount})`,
                      `Admins (${metrics.adminUsersCount})`,
                    ),
                  },
                  {
                    id: "staff",
                    label: tx(
                      `الموظفون (${metrics.staffUsersCount})`,
                      `Staff (${metrics.staffUsersCount})`,
                    ),
                  },
                  {
                    id: "client",
                    label: tx(
                      `العملاء (${metrics.clientUsersCount})`,
                      `Clients (${metrics.clientUsersCount})`,
                    ),
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserRoleFilter(f.id)}
                  className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    userRoleFilter === f.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={tx(
                  "ابحث بالاسم أو البريد أو الشركة...",
                  "Search name, email, company...",
                )}
                className="w-full h-9 rounded-lg border border-input bg-background ps-9 pe-3 text-xs outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {!isAdmin && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-foreground">
              {tx(
                "عرض للقراءة فقط: تعديل صلاحيات الحسابات وترقية المديرين متاح لحسابات مدير النظام (Admin) فقط.",
                "Read-only view: assigning or changing account roles is restricted to Administrator accounts.",
              )}
            </div>
          )}

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {peopleLoading ? (
              <div className="p-6 space-y-2.5">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-10 rounded-md bg-secondary/50 animate-pulse" />
                ))}
              </div>
            ) : filteredPeople.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx(
                  "لا توجد حسابات مطابقة للتصفية الحالية.",
                  "No accounts match the current filter.",
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/30 text-xs text-muted-foreground">
                    <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium whitespace-nowrap">
                      <th>{tx("الاسم", "Name")}</th>
                      <th>{tx("البريد الإلكتروني", "Email")}</th>
                      <th>{tx("الشركة", "Company")}</th>
                      <th>{tx("تاريخ التسجيل", "Joined")}</th>
                      <th>{tx("الصلاحية", "Role")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredPeople.map((person) => {
                      const current = roleOf(person.roles);
                      const isSelf = person.id === me?.id;
                      return (
                        <tr key={person.id} className="hover:bg-secondary/30 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-foreground">
                            {person.full_name || "—"}
                            {isSelf && (
                              <span className="ms-2 text-[11px] font-normal text-muted-foreground">
                                · {tx("حسابك", "You")}
                              </span>
                            )}
                          </td>
                          <td
                            className="px-4 py-2.5 text-xs font-mono text-muted-foreground"
                            dir="ltr"
                          >
                            {person.email}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            {person.company || "—"}
                          </td>
                          <td className="px-4 py-2.5 text-xs font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                            {formatDate(person.created_at, lang)}
                          </td>
                          <td className="px-4 py-2.5">
                            {isAdmin ? (
                              <select
                                aria-label={tx("تغيير صلاحية الحساب", "Change role")}
                                value={current}
                                disabled={isSelf || updatingUserId === person.id}
                                onChange={(e) =>
                                  requestRoleChange(person, e.target.value as AccessChoice)
                                }
                                className={`h-8 rounded-md border bg-background px-2.5 text-xs ${
                                  current === "none" ? "border-amber-500/70" : "border-input"
                                }`}
                              >
                                {accessOptions.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs font-medium text-foreground">
                                {roleLabelText(current)}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: PROJECTS GOVERNANCE & FINANCIAL LEDGER */}
      {tab === "operations" && (
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-secondary/50">
                {(
                  [
                    { id: "all", label: tx("كل المشروعات", "All Projects") },
                    { id: "active", label: tx("جاري", "Active") },
                    { id: "on_hold", label: tx("متوقف مؤقتًا", "On Hold") },
                    { id: "completed", label: tx("مكتمل", "Completed") },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setProjectStatusFilter(f.id)}
                    className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      projectStatusFilter === f.id
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-72">
                <Search
                  className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  placeholder={tx(
                    "ابحث باسم المشروع أو الكود أو العميل...",
                    "Search project, code, client...",
                  )}
                  className="w-full h-9 rounded-lg border border-input bg-background ps-9 pe-3 text-xs outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx("لا توجد مشروعات مطابقة.", "No matching projects found.")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/30 text-xs text-muted-foreground">
                    <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium whitespace-nowrap">
                      <th>{tx("الكود", "Code")}</th>
                      <th>{tx("المشروع", "Project")}</th>
                      <th>{tx("العميل", "Client")}</th>
                      <th>{tx("الملفات", "Files")}</th>
                      <th>{tx("الحالة", "Status")}</th>
                      <th className="text-end">{tx("فتح", "Open")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredProjects.map((project) => (
                      <tr key={project.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-primary whitespace-nowrap">
                          {project.code || "—"}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-foreground max-w-xs truncate">
                          {project.name}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">
                          {project.client_name || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono tabular-nums text-foreground">
                          {project.docCount}
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            aria-label={tx("تحديث حالة المشروع", "Update project status")}
                            value={project.status}
                            disabled={updatingProjectId === project.id}
                            onChange={(e) => void updateProjectStatus(project.id, e.target.value)}
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          >
                            {PROJECT_STATUSES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {lang === "ar" ? s.ar : s.en}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-end whitespace-nowrap">
                          <Link
                            to="/files/projects/$projectId"
                            params={{ projectId: project.id }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <span>{tx("إدارة", "Manage")}</span>
                            <ExternalLink className="size-3" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Daftra Financial Snapshot & Sync Runs */}
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {tx("السجل المالي وفواتير دفترة", "Daftra Invoices & Financial Sync")}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                  {daftra.syncLogs[0]
                    ? tx(
                        `آخر مزامنة: ${formatDateTime(daftra.syncLogs[0].created_at, lang)} · معالجة ${daftra.syncLogs[0].processed}`,
                        `Last sync: ${formatDateTime(daftra.syncLogs[0].created_at, lang)} · ${daftra.syncLogs[0].processed} processed`,
                      )
                    : tx("لم تُسجل عمليات مزامنة بعد.", "No sync runs logged yet.")}
                </p>
              </div>
              <Link
                to="/azdocs"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline whitespace-nowrap"
              >
                <span>{tx("فتح مركز دفترة", "Open Daftra Console")}</span>
                <Arrow className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {daftraLoading ? (
              <div className="p-6 space-y-2.5">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-9 rounded-md bg-secondary/50 animate-pulse" />
                ))}
              </div>
            ) : daftra.invoices.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx(
                  "لا توجد فواتير أو عروض أسعار متزامنة من دفترة حتى الآن.",
                  "No Daftra invoices or estimates synced yet.",
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border bg-secondary/30 text-muted-foreground">
                    <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium whitespace-nowrap">
                      <th>{tx("الرقم", "Doc #")}</th>
                      <th>{tx("النوع", "Type")}</th>
                      <th>{tx("العميل", "Client")}</th>
                      <th>{tx("تاريخ الإصدار", "Issue Date")}</th>
                      <th>{tx("حالة الدفع", "Payment")}</th>
                      <th className="text-end">{tx("الإجمالي", "Total")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {daftra.invoices.slice(0, 12).map((inv) => (
                      <tr key={inv.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="px-4 py-2.5 font-mono font-semibold text-foreground whitespace-nowrap">
                          {inv.doc_number}
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                          {inv.kind === "estimate"
                            ? tx("عرض سعر", "Estimate")
                            : tx("فاتورة", "Invoice")}
                        </td>
                        <td className="px-4 py-2.5 text-foreground max-w-xs truncate">
                          {inv.client_name || "—"}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                          {inv.issue_date ? formatDate(inv.issue_date, lang) : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                          {inv.payment_status || "—"}
                        </td>
                        <td
                          className="px-4 py-2.5 text-end font-mono font-semibold tabular-nums text-foreground whitespace-nowrap"
                          dir="ltr"
                        >
                          {formatMoney(inv.final_total, inv.currency, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: EXTERNAL SHARES & FULL AUDIT TRAIL */}
      {tab === "governance" && (
        <div className="space-y-6">
          {/* Active External Share Links */}
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Share2 className="size-4 text-primary" aria-hidden="true" />
                  <span>{tx("حوكمة روابط المشاركة الخارجية", "External Share Governance")}</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                  {tx(
                    `${metrics.activeSharesCount} رابط نشط · إجمالي ${metrics.totalShareViews} مشاهدة مسجلة`,
                    `${metrics.activeSharesCount} active links · ${metrics.totalShareViews} total recorded views`,
                  )}
                </p>
              </div>
              <Link
                to="/files/shares"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline whitespace-nowrap"
              >
                <span>{tx("إدارة المشاركات", "All Share Links")}</span>
                <Arrow className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {shares.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx(
                  "لم يتم إنشاء روابط مشاركة خارجية بعد.",
                  "No external share links created yet.",
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border bg-secondary/30 text-muted-foreground">
                    <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium whitespace-nowrap">
                      <th>{tx("المستند", "Document")}</th>
                      <th>{tx("المستلم", "Recipient")}</th>
                      <th>{tx("المشاهدات", "Views")}</th>
                      <th>{tx("الحالة والصلاحية", "Status & Expiry")}</th>
                      <th className="text-end">{tx("إجراء", "Action")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {(shares as AdminShareRow[]).slice(0, 15).map((share) => {
                      const state = shareState(share);
                      const stateText =
                        state === "active"
                          ? tx("نشط", "Active")
                          : state === "revoked"
                            ? tx("ملغى", "Revoked")
                            : tx("منتهي", "Expired");
                      return (
                        <tr key={share.id} className="hover:bg-secondary/30 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-foreground max-w-xs truncate">
                            {share.document?.title || share.document_id}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground">
                            {share.recipient || tx("غير محدد", "Unspecified")}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-foreground">
                            {share.view_count}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                            <span
                              className={
                                state === "active"
                                  ? "font-semibold text-[#16A34A]"
                                  : state === "revoked"
                                    ? "font-semibold text-destructive"
                                    : "text-muted-foreground"
                              }
                            >
                              {stateText}
                            </span>{" "}
                            ·{" "}
                            <span className="tabular-nums">
                              {formatDate(share.expires_at, lang)}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-end whitespace-nowrap">
                            {state === "active" ? (
                              <button
                                type="button"
                                onClick={() => setPendingRevokeShare(share)}
                                className="text-xs font-semibold text-destructive hover:underline"
                              >
                                {tx("إلغاء الرابط", "Revoke")}
                              </button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Full Searchable Audit Trail */}
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-primary shrink-0" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  {tx("سجل التدقيق الكامل", "Complete Audit Trail")}
                </h2>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  ({filteredAudit.length})
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  aria-label={tx("تصفية نوع الحدث", "Filter audit action")}
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="all">{tx("جميع الإجراءات", "All Actions")}</option>
                  {auditActions.map((act) => {
                    const lbl = AUDIT_LABELS[act];
                    return (
                      <option key={act} value={act}>
                        {lbl ? (lang === "ar" ? lbl.ar : lbl.en) : act}
                      </option>
                    );
                  })}
                </select>
                <div className="relative w-full sm:w-64">
                  <Search
                    className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder={tx(
                      "ابحث في الأحداث والمستندات...",
                      "Search events or documents...",
                    )}
                    className="w-full h-9 rounded-lg border border-input bg-background ps-9 pe-3 text-xs outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>
            </div>

            {filteredAudit.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {tx("لا توجد أحداث تدقيق مطابقة للبحث.", "No matching audit entries.")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border bg-secondary/30 text-muted-foreground">
                    <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium whitespace-nowrap">
                      <th>#</th>
                      <th>{tx("الإجراء", "Action")}</th>
                      <th>{tx("المستند", "Document")}</th>
                      <th>{tx("المشروع", "Project")}</th>
                      <th>{tx("المستخدم", "Actor")}</th>
                      <th className="text-end">{tx("التاريخ والوقت", "Timestamp")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredAudit.map((ev) => {
                      const labelObj = AUDIT_LABELS[ev.action];
                      const actionLabel = labelObj
                        ? lang === "ar"
                          ? labelObj.ar
                          : labelObj.en
                        : ev.action;
                      const actorName = ev.actor_id
                        ? (userNameMap.get(ev.actor_id) ?? ev.actor_id.slice(0, 8))
                        : tx("النظام", "System");
                      return (
                        <tr key={ev.id} className="hover:bg-secondary/30 transition-colors">
                          <td className="px-4 py-2.5 font-mono tabular-nums text-muted-foreground">
                            {ev.id}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-foreground whitespace-nowrap">
                            {actionLabel}
                          </td>
                          <td className="px-4 py-2.5 max-w-xs truncate">
                            {ev.document ? (
                              <Link
                                to="/files/documents/$documentId"
                                params={{ documentId: ev.document.id }}
                                className="text-primary hover:underline"
                              >
                                {ev.document.title}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground">
                            {ev.project?.name || "—"}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                            {actorName}
                          </td>
                          <td
                            className="px-4 py-2.5 text-end font-mono tabular-nums text-muted-foreground whitespace-nowrap"
                            dir="ltr"
                          >
                            {formatDateTime(ev.created_at, lang)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: SUPABASE RUNTIME VARIABLES (ADMIN ONLY) */}
      {tab === "config" && <RuntimeConfigPanel isAdmin={isAdmin} />}

      {/* Confirm sensitive RBAC change involving Administrator role */}
      <ConfirmDialog
        open={Boolean(pendingRoleConfirm)}
        onOpenChange={(open) => !open && setPendingRoleConfirm(null)}
        title={tx("تأكيد تعديل صلاحية الإدارة", "Confirm Administrator Role Change")}
        description={
          pendingRoleConfirm
            ? tx(
                `هل تريد تغيير صلاحية الحساب (${pendingRoleConfirm.user.email}) إلى "${roleLabelText(pendingRoleConfirm.next)}"؟`,
                `Change account (${pendingRoleConfirm.user.email}) access to "${roleLabelText(pendingRoleConfirm.next)}"?`,
              )
            : ""
        }
        confirmLabel={tx("تأكيد التحديث", "Confirm Update")}
        cancelLabel={tx("إلغاء", "Cancel")}
        onConfirm={() => {
          if (!pendingRoleConfirm) return;
          const target = pendingRoleConfirm;
          setPendingRoleConfirm(null);
          void applyUserRole(target.user, target.next);
        }}
      />

      {/* Confirm external share revocation */}
      <ConfirmDialog
        open={Boolean(pendingRevokeShare)}
        onOpenChange={(open) => !open && setPendingRevokeShare(null)}
        title={tx("إلغاء رابط المشاركة الخارجية", "Revoke External Share Link")}
        description={tx(
          "سيتم إيقاف هذا الرابط فورًا ولن يتمكن المستلم من فتح المستند عبره مرة أخرى.",
          "This link will stop working immediately and external recipients will lose access.",
        )}
        confirmLabel={tx("إلغاء الرابط", "Revoke Link")}
        cancelLabel={tx("تراجع", "Cancel")}
        onConfirm={() => void confirmRevokeShare()}
      />
    </div>
  );
}
