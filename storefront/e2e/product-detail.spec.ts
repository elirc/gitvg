import { test, expect } from "@playwright/test";

// S03's product detail page end-to-end: navigating in from the listing, the variant picker
// changing the price client-side, per-page SEO metadata, and a real 404 for a bad slug.

test("a listing card links through to the product detail page", async ({ page }) => {
  await page.goto("/products?category=lighting");
  await page.getByRole("heading", { name: "Aurora Desk Lamp" }).getByRole("link").click();

  await expect(page).toHaveURL(/\/product\/aurora-desk-lamp$/);
  await expect(page.getByRole("heading", { level: 1, name: "Aurora Desk Lamp" })).toBeVisible();
  // The breadcrumb links back to the category listing.
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Lighting" }),
  ).toBeVisible();
});

test("selecting a variant updates the displayed price", async ({ page }) => {
  // Solstice Smart Bulb: Single (E27) $12.00, 4-pack (E27) $39.00. Target the picker's price
  // element specifically ("$12.00" also appears in the price-varies note and related cards).
  await page.goto("/product/solstice-smart-bulb");
  const price = page.getByTestId("selected-price");
  await expect(price).toHaveText(/\$12\.00/);

  await page.getByRole("radio", { name: /4-pack/i }).click();
  await expect(price).toHaveText(/\$39\.00/);
});

test("the detail page carries per-product SEO metadata", async ({ page }) => {
  await page.goto("/product/aurora-desk-lamp");
  // generateMetadata sets the document title to the product name.
  await expect(page).toHaveTitle(/Aurora Desk Lamp/);
  // ...and an Open Graph title for shared links.
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Aurora Desk Lamp/);
});

test("an unknown slug renders the not-found page", async ({ page }) => {
  // `notFound()` renders not-found.tsx. (On this prerendered route it's served as a 200 soft-404 —
  // the trade-off the ⚠️ on page.tsx names; S14 hardens it to a real 404 status.) What a shopper
  // sees is what we assert: the not-found page and a way back to the catalog.
  await page.goto("/product/this-product-does-not-exist");
  await expect(page.getByRole("heading", { name: /product not found/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /browse all products/i })).toBeVisible();
});
