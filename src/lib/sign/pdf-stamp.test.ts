import { describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { flattenSignedPdf, sha256BufferHex } from "./pdf-stamp.server";
import type { SignEnvelope } from "./types";

// Valid 1x1 transparent PNG
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("flattenSignedPdf", () => {
  it("stamps signatures, stamps, dates, checkboxes, doc_id and QR on upright and rotated pages", async () => {
    const src = await PDFDocument.create();
    src.addPage([595, 842]);
    const page2 = src.addPage([595, 842]);
    page2.setRotation(degrees(90));
    const originalBytes = await src.save();
    const originalSha = sha256BufferHex(originalBytes);

    const now = "2026-11-30T10:00:00.000Z";
    const envelope: SignEnvelope = {
      doc: {
        id: "doc-test-1",
        owner_id: "user-1",
        title: "عقد تنفيذ أعمال",
        doc_no: "AZ-2026-0001",
        verify_code: "VERIFY1234",
        status: "completed",
        original_path: "_azsign/doc-test-1/original.pdf",
        original_sha256: originalSha,
        original_name: "contract.pdf",
        final_path: null,
        final_sha256: null,
        page_count: 2,
        sequential: true,
        message: null,
        expires_at: null,
        completed_at: now,
        last_actor: "أحمد العزب",
        last_status_reason: null,
        source: "az-sign",
        created_at: now,
        updated_at: now,
      },
      recipients: [
        {
          id: "rec-1",
          document_id: "doc-test-1",
          name: "أحمد العزب",
          email: "ahmed@alazab.example",
          phone: null,
          role: "signer",
          sign_order: 1,
          status: "signed",
          token: "a".repeat(64),
          can_use_company_stamp: true,
          viewed_at: now,
          signed_at: now,
          declined_at: null,
          decline_reason: null,
          created_at: now,
        },
      ],
      fields: [
        {
          id: "f-sig",
          document_id: "doc-test-1",
          recipient_id: "rec-1",
          type: "signature",
          page: 1,
          x: 60,
          y: 620,
          width: 150,
          height: 55,
          required: true,
          label: "توقيع",
          value_text: null,
          value_image: TINY_PNG_DATA_URL,
          filled_at: now,
        },
        {
          id: "f-stamp",
          document_id: "doc-test-1",
          recipient_id: "rec-1",
          type: "stamp",
          page: 1,
          x: 240,
          y: 620,
          width: 90,
          height: 90,
          required: false,
          label: null,
          value_text: null,
          value_image: TINY_PNG_DATA_URL,
          filled_at: now,
        },
        {
          id: "f-date",
          document_id: "doc-test-1",
          recipient_id: "rec-1",
          type: "date",
          page: 1,
          x: 60,
          y: 700,
          width: 110,
          height: 22,
          required: true,
          label: null,
          value_text: "2026-11-30",
          value_image: null,
          filled_at: now,
        },
        {
          id: "f-check",
          document_id: "doc-test-1",
          recipient_id: "rec-1",
          type: "checkbox",
          page: 2,
          x: 80,
          y: 80,
          width: 24,
          height: 24,
          required: true,
          label: null,
          value_text: "true",
          value_image: null,
          filled_at: now,
        },
        {
          id: "f-docid",
          document_id: "doc-test-1",
          recipient_id: null,
          type: "doc_id",
          page: 2,
          x: 120,
          y: 80,
          width: 120,
          height: 20,
          required: false,
          label: null,
          value_text: null,
          value_image: null,
          filled_at: null,
        },
        {
          id: "f-qr",
          document_id: "doc-test-1",
          recipient_id: null,
          type: "qr",
          page: 2,
          x: 420,
          y: 400,
          width: 72,
          height: 72,
          required: false,
          label: null,
          value_text: null,
          value_image: null,
          filled_at: null,
        },
      ],
      events: [],
    };

    const result = await flattenSignedPdf({
      originalBytes,
      envelope,
      verifyOrigin: "https://alazab.com",
    });

    expect(result.bytes.length).toBeGreaterThan(originalBytes.length);
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.sha256).toBe(sha256BufferHex(result.bytes));
    expect(result.sha256).not.toBe(originalSha);

    const parsed = await PDFDocument.load(result.bytes);
    expect(parsed.getPageCount()).toBe(2);
    expect(parsed.getTitle()).toBe("عقد تنفيذ أعمال");
  });
});
