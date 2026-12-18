import { afterEach, describe, expect, it, vi } from "vitest";
import {
  appendTextToGoogleDocument,
  createGoogleDocument,
  DocsApiError,
  extractDocumentBlocks,
  extractDocumentPlainText,
  getDocumentEndIndex,
  getGoogleDocument,
  listGoogleDocs,
  replaceGoogleDocumentText,
  trashGoogleDocument,
  type GoogleDocument,
} from "@/lib/google-docs/api";
import { GOOGLE_WORKSPACE_SCOPES } from "@/lib/google-drive/auth";

const SAMPLE_DOC: GoogleDocument = {
  documentId: "doc-abc",
  title: "BOQ & Site Specs",
  revisionId: "rev-1",
  body: {
    content: [
      {
        startIndex: 1,
        endIndex: 18,
        paragraph: {
          paragraphStyle: { namedStyleType: "HEADING_1" },
          elements: [{ textRun: { content: "Concrete Works\n" } }],
        },
      },
      {
        startIndex: 18,
        endIndex: 42,
        paragraph: {
          paragraphStyle: { namedStyleType: "NORMAL_TEXT" },
          bullet: { listId: "list-a" },
          elements: [{ textRun: { content: "C35 ready-mix concrete\n" } }],
        },
      },
      {
        startIndex: 42,
        endIndex: 70,
        table: {
          tableRows: [
            {
              tableCells: [
                {
                  content: [{ paragraph: { elements: [{ textRun: { content: "Item" } }] } }],
                },
                {
                  content: [{ paragraph: { elements: [{ textRun: { content: "Qty" } }] } }],
                },
              ],
            },
          ],
        },
      },
    ],
  },
};

describe("Google Docs OAuth scopes & parser", () => {
  it("includes documents and documents.readonly scopes", () => {
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/documents");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/documents.readonly");
  });

  it("extracts headings, bullets, tables, plain text, and end index", () => {
    const blocks = extractDocumentBlocks(SAMPLE_DOC);
    expect(blocks).toEqual([
      { kind: "heading", level: 1, text: "Concrete Works" },
      { kind: "paragraph", text: "C35 ready-mix concrete", isBullet: true },
      { kind: "table", rows: [["Item", "Qty"]] },
    ]);

    expect(extractDocumentPlainText(SAMPLE_DOC)).toContain(
      "Concrete Works\nC35 ready-mix concrete",
    );
    expect(getDocumentEndIndex(SAMPLE_DOC)).toBe(70);
  });
});

describe("Google Docs REST client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists Google Docs via Drive MIME query and fetches document body", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            files: [
              {
                id: "doc-abc",
                name: "BOQ & Site Specs",
                mimeType: "application/vnd.google-apps.document",
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(SAMPLE_DOC), { status: 200 }));

    const list = await listGoogleDocs("tok", { query: "BOQ" });
    expect(list.docs).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("mimeType");

    const doc = await getGoogleDocument("tok", "doc-abc");
    expect(doc.documentId).toBe("doc-abc");
  });

  it("supports create, append, replace, and trash operations", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ documentId: "new-1", title: "Minutes" }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ documentId: "new-1" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ documentId: "new-1", title: "Minutes", revisionId: "rev-2" }),
          {
            status: 200,
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ documentId: "doc-abc" }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(SAMPLE_DOC), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ documentId: "doc-abc" }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(SAMPLE_DOC), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "doc-abc", trashed: true }), { status: 200 }),
      );

    const created = await createGoogleDocument("tok", "Minutes", "Opening line");
    expect(created.revisionId).toBe("rev-2");

    await appendTextToGoogleDocument("tok", "doc-abc", "Extra line", "rev-1");
    await replaceGoogleDocumentText("tok", SAMPLE_DOC, "Updated full content");
    await trashGoogleDocument("tok", "doc-abc");
    expect(fetchMock).toHaveBeenCalledTimes(8);
  });

  it("marks 401 responses as unauthorized DocsApiError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: "Token expired" } }), { status: 401 }),
    );

    await expect(getGoogleDocument("expired", "doc-1")).rejects.toMatchObject({
      name: "DocsApiError",
      status: 401,
      isUnauthorized: true,
    } satisfies Partial<DocsApiError>);
  });
});
