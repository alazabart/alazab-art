import {
  authorizeAndSanitizeDaftraCall,
  type McpActor,
} from "../../_shared/mcp-auth.ts";

const staff: McpActor = { userId: "staff-1", roles: ["staff"] };
const admin: McpActor = { userId: "admin-1", roles: ["admin"] };

Deno.test("Daftra calls require a verified staff actor", () => {
  let rejected = false;
  try {
    authorizeAndSanitizeDaftraCall(
      { id: "get_clients", m: "GET", p: "/clients", params: [] },
      {},
      null,
    );
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("Unauthenticated Daftra read was accepted");
});

Deno.test("Daftra deletes require an administrator", () => {
  let rejected = false;
  try {
    authorizeAndSanitizeDaftraCall(
      { id: "delete_clients", m: "DELETE", p: "/clients/{id}", params: [] },
      { path_params: { id: 8 } },
      staff,
    );
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("Staff member was allowed to delete a Daftra record");

  const allowed = authorizeAndSanitizeDaftraCall(
    { id: "delete_clients", m: "DELETE", p: "/clients/{id}", params: [] },
    { path_params: { id: 8 } },
    admin,
  );
  if ((allowed["path_params"] as Record<string, unknown>)["id"] !== 8) {
    throw new Error("Authorized path parameter was lost");
  }
});

Deno.test("Daftra request data is restricted to catalog fields", () => {
  const operation = {
    id: "post_clients",
    m: "POST",
    p: "/clients",
    params: [
      { n: "page", in: "query", schema: { type: "integer" } },
      { n: "id", in: "path", schema: { type: "integer" } },
    ],
    body: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            Client: {
              type: "object",
              properties: {
                name: { type: "string" },
                notes: { type: "string" },
              },
            },
          },
        },
      },
    },
  };

  const result = authorizeAndSanitizeDaftraCall(
    operation,
    {
      path_params: { id: 7, injected: "no" },
      query: { page: 2, unlisted_filter: "no" },
      body: { Client: { name: "Allowed", notes: "Kept", is_admin: true } },
      hidden_flag: true,
    },
    staff,
  );

  const body = result["body"] as { Client: Record<string, unknown> };
  const query = result["query"] as Record<string, unknown>;
  const path = result["path_params"] as Record<string, unknown>;
  if (body.Client["name"] !== "Allowed" || body.Client["is_admin"] !== undefined) {
    throw new Error("Unlisted body fields were not removed");
  }
  if (query["page"] !== 2 || query["unlisted_filter"] !== undefined) {
    throw new Error("Unlisted query fields were not removed");
  }
  if (path["id"] !== 7 || path["injected"] !== undefined || result["hidden_flag"] !== undefined) {
    throw new Error("Unlisted path or top-level fields were not removed");
  }
});