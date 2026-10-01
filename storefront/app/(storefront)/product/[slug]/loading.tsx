// 📘 [Author] The detail route's loading state — Next renders it (inside a Suspense boundary it
// creates for you) while the page's `await`s are in flight. Its boxes echo the real layout: a
// square gallery beside a column of title/price/variant placeholders, so the page doesn't jump when
// the data lands (that jump is Cumulative Layout Shift — a Core Web Vitals penalty, tuned in S13).
export default function ProductDetailLoading() {
  return (
    <div className="space-y-12">
      <div className="h-4 w-48 animate-pulse rounded bg-muted" />

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-9 w-32 animate-pulse rounded bg-muted" />
          <div className="flex gap-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-10 w-24 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
          <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
        </div>
      </div>
    </div>
  );
}
