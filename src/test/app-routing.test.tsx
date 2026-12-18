import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

describe("ALAZAB ART routes", () => {
  it.each([
    "/settings",
    "/storage",
    "/contacts",
    "/docs",
    "/tasks",
    "/privacy",
    "/terms",
    "/cookies",
    "/legal",
  ])("matches a page for %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(path).at(-1)?.routeId).toBe(path);
  });
});

describe("File gallery, Documents Module & WhatsApp routes", () => {
  it.each([
    ["/auth", "/auth"],
    ["/reset-password", "/reset-password"],
    ["/azdocs", "/_authenticated/azdocs"],
    ["/files", "/_authenticated/files/"],
    ["/files/docs", "/_authenticated/files/docs/"],
    ["/files/docs/create", "/_authenticated/files/docs/create"],
    ["/files/docs/templates", "/_authenticated/files/docs/templates"],
    ["/files/docs/editor", "/_authenticated/files/docs/editor"],
    ["/files/whatsapp", "/_authenticated/files/whatsapp"],
    ["/files/projects", "/_authenticated/files/projects/"],
    ["/files/projects/abc", "/_authenticated/files/projects/$projectId"],
    ["/files/gallery", "/_authenticated/files/gallery"],
    ["/files/drive", "/_authenticated/files/drive"],
    ["/files/contacts", "/_authenticated/files/contacts"],
    ["/files/gdocs", "/_authenticated/files/gdocs"],
    ["/files/tasks", "/_authenticated/files/tasks"],
    ["/files/documents/abc", "/_authenticated/files/documents/$documentId"],
    ["/files/approvals", "/_authenticated/files/approvals"],
    ["/files/shares", "/_authenticated/files/shares"],
    ["/files/archive", "/_authenticated/files/archive"],
    ["/files/admin", "/_authenticated/files/admin"],
    ["/files/users", "/_authenticated/files/users"],
    ["/files/sign", "/_authenticated/files/sign/"],
    ["/files/sign/new", "/_authenticated/files/sign/new"],
    ["/files/sign/doc1", "/_authenticated/files/sign/$docId/"],
    ["/files/sign/doc1/edit", "/_authenticated/files/sign/$docId/edit"],
    ["/files/agents", "/_authenticated/files/agents"],
    ["/share/abc", "/share/$token"],
    ["/sign/tok123", "/sign/$token"],
    ["/verify", "/verify/"],
    ["/verify/CODE1", "/verify/$code"],
  ])("matches a page for %s", (path, routeId) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(path).at(-1)?.routeId).toBe(routeId);
  });
});
