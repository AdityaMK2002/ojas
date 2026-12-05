import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ProductCard, ProductGridSkeleton } from "../components/product/ProductCard";
import { Button, buttonStyles } from "../components/ui/Button";
import { Drawer } from "../components/ui/Drawer";
import { EmptyState, PageHeader } from "../components/ui/Misc";
import { useTitle } from "../hooks/useTitle";
import { api, qs } from "../lib/api";
import { cn } from "../lib/cn";
import { formatINR, titleCase } from "../lib/format";
import type { Facets, Paged, Product } from "../types";

type Scope = { title: string; blurb: string; params: Record<string, string> };

const scopes: Record<string, Scope> = {
  all: { title: "Shop all", blurb: "Every piece, made in small runs.", params: {} },
  new: { title: "New arrivals", blurb: "Just landed. Small runs, here while they last.", params: { collection: "new" } },
  sale: { title: "Sale", blurb: "Selected pieces, now for less.", params: { collection: "sale" } },
  bestsellers: { title: "Bestsellers", blurb: "The pieces our community reaches for most.", params: { collection: "bestsellers" } },
  women: { title: "Women", blurb: "Bras, leggings, layers and everything between.", params: { category: "women" } },
  men: { title: "Men", blurb: "Training essentials with a quiet, considered edge.", params: { category: "men" } },
  accessories: { title: "Accessories", blurb: "Mats, bags, bottles and the small things that matter.", params: { category: "accessories" } },
  studio: { title: "Studio", blurb: "Seamless, supportive, made for slow strength.", params: { practice: "studio" } },
  run: { title: "Run", blurb: "Light, breathable, built to disappear.", params: { practice: "run" } },
  lounge: { title: "Lounge", blurb: "Soft layers for everything after.", params: { practice: "lounge" } },
};

const sorts = [
  ["featured", "Featured"],
  ["new", "Newest"],
  ["popular", "Most popular"],
  ["price-asc", "Price: low to high"],
  ["price-desc", "Price: high to low"],
] as const;

const priceBands = [
  { id: "u3", label: "Under ₹3,000", min: undefined, max: 2999 },
  { id: "3-6", label: "₹3,000 – ₹6,000", min: 3000, max: 6000 },
  { id: "o6", label: "Over ₹6,000", min: 6001, max: undefined },
] as const;

const csv = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

export default function Shop({ search = false }: { search?: boolean }) {
  const { category } = useParams();
  const [sp, setSp] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const scope = scopes[search ? "all" : (category ?? "all")];
  const q = sp.get("q") ?? "";
  const sort = sp.get("sort") ?? "featured";
  const types = csv(sp.get("type"));
  const colors = csv(sp.get("color"));
  const sizes = csv(sp.get("size"));
  const band = priceBands.find((b) => b.id === sp.get("price"));
  const activeCount = types.length + colors.length + sizes.length + (band ? 1 : 0);

  useTitle(search ? `Search: ${q}` : scope?.title);

  const base = { ...(scope?.params ?? {}), q: search ? q : undefined };
  const filterParams = { type: types, color: colors, size: sizes, minPrice: band?.min, maxPrice: band?.max };

  const list = useInfiniteQuery({
    queryKey: ["products", base, filterParams, sort],
    queryFn: ({ pageParam }) => api.get<Paged<Product>>(`/products${qs({ ...base, ...filterParams, sort, page: pageParam, limit: 12 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
    enabled: !!scope,
  });
  const facets = useQuery({
    queryKey: ["facets", base],
    queryFn: () => api.get<Facets>(`/products/facets${qs(base)}`),
    enabled: !!scope,
  });

  if (!scope) return <EmptyState title="We couldn't find that collection" action={<Link to="/shop" className={buttonStyles()}>Shop all</Link>} />;

  function update(next: Record<string, string | string[] | undefined>) {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(next)) {
      const val = Array.isArray(v) ? v.join(",") : v;
      if (val) n.set(k, val);
      else n.delete(k);
    }
    setSp(n, { replace: true });
  }
  const toggle = (key: "type" | "color" | "size", current: string[], value: string) =>
    update({ [key]: current.includes(value) ? current.filter((x) => x !== value) : [...current, value] });
  const clearAll = () => update({ type: undefined, color: undefined, size: undefined, price: undefined });

  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;

  const filterPanel = (
    <div className="space-y-9">
      <FilterGroup title="Type">
        <div className="space-y-2.5">
          {facets.data?.types.map((t) => (
            <label key={t.value} className="flex cursor-pointer items-center justify-between text-sm">
              <span className="flex items-center gap-3">
                <input type="checkbox" checked={types.includes(t.value)} onChange={() => toggle("type", types, t.value)} className="size-4 accent-ink" />
                {titleCase(t.value)}
              </span>
              <span className="text-xs text-stone">{t.count}</span>
            </label>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Colour">
        <div className="flex flex-wrap gap-2.5">
          {facets.data?.colors.map((c) => (
            <button
              key={c.name}
              title={c.name}
              aria-label={c.name}
              aria-pressed={colors.includes(c.name)}
              onClick={() => toggle("color", colors, c.name)}
              className={cn("size-8 rounded-full border transition-all", colors.includes(c.name) ? "border-ink ring-1 ring-ink ring-offset-2" : "border-line")}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Size">
        <div className="flex flex-wrap gap-2">
          {facets.data?.sizes.map((s) => (
            <button
              key={s.value}
              aria-pressed={sizes.includes(s.value)}
              onClick={() => toggle("size", sizes, s.value)}
              className={cn("label min-w-11 border px-3 py-2 transition-colors", sizes.includes(s.value) ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}
            >
              {s.value}
            </button>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Price">
        <div className="space-y-2.5">
          {priceBands.map((b) => (
            <label key={b.id} className="flex cursor-pointer items-center gap-3 text-sm">
              <input type="radio" name="price" checked={band?.id === b.id} onChange={() => update({ price: b.id })} className="size-4 accent-ink" />
              {b.label}
            </label>
          ))}
          {band && (
            <button className="text-xs text-stone underline underline-offset-4" onClick={() => update({ price: undefined })}>
              Clear price
            </button>
          )}
        </div>
      </FilterGroup>
    </div>
  );

  return (
    <>
      <PageHeader eyebrow={search ? "Search" : "Shop"} title={search ? <>Results for <em>“{q}”</em></> : scope.title}>
        {search ? `${total} ${total === 1 ? "piece" : "pieces"} found.` : scope.blurb}
      </PageHeader>

      <div className="mx-auto max-w-[1600px] px-5 lg:px-10">
        <div className="flex items-center justify-between gap-4 border-y border-line py-4">
          <div className="flex items-center gap-4">
            <button className="label flex items-center gap-2 lg:hidden" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal size={16} strokeWidth={1.5} /> Filters{activeCount > 0 && ` (${activeCount})`}
            </button>
            <p className="text-sm text-stone" aria-live="polite">
              {list.isLoading ? "Loading…" : `${total} ${total === 1 ? "piece" : "pieces"}`}
            </p>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <span className="label hidden text-stone sm:inline">Sort</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value === "featured" ? undefined : e.target.value })} className="cursor-pointer border-0 bg-transparent py-1 pr-6 text-sm outline-none" aria-label="Sort products">
              {sorts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        {activeCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 py-4">
            {[...types.map((v) => ["type", v] as const), ...colors.map((v) => ["color", v] as const), ...sizes.map((v) => ["size", v] as const)].map(([k, v]) => (
              <button key={k + v} onClick={() => toggle(k, k === "type" ? types : k === "color" ? colors : sizes, v)} className="label flex items-center gap-2 bg-bone px-3 py-1.5">
                {titleCase(v)} <X size={12} />
              </button>
            ))}
            {band && (
              <button onClick={() => update({ price: undefined })} className="label flex items-center gap-2 bg-bone px-3 py-1.5">
                {band.label} <X size={12} />
              </button>
            )}
            <button className="ml-2 text-xs text-stone underline underline-offset-4" onClick={clearAll}>
              Clear all
            </button>
          </div>
        )}

        <div className="grid gap-12 py-10 lg:grid-cols-[14rem_1fr]">
          <aside className="sticky top-24 hidden self-start lg:block" aria-label="Filters">
            {filterPanel}
          </aside>

          <div>
            {list.isError ? (
              <EmptyState title="Something went wrong" body="We couldn't load the products." action={<Button onClick={() => list.refetch()}>Try again</Button>} />
            ) : !list.isLoading && items.length === 0 ? (
              <EmptyState
                title="Nothing matches"
                body={search ? "Check the spelling or try a broader word." : "Try removing a filter or two."}
                action={activeCount > 0 ? <Button onClick={clearAll}>Clear filters</Button> : <Link to="/shop" className={buttonStyles()}>Shop all</Link>}
              />
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:gap-x-6">
                {list.isLoading ? <ProductGridSkeleton count={9} /> : items.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )}

            {list.hasNextPage && (
              <div className="mt-16 text-center">
                <p className="mb-4 text-xs text-stone">
                  Showing {items.length} of {total}
                </p>
                <Button variant="outline" size="lg" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
                  Load more
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" side="left">
        <div className="flex-1 overflow-y-auto px-6 py-6">{filterPanel}</div>
        <div className="flex gap-3 border-t border-line p-4">
          <Button variant="outline" className="flex-1" onClick={clearAll}>
            Clear
          </Button>
          <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
            Show {total}
          </Button>
        </div>
      </Drawer>
    </>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="label mb-4">{title}</legend>
      {children}
    </fieldset>
  );
}

export { formatINR };
