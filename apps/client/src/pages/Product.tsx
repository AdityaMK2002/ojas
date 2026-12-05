import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QueuePanel } from "../components/drops/QueuePanel";
import { ProductCard } from "../components/product/ProductCard";
import { Button, buttonStyles } from "../components/ui/Button";
import { Textarea, Input } from "../components/ui/Field";
import { Img } from "../components/ui/Img";
import { Accordion, EmptyState, QtyStepper, Skeleton, Stars } from "../components/ui/Misc";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { useWishlist } from "../hooks/useWishlist";
import { ApiError, api, errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDate, formatINR, pct, titleCase } from "../lib/format";
import type { Product, ProductDetail, ReviewsResponse } from "../types";

export default function ProductPage() {
  const { slug = "" } = useParams();
  const detail = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api.get<ProductDetail>(`/products/${slug}`),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const p = detail.data;
  useTitle(p?.name);

  if (detail.isLoading) return <ProductSkeleton />;
  if (!p) return <EmptyState title="We couldn't find that piece" body="It may have sold out or moved." action={<Link to="/shop" className={buttonStyles()}>Keep shopping</Link>} />;
  return <ProductView key={p.id} p={p} />;
}

function ProductSkeleton() {
  return (
    <div className="mx-auto grid max-w-[1600px] gap-10 px-5 py-10 lg:grid-cols-[1.4fr_1fr] lg:px-10">
      <Skeleton className="aspect-[4/5]" />
      <div className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-5 w-1/4" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

function ProductView({ p }: { p: ProductDetail }) {
  const cart = useCart();
  const wish = useWishlist();
  const { user } = useAuth();
  const [color, setColor] = useState(p.colors[0]?.name ?? "");
  const [size, setSize] = useState<string>();
  const [qty, setQty] = useState(1);
  const [shot, setShot] = useState(0);
  const [adding, setAdding] = useState(false);
  const [sizeError, setSizeError] = useState(false);

  const stockFor = (c: string, s: string) => p.variants.find((v) => v.color === c && v.size === s)?.stock ?? 0;
  const variant = size ? p.variants.find((v) => v.color === color && v.size === size) : undefined;
  const available = variant?.stock ?? 0;
  const soldOutColor = p.sizes.every((s) => stockFor(color, s) === 0);

  const drop = p.drop;
  const upcoming = drop?.status === "upcoming";
  const live = drop?.status === "live";
  const ended = drop?.status === "ended";

  // Keep the quantity within what is available when the selection changes.
  useEffect(() => setQty((q) => Math.min(q, Math.max(1, available || 1))), [available]);

  const onSale = p.compareAt !== undefined;
  const liked = wish.has(p.id);

  async function add() {
    if (!size || !variant) {
      setSizeError(true);
      return;
    }
    setAdding(true);
    await cart.add(variant.id, qty);
    setAdding(false);
  }

  const cta = (() => {
    if (upcoming) return { label: `Opens ${formatDate(drop!.startsAt)}`, disabled: true };
    if (p.soldOut || soldOutColor) return { label: "Sold out", disabled: true };
    if (live && !user) return { label: "Sign in to join the drop", disabled: true };
    return { label: size ? "Add to bag" : "Select a size", disabled: false };
  })();

  const images = useMemo(() => (p.images.length ? p.images : [""]), [p.images]);

  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-24 pt-6 lg:px-10">
      <nav aria-label="Breadcrumb" className="label mb-6 flex flex-wrap gap-2 text-stone">
        <Link to="/" className="hover:text-ink">Home</Link>/
        <Link to={`/shop/${p.category}`} className="hover:text-ink">{titleCase(p.category)}</Link>/
        <span className="text-ink">{p.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        {/* Gallery */}
        <div className="grid gap-3 lg:grid-cols-[5rem_1fr]">
          <div className="order-2 flex gap-3 lg:order-1 lg:flex-col" role="tablist" aria-label="Product photos">
            {images.map((src, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={shot === i}
                aria-label={`Photo ${i + 1}`}
                onClick={() => setShot(i)}
                className={cn("aspect-[3/4] w-16 shrink-0 overflow-hidden border transition-opacity lg:w-full", shot === i ? "border-ink" : "border-transparent opacity-60 hover:opacity-100")}
              >
                <Img src={src} tone={p.colors[0]?.hex} alt="" loading="lazy" />
              </button>
            ))}
          </div>
          <div className="order-1 aspect-[4/5] overflow-hidden bg-sand lg:order-2 lg:aspect-[4/5]">
            <Img key={shot} src={images[shot]} tone={p.colors.find((c) => c.name === color)?.hex ?? p.colors[0]?.hex} alt={p.name} fetchPriority="high" />
          </div>
        </div>

        {/* Buy box */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          {drop && (
            <Link to={`/drops/${drop.slug}`} className="label mb-4 inline-block bg-bone px-3 py-1.5 text-clay">
              Drop {String(drop.number).padStart(2, "0")} · {drop.name}
            </Link>
          )}
          <h1 className="font-serif text-5xl leading-[1.05]">{p.name}</h1>
          <div className="mt-4 flex items-center gap-4">
            <p className="text-lg">
              {onSale && <span className="mr-3 text-stone line-through">{formatINR(p.compareAt!)}</span>}
              <span className={cn(onSale && "text-clay")}>{formatINR(p.price)}</span>
              {onSale && <span className="label ml-3 text-clay">{pct(p.price, p.compareAt!)}% off</span>}
            </p>
            {p.rating.count > 0 && (
              <a href="#reviews" className="flex items-center gap-2 text-xs text-stone">
                <Stars value={p.rating.avg} size={13} /> {p.rating.avg} ({p.rating.count})
              </a>
            )}
          </div>
          <p className="mt-1 text-xs text-stone">Inclusive of all taxes</p>

          <div className="mt-8">
            <p className="label">
              Colour <span className="ml-2 text-stone">{color}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {p.colors.map((c) => (
                <button
                  key={c.name}
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={c.name === color}
                  onClick={() => {
                    setColor(c.name);
                    setSize(undefined);
                  }}
                  className={cn("size-9 rounded-full border transition-all", c.name === color ? "border-ink ring-1 ring-ink ring-offset-2" : "border-line")}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="mt-8">
            <div className="flex items-center justify-between">
              <p className={cn("label", sizeError && "text-clay")}>{sizeError ? "Please select a size" : "Size"}</p>
              <Link to="/help#sizing" className="text-xs text-stone underline underline-offset-4">
                Size guide
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
              {p.sizes.map((s) => {
                const left = stockFor(color, s);
                return (
                  <button
                    key={s}
                    role="radio"
                    aria-checked={size === s}
                    disabled={left === 0}
                    onClick={() => {
                      setSize(s);
                      setSizeError(false);
                    }}
                    className={cn(
                      "label relative min-w-14 border px-4 py-3 transition-colors disabled:cursor-not-allowed disabled:text-stone/50",
                      size === s ? "border-ink bg-ink text-paper" : "border-line hover:border-ink",
                      left === 0 && "line-through",
                    )}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
            {variant && available > 0 && available <= 5 && <p className="mt-3 text-xs text-clay">Only {available} left in this size</p>}
          </div>

          {(live || upcoming || ended) && drop && (
            <div className="mt-8">
              <QueuePanel drop={drop} compact />
            </div>
          )}

          <div className="mt-8 flex gap-3">
            <QtyStepper value={qty} onChange={setQty} max={Math.max(1, Math.min(available || 10, 10))} />
            <Button size="lg" className="flex-1" loading={adding} disabled={cta.disabled} onClick={add}>
              {cta.label}
            </Button>
            <button
              className="grid size-14 shrink-0 place-items-center border border-line transition-colors hover:border-ink"
              aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={liked}
              onClick={() => wish.toggle(p.id)}
            >
              <Heart size={20} strokeWidth={1.5} className={cn(liked && "fill-ink")} />
            </button>
          </div>

          <p className="mt-4 text-xs text-stone">Free shipping over {formatINR(4999)} · 14-day easy returns</p>

          <div className="mt-10">
            <Accordion
              items={[
                { title: "Description", defaultOpen: true, body: <p>{p.description}</p> },
                {
                  title: "Details",
                  body: (
                    <ul className="list-inside list-disc space-y-1.5">
                      {p.details.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                      {p.fit && <li>Fit: {p.fit}</li>}
                    </ul>
                  ),
                },
                { title: "Fabric & care", body: <p>{[p.fabric, p.care].filter(Boolean).join(". ") || "Machine wash cold, line dry."}</p> },
                { title: "Shipping & returns", body: <p>Dispatched within 2 working days. Delivery takes 3–6 days across India. Unworn items can be returned within 14 days.</p> },
              ]}
            />
          </div>
        </div>
      </div>

      <Reviews slug={p.slug} />
      <Related slug={p.slug} />
    </div>
  );
}

function Related({ slug }: { slug: string }) {
  const q = useQuery({ queryKey: ["related", slug], queryFn: () => api.get<{ items: Product[] }>(`/products/${slug}/related`) });
  if (!q.data?.items.length) return null;
  return (
    <section className="mt-28">
      <h2 className="font-serif text-4xl sm:text-5xl">You may also like</h2>
      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">
        {q.data.items.map((r) => (
          <ProductCard key={r.id} product={r} />
        ))}
      </div>
    </section>
  );
}

function Reviews({ slug }: { slug: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["reviews", slug], queryFn: () => api.get<ReviewsResponse>(`/products/${slug}/reviews`) });
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const submit = useMutation({
    mutationFn: () => api.post(`/products/${slug}/reviews`, { rating, title: title || undefined, body: body || undefined }),
    onSuccess: () => {
      toast.success("Thanks — your review is live.");
      setWriting(false);
      setTitle("");
      setBody("");
      void qc.invalidateQueries({ queryKey: ["reviews", slug] });
      void qc.invalidateQueries({ queryKey: ["product", slug] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const data = q.data;

  return (
    <section id="reviews" className="mt-28 scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 className="font-serif text-4xl sm:text-5xl">Reviews</h2>
          {data && data.summary.count > 0 && (
            <p className="mt-3 flex items-center gap-3 text-sm text-stone">
              <Stars value={data.summary.avg} /> {data.summary.avg} out of 5 · {data.summary.count} reviews
            </p>
          )}
        </div>
        {user ? (
          <Button variant="outline" onClick={() => setWriting((w) => !w)}>
            {writing ? "Cancel" : "Write a review"}
          </Button>
        ) : (
          <Link to={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className={buttonStyles({ variant: "outline" })}>
            Sign in to review
          </Link>
        )}
      </div>

      {writing && (
        <form
          className="mt-8 max-w-xl space-y-5 border border-line p-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit.mutate();
          }}
        >
          <div>
            <p className="label mb-2 text-stone">Rating</p>
            <div className="flex gap-1" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)} className="p-1">
                  <Star size={22} strokeWidth={1.5} className={n <= rating ? "fill-ink" : "text-line"} />
                </button>
              ))}
            </div>
          </div>
          <Input label="Headline" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
          <Textarea label="Your review" value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} />
          <Button type="submit" loading={submit.isPending}>
            Submit review
          </Button>
          <p className="text-xs text-stone">Only customers who've bought this piece can review it.</p>
        </form>
      )}

      <div className="mt-10 grid gap-x-16 gap-y-10 lg:grid-cols-2">
        {q.isLoading && <Skeleton className="h-32" />}
        {data?.items.length === 0 && <p className="text-stone">No reviews yet.</p>}
        {data?.items.slice(0, 6).map((r) => (
          <article key={r.id} className="border-t border-line pt-6">
            <div className="flex items-center justify-between">
              <Stars value={r.rating} />
              <time className="text-xs text-stone" dateTime={r.createdAt}>
                {formatDate(r.createdAt)}
              </time>
            </div>
            {r.title && <h3 className="mt-3 font-medium">{r.title}</h3>}
            {r.body && <p className="mt-2 text-sm leading-relaxed text-stone">{r.body}</p>}
            <p className="label mt-4 text-[0.625rem] text-stone">
              {r.name}
              {r.verified && " · Verified purchase"}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
