import { useQueryClient } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useWishlist } from "../../hooks/useWishlist";
import { api, errorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { formatDate, formatINR } from "../../lib/format";
import type { Product, ProductDetail } from "../../types";
import { ProductImage } from "./ProductImage";

export function ProductCard({ product }: { product: Product }) {
  const wish = useWishlist();
  const cart = useCart();
  const toast = useToast();
  const qc = useQueryClient();
  const [swatch, setSwatch] = useState(0);
  const [busy, setBusy] = useState(false);

  const color = product.colors[swatch]?.name;
  const liked = wish.has(product.id);
  const onSale = product.compareAt !== undefined;
  const dropUpcoming = product.drop?.status === "upcoming";
  const dropLive = product.drop?.status === "live";
  const href = `/product/${product.slug}`;

  // Quick add resolves the exact variant (colour + size) on demand.
  async function quickAdd(size: string) {
    if (busy) return;
    setBusy(true);
    try {
      const detail = await qc.fetchQuery({ queryKey: ["product", product.slug], queryFn: () => api.get<ProductDetail>(`/products/${product.slug}`), staleTime: 15_000 });
      const v = detail.variants.find((x) => x.color === color && x.size === size);
      if (!v || v.stock <= 0) toast.error(`${size} in ${color} is sold out.`);
      else await cart.add(v.id, 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const badge = product.soldOut ? "Sold out" : dropUpcoming ? `Drops ${formatDate(product.drop!.startsAt)}` : dropLive ? "Drop" : product.badges[0];

  return (
    <article className="group">
      <div className="relative">
        <Link to={href} aria-label={product.name} className="block">
          <ProductImage product={product} hoverSwap className={cn(product.soldOut && "opacity-70")} />
        </Link>

        {badge && (
          <span className={cn("label pointer-events-none absolute left-3 top-3 bg-paper px-2.5 py-1 text-[0.625rem]", badge !== "New" && "text-clay")}>
            {badge}
          </span>
        )}

        <button
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-paper/80 backdrop-blur transition-transform hover:scale-110"
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={liked}
          onClick={() => wish.toggle(product.id)}
        >
          <Heart size={17} strokeWidth={1.5} className={cn(liked && "fill-ink")} />
        </button>

        {!product.soldOut && (
          <div className="absolute inset-x-3 bottom-3 translate-y-2 bg-paper/95 p-3 opacity-0 backdrop-blur transition-all duration-500 ease-out-expo group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 max-md:hidden">
            {product.drop ? (
              <Link to={`/drops/${product.drop.slug}`} className="label block py-1 text-center text-[0.625rem]">
                {dropUpcoming ? "View the drop" : "Shop the drop"}
              </Link>
            ) : (
              <>
                <p className="label mb-2 text-[0.625rem] text-stone">Quick add{color ? ` · ${color}` : ""}</p>
                <div className="flex gap-1.5">
                  {product.sizes.map((s) => (
                    <button
                      key={s}
                      disabled={busy}
                      onClick={() => quickAdd(s)}
                      className="label grid h-8 flex-1 place-items-center border border-line text-[0.625rem] transition-colors hover:border-ink hover:bg-ink hover:text-paper disabled:opacity-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="label truncate">
            <Link to={href}>{product.name}</Link>
          </h3>
          <p className="mt-1.5 text-xs text-stone">
            {product.colors.length} {product.colors.length === 1 ? "colour" : "colours"}
          </p>
        </div>
        <p className="shrink-0 text-sm">
          {onSale && <span className="mr-2 text-stone line-through">{formatINR(product.compareAt!)}</span>}
          <span className={cn(onSale && "text-clay")}>{formatINR(product.price)}</span>
        </p>
      </div>

      <ul className="mt-3 flex gap-1.5" aria-label="Colours">
        {product.colors.map((c, i) => (
          <li key={c.name}>
            <button
              aria-label={c.name}
              aria-pressed={i === swatch}
              title={c.name}
              onClick={() => setSwatch(i)}
              className={cn("size-4 rounded-full border transition-all", i === swatch ? "border-ink ring-1 ring-ink ring-offset-2" : "border-line")}
              style={{ backgroundColor: c.hex }}
            />
          </li>
        ))}
      </ul>
    </article>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="aspect-[3/4] animate-pulse bg-sand/70" />
          <div className="mt-4 h-3 w-2/3 animate-pulse bg-sand/70" />
          <div className="mt-2 h-3 w-1/3 animate-pulse bg-sand/70" />
        </div>
      ))}
    </>
  );
}
