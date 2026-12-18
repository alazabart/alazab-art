const DOCS_API_BASE = "https://docs.googleapis.com/v1";
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";

export const GOOGLE_DOC_MIME_TYPE = "application/vnd.google-apps.document";

export class DocsApiError extends Error {
  status: number;
  isUnauthorized: boolean;
  isForbidden: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DocsApiError";
    this.status = status;
    this.isUnauthorized = status === 401;
    this.isForbidden = status === 403;
  }
}

export interface DriveDocSummary {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  owners?: Array<{ displayName?: string; emailAddress?: string }>;
}

export interface DocsTextRun {
  content?: string;
}

export interface DocsParagraphElement {
  startIndex?: number;
  endIndex?: number;
  textRun?: DocsTextRun;
}

export interface DocsParagraph {
  elements?: DocsParagraphElement[];
  paragraphStyle?: {
    namedStyleType?: string;
  };
  bullet?: {
    listId?: string;
    nestingLevel?: number;
  };
}

export interface DocsTableCell {
  content?: DocsStructuralElement[];
}

export interface DocsTableRow {
  tableCells?: DocsTableCell[];
}

export interface DocsTable {
  rows?: number;
  columns?: number;
  tableRows?: DocsTableRow[];
}

export interface DocsStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: DocsParagraph;
  table?: DocsTable;
  sectionBreak?: Record<string, unknown>;
}

export interface GoogleDocument {
  documentId: string;
  title: string;
  revisionId?: string;
  body?: {
    content?: DocsStructuralElement[];
  };
}

export type DocumentPreviewBlock =
  | {
      kind: "heading";
      level: 1 | 2 | 3;
      text: string;
    }
  | {
      kind: "paragraph";
      text: string;
      isBullet: boolean;
    }
  | {
      kind: "table";
      rows: string[][];
    };

async function googleJsonFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Google Docs API error (${response.status})`;
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore non-json responses
    }
    throw new DocsApiError(message, response.status);
  }

  return (await response.json()) as T;
}

function paragraphText(paragraph?: DocsParagraph): string {
  if (!paragraph?.elements) return "";
  return paragraph.elements
    .map((el) => el.textRun?.content ?? "")
    .join("")
    .replace(/\n+$/g, "");
}

export function extractDocumentBlocks(
  doc: GoogleDocument | null | undefined,
): DocumentPreviewBlock[] {
  const content = doc?.body?.content ?? [];
  const blocks: DocumentPreviewBlock[] = [];

  for (const el of content) {
    if (el.paragraph) {
      const text = paragraphText(el.paragraph);
      if (!text.trim()) continue;
      const style = el.paragraph.paragraphStyle?.namedStyleType ?? "NORMAL_TEXT";
      if (style === "TITLE" || style === "HEADING_1") {
        blocks.push({ kind: "heading", level: 1, text });
      } else if (style === "SUBTITLE" || style === "HEADING_2") {
        blocks.push({ kind: "heading", level: 2, text });
      } else if (style.startsWith("HEADING_")) {
        blocks.push({ kind: "heading", level: 3, text });
      } else {
        blocks.push({
          kind: "paragraph",
          text,
          isBullet: Boolean(el.paragraph.bullet),
        });
      }
    } else if (el.table?.tableRows) {
      const rows = el.table.tableRows.map((row) =>
        (row.tableCells ?? []).map((cell) =>
          (cell.content ?? [])
            .map((cellEl) => paragraphText(cellEl.paragraph))
            .filter(Boolean)
            .join(" ")
            .trim(),
        ),
      );
      if (rows.length > 0) {
        blocks.push({ kind: "table", rows });
      }
    }
  }

  return blocks;
}

export function extractDocumentPlainText(doc: GoogleDocument | null | undefined): string {
  const content = doc?.body?.content ?? [];
  const lines: string[] = [];

  for (const el of content) {
    if (el.paragraph) {
      const raw = (el.paragraph.elements ?? []).map((e) => e.textRun?.content ?? "").join("");
      lines.push(raw);
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells ?? []).map((cell) =>
          (cell.content ?? [])
            .map((cellEl) => paragraphText(cellEl.paragraph))
            .filter(Boolean)
            .join(" "),
        );
        lines.push(`${cellTexts.join(" | ")}\n`);
      }
    }
  }

  return lines.join("").replace(/\n$/, "");
}

export function getDocumentEndIndex(doc: GoogleDocument | null | undefined): number {
  const content = doc?.body?.content ?? [];
  let maxEnd = 1;
  for (const el of content) {
    if (typeof el.endIndex === "number" && el.endIndex > maxEnd) {
      maxEnd = el.endIndex;
    }
  }
  return maxEnd;
}

export function googleDocWebUrl(documentId: string): string {
  return `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`;
}

export async function listGoogleDocs(
  accessToken: string,
  opts: { query?: string; pageToken?: string; pageSize?: number } = {},
): Promise<{ docs: DriveDocSummary[]; nextPageToken?: string }> {
  const clauses = [`mimeType = '${GOOGLE_DOC_MIME_TYPE}'`, "trashed = false"];
  if (opts.query?.trim()) {
    const escaped = opts.query.trim().replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(" and "),
    orderBy: "modifiedTime desc",
    pageSize: String(opts.pageSize ?? 30),
    fields:
      "nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink,owners(displayName,emailAddress))",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });
  if (opts.pageToken) {
    params.set("pageToken", opts.pageToken);
  }

  const data = await googleJsonFetch<{ files?: DriveDocSummary[]; nextPageToken?: string }>(
    `${DRIVE_API_BASE}/files?${params.toString()}`,
    accessToken,
  );
  return {
    docs: data.files ?? [],
    ...(data.nextPageToken ? { nextPageToken: data.nextPageToken } : {}),
  };
}

export async function getGoogleDocument(
  accessToken: string,
  documentId: string,
): Promise<GoogleDocument> {
  return googleJsonFetch<GoogleDocument>(
    `${DOCS_API_BASE}/documents/${encodeURIComponent(documentId)}`,
    accessToken,
  );
}

export async function createGoogleDocument(
  accessToken: string,
  title: string,
  initialText?: string,
): Promise<GoogleDocument> {
  const created = await googleJsonFetch<GoogleDocument>(`${DOCS_API_BASE}/documents`, accessToken, {
    method: "POST",
    body: JSON.stringify({ title: title.trim() }),
  });

  if (initialText?.trim()) {
    await googleJsonFetch(
      `${DOCS_API_BASE}/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      accessToken,
      {
        method: "POST",
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: initialText,
              },
            },
          ],
        }),
      },
    );
    return getGoogleDocument(accessToken, created.documentId);
  }

  return created;
}

export async function appendTextToGoogleDocument(
  accessToken: string,
  documentId: string,
  text: string,
  revisionId?: string,
): Promise<GoogleDocument> {
  const normalized = text.startsWith("\n") ? text : `\n${text}`;
  await googleJsonFetch(
    `${DOCS_API_BASE}/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              endOfSegmentLocation: { segmentId: "" },
              text: normalized,
            },
          },
        ],
        ...(revisionId ? { writeControl: { requiredRevisionId: revisionId } } : {}),
      }),
    },
  );
  return getGoogleDocument(accessToken, documentId);
}

export async function replaceGoogleDocumentText(
  accessToken: string,
  doc: GoogleDocument,
  newText: string,
): Promise<GoogleDocument> {
  const endIndex = getDocumentEndIndex(doc);
  const requests: Array<Record<string, unknown>> = [];

  // Google Docs bodies always terminate with a trailing newline at endIndex - 1 that cannot be deleted.
  if (endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: endIndex - 1,
        },
      },
    });
  }

  if (newText.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: newText,
      },
    });
  }

  if (requests.length > 0) {
    await googleJsonFetch(
      `${DOCS_API_BASE}/documents/${encodeURIComponent(doc.documentId)}:batchUpdate`,
      accessToken,
      {
        method: "POST",
        body: JSON.stringify({
          requests,
          ...(doc.revisionId ? { writeControl: { requiredRevisionId: doc.revisionId } } : {}),
        }),
      },
    );
  }

  return getGoogleDocument(accessToken, doc.documentId);
}

export async function trashGoogleDocument(accessToken: string, documentId: string): Promise<void> {
  await googleJsonFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(documentId)}?supportsAllDrives=true`,
    accessToken,
    {
      method: "PATCH",
      body: JSON.stringify({ trashed: true }),
    },
  );
}
