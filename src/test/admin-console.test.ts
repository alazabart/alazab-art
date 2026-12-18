import { describe, expect, it } from "vitest";
import {
  buildPipelineChartData,
  computeAdminMetrics,
  createAdminExecutiveCsv,
  formatMoney,
} from "@/lib/files/admin";

describe("Executive Admin Console helpers", () => {
  it("computes accurate user, project, document, share, financial, and conversation KPIs", () => {
    const now = new Date("2026-12-18T10:00:00Z");
    const metrics = computeAdminMetrics({
      now,
      people: [{ roles: ["admin"] }, { roles: ["staff"] }, { roles: ["client"] }, { roles: [] }],
      projects: [{ status: "active" }, { status: "completed" }, { status: "on_hold" }],
      docs: [
        { status: "approved", client_visible: true, latest: { size_bytes: 1024 } as never },
        { status: "in_review", client_visible: false, latest: { size_bytes: 2048 } as never },
      ],
      approvals: [{ status: "pending" }, { status: "approved" }],
      shares: [
        { expires_at: "2026-12-25T00:00:00Z", revoked_at: null, view_count: 4 },
        { expires_at: "2026-12-25T00:00:00Z", revoked_at: "2026-12-17T00:00:00Z", view_count: 2 },
        { expires_at: "2026-12-10T00:00:00Z", revoked_at: null, view_count: 1 },
      ],
      invoices: [
        { final_total: 15000, currency: "EGP" },
        { final_total: 5000, currency: "EGP" },
      ],
      conversations: [
        { status: "open", unread_count: 3 },
        { status: "closed", unread_count: 0 },
      ],
    });

    expect(metrics).toMatchObject({
      totalUsers: 4,
      pendingUsersCount: 1,
      adminUsersCount: 1,
      staffUsersCount: 1,
      clientUsersCount: 1,
      totalProjects: 3,
      activeProjectsCount: 1,
      completedProjectsCount: 1,
      totalDocs: 2,
      approvedDocsCount: 1,
      clientReleasedDocsCount: 1,
      totalStorageBytes: 3072,
      pendingApprovalsCount: 1,
      activeSharesCount: 1,
      totalShareViews: 7,
      daftraInvoiceCount: 2,
      daftraTotalValue: 20000,
      daftraCurrency: "EGP",
      unreadConversationsCount: 1,
      openConversationsCount: 1,
    });
  });

  it("builds document and approval workflow chart buckets", () => {
    const data = buildPipelineChartData(
      [{ status: "draft" }, { status: "approved" }, { status: "approved" }],
      [{ status: "pending" }, { status: "changes_requested" }],
      "en",
    );

    expect(data.find((d) => d.key === "draft")?.documents).toBe(1);
    expect(data.find((d) => d.key === "approved")?.documents).toBe(2);
    expect(data.find((d) => d.key === "review")?.approvals).toBe(1);
    expect(data.find((d) => d.key === "changes")?.approvals).toBe(1);
  });

  it("neutralizes spreadsheet formula prefixes in exported admin CSV reports", () => {
    const csv = createAdminExecutiveCsv(
      [
        {
          code: "PRJ-01",
          name: '=HYPERLINK("http://evil")',
          client_name: "Alazab",
          status: "active",
          docCount: 5,
          updated_at: "2026-12-18T00:00:00Z",
        },
      ],
      [
        {
          full_name: "+Admin",
          email: "admin@alazab.art",
          company: "ALAZAB",
          roles: ["admin"],
          created_at: "2026-12-18T00:00:00Z",
        },
      ],
      "en",
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("\"'=HYPERLINK(");
    expect(csv).toContain('"\'+Admin"');
  });

  it("formats currency amounts gracefully", () => {
    expect(formatMoney(12500, "EGP", "en")).toContain("12,500");
    expect(formatMoney(null, "SAR", "en")).toContain("0");
  });
});
