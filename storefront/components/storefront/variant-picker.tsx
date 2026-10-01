"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatMoney, type Money } from "@/lib/money";
import { AddToCart } from "@/components/storefront/add-to-cart";

// 🔍 [Reviewer] The *picker* is the client island; the detail page around it stays a Server
// Component. It needs `useState` (which variant is selected) and an `onClick`, so it opts into
// "use client" — and nothing else on the page has to. Selecting a variant updates the displayed
// price and the (still-stubbed, S04) add-to-cart target. It receives already-mapped view-models as
// props (serializable `Money`, a boolean, the attributes record) — never a Prisma row, never a
// service import (a client component must not reach across the server boundary).
export interface VariantOption {
  id: string;
  name: string;
  price: Money;
  inStock: boolean;
  attributes: Record<string, unknown>;
}

export function VariantPicker({ variants }: { variants: VariantOption[] }) {
  // Default to the first in-stock variant, falling back to the first variant if all are sold out.
  const [selectedId, setSelectedId] = useState<string>(
    () => (variants.find((v) => v.inStock) ?? variants[0])?.id ?? "",
  );
  const selected = variants.find((v) => v.id === selectedId) ?? variants[0]!;

  return (
    <div className="space-y-5">
      <p
        className="text-3xl font-semibold tracking-tight"
        aria-live="polite"
        data-testid="selected-price"
      >
        <span className="sr-only">Price: </span>
        {formatMoney(selected.price)}
      </p>

      {variants.length > 1 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Variant: <span className="text-muted-foreground">{selected.name}</span>
          </legend>
          <div role="radiogroup" aria-label="Choose a variant" className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const isSelected = variant.id === selected.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={!variant.inStock}
                  onClick={() => setSelectedId(variant.id)}
                  className={cn(
                    "rounded-md border px-3 py-2 text-sm transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary ring-2 ring-ring"
                      : "border-input hover:bg-accent hover:text-accent-foreground",
                    !variant.inStock && "cursor-not-allowed opacity-50",
                  )}
                >
                  {variant.name}
                  {!variant.inStock && (
                    <span className="ml-1.5 text-xs text-muted-foreground">(sold out)</span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* The add-to-cart target follows the selection: its stock state is the selected variant's.
          Wiring it to a real, optimistic mutation is S04. */}
      <AddToCart inStock={selected.inStock} />
    </div>
  );
}
