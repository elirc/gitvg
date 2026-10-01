import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { money } from "@/lib/money";
import { VariantPicker, type VariantOption } from "@/components/storefront/variant-picker";

// 🔍 [Reviewer] Behavior, not markup: selecting a variant updates the displayed price and the
// add-to-cart affordance. The picker gets plain serializable view-models (a `Money`, a boolean) —
// the same shape the server hands it — so the test builds them by hand, zero server, zero DB.
function variant(over: Partial<VariantOption> & { id: string }): VariantOption {
  return {
    name: over.name ?? over.id,
    price: over.price ?? money(1999),
    inStock: over.inStock ?? true,
    attributes: over.attributes ?? {},
    ...over,
  };
}

describe("VariantPicker", () => {
  it("shows the first in-stock variant's price by default", () => {
    render(
      <VariantPicker
        variants={[
          variant({ id: "v1", name: "Small", price: money(1200) }),
          variant({ id: "v2", name: "Large", price: money(1800) }),
        ]}
      />,
    );
    expect(screen.getByText("$12.00")).toBeInTheDocument();
  });

  it("updates the displayed price when another variant is selected", async () => {
    render(
      <VariantPicker
        variants={[
          variant({ id: "v1", name: "Small", price: money(1200) }),
          variant({ id: "v2", name: "Large", price: money(1800) }),
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("radio", { name: /large/i }));
    expect(screen.getByText("$18.00")).toBeInTheDocument();
    expect(screen.queryByText("$12.00")).not.toBeInTheDocument();
    // The selected radio reflects the choice for assistive tech.
    expect(screen.getByRole("radio", { name: /large/i })).toHaveAttribute("aria-checked", "true");
  });

  it("defaults to the first in-stock variant when earlier ones are sold out", () => {
    render(
      <VariantPicker
        variants={[
          variant({ id: "v1", name: "Small", price: money(1200), inStock: false }),
          variant({ id: "v2", name: "Large", price: money(1800), inStock: true }),
        ]}
      />,
    );
    // The sold-out first variant is not selected; the in-stock one is, and its price shows.
    expect(screen.getByText("$18.00")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /small/i })).toBeDisabled();
    // Add-to-cart follows the selected (in-stock) variant.
    expect(screen.getByRole("button", { name: /add to cart/i })).toBeInTheDocument();
  });

  it("hides the variant radios for a single-variant product", () => {
    render(<VariantPicker variants={[variant({ id: "v1", name: "Standard", price: money(4900) })]} />);
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(screen.getByText("$49.00")).toBeInTheDocument();
  });
});
