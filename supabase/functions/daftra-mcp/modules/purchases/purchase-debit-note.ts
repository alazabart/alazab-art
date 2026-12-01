import { callDaftra } from "../../daftra-client.ts";
import { isObject, type Operation, type Dict, type McpActor } from "../../types.ts";
import { assertMcpRole, pickAllowedFields } from "../../../_shared/mcp-auth.ts";

const DEBIT_NOTE_ALLOWED_FIELDS = [
  "supplier_id", "purchase_invoice_id", "date", "currency_code", "notes", "discount", "store_id",
] as const;
const DEBIT_NOTE_ITEM_ALLOWED_FIELDS = [
  "product_id", "item", "description", "unit_price", "quantity", "tax1", "tax2", "discount",
] as const;

function sanitizeDebitNoteBody(body: unknown): Dict {
  if (!isObject(body)) return {};
  if (isObject(body.PurchaseDebitNote)) {
    const out: Dict = {
      PurchaseDebitNote: pickAllowedFields(body.PurchaseDebitNote, DEBIT_NOTE_ALLOWED_FIELDS),
    };
    if (Array.isArray(body.PurchaseDebitNoteItem)) {
      out.PurchaseDebitNoteItem = body.PurchaseDebitNoteItem.map((item) =>
        pickAllowedFields(item, DEBIT_NOTE_ITEM_ALLOWED_FIELDS),
      );
    }
    return out;
  }
  const out = pickAllowedFields(body, DEBIT_NOTE_ALLOWED_FIELDS);
  if (Array.isArray(body.items)) {
    out.items = body.items.map((item) => pickAllowedFields(item, DEBIT_NOTE_ITEM_ALLOWED_FIELDS));
  }
  return out;
}

export const operationIds = [
  "get_purchase_debit_note_list_dataLevel",
  "post_purchase_debit_note"
] as const;
const supported = new Set<string>(operationIds);
export function supports(id:string):boolean {return supported.has(id)}
export async function execute(operation:Operation, args:Dict, actor?: McpActor | null) {
 if (!supports(operation.id)) throw new Error("Operation not registered in this module: " + operation.id);
 if (operation.m.toUpperCase() !== "GET") {
   assertMcpRole(actor, ["admin"], "creating purchase debit notes");
   return await callDaftra(operation, { ...args, body: sanitizeDebitNoteBody(args.body) });
 }
 return await callDaftra(operation, args);
}
