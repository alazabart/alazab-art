import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  buildShortlistShareUrl,
  buildWhatsAppInquiryText,
  buildWhatsAppUrl,
  filterPortfolioItems,
  formatBytes,
  getPortfolioBootstrap,
  parseCloudinaryInventory,
  parseShortlistParam,
  resolveShortlistTokens,
  toCloudinaryImageUrl,
  type RawCloudinaryInventory,
} from "@/lib/portfolio/catalog";

const rawPath = path.resolve(process.cwd(), "src/assets/cloudinary_url.json");
const rawInventory = JSON.parse(fs.readFileSync(rawPath, "utf8")) as RawCloudinaryInventory;

describe("Portfolio Cloudinary v2 Catalog", () => {
  it("parses all 5,270 Cloudinary assets across 2 accounts and separates 4,962 images from 308 3D models", () => {
    const catalog = parseCloudinaryInventory(rawInventory);

    expect(catalog.items.length).toBe(5270);
    expect(catalog.stats.total).toBe(5270);
    expect(catalog.stats.images).toBe(4962);
    expect(catalog.stats.models3d).toBe(308);
    expect(catalog.stats.glbCount).toBe(307);
    expect(catalog.stats.accounts).toBe(2);
    expect(catalog.accountTrees.map((a) => a.cloudName).sort()).toEqual(["dn4ne1ep1", "dxtrf2azn"]);
  });

  it("matches the instant SSR bootstrap summary with the full inventory counts", () => {
    const bootstrap = getPortfolioBootstrap();
    expect(bootstrap.stats.total).toBe(5270);
    expect(bootstrap.stats.images).toBe(4962);
    expect(bootstrap.stats.models3d).toBe(308);
    expect(bootstrap.stats.glbCount).toBe(307);
    expect(bootstrap.hero.primary?.kind).toBe("image");
    expect(bootstrap.hero.secondary.length).toBe(2);
    expect(bootstrap.hero.spotlight3d?.isGlb).toBe(true);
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

  it("mirrors exact nested Cloudinary folder trees with rolled-up counts", () => {
    const catalog = parseCloudinaryInventory(rawInventory);

    const dnTree = catalog.accountTrees.find((a) => a.cloudName === "dn4ne1ep1");
    expect(dnTree).toBeDefined();
    const labanNode = dnTree?.folders.find((f) => f.path === "laban-alasfour");
    expect(labanNode?.directCount).toBe(75);
    expect(labanNode?.totalCount).toBe(75 + 174 + 146);
    expect(labanNode?.children.map((c) => c.path).sort()).toEqual([
      "laban-alasfour/3d",
      "laban-alasfour/fireplace",
    ]);

    const dxTree = catalog.accountTrees.find((a) => a.cloudName === "dxtrf2azn");
    const materialsNode = dxTree?.folders.find((f) => f.path === "materials");
    expect(materialsNode?.directCount).toBe(0);
    expect(materialsNode?.totalCount).toBe(76 + 66 + 217 + 28);
    expect(materialsNode?.children.map((c) => c.path).sort()).toEqual([
      "materials/marble",
      "materials/marble-a",
      "materials/wood-a",
      "materials/wood-s",
    ]);
  });

  it("filters recursively by parent folder, account, media kind, format, and query", () => {
    const catalog = parseCloudinaryInventory(rawInventory);

    const allMaterials = filterPortfolioItems(catalog.items, {
      mediaMode: "all",
      cloudName: "dxtrf2azn",
      folder: "materials",
      query: "",
    });
    expect(allMaterials.length).toBe(387);

    const laban3d = filterPortfolioItems(catalog.items, {
      mediaMode: "model3d",
      cloudName: "dn4ne1ep1",
      folder: "laban-alasfour/3d",
      query: "",
    });
    expect(laban3d.length).toBe(146);
    expect(laban3d.every((i) => i.isGlb)).toBe(true);

    const threeDsOnly = filterPortfolioItems(catalog.items, {
      mediaMode: "model3d",
      cloudName: "all",
      folder: "all",
      format: "3ds",
      query: "",
    });
    expect(threeDsOnly.length).toBe(1);
    expect(threeDsOnly[0]?.ext).toBe("3ds");
  });

  it("builds, parses, and resolves collision-free shareable shortlist URLs and WhatsApp links", () => {
    const catalog = parseCloudinaryInventory(rawInventory);
    const shortIds = new Set(catalog.items.map((i) => i.shortId));
    expect(shortIds.size).toBe(5270);

    const sample = [catalog.hero.primary!, catalog.hero.spotlight3d!];
    const shareUrl = buildShortlistShareUrl(sample, "https://alazab.art");
    expect(shareUrl).toContain("https://alazab.art/portfolio?shortlist=");

    const queryString = shareUrl.slice(shareUrl.indexOf("?"));
    const tokens = parseShortlistParam(queryString);
    expect(tokens.length).toBe(2);

    const resolved = resolveShortlistTokens(tokens, catalog.items);
    expect(resolved.map((i) => i.id)).toEqual(sample.map((i) => i.id));

    const textAr = buildWhatsAppInquiryText(sample, true, shareUrl);
    expect(textAr).toContain(sample[0]!.code);
    expect(textAr).toContain(shareUrl);

    const waUrl = buildWhatsAppUrl(sample, true, "201004006620", shareUrl);
    expect(waUrl.startsWith("https://wa.me/201004006620?text=")).toBe(true);
    expect(formatBytes(3513736)).toBe("3.4 MB");
  });
});
