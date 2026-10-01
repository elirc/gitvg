import Image from "next/image";
import { ImageOff } from "lucide-react";
import type { ProductImageView } from "@/server/services/catalog";

// 📘 [Author] The detail gallery — a Server Component (no state; the picker is the island). The
// cover image is the page's LCP, so it gets `priority` (opts out of lazy-loading) and a `sizes`
// that matches its layout: it fills half the width on desktop, full width on a phone. The
// thumbnails lazy-load. A product with no images (the seed ships one) falls back to a calm
// placeholder, never a broken <img>.
export function ProductGallery({ images, name }: { images: ProductImageView[]; name: string }) {
  const [cover, ...rest] = images;

  if (!cover) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-lg border bg-muted text-muted-foreground">
        <ImageOff className="size-10" aria-hidden="true" />
        <span className="sr-only">No image available for {name}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-lg border bg-muted">
        <Image
          src={cover.url}
          alt={cover.alt}
          fill
          sizes="(min-width: 1024px) 45vw, 100vw"
          priority
          className="object-cover"
        />
      </div>

      {rest.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {rest.map((image, i) => (
            <li
              key={`${image.url}-${i}`}
              className="relative aspect-square overflow-hidden rounded-md border bg-muted"
            >
              <Image
                src={image.url}
                alt={image.alt}
                fill
                sizes="(min-width: 1024px) 11vw, 25vw"
                className="object-cover"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
