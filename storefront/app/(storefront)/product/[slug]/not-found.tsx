import Link from "next/link";
import { Button } from "@/components/ui/button";

// 📘 [Author] `notFound()` in the page throws to the nearest `not-found.tsx` — the honest UI for
// "no product at this slug" (a mistyped URL, a deleted product). On a dynamically-rendered page it
// carries a real HTTP 404; on a prerendered route (this one has `generateStaticParams`) an unknown
// slug is served as this page with a 200 — a "soft 404" the ⚠️ on page.tsx calls out and S14
// hardens. Either way it is NOT the error boundary (something broke) and NOT the empty state (a
// valid search with zero results): three different meanings, three different components.
export default function ProductNotFound() {
  return (
    <section className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Product not found</h1>
      <p className="text-muted-foreground">
        We couldn&apos;t find that product. It may have been removed, or the link may be wrong.
      </p>
      <Button asChild>
        <Link href="/products">Browse all products</Link>
      </Button>
    </section>
  );
}
