import { useState } from "react";
import { cn } from "../../lib/cn";
import type { Product } from "../../types";
import { Placeholder } from "../ui/Placeholder";

type Props = {
  product: Pick<Product, "images" | "colors" | "name">;
  index?: number;
  /** Show the second photo on hover (cards). */
  hoverSwap?: boolean;
  className?: string;
  priority?: boolean;
};

/** Product photo with graceful fallback to a tonal block if the image is missing or fails to load. */
export function ProductImage({ product, index = 0, hoverSwap, className, priority }: Props) {
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const src = product.images[index];
  const second = hoverSwap ? product.images[1] : undefined;
  const tone = product.colors[0]?.hex ?? "#d9cfc0";

  if (!src || failed[src]) {
    return <Placeholder tone={tone} className={cn("aspect-[3/4]", className)} />;
  }
  return (
    <div className={cn("relative aspect-[3/4] overflow-hidden bg-sand", className)}>
      <img
        src={src}
        alt={product.name}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        onError={() => setFailed((f) => ({ ...f, [src]: true }))}
        className={cn("size-full object-cover transition-transform duration-[900ms] ease-out-expo", second ? "" : "group-hover:scale-[1.03]")}
      />
      {second && !failed[second] && (
        <img
          src={second}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed((f) => ({ ...f, [second]: true }))}
          className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        />
      )}
    </div>
  );
}
