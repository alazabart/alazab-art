import { COMPANY } from "@/lib/azdocs/company";
import { getCategoryById } from "./categories";
import { computeTableRows, computeTableSummary, formatNumber } from "./engine";
import type { DocumentTemplate, StructuredDocumentPayload } from "./types";

/* ---------- Minimal Zero-Dependency Store-Mode ZIP Writer (for genuine DOCX & XLSX) ---------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZip(files: { path: string; content: string | Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const data = typeof file.content === "string" ? encoder.encode(file.content) : file.content;
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // store (uncompressed)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const total = offset + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function xmlEsc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/* ---------- Genuine DOCX Export (OOXML WordprocessingML) ---------- */

function docxParagraph(
  text: string,
  opts?: {
    bold?: boolean;
    size?: number;
    color?: string;
    rtl?: boolean;
    align?: string;
    fill?: string;
  },
): string {
  const rtlXml = opts?.rtl ? "<w:bidi/>" : "";
  const alignXml = opts?.align ? `<w:jc w:val="${opts.align}"/>` : "";
  const shdXml = opts?.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : "";
  const sz = (opts?.size ?? 11) * 2;
  const rPr = [
    `<w:rFonts w:ascii="DIN Next LT Arabic" w:hAnsi="DIN Next LT Arabic" w:cs="DIN Next LT Arabic"/>`,
    opts?.bold ? "<w:b/><w:bCs/>" : "",
    opts?.color ? `<w:color w:val="${opts.color}"/>` : "",
    `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`,
    opts?.rtl ? "<w:rtl/>" : "",
  ].join("");
  return `<w:p><w:pPr>${rtlXml}${alignXml}${shdXml}<w:spacing w:after="100"/></w:pPr><w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;
}

function docxTable(headers: string[], rows: string[][], rtl: boolean): string {
  const tblPr = `<w:tblPr><w:tblW w:w="9500" w:type="dxa"/>${rtl ? "<w:bidiVisual/>" : ""}<w:tblBorders><w:top w:val="single" w:sz="4" w:color="030957"/><w:bottom w:val="single" w:sz="4" w:color="030957"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideV w:val="single" w:sz="4" w:color="CBD5E1"/></w:tblBorders></w:tblPr>`;
  const headRow = `<w:tr>${headers
    .map(
      (h) =>
        `<w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="030957"/></w:tcPr>${docxParagraph(h, { bold: true, size: 10, color: "FFFFFF", rtl })}</w:tc>`,
    )
    .join("")}</w:tr>`;
  const bodyRows = rows
    .map(
      (r) =>
        `<w:tr>${r
          .map((cell) => `<w:tc>${docxParagraph(cell, { size: 10, rtl })}</w:tc>`)
          .join("")}</w:tr>`,
    )
    .join("");
  return `<w:tbl>${tblPr}${headRow}${bodyRows}</w:tbl>`;
}

export function buildDocxBytes(
  payload: StructuredDocumentPayload,
  template: DocumentTemplate,
): Uint8Array {
  const isAr = payload.lang === "ar";
  const cat = getCategoryById(payload.category);
  const parts: string[] = [];

  parts.push(
    docxParagraph(
      `ALAZAB ART — ${isAr ? (cat?.ar ?? payload.category) : (cat?.en ?? payload.category)}`,
      {
        bold: true,
        size: 12,
        color: "FFB900",
        rtl: isAr,
        fill: "030957",
        align: "center",
      },
    ),
  );
  parts.push(
    docxParagraph(payload.title, {
      bold: true,
      size: 16,
      color: "030957",
      rtl: isAr,
      align: "center",
    }),
  );

  // Metadata table
  parts.push(
    docxTable(
      isAr ? ["البيان", "القيمة"] : ["Field", "Value"],
      [
        [isAr ? "الرقم المرجعي" : "Document Ref.", payload.docNumber],
        [isAr ? "الإصدار" : "Revision", payload.revision],
        [isAr ? "تاريخ الإصدار" : "Issue Date", payload.issueDate],
        [isAr ? "المشروع" : "Project", `${payload.project.name} (${payload.project.code || "—"})`],
        [
          isAr ? "العميل / الجهة" : "Client / Party",
          payload.party.name || payload.project.clientName || "—",
        ],
        [isAr ? "الموقع" : "Location", payload.project.location || "—"],
      ],
      isAr,
    ),
  );

  // Dynamic fields
  if (template.fields.length > 0) {
    parts.push(
      docxParagraph(isAr ? "بيانات المستند" : "Document Details", {
        bold: true,
        size: 13,
        color: "030957",
        rtl: isAr,
      }),
    );
    const fieldRows = template.fields.map((f) => {
      const raw = payload.values[f.key];
      let display = String(raw ?? "—");
      if (f.type === "select" && f.options) {
        const match = f.options.find((o) => o.value === raw);
        if (match) display = isAr ? match.ar : match.en;
      } else if (f.type === "currency") {
        display = `${formatNumber(Number(raw ?? 0))} ${payload.currency}`;
      }
      return [isAr ? f.labelAr : f.labelEn, display];
    });
    parts.push(docxTable(isAr ? ["الحقل", "التفاصيل"] : ["Field", "Details"], fieldRows, isAr));
  }

  // Dynamic tables
  for (const tbl of template.tables) {
    const rawRows = payload.tables[tbl.id] ?? [];
    const rows = computeTableRows(tbl, rawRows);
    parts.push(
      docxParagraph(isAr ? tbl.titleAr : tbl.titleEn, {
        bold: true,
        size: 13,
        color: "030957",
        rtl: isAr,
      }),
    );
    const headers = tbl.columns.map((c) => (isAr ? c.labelAr : c.labelEn));
    const tableBody = rows.map((r) =>
      tbl.columns.map((c) => {
        const val = r[c.key];
        if (c.type === "currency" || c.type === "computed") {
          return formatNumber(Number(val ?? 0));
        }
        return String(val ?? "");
      }),
    );
    parts.push(docxTable(headers, tableBody.length ? tableBody : [headers.map(() => "—")], isAr));

    if (tbl.showTotals && tbl.totalColumnKey) {
      const summary = computeTableSummary(tbl, rows, payload.vatRate, payload.currency);
      const totalsRows: string[][] = [
        [
          isAr ? "الإجمالي قبل الضريبة" : "Subtotal",
          `${formatNumber(summary.subtotal)} ${payload.currency}`,
        ],
      ];
      if (tbl.enableVat) {
        totalsRows.push([
          isAr ? `ضريبة القيمة المضافة (${payload.vatRate}%)` : `VAT (${payload.vatRate}%)`,
          `${formatNumber(summary.vatAmount)} ${payload.currency}`,
        ]);
      }
      totalsRows.push([
        isAr ? "الإجمالي النهائي" : "Grand Total",
        `${formatNumber(summary.grandTotal)} ${payload.currency}`,
      ]);
      if (summary.wordsAr) {
        totalsRows.push([isAr ? "المبلغ كتابة" : "Amount in Words", summary.wordsAr]);
      }
      parts.push(
        docxTable(isAr ? ["الملخص المالي", "المبلغ"] : ["Summary", "Amount"], totalsRows, isAr),
      );
    }
  }

  // Notes
  if (payload.notes.trim()) {
    parts.push(
      docxParagraph(isAr ? "ملاحظات وشروط إضافية" : "Notes & Conditions", {
        bold: true,
        size: 12,
        color: "030957",
        rtl: isAr,
      }),
    );
    parts.push(docxParagraph(payload.notes, { size: 10, rtl: isAr }));
  }

  // Signatures
  if (payload.signatures.length > 0) {
    parts.push(
      docxParagraph(isAr ? "الاعتمادات والتوقيعات" : "Approvals & Signatures", {
        bold: true,
        size: 12,
        color: "030957",
        rtl: isAr,
      }),
    );
    parts.push(
      docxTable(
        isAr ? ["الصفة", "الاسم", "الحالة", "التاريخ"] : ["Role", "Name", "Status", "Date"],
        payload.signatures.map((s) => [
          isAr ? s.roleAr : s.roleEn,
          s.name || "________________",
          s.status,
          s.signedAt || "____/____/____",
        ]),
        isAr,
      ),
    );
  }

  parts.push(
    docxParagraph(
      `ALAZAB ART | ${COMPANY.address} | ${COMPANY.email} | ${COMPANY.phone} | Tax: ${COMPANY.taxNumber}`,
      { size: 9, color: "64748B", align: "center" },
    ),
  );

  // Page size in twips: A4 = 11906 x 16838, A3 = 16838 x 23811
  const isA3 = payload.paperSize === "A3";
  const baseW = isA3 ? 16838 : 11906;
  const baseH = isA3 ? 23811 : 16838;
  const pgW = payload.orientation === "landscape" ? baseH : baseW;
  const pgH = payload.orientation === "landscape" ? baseW : baseH;
  const orientAttr = payload.orientation === "landscape" ? ` w:orient="landscape"` : "";

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${parts.join("\n")}
    <w:sectPr>
      <w:pgSz w:w="${pgW}" w:h="${pgH}"${orientAttr}/>
      <w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return createZip([
    { path: "[Content_Types].xml", content: contentTypes },
    { path: "_rels/.rels", content: rootRels },
    { path: "word/document.xml", content: documentXml },
  ]);
}

/* ---------- Genuine XLSX Export (OOXML SpreadsheetML) ---------- */

function colLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function xlsxRowXml(rowIdx: number, cells: (string | number)[]): string {
  const inner = cells
    .map((val, ci) => {
      const ref = `${colLetter(ci)}${rowIdx}`;
      if (typeof val === "number" && Number.isFinite(val)) {
        return `<c r="${ref}"><v>${val}</v></c>`;
      }
      // Neutralize spreadsheet formula injection on string cells
      const safeStr = String(val ?? "").replace(/^([=+\-@])/, "'$1");
      return `<c r="${ref}" t="inlineStr"><is><t>${xmlEsc(safeStr)}</t></is></c>`;
    })
    .join("");
  return `<row r="${rowIdx}">${inner}</row>`;
}

export function buildXlsxBytes(
  payload: StructuredDocumentPayload,
  template: DocumentTemplate,
): Uint8Array {
  const isAr = payload.lang === "ar";
  const cat = getCategoryById(payload.category);
  const rows: (string | number)[][] = [
    ["ALAZAB ART — Document Export", payload.docNumber, payload.revision],
    [isAr ? "عنوان المستند" : "Title", payload.title],
    [
      isAr ? "التصنيف" : "Category",
      isAr ? (cat?.ar ?? payload.category) : (cat?.en ?? payload.category),
    ],
    [isAr ? "المشروع" : "Project", payload.project.name, payload.project.code],
    [isAr ? "العميل / الجهة" : "Client / Party", payload.party.name || payload.project.clientName],
    [isAr ? "تاريخ الإصدار" : "Issue Date", payload.issueDate],
    [],
  ];

  if (template.fields.length > 0) {
    rows.push([isAr ? "بيانات المستند" : "Document Fields"]);
    for (const f of template.fields) {
      const raw = payload.values[f.key];
      rows.push([isAr ? f.labelAr : f.labelEn, typeof raw === "number" ? raw : String(raw ?? "")]);
    }
    rows.push([]);
  }

  for (const tbl of template.tables) {
    rows.push([isAr ? tbl.titleAr : tbl.titleEn]);
    rows.push(tbl.columns.map((c) => (isAr ? c.labelAr : c.labelEn)));
    const computed = computeTableRows(tbl, payload.tables[tbl.id] ?? []);
    for (const r of computed) {
      rows.push(
        tbl.columns.map((c) => {
          const val = r[c.key];
          if (c.type === "number" || c.type === "currency" || c.type === "computed") {
            const num = Number(val ?? 0);
            return Number.isFinite(num) ? num : 0;
          }
          return String(val ?? "");
        }),
      );
    }
    if (tbl.showTotals && tbl.totalColumnKey) {
      const summary = computeTableSummary(tbl, computed, payload.vatRate, payload.currency);
      rows.push([isAr ? "الإجمالي الفرعي" : "Subtotal", summary.subtotal, payload.currency]);
      if (tbl.enableVat) {
        rows.push([
          isAr ? `الضريبة (${payload.vatRate}%)` : `VAT (${payload.vatRate}%)`,
          summary.vatAmount,
          payload.currency,
        ]);
      }
      rows.push([isAr ? "الإجمالي النهائي" : "Grand Total", summary.grandTotal, payload.currency]);
    }
    rows.push([]);
  }

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0"${isAr ? ' rightToLeft="1"' : ""}/>
  </sheetViews>
  <sheetData>
    ${rows.map((r, i) => xlsxRowXml(i + 1, r)).join("\n")}
  </sheetData>
</worksheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="ALAZAB_DOC" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  return createZip([
    { path: "[Content_Types].xml", content: contentTypes },
    { path: "_rels/.rels", content: rootRels },
    { path: "xl/workbook.xml", content: workbookXml },
    { path: "xl/_rels/workbook.xml.rels", content: wbRels },
    { path: "xl/worksheets/sheet1.xml", content: sheetXml },
  ]);
}

function triggerDownload(bytes: Uint8Array, fileName: string, mimeType: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDocumentDocx(
  payload: StructuredDocumentPayload,
  template: DocumentTemplate,
) {
  const bytes = buildDocxBytes(payload, template);
  const safeName = `${payload.docNumber || "ALAZAB-DOC"}-${payload.revision}.docx`;
  triggerDownload(
    bytes,
    safeName,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
}

export function downloadDocumentXlsx(
  payload: StructuredDocumentPayload,
  template: DocumentTemplate,
) {
  const bytes = buildXlsxBytes(payload, template);
  const safeName = `${payload.docNumber || "ALAZAB-DOC"}-${payload.revision}.xlsx`;
  triggerDownload(
    bytes,
    safeName,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}
