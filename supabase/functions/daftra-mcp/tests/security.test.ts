import {
  authorizeAndSanitizeDaftraCall,
  isHardenedDaftraModule,
  type McpActor,
} from "../../_shared/mcp-auth.ts";
import catalog from "../catalog.json" with { type: "json" };
import { executeRegistered } from "../modules/registry.ts";
import type { Operation } from "../types.ts";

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

Deno.test("registered target operations enforce authorization before dispatch", async () => {
  const operation = (catalog as Operation[]).find((entry) => entry.id === "get_clients_format");
  if (!operation) throw new Error("Expected client listing operation is missing");

  try {
    await executeRegistered(operation, {}, null);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Forbidden:")) return;
    throw error;
  }
  throw new Error("Registered Daftra read was not protected before dispatch");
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
    {
      id: "delete_clients",
      m: "DELETE",
      p: "/clients/{id}",
      params: [{ n: "id", in: "path", schema: { type: "integer" } }],
    },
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
    module: "clients/clients.ts",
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
            ClientDetail: { type: "object", additionalProperties: true },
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
      body: {
        Client: { name: "Allowed", notes: "Kept", is_admin: true },
        ClientDetail: { custom_field: "allowed by catalog" },
      },
      hidden_flag: true,
    },
    staff,
  );

  const body = result["body"] as {
    Client: Record<string, unknown>;
    ClientDetail: Record<string, unknown>;
  };
  const query = result["query"] as Record<string, unknown>;
  const path = result["path_params"] as Record<string, unknown>;
  if (body.Client["name"] !== "Allowed" || body.Client["is_admin"] !== undefined) {
    throw new Error("Unlisted body fields were not removed");
  }
  if (body.ClientDetail["custom_field"] !== "allowed by catalog") {
    throw new Error("A catalog-approved dynamic field was lost");
  }
  if (query["page"] !== 2 || query["unlisted_filter"] !== undefined) {
    throw new Error("Unlisted query fields were not removed");
  }
  if (path["id"] !== 7 || path["injected"] !== undefined || result["hidden_flag"] !== undefined) {
    throw new Error("Unlisted path or top-level fields were not removed");
  }
});

Deno.test("Daftra schemas with examples still use a strict field allowlist", () => {
  const result = authorizeAndSanitizeDaftraCall(
    {
      id: "post_purchase_refunds",
      m: "POST",
      p: "/purchase_refunds",
      body: {
        "application/json": {
          schema: { allOf: [{}, { type: "object", properties: {} }] },
          example: {
            PurchaseRefund: { supplier_id: 23, currency_code: "EGP" },
            PurchaseOrderItem: [{ product_id: 4, quantity: 1 }],
          },
        },
      },
    },
    {
      body: {
        PurchaseRefund: { supplier_id: 23, currency_code: "EGP", injected: true },
        PurchaseOrderItem: [{ product_id: 4, quantity: 1, privileged: true }],
        admin_override: true,
      },
    },
    staff,
  );

  const body = result["body"] as {
    PurchaseRefund: Record<string, unknown>;
    PurchaseOrderItem: Array<Record<string, unknown>>;
  };
  if (
    body.PurchaseRefund["supplier_id"] !== 23 ||
    body.PurchaseRefund["injected"] !== undefined ||
    body.PurchaseOrderItem[0]?.["privileged"] !== undefined ||
    body.PurchaseOrderItem[0]?.["quantity"] !== 1 ||
    (result["body"] as Record<string, unknown>)["admin_override"] !== undefined
  ) {
    throw new Error("Example-based body allowlisting failed");
  }
});

Deno.test("security hardening stays scoped to the requested integration modules", () => {
  if (!isHardenedDaftraModule("accounting/journal-accounts.ts")) {
    throw new Error("A selected accounting module was not hardened");
  }
  if (isHardenedDaftraModule("entities/entities.ts")) {
    throw new Error("An unselected integration module was changed");
  }
});