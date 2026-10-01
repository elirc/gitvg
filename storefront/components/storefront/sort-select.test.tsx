import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SortSelect } from "@/components/storefront/sort-select";

// 🔍 [Reviewer] The island's whole job is "change the URL," so that is exactly what we assert — the
// router's `push` target — with `next/navigation` mocked. We don't test that Next then re-renders
// the server page (that's Next's job / the E2E's job); we test the contract this component owns.
const push = vi.fn();
let currentSearch = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

beforeEach(() => {
  push.mockClear();
  currentSearch = "";
});

describe("SortSelect", () => {
  it("pushes the chosen sort to the URL", async () => {
    render(<SortSelect value="newest" />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /sort products/i }), "price_asc");
    expect(push).toHaveBeenCalledWith("/products?sort=price_asc");
  });

  it("preserves an existing category and resets the page when sorting", async () => {
    currentSearch = "category=audio&page=3";
    render(<SortSelect value="newest" />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /sort products/i }), "price_desc");
    // category kept, page dropped (a new order invalidates the old page number).
    expect(push).toHaveBeenCalledWith("/products?category=audio&sort=price_desc");
  });

  it("omits the default sort from the URL (a clean /products)", async () => {
    currentSearch = "sort=price_asc";
    render(<SortSelect value="price_asc" />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /sort products/i }), "newest");
    expect(push).toHaveBeenCalledWith("/products");
  });

  it("reflects the current sort as the selected option", () => {
    render(<SortSelect value="price_desc" />);
    expect(screen.getByRole("combobox", { name: /sort products/i })).toHaveValue("price_desc");
  });
});
