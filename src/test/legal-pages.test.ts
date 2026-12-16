import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMPANY } from "@/lib/azdocs/company";
import {
  COOKIE_PREFERENCES_STORAGE_KEY,
  DEFAULT_COOKIE_PREFERENCES,
  LEGAL_DOCUMENTS,
  LEGAL_DOC_ORDER,
  loadCookiePreferences,
  resetCookiePreferencesStorage,
  saveCookiePreferences,
} from "@/lib/legal/policies";

describe("ALAZAB ART brand & legal suite", () => {
  it("exposes العزب ارت as the primary Arabic brand", () => {
    expect(COMPANY.brandAr).toBe("العزب ارت");
    expect(COMPANY.brandEn).toBe("ALAZAB ART");
    expect(COMPANY.domain).toBe("alazab.art");
  });

  it("provides bilingual sections for privacy, terms, cookies, and legal", () => {
    expect(LEGAL_DOC_ORDER).toEqual(["privacy", "terms", "cookies", "legal"]);
    for (const key of LEGAL_DOC_ORDER) {
      const doc = LEGAL_DOCUMENTS[key];
      expect(doc.path).toBe(`/${key}`);
      expect(doc.titleAr).toContain("العزب ارت");
      expect(doc.titleEn).toContain("ALAZAB ART");
      expect(doc.sections.length).toBeGreaterThanOrEqual(3);
      for (const section of doc.sections) {
        expect(section.paragraphsAr.length).toBeGreaterThan(0);
        expect(section.paragraphsEn.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("Cookie preferences storage helpers", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults safely and persists user preference updates", () => {
    expect(loadCookiePreferences()).toEqual(DEFAULT_COOKIE_PREFERENCES);

    saveCookiePreferences({
      essential: true,
      preferences: false,
      shortlist: false,
      updatedAt: "2026-12-16T10:00:00.000Z",
    });

    expect(window.localStorage.getItem(COOKIE_PREFERENCES_STORAGE_KEY)).toBeTruthy();
    expect(loadCookiePreferences()).toEqual({
      essential: true,
      preferences: false,
      shortlist: false,
      updatedAt: "2026-12-16T10:00:00.000Z",
    });

    const reset = resetCookiePreferencesStorage();
    expect(reset.preferences).toBe(true);
    expect(reset.shortlist).toBe(true);
    expect(loadCookiePreferences().preferences).toBe(true);
  });
});
