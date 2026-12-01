import { callDaftra } from "../../../daftra-client.ts";
import type { Operation, Dict, McpActor } from "../../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../../_shared/mcp-auth.ts";

const DEPARTMENT_ALLOWED_FIELDS = [
  "name", "description", "branch_id", "parent_id", "manager_id", "active",
] as const;

export const operationIds = [
  "get_department_list_1",
  "get_department_id_1",
  "post_department",
  "put_department_id"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin"], "modifying departments");
   return await callDaftra(operation, {
     ...args,
     body: pickAllowedFields(args.body, DEPARTMENT_ALLOWED_FIELDS),
   });
 }
 return await callDaftra(operation, args);
}
