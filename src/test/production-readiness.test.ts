import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDaftraApiUrl, resolveDaftraSubdomain } from "@/lib/azdocs/daftra.server";
import { buildHealthPayload } from "@/routes/api/health";

const ROOT = process.cwd();

describe("Production Release v1.0.0 Readiness", () => {
  it("keeps local .env.example minimal with only Supabase connection and runtime settings", async () => {
    const { RUNTIME_ENV_KEYS } = await import("@/lib/config/env-schema");
    const envExample = readFileSync(resolve(ROOT, ".env.example"), "utf-8");
    const requiredBootstrapVars = [
      "SUPABASE_PROJECT_ID",
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "VITE_SUPABASE_PROJECT_ID",
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_PUBLISHABLE_KEY",
    ];

    for (const key of requiredBootstrapVars) {
      expect(envExample).toMatch(new RegExp(`^${key}=$`, "m"));
    }

    for (const managedKey of [
      "GEMINI_API_KEY",
      "AZURE_AI_FOUNDRY_ENDPOINT",
      "AZURE_AI_FOUNDRY_API_KEY",
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_ACCESS_TOKEN",
      "WHATSAPP_SALES_TO",
      "DAFTRA_API_KEY",
      "DAFTRA_WEBHOOK_SECRET",
      "NEXTCLOUD_PASSWORD",
    ] as const) {
      expect(RUNTIME_ENV_KEYS).toContain(managedKey);
      expect(envExample).not.toMatch(new RegExp(`^${managedKey}=`, "m"));
    }

    expect(envExample).toMatch(/^HOST=127\.0\.0\.1$/m);
    expect(envExample).toMatch(/^PORT=4100$/m);
    expect(envExample).not.toContain("LOVABLE_API_KEY");
    expect(envExample).not.toContain("UDC_DAFTRA_API_KEY");
  });

  it("builds direct Daftra API2 URLs for alazab-co and blocks unsafe subdomains or paths", () => {
    expect(resolveDaftraSubdomain()).toBe("alazab-co");
    expect(buildDaftraApiUrl("/invoices.json", { limit: 20 })).toBe(
      "https://alazab-co.daftra.com/api2/invoices.json?limit=20",
    );
    expect(() => resolveDaftraSubdomain("evil.com/path")).toThrow();
    expect(() => buildDaftraApiUrl("https://evil.com/invoices.json")).toThrow();
    expect(() => buildDaftraApiUrl("/../secret")).toThrow();
  });

  it("keeps public /api/health minimal and restricts detailed checks to local diagnostics", () => {
    const publicPayload = buildHealthPayload(false);
    expect(publicPayload.status).toBe("ok");
    expect(publicPayload.version).toBe("1.0.0");
    expect("checks" in publicPayload).toBe(false);

    const localPayload = buildHealthPayload(true);
    expect("checks" in localPayload && Boolean(localPayload.checks)).toBe(true);
  });

  it("includes production SEO files and the workspace hero asset", () => {
    expect(existsSync(resolve(ROOT, "metadata.json"))).toBe(true);
    expect(existsSync(resolve(ROOT, "public/robots.txt"))).toBe(true);
    expect(existsSync(resolve(ROOT, "public/sitemap.xml"))).toBe(true);
    expect(existsSync(resolve(ROOT, "public/images/alazab-workspace-hero.webp"))).toBe(true);

    const robots = readFileSync(resolve(ROOT, "public/robots.txt"), "utf-8");
    expect(robots).toContain("Allow: /portfolio");
    expect(robots).toContain("Allow: /estimate");
    expect(robots).toContain("Disallow: /files/");
    expect(robots).toContain("Disallow: /api/");

    const sitemap = readFileSync(resolve(ROOT, "public/sitemap.xml"), "utf-8");
    expect(sitemap).toContain("https://alazab.art/portfolio");
    expect(sitemap).toContain("https://alazab.art/estimate");
    expect(sitemap).toContain("https://alazab.art/verify");

    const gitignore = readFileSync(resolve(ROOT, ".gitignore"), "utf-8");
    expect(gitignore).toMatch(/^\.env$/m);
    expect(gitignore).toMatch(/^!\.env\.example$/m);
  });

  it("sets version 1.0.0, pnpm package manager, and self-hosted server build scripts in package.json without unused AI packages", () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf-8")) as {
      version?: string;
      packageManager?: string;
      scripts?: Record<string, string>;
      dependencies?: Record<string, string>;
      overrides?: Record<string, string>;
      pnpm?: { overrides?: Record<string, string> };
    };
    expect(pkg.version).toBe("1.0.0");
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+/);
    expect(pkg.overrides?.["rolldown"]).toBeUndefined();
    expect(pkg.overrides?.["fast-xml-parser"]).toBe("5.12.1");
    expect(pkg.pnpm).toBeUndefined();
    expect(existsSync(resolve(ROOT, ".npmrc"))).toBe(true);
    expect(existsSync(resolve(ROOT, "pnpm-lock.yaml"))).toBe(true);
    expect(pkg.scripts?.["release:check"]).toBeTruthy();
    expect(pkg.scripts?.["build"]).toBe("vite build");
    expect(pkg.scripts?.["build:server"]).toContain("NITRO_PRESET=node-server");
    expect(pkg.scripts?.["start:server"]).toContain(".output/server/index.mjs");
    expect(pkg.dependencies?.["ai"]).toBeUndefined();
    expect(pkg.dependencies?.["@ai-sdk/openai"]).toBeUndefined();
  });

  it("uses official company contact details and avoids browser window.confirm in core pages", () => {
    const indexSrc = readFileSync(resolve(ROOT, "src/components/pages/Index.tsx"), "utf-8");
    expect(indexSrc).not.toContain("+966 11 234 5678");
    expect(indexSrc).not.toContain("© 2025");

    for (const rel of [
      "src/components/pages/Settings.tsx",
      "src/components/pages/files/ProjectPage.tsx",
      "src/components/pages/sign/SignDocumentDetailPage.tsx",
    ]) {
      const content = readFileSync(resolve(ROOT, rel), "utf-8");
      expect(content).not.toContain("window.confirm");
      expect(content).not.toContain("window.prompt");
    }
  });

  it("includes company server deployment kit targeting /var/www/core/alazab-art, logrotate, and alazab.art domains", () => {
    const pm2Config = readFileSync(resolve(ROOT, "deploy/ecosystem.config.cjs"), "utf-8");
    const nginxConfig = readFileSync(resolve(ROOT, "deploy/nginx/alazab.art.conf"), "utf-8");
    const systemdUnit = readFileSync(resolve(ROOT, "deploy/alazab-core.service"), "utf-8");
    const deployScript = readFileSync(resolve(ROOT, "deploy/deploy.sh"), "utf-8");
    const logrotateConfig = readFileSync(resolve(ROOT, "deploy/logrotate-alazab-core"), "utf-8");

    expect(pm2Config).toContain("/var/www/core/alazab-art");
    expect(pm2Config).toContain('envFromFile.PORT || "4100"');
    expect(pm2Config).toContain(".output/server/index.mjs");

    expect(nginxConfig).toContain("alazab.art");
    expect(nginxConfig).toContain("www.alazab.art");
    expect(nginxConfig).toContain("127.0.0.1:4100");
    expect(nginxConfig).toContain("/var/www/core/alazab-art/.output/public");
    expect(nginxConfig).toContain("/var/www/core/alazab-art/.output/public/brand/");
    expect(nginxConfig).toContain("location = /sw.js");
    expect(nginxConfig).toContain("no-cache, no-store, must-revalidate");
    expect(nginxConfig).toContain("location = /manifest.webmanifest");

    expect(systemdUnit).toContain("WorkingDirectory=/var/www/core/alazab-art");
    expect(systemdUnit).toContain("EnvironmentFile=/var/www/core/alazab-art/.env");
    expect(systemdUnit).toContain("Environment=PORT=4100");

    expect(deployScript).toContain('APP_DIR="/var/www/core/alazab-art"');
    expect(deployScript).toContain('APP_PORT="${PORT:-4100}"');
    expect(deployScript).toContain("pnpm install --frozen-lockfile");
    expect(deployScript).toContain("pnpm run build:server");
    expect(deployScript).toContain('ESTIMATE_URL="http://127.0.0.1:${APP_PORT}/estimate"');
    expect(deployScript).toContain("--rollback");

    expect(logrotateConfig).toContain("/var/log/alazab-core/*.log");
  });
});
