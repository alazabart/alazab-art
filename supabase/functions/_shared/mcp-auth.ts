import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type McpActorRole = "admin" | "staff";

export interface McpActor {
  userId: string;
  roles: McpActorRole[];
}

/** Constant-time string comparison via SHA-256 digests to avoid timing leaks on secrets. */
export async function timingSafeEqual(supplied: string | null | undefined, expected: string): Promise<boolean> {
  if (!supplied || !expected) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const av = new Uint8Array(a);
  const bv = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < bv.length; i++) {
    diff |= (av[i] ?? 0) ^ (bv[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Extracts a Supabase user JWT from `x-user-jwt` or `Authorization: Bearer <jwt>`
 * (ignoring the shared MCP_ACCESS_KEY if sent in Authorization) and verifies both
 * the user session and their role in `public.user_roles`.
 */
export async function resolveMcpActor(request: Request, mcpKey: string): Promise<McpActor | null> {
  const explicitJwt = request.headers.get("x-user-jwt")?.trim();
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const bearerMatchesKey = bearer ? await timingSafeEqual(bearer, mcpKey) : false;
  const token = explicitJwt || (bearer && !bearerMatchesKey ? bearer : null);
  if (!token) return null;

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return null;

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user?.id) return null;

  const { data: roleRows, error: roleErr } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id);
  if (roleErr || !roleRows) return null;

  const roles = roleRows
    .map((r: { role: string }) => r.role)
    .filter((r: string): r is McpActorRole => r === "admin" || r === "staff");

  return { userId: userData.user.id, roles };
}

export function hasMcpRole(actor: McpActor | null | undefined, allowed: readonly McpActorRole[]): boolean {
  if (!actor) return false;
  return actor.roles.some((r) => allowed.includes(r));
}

export function assertMcpRole(
  actor: McpActor | null | undefined,
  allowed: readonly McpActorRole[],
  actionLabel: string,
): void {
  if (!hasMcpRole(actor, allowed)) {
    throw new Error(`Forbidden: ${actionLabel} requires a verified Supabase user with role: ${allowed.join(" or ")}`);
  }
}

/** Picks only explicitly allowed top-level keys from a caller-supplied object. */
export function pickAllowedFields(
  input: unknown,
  allowedKeys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(src, key) && src[key] !== undefined) {
      out[key] = src[key];
    }
  }
  return out;
}

type DaftraOperationShape = {
  id: string;
  m: string;
  p: string;
  module?: string;
  params?: Array<{ n: string; in: string; schema?: unknown }>;
  body?: unknown;
};

const HARDENED_DAFTRA_MODULES = new Set([
  "accounting/cost-centers.ts",
  "accounting/journal-accounts.ts",
  "accounting/journal-cats.ts",
  "accounting/journals.ts",
  "bookings/booking-beta-version.ts",
  "bookings/booking-classic-version.ts",
  "branches/branches.ts",
  "clients/client-appointments.ts",
  "clients/client-attendance-log.ts",
  "clients/client-payments.ts",
  "clients/clients.ts",
  "hr/employee-asset/asset-location.ts",
  "hr/employee-asset/asset-storage.ts",
  "hr/employee-asset/asset-type.ts",
  "hr/employee-asset/asset.ts",
  "hr/organizational-structure/designation.ts",
  "inventory/product-bundles.ts",
  "inventory/product-categories.ts",
  "inventory/products.ts",
  "inventory/requisitions.ts",
  "inventory/stock-transactions.ts",
  "inventory/stores.ts",
  "inventory/unit-templates.ts",
  "payment-gateways/payment-gateways.ts",
  "points-credits/credit-charges.ts",
  "points-credits/credit-types.ts",
  "points-credits/credit-usage.ts",
  "purchases/purchase-invoices.ts",
  "purchases/purchase-orders.ts",
  "purchases/purchase-refunds.ts",
  "sales/invoice-payments.ts",
  "sales/subscriptions.ts",
  "workflow/workflow.ts",
]);

export function isHardenedDaftraModule(moduleName: string | undefined): boolean {
  return moduleName !== undefined && HARDENED_DAFTRA_MODULES.has(moduleName);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function collectProperties(schema: Record<string, unknown>): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  if (isRecord(schema["properties"])) {
    Object.assign(properties, schema["properties"]);
  }
  for (const key of ["allOf", "oneOf", "anyOf"]) {
    const branches = schema[key];
    if (Array.isArray(branches)) {
      for (const branch of branches) {
        if (isRecord(branch)) Object.assign(properties, collectProperties(branch));
      }
    }
  }
  return properties;
}

function collectAdditionalProperties(schema: Record<string, unknown>): unknown {
  if (schema["additionalProperties"] !== undefined) return schema["additionalProperties"];
  for (const key of ["allOf", "oneOf", "anyOf"]) {
    const branches = schema[key];
    if (Array.isArray(branches)) {
      for (const branch of branches) {
        if (isRecord(branch)) {
          const additional = collectAdditionalProperties(branch);
          if (additional !== undefined) return additional;
        }
      }
    }
  }
  return undefined;
}

/** Recursively keeps only values described by Daftra's published request schema. */
export function sanitizeBySchema(value: unknown, schemaValue: unknown): unknown {
  if (!isRecord(schemaValue)) return undefined;
  const schema = schemaValue;
  const type = schema["type"];

  if (type === "array") {
    if (!Array.isArray(value) || !isRecord(schema["items"])) return undefined;
    return value
      .map((item) => sanitizeBySchema(item, schema["items"]))
      .filter((item) => item !== undefined);
  }

  const properties = collectProperties(schema);
  if (type === "object" || Object.keys(properties).length > 0 || isRecord(schema["additionalProperties"])) {
    if (!isRecord(value)) return undefined;
    const additional = collectAdditionalProperties(schema);
    const clean: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const propertySchema = properties[key];
      const itemSchema = propertySchema !== undefined
        ? propertySchema
        : isRecord(additional)
          ? additional
          : undefined;
      if (itemSchema === undefined) {
        if (additional === true) clean[key] = item;
        continue;
      }
      const sanitized = sanitizeBySchema(item, itemSchema);
      if (sanitized !== undefined) clean[key] = sanitized;
    }
    return clean;
  }

  const enumValues = schema["enum"];
  if (Array.isArray(enumValues) && !enumValues.some((option) => option === value)) return undefined;
  if (type === "string") return typeof value === "string" ? value : undefined;
  if (type === "integer") return typeof value === "number" && Number.isInteger(value) ? value : undefined;
  if (type === "number") return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  if (type === "boolean") return typeof value === "boolean" ? value : undefined;
  if (type === "null") return value === null ? null : undefined;
  return value;
}

function sanitizeNamedParameters(
  input: unknown,
  params: DaftraOperationShape["params"],
  location: "path" | "query",
): Record<string, unknown> {
  if (!isRecord(input)) return {};
  const definitions = (params ?? []).filter((param) => param.in === location && isRecord(param.schema));
  const clean: Record<string, unknown> = {};
  for (const param of definitions) {
    const aliases = location === "path" ? [param.n, param.n.toLowerCase()] : [param.n];
    for (const alias of aliases) {
      if (Object.prototype.hasOwnProperty.call(input, alias)) {
        const sanitized = sanitizeBySchema(input[alias], param.schema);
        if (sanitized !== undefined) clean[alias] = sanitized;
      }
    }
  }
  return clean;
}

function bodySchema(body: unknown): unknown {
  if (!isRecord(body)) return undefined;
  for (const mediaType of Object.values(body)) {
    if (!isRecord(mediaType)) continue;
    if (!isRecord(mediaType["schema"])) continue;
    const schema = mediaType["schema"];
    if (Object.keys(collectProperties(schema)).length > 0) return schema;
    const example = mediaType["example"];
    if (example !== undefined) return schemaFromExample(example);
    return schema;
  }
  return undefined;
}

function schemaFromExample(example: unknown): Record<string, unknown> {
  if (Array.isArray(example)) {
    return {
      type: "array",
      items: schemaFromExample(example[0]),
    };
  }
  if (isRecord(example)) {
    const properties: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(example)) {
      properties[key] = schemaFromExample(value);
    }
    return { type: "object", properties };
  }
  if (typeof example === "string") return { type: "string" };
  if (typeof example === "boolean") return { type: "boolean" };
  if (typeof example === "number") {
    return { type: Number.isInteger(example) ? "integer" : "number" };
  }
  return { type: "null" };
}

function hasAllowedContent(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasAllowedContent);
  if (isRecord(value)) return Object.values(value).some(hasAllowedContent);
  return value !== undefined && value !== null;
}

/** Requires a verified staff identity, applies admin-only deletes, and strips unlisted inputs. */
export function authorizeAndSanitizeDaftraCall(
  operation: DaftraOperationShape,
  args: Record<string, unknown>,
  actor: McpActor | null | undefined,
): Record<string, unknown> {
  const method = operation.m.toUpperCase();
  const path = operation.p;
  const isWrite = method !== "GET" || /update_|convert_to_|activate|change_status|\/lock|\/unlock|\/delete\//i.test(path);
  const isDelete = method === "DELETE" || /\/delete\//i.test(path);

  assertMcpRole(
    actor,
    isDelete ? ["admin"] : ["admin", "staff"],
    isWrite ? "modifying Daftra records" : "accessing Daftra records",
  );

  const clean: Record<string, unknown> = {
    path_params: sanitizeNamedParameters(args["path_params"], operation.params, "path"),
    query: sanitizeNamedParameters(args["query"], operation.params, "query"),
  };

  if (args["body"] !== undefined && isWrite) {
    const schema = bodySchema(operation.body);
    if (schema === undefined) {
      throw new Error("Daftra write blocked because its request fields have no approved schema");
    }
    const sanitized = sanitizeBySchema(args["body"], schema);
    if (sanitized === undefined || !hasAllowedContent(sanitized)) {
      throw new Error("Daftra write blocked because no approved request fields were supplied");
    }
    clean["body"] = sanitized;
  }
  if (args["view"] === "compact" || args["view"] === "full") clean["view"] = args["view"];
  if (Array.isArray(args["fields"])) {
    clean["fields"] = args["fields"].filter((field): field is string => typeof field === "string").slice(0, 100);
  }
  return clean;
}