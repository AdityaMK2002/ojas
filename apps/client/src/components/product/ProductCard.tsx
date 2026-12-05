import { Heart } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "../../data/mock";
import { cn } from "../../lib/cn";
import { formatINR } from "../../lib/format";
import { Placeholder } from "../ui/Placeholder";

export function ProductCard({ product }: { product: Product }) {
  const [liked, setLiked] = useState(false);
  const [swatch, setSwatch] = useState(0);
  const active = product.swatches[swatch] ?? product.swatches[0];
  const onSale = product.compareAt !== undefined;

  return (
    <article className="group">
      <div className="relative">
        <Link to={`/product/${product.slug}`} aria-label={product.name}>
          <Placeholder
            tone={active?.hex ?? product.tone}
            className="aspect-[3/4] transition-[filter] duration-700 ease-out-expo group-hover:brightness-95"
          />
        </Link>

        {product.badge && (
          <span
            className={cn(
              "label absolute left-3 top-3 bg-paper px-2.5 py-1 text-[0.625rem]",
              product.badge !== "New" && "text-clay",
            )}
          >
            {product.badge}
          </span>
        )}

        <button
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-paper/80 backdrop-blur transition-transform hover:scale-110"
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={liked}
          onClick={() => setLiked((v) => !v)}
        >
          <Heart size={17} strokeWidth={1.5} className={cn(liked && "fill-ink")} />
        </button>

        {/* Quick add: slides up on hover (always visible on touch) */}
        <div className="absolute inset-x-3 bottom-3 translate-y-2 bg-paper/95 p-3 opacity-0 backdrop-blur transition-all duration-500 ease-out-expo group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 max-md:translate-y-0 max-md:opacity-100">
          <p className="label mb-2 text-[0.625rem] text-stone">Quick add</p>
          <div className="flex gap-1.5">
            {product.sizes.map((s) => (
              <button
                key={s}
                className="label grid h-8 flex-1 place-items-center border border-line text-[0.625rem] transition-colors hover:border-ink hover:bg-ink hover:text-paper"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="label">
            <Link to={`/product/${product.slug}`}>{product.name}</Link>
          </h3>
          <p className="mt-1.5 text-xs text-stone">
            {product.swatches.length} {product.swatches.length === 1 ? "colour" : "colours"}
          </p>
        </div>
        <p className="text-sm">
          {onSale && <span className="mr-2 text-stone line-through">{formatINR(product.compareAt!)}</span>}
          <span className={cn(onSale && "text-clay")}>{formatINR(product.price)}</span>
        </p>
      </div>

      <ul className="mt-3 flex gap-1.5" aria-label="Colours">
        {product.swatches.map((s, i) => (
          <li key={s.name}>
            <button
              aria-label={s.name}
              aria-pressed={i === swatch}
              onClick={() => setSwatch(i)}
              className={cn(
                "size-4 rounded-full border transition-all",
                i === swatch ? "border-ink ring-1 ring-ink ring-offset-2" : "border-line",
              )}
              style={{ backgroundColor: s.hex }}
            />
          </li>
        ))}
      </ul>
    </article>
  );
}
