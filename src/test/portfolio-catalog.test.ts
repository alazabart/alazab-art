import { describe, expect, it } from "vitest";
import {
  buildWhatsAppInquiryText,
  buildWhatsAppUrl,
  filterPortfolioItems,
  getFeaturedHeroItems,
  getModelSeriesSummary,
  getPortfolioCollections,
  getPortfolioItems,
  getPortfolioStats,
  toCloudinaryImageUrl,
} from "@/lib/portfolio/catalog";

describe("Portfolio Cloudinary Catalog", () => {
  it("parses all 2,766 Cloudinary assets and separates 2,609 images from 157 3D models", () => {
    const items = getPortfolioItems();
    const stats = getPortfolioStats();

    expect(items.length).toBe(2766);
    expect(stats.total).toBe(2766);
    expect(stats.images).toBe(2609);
    expect(stats.models3d).toBe(157);
    expect(stats.glbCount).toBe(156);
    expect(stats.collections).toBeGreaterThanOrEqual(9);
  });

  it("applies Cloudinary optimization transforms ONLY to raster images and never alters .glb/.3ds URLs", () => {
    const jpgUrl =
      "https://res.cloudinary.com/dxtrf2azn/image/upload/v1796061531/projects-0003_ugejkr.jpg";
    const optimized = toCloudinaryImageUrl(jpgUrl, 640, "auto");
    expect(optimized).toBe(
      "https://res.cloudinary.com/dxtrf2azn/image/upload/f_auto,q_auto,w_640,c_limit/v1796061531/projects-0003_ugejkr.jpg",
    );

    // Calling again should not double-inject transforms
    expect(toCloudinaryImageUrl(optimized, 640, "auto")).toBe(optimized);

    const glbUrl = "https://res.cloudinary.com/dxtrf2azn/image/upload/v1770161692/Sono_uc7nlt.glb";
    expect(toCloudinaryImageUrl(glbUrl, 640, "auto")).toBe(glbUrl);

    const threeDsUrl =
      "https://res.cloudinary.com/dxtrf2azn/image/upload/v1770161693/K_102_pfpkhv.3ds";
    expect(toCloudinaryImageUrl(threeDsUrl, 640, "auto")).toBe(threeDsUrl);
  });

  it("classifies real ALAZAB collections accurately with non-zero counts", () => {
    const collections = getPortfolioCollections();
    const map = new Map(collections.map((c) => [c.id, c.count]));

    expect(map.get("projects")).toBe(26);
    expect(map.get("spamakers")).toBe(357);
    expect(map.get("abuauf")).toBe(94);
    expect(map.get("safa")).toBe(97);
    expect(map.get("shelves")).toBe(91);
    expect(map.get("models3d")).toBe(157);
    expect((map.get("materials") ?? 0) >= 40).toBe(true);
    expect((map.get("alazab-works") ?? 0) >= 250).toBe(true);
  });

  it("groups 3D models into engineering series and supports search + filtering", () => {
    const items = getPortfolioItems();
    const series = getModelSeriesSummary();
    expect(series.length).toBeGreaterThan(5);
    expect(series[0]?.series).toBe("AM");
    expect(series[0]?.count).toBe(27);

    const filteredAM = filterPortfolioItems(items, {
      mediaMode: "model3d",
      collection: "models3d",
      modelSeries: "AM",
      query: "",
    });
    expect(filteredAM.length).toBe(27);
    expect(filteredAM.every((i) => i.isGlb)).toBe(true);

    const searchSono = filterPortfolioItems(items, {
      mediaMode: "all",
      collection: "all",
      query: "sono",
    });
    expect(searchSono.some((i) => i.code === "SONO" && i.isGlb)).toBe(true);
  });

  it("selects valid featured hero items and builds clean WhatsApp inquiry URLs", () => {
    const hero = getFeaturedHeroItems();
    expect(hero.primary?.kind).toBe("image");
    expect(hero.secondary.length).toBeGreaterThanOrEqual(2);
    expect(hero.spotlight3d?.isGlb).toBe(true);

    const selected = [hero.primary!, hero.spotlight3d!];
    const textAr = buildWhatsAppInquiryText(selected, true);
    expect(textAr).toContain(hero.primary!.code);
    expect(textAr).toContain(hero.spotlight3d!.code);

    const waUrl = buildWhatsAppUrl(selected, true);
    expect(waUrl.startsWith("https://wa.me/201004006620?text=")).toBe(true);
  });
});
