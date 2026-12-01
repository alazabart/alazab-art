import { callDaftra } from "../../daftra-client.ts";
import type { Operation, Dict, McpActor } from "../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../_shared/mcp-auth.ts";

const LEAVE_APPLICATION_ALLOWED_FIELDS = [
  "staff_id", "date_from", "date_to", "days", "type",
  "leave_type_id", "late_time", "early_time", "description", "notes",
] as const;

export const operationIds = [
  "get_leave_application_list_1",
  "get_leave_application_ID_1",
  "post_leave_application",
  "put_leave_application_ID"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin", "staff"], "modifying leave applications");
   return await callDaftra(operation, {
     ...args,
     body: pickAllowedFields(args.body, LEAVE_APPLICATION_ALLOWED_FIELDS),
   });
 }
 return await callDaftra(operation, args);
}
