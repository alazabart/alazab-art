import { describe, expect, it } from "vitest";
import {
  RUNTIME_ENV_KEYS,
  isRuntimeEnvKey,
  maskEnvPreview,
  parseDotEnvImport,
} from "@/lib/config/env-schema";
import {
  decryptConfigPayload,
  encryptConfigPayload,
  getRuntimeEnvSync,
  invalidateRuntimeEnvCache,
} from "@/lib/config/env.server";

describe("Supabase-Managed Runtime Config", () => {
  it("encrypts and decrypts config payloads with AES-256-GCM and rejects wrong keys", () => {
    const secret = "test-service-role-key-0123456789abcdef";
    const envelope = encryptConfigPayload(
      {
        values: {
          GEMINI_API_KEY: "AIza-sample-value-1234",
          DAFTRA_SUBDOMAIN: "alazab-co",
        },
        entryUpdatedAt: {
          GEMINI_API_KEY: "2026-12-20T00:00:00.000Z",
        },
      },
      secret,
      "admin@alazab.art",
    );

    expect(envelope.alg).toBe("aes-256-gcm");
    expect(envelope.ciphertext).not.toContain("AIza-sample-value-1234");
    expect(envelope.ciphertext).not.toContain("alazab-co");

    const decrypted = decryptConfigPayload(envelope, secret);
    expect(decrypted.values.GEMINI_API_KEY).toBe("AIza-sample-value-1234");
    expect(decrypted.values.DAFTRA_SUBDOMAIN).toBe("alazab-co");

    expect(() => decryptConfigPayload(envelope, "wrong-service-role-key")).toThrow();
  });

  it("masks secrets while showing non-secret config values cleanly", () => {
    expect(maskEnvPreview("AIzaSyABCDEFGHIJK1234", true)).toBe("••••••1234");
    expect(maskEnvPreview("short", true)).toBe("••••••••");
    expect(maskEnvPreview("alazab-co", false)).toBe("alazab-co");
    expect(maskEnvPreview("", true)).toBe("");
  });

  it("imports only allowlisted service keys and skips local Supabase bootstrap or unknown keys", () => {
    const sample = [
      "# comment line",
      "SUPABASE_URL=https://example.supabase.co",
      "SUPABASE_SERVICE_ROLE_KEY=secret",
      "PORT=4100",
      'GEMINI_API_KEY="AIzaTestKey9999"',
      "DAFTRA_SUBDOMAIN='alazab-co'",
      "export NEXTCLOUD_URL=https://alazab.cloud",
      "UNKNOWN_RANDOM_KEY=should_skip",
      "EMPTY_KEY=",
    ].join("\n");

    const parsed = parseDotEnvImport(sample);
    expect(parsed.values).toEqual({
      GEMINI_API_KEY: "AIzaTestKey9999",
      DAFTRA_SUBDOMAIN: "alazab-co",
      NEXTCLOUD_URL: "https://alazab.cloud",
    });
    expect(parsed.skippedBootstrap).toEqual(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "PORT"]);
    expect(parsed.skippedUnknown).toEqual(["UNKNOWN_RANDOM_KEY", "EMPTY_KEY"]);
  });

  it("falls back to process.env when Supabase cache is empty and validates allowlist", () => {
    invalidateRuntimeEnvCache();
    expect(isRuntimeEnvKey("GEMINI_API_KEY")).toBe(true);
    expect(isRuntimeEnvKey("SUPABASE_SERVICE_ROLE_KEY")).toBe(false);
    expect(RUNTIME_ENV_KEYS).toContain("NEXTCLOUD_PASSWORD");

    const prev = process.env["DAFTRA_SUBDOMAIN"];
    try {
      process.env["DAFTRA_SUBDOMAIN"] = "test-tenant";
      expect(getRuntimeEnvSync("DAFTRA_SUBDOMAIN")).toBe("test-tenant");
    } finally {
      if (prev === undefined) delete process.env["DAFTRA_SUBDOMAIN"];
      else process.env["DAFTRA_SUBDOMAIN"] = prev;
    }
  });
});
