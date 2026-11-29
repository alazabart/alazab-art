import { describe, expect, it } from "vitest";
import { DOCUMENT_CATEGORIES } from "@/lib/documents/categories";
import { SYSTEM_TEMPLATES } from "@/lib/documents/templates";
import {
  buildEngineDocTags,
  buildInitialPayload,
  computeTableRows,
  computeTableSummary,
  evaluateFormula,
  generateDocRef,
  getEngineDocCategory,
  getEngineDocTemplateId,
  isEngineDocument,
  parseDocPayload,
  serializeDocPayload,
} from "@/lib/documents/engine";
import { buildDocxBytes, buildXlsxBytes } from "@/lib/documents/exporters";

describe("ALAZAB ART Documents Module — Categories & Templates", () => {
  it("defines all 12 lifecycle categories and provides at least one built-in template for each", () => {
    expect(DOCUMENT_CATEGORIES).toHaveLength(12);
    for (const cat of DOCUMENT_CATEGORIES) {
      const matching = SYSTEM_TEMPLATES.filter((t) => t.category === cat.id);
      expect(matching.length, `Category ${cat.id} should have templates`).toBeGreaterThan(0);
    }
  });

  it("assigns unique template IDs across all system templates", () => {
    const ids = new Set(SYSTEM_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(SYSTEM_TEMPLATES.length);
  });
});

describe("ALAZAB ART Documents Engine — Numbering, Formulas & Serialization", () => {
  it("generates standardized reference numbers", () => {
    const ref = generateDocRef({
      projectCode: "AZ-2026-001",
      templateCode: "ipc",
      sequence: 7,
      date: new Date("2026-06-15T00:00:00Z"),
    });
    expect(ref).toBe("AZ-AZ202600-IPC-2026-0007");
  });

  it("evaluates safe table formulas and computes VAT + Arabic words", () => {
    expect(evaluateFormula("qty*unitPrice", { qty: 12.5, unitPrice: 400 })).toBe(5000);
    expect(evaluateFormula("prevQty+currentQty", { prevQty: 10, currentQty: 5 })).toBe(15);
    expect(evaluateFormula("contract-deduction", { contract: 1000, deduction: 250 })).toBe(750);
    expect(evaluateFormula("process.exit(1)", {})).toBe(0);

    const boqTpl = SYSTEM_TEMPLATES.find((t) => t.id === "tpl-fin-boq")!;
    const table = boqTpl.tables[0]!;
    const rows = computeTableRows(table, [
      { item_no: "1", desc: "Marble flooring", unit: "m2", qty: 100, unitPrice: 1200, total: 0 },
    ]);
    expect(rows[0]?.["total"]).toBe(120000);

    const summary = computeTableSummary(table, rows, 14, "EGP");
    expect(summary.subtotal).toBe(120000);
    expect(summary.vatAmount).toBe(16800);
    expect(summary.grandTotal).toBe(136800);
    expect(summary.wordsAr).toContain("جنيه");
  });

  it("auto-fills project metadata and round-trips serialized payloads and tags", () => {
    const tpl = SYSTEM_TEMPLATES[0]!;
    const payload = buildInitialPayload({
      template: tpl,
      project: {
        id: "proj-1",
        code: "ZAYED1",
        name: "فيلا الشيخ زايد",
        client_name: "م. طارق المنصوري",
        location: "الشيخ زايد",
      },
      sequence: 3,
      userDisplayName: "Eng. Ahmed",
    });

    expect(payload.project.name).toBe("فيلا الشيخ زايد");
    expect(payload.party.name).toBe("م. طارق المنصوري");
    expect(payload.docNumber).toContain("ZAYED1");

    const tags = buildEngineDocTags(payload);
    expect(isEngineDocument({ tags })).toBe(true);
    expect(getEngineDocCategory({ tags })).toBe(tpl.category);
    expect(getEngineDocTemplateId({ tags })).toBe(tpl.id);

    const roundTrip = parseDocPayload(serializeDocPayload(payload));
    expect(roundTrip?.docNumber).toBe(payload.docNumber);
    expect(roundTrip?.project.id).toBe("proj-1");
  });
});

describe("ALAZAB ART Exporters — DOCX & XLSX OOXML Generation", () => {
  it("builds valid ZIP-packaged DOCX and XLSX binaries and neutralizes spreadsheet formula injection", () => {
    const boqTpl = SYSTEM_TEMPLATES.find((t) => t.id === "tpl-fin-boq")!;
    const payload = buildInitialPayload({
      template: boqTpl,
      project: {
        id: "p1",
        code: "AZ01",
        name: "Nile HQ",
        client_name: '=HYPERLINK("http://evil.example")',
        location: "New Cairo",
      },
    });

    const docx = buildDocxBytes(payload, boqTpl);
    const xlsx = buildXlsxBytes(payload, boqTpl);

    // PK\x03\x04 ZIP magic header
    expect(Array.from(docx.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(Array.from(xlsx.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);

    const docxText = new TextDecoder().decode(docx);
    expect(docxText).toContain("word/document.xml");
    expect(docxText).toContain("ALAZAB ART");

    const xlsxText = new TextDecoder().decode(xlsx);
    expect(xlsxText).toContain("xl/worksheets/sheet1.xml");
    // Formula-injection prefix must be neutralized with leading single quote (XML-escaped as &apos;)
    expect(xlsxText).toContain("&apos;=HYPERLINK");
  });
});
