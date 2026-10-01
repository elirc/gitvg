"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { SORT_OPTIONS, DEFAULT_SORT, type SortKey } from "@/lib/catalog-params";

// 📘 [Author] A tiny client island: the ONLY interactive part of the listing. It holds no state of
// its own — the URL is the state. On change it rewrites `?sort=` and pushes the new URL; the server
// page re-reads `searchParams` and re-queries. So sort is shareable and back-button-correct for
// free, exactly like the category filter (S02) and pagination — one pattern, three controls.
//
// GOTCHA: it reads the *live* `searchParams` and mutates a copy, so it preserves `?category=` (and
// anything else) instead of clobbering the URL. Changing the sort resets `page` to 1 — a new order
// makes "page 4 of the old order" meaningless.
export function SortSelect({ value }: { value: SortKey }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onSortChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value as SortKey;
    const params = new URLSearchParams(searchParams.toString());

    // Default sort is omitted from the URL so `/products` stays clean.
    if (next === DEFAULT_SORT) params.delete("sort");
    else params.set("sort", next);
    // A new sort order invalidates the current page number.
    params.delete("page");

    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sort</span>
      <select
        aria-label="Sort products"
        value={value}
        onChange={onSortChange}
        className="h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
