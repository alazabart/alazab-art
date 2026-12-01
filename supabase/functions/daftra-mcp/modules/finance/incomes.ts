import { callDaftra } from "../../daftra-client.ts";
import { isObject, type Operation, type Dict, type McpActor } from "../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../_shared/mcp-auth.ts";

const INCOME_ALLOWED_FIELDS = [
  "amount", "currency", "date", "description", "code", "treasury_id",
  "client_id", "category_id", "vendor", "notes", "tax1", "tax2",
  "recurring", "staff_id", "branch_id", "status", "country_code",
] as const;

function sanitizeIncomeBody(body: unknown): Dict {
  if (!isObject(body)) return {};
  if (isObject(body.Income)) {
    return { Income: pickAllowedFields(body.Income, INCOME_ALLOWED_FIELDS) };
  }
  return pickAllowedFields(body, INCOME_ALLOWED_FIELDS);
}

export const operationIds = [
  "get_incomes_format",
  "post_incomes_format",
  "get_incomes_id_format",
  "put_incomes_id_format",
  "delete_incomes_id_format"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 const method = operation.m.toUpperCase();
 if (method === "DELETE") {
   assertMcpRole(actor, ["admin"], "deleting income records");
 } else if (method !== "GET") {
   assertMcpRole(actor, ["admin", "staff"], "modifying income records");
   return await callDaftra(operation, { ...args, body: sanitizeIncomeBody(args.body) });
 }
 return await callDaftra(operation, args);
}
