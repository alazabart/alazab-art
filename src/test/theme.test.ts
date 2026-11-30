import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, normalizeThemePreference, resolveTheme } from "@/lib/theme";

describe("Theme preference & resolution helpers", () => {
  it("defaults to professional Day Mode (light)", () => {
    expect(DEFAULT_THEME).toBe("light");
    expect(normalizeThemePreference(null)).toBe("light");
    expect(normalizeThemePreference("invalid")).toBe("light");
  });

  it("normalizes valid stored preferences", () => {
    expect(normalizeThemePreference("light")).toBe("light");
    expect(normalizeThemePreference("dark")).toBe("dark");
    expect(normalizeThemePreference("system")).toBe("system");
  });

  it("resolves explicit and system themes accurately", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});
