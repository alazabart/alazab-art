import fs from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfflineIndicator } from "@/components/pwa/OfflineIndicator";
import { PWAInstallButton } from "@/components/pwa/PWAInstallButton";
import { LanguageProvider } from "@/lib/i18n";

interface WebManifest {
  id?: string;
  name?: string;
  short_name?: string;
  start_url?: string;
  scope?: string;
  display?: string;
  icons?: Array<{ src: string; sizes?: string; type?: string; purpose?: string }>;
}

describe("PWA Manifest, Icons & Service Worker files", () => {
  it("provides a compliant manifest.webmanifest with verified PNG icons", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const manifestPath = path.join(publicDir, "manifest.webmanifest");
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as WebManifest;
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.short_name?.length ?? 99).toBeLessThanOrEqual(12);

    const icons = manifest.icons ?? [];
    expect(icons.some((i) => i.sizes === "192x192" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
    expect(icons.some((i) => i.purpose === "any maskable")).toBe(false);

    for (const icon of icons) {
      const fileOnDisk = path.join(publicDir, icon.src.replace(/^\//, ""));
      expect(fs.existsSync(fileOnDisk)).toBe(true);
    }

    expect(fs.existsSync(path.join(publicDir, "apple-touch-icon.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "sw.js"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "offline.html"))).toBe(true);
  });
});

describe("PWA UI Components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, "standalone", {
      configurable: true,
      value: undefined,
    });
  });

  it("shows install button when beforeinstallprompt fires and calls prompt()", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    );

    render(
      <LanguageProvider>
        <PWAInstallButton />
      </LanguageProvider>,
    );

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = Object.assign(new Event("beforeinstallprompt"), {
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: "accepted" as const, platform: "web" }),
    });

    await act(async () => {
      window.dispatchEvent(installEvent);
    });

    const btn = screen.getByRole("button");
    expect(btn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(btn);
    });

    expect(promptMock).toHaveBeenCalledTimes(1);
  });

  it("hides install button when running in standalone mode", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("standalone"),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    );

    const { container } = render(
      <LanguageProvider>
        <PWAInstallButton />
      </LanguageProvider>,
    );

    expect(container.firstChild).toBeNull();
  });

  it("displays OfflineIndicator when the browser goes offline", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);

    render(
      <LanguageProvider>
        <OfflineIndicator />
      </LanguageProvider>,
    );

    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => {
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByRole("status")).toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    expect(screen.queryByRole("status")).toBeNull();
  });
});
