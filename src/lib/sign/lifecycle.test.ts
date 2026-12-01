import { describe, expect, it } from "vitest";
import {
  MAIN_FLOW,
  TRANSITIONS,
  canTransition,
  isContentLocked,
  isEditable,
  isRecipientTurn,
  requiresReason,
  userCanSet,
} from "./lifecycle";

describe("document lifecycle", () => {
  it("follows Draft → Prepared → Sent → Viewed → Partially Signed → Completed → Archived", () => {
    expect(MAIN_FLOW).toEqual([
      "draft",
      "prepared",
      "sent",
      "viewed",
      "partially_signed",
      "completed",
      "archived",
    ]);
    for (let i = 0; i < MAIN_FLOW.length - 1; i++) {
      expect(canTransition(MAIN_FLOW[i]!, MAIN_FLOW[i + 1]!)).toBe(true);
    }
  });

  it("does not let a completed document go back to an editable state", () => {
    expect(canTransition("completed", "draft")).toBe(false);
    expect(canTransition("completed", "sent")).toBe(false);
    expect(isContentLocked("completed")).toBe(true);
    expect(isContentLocked("archived")).toBe(true);
    expect(isEditable("completed")).toBe(false);
  });

  it("treats declined, expired, cancelled and revoked as final", () => {
    for (const s of ["declined", "expired", "cancelled", "revoked"] as const) {
      expect(canTransition(s, "sent")).toBe(false);
      expect(canTransition(s, "draft")).toBe(false);
    }
  });

  it("only the system can mark a document completed, viewed, expired or failed", () => {
    expect(userCanSet("partially_signed", "completed")).toBe(false);
    expect(userCanSet("sent", "viewed")).toBe(false);
    expect(userCanSet("sent", "expired")).toBe(false);
    expect(userCanSet("prepared", "sent")).toBe(true);
    expect(userCanSet("completed", "revoked")).toBe(true);
  });

  it("requires a reason to cancel, revoke or decline", () => {
    expect(requiresReason("cancelled")).toBe(true);
    expect(requiresReason("revoked")).toBe(true);
    expect(requiresReason("declined")).toBe(true);
    expect(requiresReason("archived")).toBe(false);
  });

  it("enforces signing order when ordered signing is on", () => {
    const first = { sign_order: 1, status: "viewed" };
    const second = { sign_order: 2, status: "sent" };
    const all = [first, second];
    expect(isRecipientTurn(true, second, all)).toBe(false);
    expect(isRecipientTurn(true, first, all)).toBe(true);
    expect(isRecipientTurn(false, second, all)).toBe(true);
    const doneFirst = { sign_order: 1, status: "signed" };
    const done = [doneFirst, second];
    expect(isRecipientTurn(true, second, done)).toBe(true);
  });

  it("exposes a complete transition table for every lifecycle status", () => {
    expect(Object.keys(TRANSITIONS).length).toBe(12);
  });
});
