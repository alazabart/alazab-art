import { callDaftra } from "../../daftra-client.ts";
import type { Operation, Dict, McpActor } from "../../types.ts";
import { assertMcpRole } from "../../../_shared/mcp-auth.ts";
export const operationIds = [
  "post_follow_up_status",
  "get_follow_up_status_list_dataLevel",
  "get_follow_up_status_id",
  "delete_delete_follow_up_status_id"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() === "DELETE") {
   assertMcpRole(actor, ["admin"], "deleting follow-up statuses");
 } else if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin", "staff"], "modifying follow-up statuses");
 }
 return await callDaftra(operation,args);
}
