import { describe, it, expect } from "vitest";
import { parseCatalogParams, buildCatalogHref } from "@/lib/catalog-params";

// 🔍 [Reviewer] The URL is attacker-controlled text, so the parse is the guarded doorway: it must
// whitelist the sort and clamp the page. These are pure-function tests — the same discipline as
// `lib/money`.
describe("parseCatalogParams", () => {
  it("defaults to page 1, newest, no category on an empty query", () => {
    expect(parseCatalogParams({})).toEqual({ page: 1, sort: "newest", category: undefined });
  });

  it("keeps a valid sort and a positive page", () => {
    expect(parseCatalogParams({ page: "3", sort: "price_asc", category: "audio" })).toEqual({
      page: 3,
      sort: "price_asc",
      category: "audio",
    });
  });

  it("falls back to the default sort for an unknown value", () => {
    expect(parseCatalogParams({ sort: "cheapest" }).sort).toBe("newest");
    expect(parseCatalogParams({ sort: "🙈" }).sort).toBe("newest");
  });

  it("clamps a non-positive or non-numeric page to 1", () => {
    expect(parseCatalogParams({ page: "0" }).page).toBe(1);
    expect(parseCatalogParams({ page: "-4" }).page).toBe(1);
    expect(parseCatalogParams({ page: "banana" }).page).toBe(1);
  });

  it("treats an empty category as absent", () => {
    expect(parseCatalogParams({ category: "" }).category).toBeUndefined();
    expect(parseCatalogParams({ category: "   " }).category).toBeUndefined();
  });

  it("takes the first value when a param repeats", () => {
    expect(parseCatalogParams({ sort: ["price_desc", "newest"] }).sort).toBe("price_desc");
    expect(parseCatalogParams({ page: ["2", "5"] }).page).toBe(2);
  });
});

describe("buildCatalogHref", () => {
  it("omits defaults so a fresh listing URL stays clean", () => {
    expect(buildCatalogHref({})).toBe("/products");
    expect(buildCatalogHref({ page: 1, sort: "newest" })).toBe("/products");
  });

  it("serializes category, sort, and page in a stable order", () => {
    expect(buildCatalogHref({ category: "audio", sort: "price_asc", page: 2 })).toBe(
      "/products?category=audio&sort=price_asc&page=2",
    );
  });

  it("keeps the category when only paging", () => {
    expect(buildCatalogHref({ category: "bags", page: 3 })).toBe("/products?category=bags&page=3");
  });

  it("respects a custom pathname", () => {
    expect(buildCatalogHref({ sort: "price_desc" }, "/search")).toBe("/search?sort=price_desc");
  });
});


describe("strict page boundaries", () => {
  it.each(["2x", "1.5", "1e2", " 2", "+2", "", "0", "-2", "9007199254740992"])("rejects the entire invalid page %s", (page) => {
    expect(parseCatalogParams({ page }).page).toBe(1);
  });
  it("uses the first repeated value and accepts safe whole-number text", () => {
    expect(parseCatalogParams({ page: ["2x", "3"] }).page).toBe(1);
    expect(parseCatalogParams({ page: ["002", "3"] }).page).toBe(2);
    expect(parseCatalogParams({ page: "9007199254740991" }).page).toBe(Number.MAX_SAFE_INTEGER);
  });
  it("canonicalizes invalid numeric values and category whitespace in generated links", () => {
    for (const page of [Infinity, NaN, 1.5, -1, Number.MAX_SAFE_INTEGER + 1]) {
      expect(buildCatalogHref({ page, category: " audio " })).toBe("/products?category=audio");
    }
    expect(buildCatalogHref({ category: "  ", page: 2 })).toBe("/products?page=2");
  });
});
