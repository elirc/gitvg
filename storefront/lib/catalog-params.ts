// 📘 [Author] The URL is the state for the listing (SPEC §4). This framework-free module owns the
// two halves of that contract: READING `searchParams` into a validated `{ page, sort, category }`,
// and WRITING that back into an `href`. It lives in `lib/` — no `next/*`, no React — so the server
// page, the client `SortSelect`, and the server `Pagination` all speak one vocabulary, and it is
// trivially unit-testable (see lib/catalog-params.test.ts).
//
// WHY a whitelist, not just a cast: `searchParams` is attacker-controlled text. `?sort=DROP TABLE`
// or `?page=-4` must not reach the query. `parseCatalogParams` clamps `page` to a positive integer
// and narrows `sort` to the three keys we support (anything else → the default). Normalizing at the
// edge is the same instinct as the money `money()` constructor: one guarded doorway in.

/** The sort options, in the order the `<select>` renders them. `value` is what lives in the URL. */
export const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

/** The default view: newest first, page 1, no category. Defaults are omitted from the URL so a
 *  fresh `/products` stays clean and the "default" link is unambiguous. */
export const DEFAULT_SORT: SortKey = "newest";

const SORT_KEYS: readonly SortKey[] = SORT_OPTIONS.map((o) => o.value);

function isSortKey(value: string): value is SortKey {
  return (SORT_KEYS as readonly string[]).includes(value);
}

/** The normalized list state a page renders from. */
export interface CatalogParams {
  /** 1-based; always ≥ 1 after parsing. The service clamps it further against the real page count. */
  readonly page: number;
  readonly sort: SortKey;
  readonly category?: string;
}

/** A single search-param value as Next hands it to a page: string, repeated, or absent. */
type RawParam = string | string[] | undefined;

function first(value: RawParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Read raw `searchParams` into a validated `CatalogParams`. Unknown/garbage `sort` falls back to
 * the default; a non-positive or non-numeric `page` becomes 1; an empty `category` becomes absent.
 */
export function parseCatalogParams(raw: {
  page?: RawParam;
  sort?: RawParam;
  category?: RawParam;
}): CatalogParams {
  const rawSort = first(raw.sort);
  const sort = rawSort && isSortKey(rawSort) ? rawSort : DEFAULT_SORT;

  const pageText = first(raw.page) ?? "";
  const parsedPage = /^\d+$/.test(pageText) ? Number(pageText) : NaN;
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const rawCategory = first(raw.category)?.trim();
  const category = rawCategory ? rawCategory : undefined;

  return { page, sort, category };
}

/**
 * Build a listing href from a partial state, omitting defaults (page 1, newest sort) so URLs stay
 * short and shareable. Deterministic key order (`category`, `sort`, `page`) keeps hrefs stable and
 * makes them easy to assert in tests.
 */
export function buildCatalogHref(params: Partial<CatalogParams>, pathname = "/products"): string {
  const search = new URLSearchParams();
  const normalized = parseCatalogParams({
    category: params.category, sort: params.sort, page: params.page === undefined ? undefined : String(params.page),
  });
  if (normalized.category) search.set("category", normalized.category);
  if (normalized.sort !== DEFAULT_SORT) search.set("sort", normalized.sort);
  if (normalized.page > 1) search.set("page", String(normalized.page));
  const qs = search.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
