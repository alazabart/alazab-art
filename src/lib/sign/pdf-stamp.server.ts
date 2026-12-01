import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { fitInside, placeRect, type PdfBox } from "./geometry";
import type { SignEnvelope, SignField } from "./types";

const PNG_DATA_URL_RE = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/;

export function sha256BufferHex(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

function decodePngDataUrl(dataUrl: string): Uint8Array | null {
  const match = PNG_DATA_URL_RE.exec(dataUrl.trim());
  if (!match?.[1]) return null;
  const buf = Buffer.from(match[1], "base64");
  // Verify PNG signature (89 50 4E 47 0D 0A 1A 0A)
  if (buf.length < 8 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null;
  }
  return new Uint8Array(buf);
}

function getEffectivePageBox(page: ReturnType<PDFDocument["getPages"]>[number]): PdfBox {
  const crop = page.getCropBox();
  if (crop && crop.width > 0 && crop.height > 0) {
    return { x: crop.x, y: crop.y, width: crop.width, height: crop.height };
  }
  const media = page.getMediaBox();
  return { x: media.x, y: media.y, width: media.width, height: media.height };
}

function sanitizeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, "").trim();
}

/**
 * Stamps all completed visual signatures, stamps, approval badges, text renders,
 * dates, checkmarks, document IDs, and verification QR codes onto a copy of the
 * original PDF and returns the flattened PDF bytes with its SHA-256 fingerprint.
 */
export async function flattenSignedPdf(opts: {
  originalBytes: Uint8Array;
  envelope: SignEnvelope;
  verifyOrigin: string;
}): Promise<{ bytes: Uint8Array; sha256: string }> {
  const pdfDoc = await PDFDocument.load(opts.originalBytes);
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  const { doc, fields } = opts.envelope;
  const safeOrigin = /^https?:\/\//i.test(opts.verifyOrigin)
    ? opts.verifyOrigin.replace(/\/+$/, "")
    : "https://alazab.art";
  const verifyUrl = `${safeOrigin}/verify/${encodeURIComponent(doc.verify_code)}`;

  let qrPngCache: Uint8Array | null = null;
  async function getQrPng(): Promise<Uint8Array> {
    if (qrPngCache) return qrPngCache;
    const buf = await QRCode.toBuffer(verifyUrl, {
      type: "png",
      width: 320,
      margin: 1,
      color: { dark: "#030957", light: "#FFFFFF" },
    });
    qrPngCache = new Uint8Array(buf);
    return qrPngCache;
  }

  for (const field of fields) {
    const page = pages[field.page - 1];
    if (!page) continue;

    const box = getEffectivePageBox(page);
    const rotation = page.getRotation().angle;
    const rect = { x: field.x, y: field.y, width: field.width, height: field.height };

    await drawFieldOnPage({
      pdfDoc,
      page,
      box,
      rotation,
      field,
      rect,
      docNo: doc.doc_no,
      helvetica,
      helveticaBold,
      getQrPng,
    });
  }

  pdfDoc.setTitle(doc.title);
  pdfDoc.setSubject(doc.doc_no);
  pdfDoc.setProducer("AZ-SIGN — ALAZAB ART");

  const finalBytes = await pdfDoc.save();
  const sha256 = sha256BufferHex(finalBytes);
  return { bytes: finalBytes, sha256 };
}

async function drawFieldOnPage(ctx: {
  pdfDoc: PDFDocument;
  page: ReturnType<PDFDocument["getPages"]>[number];
  box: PdfBox;
  rotation: number;
  field: SignField;
  rect: { x: number; y: number; width: number; height: number };
  docNo: string;
  helvetica: Awaited<ReturnType<PDFDocument["embedFont"]>>;
  helveticaBold: Awaited<ReturnType<PDFDocument["embedFont"]>>;
  getQrPng: () => Promise<Uint8Array>;
}) {
  const { pdfDoc, page, box, rotation, field, rect, docNo, helvetica, helveticaBold, getQrPng } =
    ctx;

  if (field.type === "qr") {
    const pngBytes = await getQrPng();
    const img = await pdfDoc.embedPng(pngBytes);
    const fitted = fitInside(rect, img.width, img.height);
    const placed = placeRect(fitted, box, rotation);
    page.drawImage(img, {
      x: placed.x,
      y: placed.y,
      width: placed.width,
      height: placed.height,
      rotate: degrees(placed.rotate),
    });
    return;
  }

  if (field.type === "doc_id") {
    const label = sanitizeAscii(docNo) || "AZ-SIGN";
    const fontSize = Math.max(7, Math.min(11, rect.height * 0.62));
    const placed = placeRect(rect, box, rotation);
    page.drawText(label, {
      x: placed.x + 2,
      y: placed.y + Math.max(2, (rect.height - fontSize) / 2),
      size: fontSize,
      font: helveticaBold,
      color: rgb(0.05, 0.11, 0.2),
      rotate: degrees(placed.rotate),
    });
    return;
  }

  if (field.type === "date") {
    const dateText = sanitizeAscii(field.value_text ?? "");
    if (!dateText) return;
    const fontSize = Math.max(7, Math.min(12, rect.height * 0.58));
    const placed = placeRect(rect, box, rotation);
    page.drawText(dateText, {
      x: placed.x + 2,
      y: placed.y + Math.max(2, (rect.height - fontSize) / 2),
      size: fontSize,
      font: helvetica,
      color: rgb(0.05, 0.11, 0.2),
      rotate: degrees(placed.rotate),
    });
    return;
  }

  if (field.type === "checkbox") {
    if (field.value_text !== "true") return;
    const placed = placeRect(rect, box, rotation);
    // Draw a clean checkmark glyph using vector strokes relative to the upright box
    const x0 = placed.x + rect.width * 0.18;
    const y0 = placed.y + rect.height * 0.48;
    const x1 = placed.x + rect.width * 0.44;
    const y1 = placed.y + rect.height * 0.2;
    const x2 = placed.x + rect.width * 0.84;
    const y2 = placed.y + rect.height * 0.78;
    const stroke = Math.max(1.4, Math.min(3, rect.width * 0.13));
    const green = rgb(0.1, 0.43, 0.27);
    page.drawLine({
      start: { x: x0, y: y0 },
      end: { x: x1, y: y1 },
      thickness: stroke,
      color: green,
    });
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness: stroke,
      color: green,
    });
    return;
  }

  if (field.value_image) {
    const pngBytes = decodePngDataUrl(field.value_image);
    if (!pngBytes) return;
    const img = await pdfDoc.embedPng(pngBytes);
    const fitted = fitInside(rect, img.width, img.height);
    const placed = placeRect(fitted, box, rotation);
    page.drawImage(img, {
      x: placed.x,
      y: placed.y,
      width: placed.width,
      height: placed.height,
      rotate: degrees(placed.rotate),
    });
    return;
  }

  if (field.value_text) {
    const ascii = sanitizeAscii(field.value_text);
    if (!ascii) return;
    const fontSize = Math.max(7, Math.min(12, rect.height * 0.58));
    const placed = placeRect(rect, box, rotation);
    page.drawText(ascii, {
      x: placed.x + 2,
      y: placed.y + Math.max(2, (rect.height - fontSize) / 2),
      size: fontSize,
      font: helvetica,
      color: rgb(0.05, 0.11, 0.2),
      rotate: degrees(placed.rotate),
    });
  }
}
