import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { buildCatalogHref, type SortKey } from "@/lib/catalog-params";

// 📘 [Author] Pagination as plain navigation — a Server Component of `<Link>`s, zero JS. Each page
// number is a link to the same listing with `?page=` changed and `?sort=`/`?category=` preserved
// (that preservation is why `buildCatalogHref` is the single URL builder). Numbered pages are the
// deliberate choice for a browsable catalog: a shopper can jump to page 3 and share it — a thing a
// cursor/"load more" feed cannot do (see the debate + ADR-0004; S13 revisits deep-page cost).
//
// 🔍 [Reviewer] The prev/next boundaries are rendered as disabled <span>s, not links — there is no
// "page 0" or "page N+1" to navigate to, so there should be no href to click. `aria-current="page"`
// marks the active number for assistive tech, not just colour.
export function Pagination({
  page,
  totalPages,
  sort,
  category,
}: {
  page: number;
  totalPages: number;
  sort: SortKey;
  category?: string;
}) {
  // Nothing to page through — render nothing (the grid stands alone).
  if (totalPages <= 1) return null;

  // The catalog is small, so we render every page number. A large catalog would window with an
  // ellipsis — a refinement the performance sprint (S13) can make when "page 400" is real.
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  const atStart = page <= 1;
  const atEnd = page >= totalPages;

  const link =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-3 text-sm transition-colors hover:bg-accent hover:text-accent-foreground";
  const active = "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground";
  const disabled = "pointer-events-none opacity-50";

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1.5">
      {atStart ? (
        <span aria-disabled="true" className={cn(link, disabled)}>
          <ChevronLeft className="size-4" aria-hidden="true" /> Previous
        </span>
      ) : (
        <Link rel="prev" href={buildCatalogHref({ page: page - 1, sort, category })} className={link}>
          <ChevronLeft className="size-4" aria-hidden="true" /> Previous
        </Link>
      )}

      <ol className="flex items-center gap-1">
        {pages.map((p) => (
          <li key={p}>
            <Link
              href={buildCatalogHref({ page: p, sort, category })}
              aria-label={`Page ${p}`}
              aria-current={p === page ? "page" : undefined}
              className={cn(link, p === page && active)}
            >
              {p}
            </Link>
          </li>
        ))}
      </ol>

      {atEnd ? (
        <span aria-disabled="true" className={cn(link, disabled)}>
          Next <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      ) : (
        <Link rel="next" href={buildCatalogHref({ page: page + 1, sort, category })} className={link}>
          Next <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
