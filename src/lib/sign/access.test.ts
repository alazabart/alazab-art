import { describe, expect, it } from "vitest";
import { normalizedAuthClaimEmail } from "./access";

describe("normalizedAuthClaimEmail", () => {
  it("normalizes the authenticated email claim", () => {
    expect(normalizedAuthClaimEmail({ email: " Signer@Example.COM " })).toBe("signer@example.com");
  });

  it("does not grant email-based access without an authenticated email claim", () => {
    expect(normalizedAuthClaimEmail({})).toBe("");
    expect(normalizedAuthClaimEmail({ email: 123 })).toBe("");
  });
});