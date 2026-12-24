/**
 * Alazab Daftra MCP — Supabase Edge Function (v3.2.0)
 * Includes Arabic Semantic Aliases & Token-Optimized Responses.
 */
import catalog from "./catalog.json" with { type: "json" };
import type { Dict, Operation, ToolResult } from "./types.ts";
import { isObject, toolResult } from "./types.ts";
import { executeRegistered, validateRegistry } from "./modules/registry.ts";
import { expandSearchTerms, normalizeArabic } from "./arabic-aliases.ts";
import { LEGACY_TOOLS } from "./modules/legacy-tools.ts";
import { assertMcpRole, resolveMcpActor, timingSafeEqual, type McpActor } from "../_shared/mcp-auth.ts";
import { buildCorsHeaders, withCors } from "../_shared/cors.ts";

const OPERATIONS = catalog as Operation[];
const COVERAGE = validateRegistry(OPERATIONS);
const BY_ID = new Map<string, Operation>();
for (const op of OPERATIONS) {
  if (BY_ID.has(op.id)) throw new Error(`Duplicate operation ID: ${op.id}`);
  BY_ID.set(op.id, op);
}
// Backward-compatible IDs
for (const op of OPERATIONS) {
  if (op.id.endsWith("_format")) {
    const alias = op.id.slice(0, -"_format".length);
    if (!BY_ID.has(alias)) BY_ID.set(alias, op);
  }
}

const ALLOW_HEADERS =
  "authorization, apikey, content-type, x-client-info, x-mcp-key, x-user-jwt, mcp-session-id, mcp-protocol-version";
const EXPOSE_HEADERS = "mcp-session-id, mcp-protocol-version";

const HEADERS: Record<string, string> = {
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": ALLOW_HEADERS,
  "Access-Control-Expose-Headers": EXPOSE_HEADERS,
  "Cache-Control": "no-store",
  Vary: "Origin",
};
const JSON_HEADERS = { ...HEADERS, "Content-Type": "application/json; charset=utf-8" };
const response = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: JSON_HEADERS });
const rpcError = (id: unknown, code: number, message: string) => ({
  jsonrpc: "2.0",
  id,
  error: { code, message },
});
const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });

const TOOLS = [
  {
    name: "daftra_list_categories",
    description: "قائمة بجميع أقسام عمليات دفترة وعدد العمليات في كل قسم.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "daftra_search_operations",
    description:
      "البحث في عمليات دفترة باللغة العربية أو الإنجليزية (مثال: 'فاتورة', 'اوامر العمل', 'قيود اليومية', 'عملاء', 'invoice').",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "كلمات البحث بالعربية أو الإنجليزية (مثل: فاتورة، قيد، أمر عمل، عميل)",
        },
        category: { type: "string", description: "فلترة بحسب القسم (اختياري)" },
        method: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE"] },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
      },
    },
  },
  {
    name: "daftra_describe_operation",
    description: "معرفة تفاصيل المسار، المعاملات، والمخطط المطلوب لعملية معينة بواسطة معرفها.",
    inputSchema: {
      type: "object",
      properties: { operation_id: { type: "string" } },
      required: ["operation_id"],
      additionalProperties: false,
    },
  },
  {
    name: "daftra_call",
    description:
      "تنفيذ عملية على دفترة مع دعم تقليص الاستجابة لتوفير الرموز (Tokens) واختيار حقول محددة.",
    inputSchema: {
      type: "object",
      properties: {
        operation_id: { type: "string", description: "معرف العملية" },
        path_params: { type: "object", additionalProperties: true },
        query: { type: "object", additionalProperties: true },
        body: { type: "object", additionalProperties: true },
        view: {
          type: "string",
          enum: ["compact", "full"],
          default: "compact",
          description: "وضع العرض: 'compact' لحذف الـ nulls وتوفير التوكنز، أو 'full' للبيانات الخام",
        },
        fields: {
          type: "array",
          items: { type: "string" },
          description: "اقتطاع حقول محددة فقط من النتيجة (مثل: ['id', 'total', 'client_id'])",
        },
      },
      required: ["operation_id"],
    },
  },
] as const;

// Catalog tools first, then the hand-written shortcuts (daftra_list_clients, daftra_list_staff, ...).
const ALL_TOOLS = [
  ...TOOLS,
  ...LEGACY_TOOLS.filter((tool) => !TOOLS.some((t) => t.name === tool.name)).map(
    ({ name, description, inputSchema }) => ({ name, description, inputSchema }),
  ),
];

const PROTECTED_LEGACY_TOOLS = new Set([
  "daftra_create_department",
  "daftra_create_payment",
  "daftra_create_supplier",
  "daftra_create_invoice",
  "daftra_create_work_order",
  "daftra_update_work_order",
  "daftra_delete_work_order",
  "daftra_assign_work_order_to_invoice",
]);

async function invokeTool(name: string, args: Dict, actor: McpActor | null): Promise<ToolResult> {
  if (name === "daftra_list_categories") {
    const counts: Record<string, number> = {};
    for (const op of OPERATIONS) counts[op.t] = (counts[op.t] ?? 0) + 1;
    return toolResult(counts);
  }

  if (name === "daftra_search_operations") {
    const rawQuery = typeof args.query === "string" ? args.query.trim() : "";
    const searchTerms = expandSearchTerms(rawQuery);
    const limitRaw = Number(args.limit ?? 20);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, Math.trunc(limitRaw))) : 20;

    const results = OPERATIONS.filter((op) => {
      if (args.category && op.t.toLowerCase() !== String(args.category).toLowerCase()) return false;
      if (args.method && op.m !== args.method) return false;
      if (searchTerms.length === 0) return true;

      const haystack = `${op.id} ${op.p} ${op.s} ${op.t} ${op.module}`.toLowerCase();
      // يطابق إذا وُجد أي مصطلح من المصطلحات المترادفة الموسعة
      return searchTerms.some((term) => haystack.includes(term));
    })
      .slice(0, limit)
      .map((op) => ({
        id: op.id,
        method: op.m,
        path: op.p,
        summary: op.s,
        category: op.t,
      }));

    return toolResult(results);
  }

  if (name === "daftra_describe_operation") {
    if (typeof args.operation_id !== "string" || !args.operation_id)
      return toolResult("operation_id must be a nonempty string", true);
    const op = BY_ID.get(args.operation_id);
    return op ? toolResult(op) : toolResult("Unknown operation_id", true);
  }

  if (name === "daftra_call") {
    if (typeof args.operation_id !== "string" || !args.operation_id)
      return toolResult("operation_id must be a nonempty string", true);
    const op = BY_ID.get(args.operation_id);
    if (!op) return toolResult("Unknown operation_id", true);
    try {
      return await executeRegistered(op, args, actor);
    } catch (error) {
      return toolResult({ error: error instanceof Error ? error.message : String(error) }, true);
    }
  }

  const legacy = LEGACY_TOOLS.find((tool) => tool.name === name);
  if (legacy) {
    try {
      if (PROTECTED_LEGACY_TOOLS.has(name)) {
        const adminOnly = name === "daftra_create_department" || /delete|remove/i.test(name);
        assertMcpRole(
          actor,
          adminOnly ? ["admin"] : ["admin", "staff"],
          adminOnly ? "performing a sensitive Daftra action" : "modifying Daftra records",
        );
      }
      return await legacy.handler(args, actor);
    } catch (error) {
      return toolResult({ error: error instanceof Error ? error.message : String(error) }, true);
    }
  }

  return toolResult(`Unknown tool: ${name}`, true);
}

async function handle(message: unknown, actor: McpActor | null): Promise<unknown | null> {
  if (!isObject(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string")
    return rpcError(isObject(message) && message.id !== undefined ? message.id : null, -32600, "Invalid Request");
  if (message.id === undefined) return null;
  const id = message.id;
  if (!(typeof id === "string" || typeof id === "number" || id === null))
    return rpcError(null, -32600, "Invalid Request ID");

  switch (message.method) {
    case "initialize": {
      const requested = isObject(message.params) ? message.params.protocolVersion : undefined;
      const supported = ["2025-03-26", "2024-11-05"];
      const version = typeof requested === "string" && supported.includes(requested) ? requested : "2025-03-26";
      return rpcResult(id, {
        protocolVersion: version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "daftra-mcp", version: "3.2.0" },
      });
    }
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, { tools: ALL_TOOLS });
    case "tools/call": {
      if (!isObject(message.params) || typeof message.params.name !== "string")
        return rpcError(id, -32602, "Expected params.name");
      if (message.params.arguments !== undefined && !isObject(message.params.arguments))
        return rpcError(id, -32602, "Expected params.arguments to be an object");
      const name = message.params.name;
      if (!ALL_TOOLS.some((tool) => tool.name === name)) return rpcError(id, -32602, `Unknown tool: ${name}`);
      return rpcResult(id, await invokeTool(name, isObject(message.params.arguments) ? message.params.arguments : {}, actor));
    }
    default:
      return rpcError(id, -32601, `Method not found: ${message.method}`);
  }
}

async function serve(request: Request): Promise<Response> {
  const expected = Deno.env.get("MCP_ACCESS_KEY");
  const headerKey = request.headers.get("x-mcp-key");
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const validKey =
    Boolean(expected) &&
    ((await timingSafeEqual(headerKey, expected!)) || (await timingSafeEqual(bearer, expected!)));
  if (!validKey)
    return response({ error: "Unauthorized" }, 401);

  const actor = await resolveMcpActor(request, expected!);

  if (request.method === "GET") {
    return response({
      name: "daftra-mcp",
      version: "3.2.0",
      operations: OPERATIONS.length,
      registeredModules: COVERAGE.modules,
      registeredOperations: COVERAGE.operations,
      tools: ALL_TOOLS.map((tool) => tool.name),
    });
  }
  if (request.method !== "POST") return response({ error: "Method Not Allowed" }, 405);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return response(rpcError(null, -32700, "Parse error"), 400);
  }

  try {
    if (Array.isArray(payload) && payload.length === 0)
      return response(rpcError(null, -32600, "Empty batch"), 400);
    const output = Array.isArray(payload)
      ? (await Promise.all(payload.map((item) => handle(item, actor)))).filter((item) => item !== null)
      : await handle(payload, actor);
    if (output === null || (Array.isArray(output) && output.length === 0))
      return new Response(null, { status: 202, headers: HEADERS });
    return response(output);
  } catch (error) {
    console.error("MCP handler failure:", error instanceof Error ? error.message : String(error));
    return response(rpcError(null, -32603, "Internal error"), 500);
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(request, ALLOW_HEADERS, "POST, GET, OPTIONS", EXPOSE_HEADERS);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  const res = await serve(request);
  return withCors(request, res, ALLOW_HEADERS, "POST, GET, OPTIONS", EXPOSE_HEADERS);
});
