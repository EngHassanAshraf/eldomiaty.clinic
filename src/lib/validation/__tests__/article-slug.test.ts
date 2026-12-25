import { describe, it, expect } from "vitest";
import { slugify, isAutoSlug } from "../article";

describe("slugify", () => {
  it("keeps a normal English title", () => {
    expect(slugify("IVF Basics")).toBe("ivf-basics");
  });
  it("does not return a bare number", () => {
    expect(slugify("2")).toMatch(/^article-/);
  });
  it("falls back to a random token for Arabic", () => {
    expect(slugify("مقال عن الحقن المجهري")).toMatch(/^article-[a-z0-9]+$/);
  });
});

describe("isAutoSlug", () => {
  it("recognises a slug derived from the English title", () => {
    expect(isAutoSlug("ivf-basics", "IVF Basics")).toBe(true);
    expect(isAutoSlug("ivf-basics-2", "IVF Basics")).toBe(true);
  });
  it("recognises the random Arabic fallback", () => {
    expect(isAutoSlug("article-k3j9x2ab", null)).toBe(true);
  });
  it("leaves a slug typed by hand alone", () => {
    expect(isAutoSlug("my-custom-url", "IVF Basics")).toBe(false);
  });
});
