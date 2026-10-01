import { test, expect } from "@playwright/test";

// S03's listing behavior end-to-end against the seeded catalog (24 products, 12 per page → 2
// pages): pagination that moves through the URL, and sort that reorders the grid. Like the other
// specs these assert behavior a shopper sees, and structure that doesn't depend on the exact
// default ordering.

test("pagination moves through pages via the URL", async ({ page }) => {
  await page.goto("/products");

  // The header reports the full count; the grid shows one page's worth.
  await expect(page.getByText("24 products")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(12);

  // Page 1: Previous is disabled (not a link), Next advances the URL.
  const pager = page.getByRole("navigation", { name: "Pagination" });
  await expect(pager.getByRole("link", { name: /previous/i })).toHaveCount(0);
  await pager.getByRole("link", { name: /next/i }).click();

  await expect(page).toHaveURL(/\/products\?page=2$/);
  await expect(page.getByRole("article")).toHaveCount(12); // the remaining 12

  // Page 2: Next is gone (last page), Previous returns to page 1.
  await expect(pager.getByRole("link", { name: /next/i })).toHaveCount(0);
  await page.getByRole("link", { name: "Page 1" }).click();
  await expect(page).toHaveURL(/\/products$/);
});

test("sort reorders the grid through the URL", async ({ page }) => {
  await page.goto("/products");

  // Sort high-to-low: the most expensive product (Resonant Over-Ear, $199.00) is guaranteed on
  // page 1 — it's the catalog maximum.
  await page.getByLabel("Sort products").selectOption("price_desc");
  await expect(page).toHaveURL(/sort=price_desc/);
  await expect(page.getByRole("heading", { name: "Resonant Over-Ear Headphones" })).toBeVisible();
  await expect(page.getByText("$199.00").first()).toBeVisible();

  // Sort low-to-high: the cheapest ($12.00) surfaces on page 1, and the $199 product drops off it.
  await page.getByLabel("Sort products").selectOption("price_asc");
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect(page.getByText("$12.00").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Resonant Over-Ear Headphones" })).toHaveCount(0);
});

test("an out-of-range page clamps to the last page (no 500)", async ({ page }) => {
  const response = await page.goto("/products?page=999");
  expect(response?.status()).toBeLessThan(400);
  // The pager shows page 2 as the current page (24 products / 12 = 2 pages).
  await expect(page.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
});
