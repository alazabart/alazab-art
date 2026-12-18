import { afterEach, describe, expect, it, vi } from "vitest";
import { GOOGLE_WORKSPACE_SCOPES } from "@/lib/google-drive/auth";
import {
  clearCompletedTasks,
  createTask,
  deleteTask,
  isTaskOverdue,
  listTaskLists,
  listTasks,
  TasksApiError,
  toDateInputValue,
  toRfc3339DueDate,
  updateTask,
} from "@/lib/google-tasks/api";

describe("Google Tasks OAuth scopes", () => {
  it("preserves Drive, Contacts, Docs, and Tasks scopes", () => {
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/drive");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/contacts");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/documents");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/tasks");
  });
});

describe("Google Tasks date & overdue helpers", () => {
  it("converts HTML date inputs to RFC 3339 timestamps and back", () => {
    expect(toRfc3339DueDate("2026-12-20")).toBe("2026-12-20T00:00:00.000Z");
    expect(toDateInputValue("2026-12-20T00:00:00.000Z")).toBe("2026-12-20");
    expect(toRfc3339DueDate("")).toBeUndefined();
  });

  it("identifies overdue active tasks accurately", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    expect(isTaskOverdue({ due: "2026-12-10T00:00:00.000Z", status: "needsAction" }, now)).toBe(
      true,
    );
    expect(isTaskOverdue({ due: "2026-12-10T00:00:00.000Z", status: "completed" }, now)).toBe(
      false,
    );
    expect(isTaskOverdue({ due: "2026-12-20T00:00:00.000Z", status: "needsAction" }, now)).toBe(
      false,
    );
  });
});

describe("Google Tasks REST client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists task lists and active/completed tasks excluding deleted rows", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: "list-1", title: "Site Work" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              { id: "t-1", title: "Inspect rebar", status: "needsAction" },
              { id: "t-2", title: "Deleted draft", status: "needsAction", deleted: true },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const lists = await listTaskLists("tok-123");
    expect(lists).toHaveLength(1);
    expect(lists[0]?.title).toBe("Site Work");

    const tasks = await listTasks("tok-123", "list-1");
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.id).toBe("t-1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("supports creating, updating, completing, clearing, and deleting tasks", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "t-9", title: "Pour slab", status: "needsAction" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "t-9", title: "Pour slab", status: "completed" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const created = await createTask("tok", "list-1", {
      title: "Pour slab",
      dueDate: "2026-12-22",
    });
    expect(created.id).toBe("t-9");

    const updated = await updateTask("tok", "list-1", "t-9", { status: "completed" });
    expect(updated.status).toBe("completed");

    await clearCompletedTasks("tok", "list-1");
    await deleteTask("tok", "list-1", "t-9");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("marks 401 responses as unauthorized TasksApiError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: "Invalid Credentials" } }), {
        status: 401,
      }),
    );

    await expect(listTaskLists("expired")).rejects.toMatchObject({
      name: "TasksApiError",
      status: 401,
      isUnauthorized: true,
    } satisfies Partial<TasksApiError>);
  });
});
