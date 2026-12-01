import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Production Release v1.0.0 Readiness", () => {
  it("documents all required server and client environment variables in .env.example without secrets", () => {
    const envExample = readFileSync(resolve(ROOT, ".env.example"), "utf-8");
    const requiredVars = [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_PUBLISHABLE_KEY",
      "GEMINI_API_KEY",
      "LOVABLE_API_KEY",
      "AZURE_AI_FOUNDRY_ENDPOINT",
      "AZURE_AI_FOUNDRY_API_KEY",
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_ACCESS_TOKEN",
      "UDC_DAFTRA_API_KEY",
      "DAFTRA_WEBHOOK_SECRET",
    ];

    for (const key of requiredVars) {
      expect(envExample).toMatch(new RegExp(`^${key}=$`, "m"));
    }
  });

  it("includes production SEO, robots, sitemap, and metadata files", () => {
    expect(existsSync(resolve(ROOT, "metadata.json"))).toBe(true);
    expect(existsSync(resolve(ROOT, "public/robots.txt"))).toBe(true);
    expect(existsSync(resolve(ROOT, "public/sitemap.xml"))).toBe(true);

    const robots = readFileSync(resolve(ROOT, "public/robots.txt"), "utf-8");
    expect(robots).toContain("Allow: /portfolio");
    expect(robots).toContain("Disallow: /files/");
    expect(robots).toContain("Disallow: /api/");

    const sitemap = readFileSync(resolve(ROOT, "public/sitemap.xml"), "utf-8");
    expect(sitemap).toContain("https://alazab.art/portfolio");
    expect(sitemap).toContain("https://alazab.art/verify");
  });

  it("sets version 1.0.0 and self-hosted server build scripts in package.json", () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf-8")) as {
      version?: string;
      scripts?: Record<string, string>;
    };
    expect(pkg.version).toBe("1.0.0");
    expect(pkg.scripts?.["release:check"]).toBeTruthy();
    expect(pkg.scripts?.["build"]).toBe("vite build");
    expect(pkg.scripts?.["build:server"]).toContain("NITRO_PRESET=node-server");
    expect(pkg.scripts?.["start:server"]).toContain(".output/server/index.mjs");
  });

  it("includes company server deployment kit targeting /var/www/core and alazab.art domains", () => {
    const pm2Config = readFileSync(resolve(ROOT, "deploy/ecosystem.config.cjs"), "utf-8");
    const nginxConfig = readFileSync(resolve(ROOT, "deploy/nginx/alazab.art.conf"), "utf-8");
    const systemdUnit = readFileSync(resolve(ROOT, "deploy/alazab-core.service"), "utf-8");
    const deployScript = readFileSync(resolve(ROOT, "deploy/deploy.sh"), "utf-8");

    expect(pm2Config).toContain("/var/www/core");
    expect(pm2Config).toContain(".output/server/index.mjs");

    expect(nginxConfig).toContain("alazab.art");
    expect(nginxConfig).toContain("www.alazab.art");
    expect(nginxConfig).toContain("/var/www/core/.output/public");

    expect(systemdUnit).toContain("WorkingDirectory=/var/www/core");
    expect(systemdUnit).toContain("EnvironmentFile=/var/www/core/.env");

    expect(deployScript).toContain('APP_DIR="/var/www/core"');
    expect(deployScript).toContain("npm run build:server");
    expect(deployScript).toContain("--rollback");
  });
});
