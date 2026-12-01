import { callDaftra } from "../../daftra-client.ts";
import type { Operation, Dict, McpActor } from "../../types.ts";
import { assertMcpRole } from "../../../_shared/mcp-auth.ts";
export const operationIds = [
  "get_treasuries_format",
  "post_treasuries_format",
  "get_treasuries_id_format",
  "put_treasuries_id_format",
  "delete_treasuries_id_format"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() === "DELETE") {
   assertMcpRole(actor, ["admin"], "deleting treasury records");
 } else if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin", "staff"], "modifying treasury records");
 }
 return await callDaftra(operation,args);
}
