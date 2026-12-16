import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DRIVE_FOLDER_MIME,
  DriveApiError,
  escapeDriveQueryValue,
  formatDriveBytes,
  isDriveFolder,
  listDriveFiles,
} from "@/lib/google-drive/api";
import { GOOGLE_DRIVE_SCOPES } from "@/lib/google-drive/auth";

describe("Google Drive OAuth scopes", () => {
  it("includes all configured Drive scopes", () => {
    expect(GOOGLE_DRIVE_SCOPES).toHaveLength(13);
    expect(GOOGLE_DRIVE_SCOPES).toContain("https://www.googleapis.com/auth/drive");
    expect(GOOGLE_DRIVE_SCOPES).toContain("https://www.googleapis.com/auth/drive.file");
    expect(GOOGLE_DRIVE_SCOPES).toContain("https://www.googleapis.com/auth/drive.readonly");
    expect(GOOGLE_DRIVE_SCOPES).toContain(
      "https://www.googleapis.com/auth/drive.metadata.readonly",
    );
  });
});

describe("Google Drive REST helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("detects folders and formats file sizes", () => {
    expect(isDriveFolder({ mimeType: DRIVE_FOLDER_MIME })).toBe(true);
    expect(isDriveFolder({ mimeType: "application/pdf" })).toBe(false);
    expect(formatDriveBytes("2048")).toBe("2.0 KB");
    expect(formatDriveBytes("20480")).toBe("20 KB");
    expect(formatDriveBytes(undefined)).toBe("—");
    expect(escapeDriveQueryValue("Alazab's \\ Project")).toBe("Alazab\\'s \\\\ Project");
  });

  it("queries Drive v3 files with Bearer token and flags 401 unauthorized errors", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ files: [{ id: "1", name: "Plans.pdf", mimeType: "application/pdf" }] }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Invalid Credentials" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const ok = await listDriveFiles("tok_123", { folderId: "folder_abc" });
    expect(ok.files).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("https://www.googleapis.com/drive/v3/files?"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer tok_123" }),
      }),
    );

    await expect(listDriveFiles("expired_tok")).rejects.toMatchObject({
      name: "DriveApiError",
      status: 401,
      isUnauthorized: true,
    } satisfies Partial<DriveApiError>);
  });
});
