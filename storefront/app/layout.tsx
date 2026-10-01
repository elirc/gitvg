import type { Metadata } from "next";
import "./globals.css";

// The root layout — the one <html>/<body> for every route. It is a Server Component (no
// "use client"), so nothing here ships to the browser except the markup it produces.
//
// 📘 [Author] `metadataBase` is the absolute origin Next resolves RELATIVE metadata URLs against —
// notably the per-product Open Graph images (S03's `generateMetadata` emits `/images/...`). Without
// it, Next warns and falls back to `localhost`. It reads a deploy URL from the env with a local
// default, so a shared product link unfurls with an absolute image URL in prod. The `title.template`
// is why a product page's `<title>` becomes "Aurora Desk Lamp · Storefront".
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Storefront",
    template: "%s · Storefront",
  },
  description: "A production-shaped e-commerce storefront, built as a course.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
