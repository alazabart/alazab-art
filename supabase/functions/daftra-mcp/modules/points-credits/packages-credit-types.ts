import { callDaftra } from "../../daftra-client.ts";
import type { Operation, Dict, McpActor } from "../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../_shared/mcp-auth.ts";

const PACKAGE_CREDIT_TYPE_ALLOWED_FIELDS = [
  "package_id", "credit_type_id", "credits", "amount", "description", "active",
] as const;

export const operationIds = [
  "get_credit_type_package_list_1",
  "get_credit_type_package_id_1",
  "post_credit_type_package"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin"], "creating package credit types");
   return await callDaftra(operation, {
     ...args,
     body: pickAllowedFields(args.body, PACKAGE_CREDIT_TYPE_ALLOWED_FIELDS),
   });
 }
 return await callDaftra(operation, args);
}
