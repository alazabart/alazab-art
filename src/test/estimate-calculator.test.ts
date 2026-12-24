import { describe, expect, it } from "vitest";
import {
  buildEstimateSummary,
  calculateProjectEstimate,
  clampArea,
} from "@/lib/estimate/calculator";

describe("Architectural Project Estimate Calculator", () => {
  it("clamps invalid or extreme area inputs into safe bounds", () => {
    expect(clampArea(Number.NaN)).toBe(150);
    expect(clampArea(5)).toBe(20);
    expect(clampArea(99_999)).toBe(5000);
    expect(clampArea(245.4)).toBe(245);
  });

  it("produces ordered cost and timeline ranges with breakdown summing to 100%", () => {
    const res = calculateProjectEstimate({
      unitType: "apartment",
      condition: "core_shell",
      areaSqm: 160,
      tier: "super_lux",
      addons: ["design_3d"],
    });

    expect(res.areaSqm).toBe(160);
    expect(res.minTotal).toBeGreaterThan(0);
    expect(res.maxTotal).toBeGreaterThan(res.minTotal);
    expect(res.addonsMax).toBeGreaterThan(res.addonsMin);
    expect(res.durationWeeksMax).toBeGreaterThan(res.durationWeeksMin);
    const totalPercent = res.breakdown.reduce((sum, slice) => sum + slice.percent, 0);
    expect(totalPercent).toBe(100);
  });

  it("scales estimates appropriately by condition and unit type", () => {
    const base = calculateProjectEstimate({
      unitType: "apartment",
      condition: "core_shell",
      areaSqm: 200,
      tier: "super_lux",
      addons: [],
    });
    const villaRenovation = calculateProjectEstimate({
      unitType: "villa",
      condition: "renovation",
      areaSqm: 200,
      tier: "super_lux",
      addons: [],
    });
    const refresh = calculateProjectEstimate({
      unitType: "apartment",
      condition: "light_refresh",
      areaSqm: 200,
      tier: "super_lux",
      addons: [],
    });

    expect(villaRenovation.minTotal).toBeGreaterThan(base.minTotal);
    expect(refresh.maxTotal).toBeLessThan(base.minTotal);
  });

  it("builds readable Arabic and English WhatsApp/inquiry summaries", () => {
    const input = {
      unitType: "villa" as const,
      condition: "core_shell" as const,
      areaSqm: 320,
      tier: "ultra_lux" as const,
      addons: ["smart_home" as const],
    };
    const result = calculateProjectEstimate(input);
    const ar = buildEstimateSummary(input, result, "ar");
    const en = buildEstimateSummary(input, result, "en");

    expect(ar).toContain("فيلا / دوبلكس");
    expect(ar).toContain("320 م²");
    expect(ar).toContain("ألترا لوكس");
    expect(en).toContain("Villa / Duplex");
    expect(en).toContain("320 m²");
    expect(en).toContain("Ultra Lux");
  });
});
