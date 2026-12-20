import { describe, expect, it, vi } from "vitest";
import {
  buildObjectUrl,
  getNextcloudConfig,
  normalizeObjectKey,
  putObject,
} from "../../supabase/functions/_shared/nextcloud";

const validEnv = (overrides: Record<string, string | undefined> = {}) => {
  const vars: Record<string, string | undefined> = {
    NEXTCLOUD_URL: "https://alazab.cloud",
    NEXTCLOUD_USERNAME: "admin",
    NEXTCLOUD_PASSWORD: "app-password-example",
    NEXTCLOUD_WEBDAV_URL: "https://alazab.cloud/remote.php/dav/files/admin/",
    ...overrides,
  };
  return (name: string) => vars[name];
};

describe("Nextcloud WebDAV storage client", () => {
  it("loads config and derives WebDAV URL when omitted", () => {
    const cfg = getNextcloudConfig(validEnv({ NEXTCLOUD_WEBDAV_URL: undefined }));
    expect(cfg.baseUrl).toBe("https://alazab.cloud");
    expect(cfg.webdavUrl).toBe("https://alazab.cloud/remote.php/dav/files/admin/");
    expect(cfg.baseFolder).toBe("whatsapp-media");
  });

  it("rejects missing credentials, non-HTTPS URLs, and cross-origin WebDAV URLs", () => {
    expect(() => getNextcloudConfig(validEnv({ NEXTCLOUD_PASSWORD: "" }))).toThrow(
      /Nextcloud configuration is incomplete/,
    );
    expect(() => getNextcloudConfig(validEnv({ NEXTCLOUD_URL: "http://alazab.cloud" }))).toThrow(
      /https:\/\//,
    );
    expect(() =>
      getNextcloudConfig(
        validEnv({ NEXTCLOUD_WEBDAV_URL: "https://other.example.com/remote.php/dav/files/admin/" }),
      ),
    ).toThrow(/same origin/);
  });

  it("normalizes safe keys and blocks path traversal segments", () => {
    expect(normalizeObjectKey("/user-1/acc-2/2026/12/file name.jpg")).toEqual([
      "user-1",
      "acc-2",
      "2026",
      "12",
      "file name.jpg",
    ]);
    expect(() => normalizeObjectKey("../secret.txt")).toThrow(/Invalid object key segment/);
    expect(() => normalizeObjectKey("a/../b.jpg")).toThrow(/Invalid object key segment/);
    expect(() => normalizeObjectKey("")).toThrow(/must not be empty/);
  });

  it("creates parent folders with MKCOL (accepting 201 and 405) then uploads via PUT with Basic Auth", async () => {
    const cfg = getNextcloudConfig(validEnv());
    const calls: Array<{
      url: string;
      method: string;
      auth: string | null;
      redirect: RequestRedirect | undefined;
    }> = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        method,
        auth: headers.get("Authorization"),
        redirect: init?.redirect,
      });
      if (method === "MKCOL") {
        // Simulate root folder already exists (405) and child folders newly created (201)
        const status = url.endsWith("/whatsapp-media/") ? 405 : 201;
        return new Response(null, { status });
      }
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;

    const url = await putObject(
      cfg,
      "u1/a1/2026/12/m1-photo.jpg",
      new Uint8Array([1, 2, 3]),
      "image/jpeg",
      mockFetch,
    );

    expect(url).toBe(
      "https://alazab.cloud/remote.php/dav/files/admin/whatsapp-media/u1/a1/2026/12/m1-photo.jpg",
    );
    expect(url).toBe(buildObjectUrl(cfg, "u1/a1/2026/12/m1-photo.jpg"));
    expect(url).not.toContain("app-password-example");

    expect(calls.map((c) => c.method)).toEqual([
      "MKCOL",
      "MKCOL",
      "MKCOL",
      "MKCOL",
      "MKCOL",
      "PUT",
    ]);
    for (const c of calls) {
      expect(c.auth).toMatch(/^Basic /);
      expect(c.redirect).toBe("error");
    }
  });
});
