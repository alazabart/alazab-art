// Mirrors the rules enforced in the database (sign_document_guard).
export type DocStatus =
  | "draft"
  | "prepared"
  | "sent"
  | "viewed"
  | "partially_signed"
  | "completed"
  | "archived"
  | "declined"
  | "expired"
  | "cancelled"
  | "revoked"
  | "failed";

export const TRANSITIONS: Record<DocStatus, DocStatus[]> = {
  draft: ["prepared", "cancelled"],
  prepared: ["draft", "sent", "cancelled"],
  sent: ["viewed", "partially_signed", "completed", "declined", "expired", "cancelled", "failed"],
  viewed: ["partially_signed", "completed", "declined", "expired", "cancelled", "failed"],
  partially_signed: ["completed", "declined", "expired", "cancelled", "failed"],
  completed: ["archived", "revoked"],
  archived: ["revoked"],
  failed: ["completed", "cancelled"],
  declined: [],
  expired: [],
  cancelled: [],
  revoked: [],
};

export const MAIN_FLOW: DocStatus[] = [
  "draft",
  "prepared",
  "sent",
  "viewed",
  "partially_signed",
  "completed",
  "archived",
];

export const canTransition = (from: DocStatus, to: DocStatus) => TRANSITIONS[from].includes(to);

/** Statuses a staff member may set by hand; the rest are set by the system. */
const USER_SETTABLE: DocStatus[] = [
  "draft",
  "prepared",
  "sent",
  "cancelled",
  "archived",
  "revoked",
];
export const userCanSet = (from: DocStatus, to: DocStatus) =>
  canTransition(from, to) && USER_SETTABLE.includes(to);

export const requiresReason = (to: DocStatus) =>
  to === "cancelled" || to === "revoked" || to === "declined";

/** Recipients and fields can only be edited before sending. */
export const isEditable = (s: DocStatus) => s === "draft" || s === "prepared";

/** A finished document's content can never change. */
export const isContentLocked = (s: DocStatus) =>
  s === "completed" || s === "archived" || s === "revoked";

export const isAwaitingSignatures = (s: DocStatus) =>
  s === "sent" || s === "viewed" || s === "partially_signed";

export interface OrderedRecipient {
  sign_order: number;
  status: string;
}
/** With ordered signing, a party may act only after everyone before them has signed. */
export function isRecipientTurn(
  sequential: boolean,
  me: OrderedRecipient,
  all: OrderedRecipient[],
) {
  if (!sequential) return true;
  return all.filter((r) => r.sign_order < me.sign_order).every((r) => r.status === "signed");
}
