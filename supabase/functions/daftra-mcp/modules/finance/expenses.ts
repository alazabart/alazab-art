import { callDaftra } from "../../daftra-client.ts";
import { isObject, type Operation, type Dict, type McpActor } from "../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../_shared/mcp-auth.ts";

const EXPENSE_ALLOWED_FIELDS = [
  "amount", "currency", "date", "description", "code", "treasury_id",
  "supplier_id", "category_id", "vendor", "notes", "tax1", "tax2",
  "recurring", "staff_id", "branch_id", "status", "country_code",
] as const;

function sanitizeExpenseBody(body: unknown): Dict {
  if (!isObject(body)) return {};
  if (isObject(body.Expense)) {
    return { Expense: pickAllowedFields(body.Expense, EXPENSE_ALLOWED_FIELDS) };
  }
  return pickAllowedFields(body, EXPENSE_ALLOWED_FIELDS);
}

export const operationIds = [
  "get_expenses_format",
  "post_expenses_format",
  "get_expenses_id_format",
  "put_expenses_id_format",
  "delete_expenses_id_format"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 const method = operation.m.toUpperCase();
 if (method === "DELETE") {
   assertMcpRole(actor, ["admin"], "deleting expense records");
 } else if (method !== "GET") {
   assertMcpRole(actor, ["admin", "staff"], "modifying expense records");
   return await callDaftra(operation, { ...args, body: sanitizeExpenseBody(args.body) });
 }
 return await callDaftra(operation, args);
}
