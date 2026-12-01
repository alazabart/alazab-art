import { callDaftra } from "../../daftra-client.ts";
import type { Operation, Dict, McpActor } from "../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../_shared/mcp-auth.ts";

const PACKAGE_ALLOWED_FIELDS = [
  "name", "description", "price", "duration", "duration_type", "status", "active", "notes",
] as const;

export const operationIds = [
  "get_package_list_1",
  "get_package_id_1",
  "post_package"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin"], "creating credit packages");
   return await callDaftra(operation, {
     ...args,
     body: pickAllowedFields(args.body, PACKAGE_ALLOWED_FIELDS),
   });
 }
 return await callDaftra(operation, args);
}
