import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Pagination } from "@/components/storefront/pagination";

// 🔍 [Reviewer] Pagination is a Server Component of links, so we assert the LINKS and the boundary
// affordances: the right hrefs (sort/category preserved), the active page marked, and prev/next
// rendered as disabled (non-link) at the ends. No router, no client — just markup a crawler and a
// keyboard user can both follow.
describe("Pagination", () => {
  it("renders nothing when there's a single page", () => {
    const { container } = render(<Pagination page={1} totalPages={1} sort="newest" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("marks the current page and disables Previous on the first page", () => {
    render(<Pagination page={1} totalPages={3} sort="newest" />);
    const nav = screen.getByRole("navigation", { name: /pagination/i });

    // The active page is a link with aria-current; page 2 is a normal link.
    expect(within(nav).getByRole("link", { name: "Page 1" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "href",
      "/products?page=2",
    );

    // Previous is disabled (not a link) at the start; Next is a link.
    expect(within(nav).queryByRole("link", { name: /previous/i })).toBeNull();
    expect(within(nav).getByRole("link", { name: /next/i })).toHaveAttribute("href", "/products?page=2");
  });

  it("disables Next on the last page and offers a Previous link", () => {
    render(<Pagination page={3} totalPages={3} sort="newest" />);
    const nav = screen.getByRole("navigation", { name: /pagination/i });
    expect(within(nav).queryByRole("link", { name: /next/i })).toBeNull();
    expect(within(nav).getByRole("link", { name: /previous/i })).toHaveAttribute(
      "href",
      "/products?page=2",
    );
  });

  it("preserves sort and category in every page link", () => {
    render(<Pagination page={1} totalPages={2} sort="price_asc" category="audio" />);
    const nav = screen.getByRole("navigation", { name: /pagination/i });
    expect(within(nav).getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "href",
      "/products?category=audio&sort=price_asc&page=2",
    );
  });
});
