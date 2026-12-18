import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  APPROVAL_STATUSES,
  DOC_STATUSES,
  PROJECT_STATUSES,
  formatDate,
  labelOf,
  shareState,
  type AppRole,
} from "@/lib/files/constants";
import type { DocRow, ProjectRow } from "@/lib/files/queries";

export type AuditEventRow = Database["public"]["Tables"]["audit_events"]["Row"] & {
  document: { id: string; title: string } | null;
  project: { id: string; name: string } | null;
};

export type DaftraInvoiceSummaryRow = Pick<
  Database["public"]["Tables"]["daftra_invoices"]["Row"],
  | "id"
  | "doc_number"
  | "kind"
  | "client_name"
  | "currency"
  | "final_total"
  | "paid_amount"
  | "payment_status"
  | "issue_date"
  | "synced_at"
>;

export type DaftraSyncLogRow = Database["public"]["Tables"]["daftra_sync_logs"]["Row"];

export type ConversationSummaryRow = Pick<
  Database["public"]["Tables"]["conversations"]["Row"],
  "id" | "status" | "unread_count" | "last_message_at" | "updated_at"
>;

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  created_at: string;
  roles: AppRole[];
}

export interface AdminShareRow {
  id: string;
  document_id: string;
  project_id: string;
  recipient: string | null;
  allow_download: boolean;
  expires_at: string;
  revoked_at: string | null;
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
  document: {
    id: string;
    title: string;
    doc_number: string | null;
    project: { id: string; name: string } | null;
  } | null;
}

export interface AdminApprovalRow {
  id: string;
  status: string;
  reviewer_id: string | null;
  created_at: string;
  document: {
    id: string;
    title: string;
    doc_number: string | null;
    project: { id: string; name: string } | null;
  } | null;
  reviewer: { id: string; full_name: string | null; email: string } | null;
}

export async function safePeopleFetch(): Promise<AdminUserRow[]> {
  try {
    const [profilesRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
    ]);
    if (profilesRes.error || rolesRes.error) return [];
    const roles = rolesRes.data ?? [];
    return (profilesRes.data ?? []).map((p) => ({
      id: p.id,
      email: p.email ?? "",
      full_name: p.full_name,
      company: p.company,
      created_at: p.created_at,
      roles: roles.filter((r) => r.user_id === p.id).map((r) => r.role as AppRole),
    }));
  } catch {
    return [];
  }
}

export const adminPeopleQuery = () =>
  queryOptions({
    queryKey: ["files", "admin", "people"],
    queryFn: safePeopleFetch,
  });

export const adminAuditQuery = () =>
  queryOptions({
    queryKey: ["files", "admin", "audit"],
    queryFn: async (): Promise<AuditEventRow[]> => {
      try {
        const res = await supabase
          .from("audit_events")
          .select("*, document:documents(id, title), project:projects(id, name)")
          .order("created_at", { ascending: false })
          .limit(100);
        if (res.error || !res.data) return [];
        return res.data as AuditEventRow[];
      } catch {
        return [];
      }
    },
  });

export const adminDaftraQuery = () =>
  queryOptions({
    queryKey: ["files", "admin", "daftra"],
    queryFn: async (): Promise<{
      invoices: DaftraInvoiceSummaryRow[];
      syncLogs: DaftraSyncLogRow[];
    }> => {
      try {
        const [invRes, logRes] = await Promise.all([
          supabase
            .from("daftra_invoices")
            .select(
              "id, doc_number, kind, client_name, currency, final_total, paid_amount, payment_status, issue_date, synced_at",
            )
            .order("synced_at", { ascending: false })
            .limit(30),
          supabase
            .from("daftra_sync_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(8),
        ]);
        return {
          invoices: !invRes.error && invRes.data ? invRes.data : [],
          syncLogs: !logRes.error && logRes.data ? logRes.data : [],
        };
      } catch {
        return { invoices: [], syncLogs: [] };
      }
    },
  });

export const adminConversationsQuery = () =>
  queryOptions({
    queryKey: ["files", "admin", "conversations"],
    queryFn: async (): Promise<ConversationSummaryRow[]> => {
      try {
        const res = await supabase
          .from("conversations")
          .select("id, status, unread_count, last_message_at, updated_at")
          .order("updated_at", { ascending: false })
          .limit(100);
        if (res.error || !res.data) return [];
        return res.data;
      } catch {
        return [];
      }
    },
  });

export interface AdminComputedMetrics {
  totalUsers: number;
  pendingUsersCount: number;
  adminUsersCount: number;
  staffUsersCount: number;
  clientUsersCount: number;
  totalProjects: number;
  activeProjectsCount: number;
  completedProjectsCount: number;
  totalDocs: number;
  approvedDocsCount: number;
  clientReleasedDocsCount: number;
  totalStorageBytes: number;
  pendingApprovalsCount: number;
  activeSharesCount: number;
  totalShareViews: number;
  daftraInvoiceCount: number;
  daftraTotalValue: number;
  daftraCurrency: string;
  unreadConversationsCount: number;
  openConversationsCount: number;
}

export function computeAdminMetrics(input: {
  people: readonly Pick<AdminUserRow, "roles">[];
  projects: readonly Pick<ProjectRow, "status">[];
  docs: readonly Pick<DocRow, "status" | "client_visible" | "latest">[];
  approvals: readonly Pick<AdminApprovalRow, "status">[];
  shares: readonly Pick<AdminShareRow, "expires_at" | "revoked_at" | "view_count">[];
  invoices: readonly Pick<DaftraInvoiceSummaryRow, "final_total" | "currency">[];
  conversations: readonly Pick<ConversationSummaryRow, "status" | "unread_count">[];
  now?: Date;
}): AdminComputedMetrics {
  const now = input.now ?? new Date();
  let pendingUsersCount = 0;
  let adminUsersCount = 0;
  let staffUsersCount = 0;
  let clientUsersCount = 0;

  for (const person of input.people) {
    if (person.roles.length === 0) {
      pendingUsersCount++;
    } else if (person.roles.includes("admin")) {
      adminUsersCount++;
    } else if (person.roles.includes("staff")) {
      staffUsersCount++;
    } else if (person.roles.includes("client")) {
      clientUsersCount++;
    }
  }

  let activeProjectsCount = 0;
  let completedProjectsCount = 0;
  for (const project of input.projects) {
    if (project.status === "active") activeProjectsCount++;
    if (project.status === "completed") completedProjectsCount++;
  }

  let approvedDocsCount = 0;
  let clientReleasedDocsCount = 0;
  let totalStorageBytes = 0;
  for (const doc of input.docs) {
    if (doc.status === "approved") approvedDocsCount++;
    if (doc.client_visible) clientReleasedDocsCount++;
    totalStorageBytes += doc.latest?.size_bytes ?? 0;
  }

  const pendingApprovalsCount = input.approvals.filter((a) => a.status === "pending").length;

  let activeSharesCount = 0;
  let totalShareViews = 0;
  for (const share of input.shares) {
    if (shareState(share, now) === "active") activeSharesCount++;
    totalShareViews += share.view_count ?? 0;
  }

  let daftraTotalValue = 0;
  for (const inv of input.invoices) {
    daftraTotalValue += inv.final_total ?? 0;
  }

  let unreadConversationsCount = 0;
  let openConversationsCount = 0;
  for (const conv of input.conversations) {
    if ((conv.unread_count ?? 0) > 0) unreadConversationsCount++;
    if (conv.status === "open") openConversationsCount++;
  }

  return {
    totalUsers: input.people.length,
    pendingUsersCount,
    adminUsersCount,
    staffUsersCount,
    clientUsersCount,
    totalProjects: input.projects.length,
    activeProjectsCount,
    completedProjectsCount,
    totalDocs: input.docs.length,
    approvedDocsCount,
    clientReleasedDocsCount,
    totalStorageBytes,
    pendingApprovalsCount,
    activeSharesCount,
    totalShareViews,
    daftraInvoiceCount: input.invoices.length,
    daftraTotalValue,
    daftraCurrency: input.invoices[0]?.currency || "EGP",
    unreadConversationsCount,
    openConversationsCount,
  };
}

export interface PipelineDatum {
  key: string;
  label: string;
  documents: number;
  approvals: number;
}

export function buildPipelineChartData(
  docs: readonly Pick<DocRow, "status">[],
  approvals: readonly Pick<AdminApprovalRow, "status">[],
  lang: "ar" | "en",
): PipelineDatum[] {
  const buckets: Array<{
    key: string;
    docStatus?: string;
    approvalStatus?: string;
    label: string;
  }> = [
    { key: "draft", docStatus: "draft", label: labelOf(DOC_STATUSES, "draft", lang) },
    {
      key: "review",
      docStatus: "in_review",
      approvalStatus: "pending",
      label: lang === "ar" ? "قيد المراجعة" : "In Review",
    },
    {
      key: "changes",
      approvalStatus: "changes_requested",
      label: labelOf(APPROVAL_STATUSES, "changes_requested", lang),
    },
    {
      key: "approved",
      docStatus: "approved",
      approvalStatus: "approved",
      label: labelOf(DOC_STATUSES, "approved", lang),
    },
    {
      key: "rejected",
      docStatus: "rejected",
      approvalStatus: "rejected",
      label: labelOf(DOC_STATUSES, "rejected", lang),
    },
  ];

  return buckets.map((b) => ({
    key: b.key,
    label: b.label,
    documents: b.docStatus ? docs.filter((d) => d.status === b.docStatus).length : 0,
    approvals: b.approvalStatus ? approvals.filter((a) => a.status === b.approvalStatus).length : 0,
  }));
}

function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function createAdminExecutiveCsv(
  projects: readonly Pick<
    ProjectRow,
    "code" | "name" | "client_name" | "status" | "docCount" | "updated_at"
  >[],
  people: readonly Pick<AdminUserRow, "full_name" | "email" | "company" | "roles" | "created_at">[],
  lang: "ar" | "en",
): string {
  const rows: unknown[][] = [];

  rows.push(
    lang === "ar"
      ? [
          "القسم",
          "الاسم / المشروع",
          "المعرّف / البريد",
          "الشركة / العميل",
          "الحالة / الصلاحية",
          "البيانات / الملفات",
          "التاريخ",
        ]
      : [
          "Section",
          "Name / Project",
          "Code / Email",
          "Client / Company",
          "Status / Role",
          "Count",
          "Date",
        ],
  );

  for (const project of projects) {
    rows.push([
      lang === "ar" ? "مشروع" : "Project",
      project.name,
      project.code ?? "—",
      project.client_name ?? "—",
      labelOf(PROJECT_STATUSES, project.status, lang),
      project.docCount,
      formatDate(project.updated_at, lang),
    ]);
  }

  for (const person of people) {
    const roleText = person.roles.length
      ? person.roles.join(" / ")
      : lang === "ar"
        ? "بانتظار التفعيل"
        : "Pending";
    rows.push([
      lang === "ar" ? "مستخدم" : "User",
      person.full_name ?? "—",
      person.email,
      person.company ?? "—",
      roleText,
      1,
      formatDate(person.created_at, lang),
    ]);
  }

  return `\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}`;
}

export function formatMoney(
  amount: number | null | undefined,
  currency: string,
  lang: "ar" | "en",
): string {
  const val = Number.isFinite(amount ?? NaN) ? Number(amount) : 0;
  try {
    return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
      style: "currency",
      currency: currency || "EGP",
      maximumFractionDigits: 0,
    }).format(val);
  } catch {
    return `${val.toLocaleString()} ${currency || "EGP"}`;
  }
}
