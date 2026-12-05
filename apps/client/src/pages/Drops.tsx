import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QueuePanel } from "../components/drops/QueuePanel";
import { ProductCard, ProductGridSkeleton } from "../components/product/ProductCard";
import { Button, buttonStyles } from "../components/ui/Button";
import { Countdown } from "../components/ui/Countdown";
import { Img } from "../components/ui/Img";
import { EmptyState, PageHeader, Skeleton } from "../components/ui/Misc";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { api, errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDate } from "../lib/format";
import type { DropStatus, DropSummary, Product, QueueState } from "../types";

const statusLabel: Record<DropStatus, string> = { live: "Live now", upcoming: "Coming soon", ended: "Ended" };

export function DropsList() {
  useTitle("Drops");
  const q = useQuery({ queryKey: ["drops"], queryFn: () => api.get<{ items: DropSummary[] }>("/drops") });

  return (
    <>
      <PageHeader eyebrow="Limited drops" title={<>Small runs. <em>No restocks.</em></>}>
        Each drop is a numbered collection with a fixed number of units. Live drops use a fair waiting room, so everyone gets a turn.
      </PageHeader>
      <div className="mx-auto grid max-w-[1600px] gap-6 px-5 pb-24 pt-6 md:grid-cols-2 lg:px-10 xl:grid-cols-3">
        {q.isLoading && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="aspect-[4/5]" />)}
        {q.data?.items.map((d) => (
          <Link key={d.id} to={`/drops/${d.slug}`} className="group relative block overflow-hidden bg-ink">
            <div className="aspect-[4/5] overflow-hidden">
              <Img src={d.heroImage} tone="#4a443c" alt="" className={cn("transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.04]", d.status === "ended" && "opacity-60 grayscale")} />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-paper">
              <p className={cn("label inline-block px-2.5 py-1 text-[0.625rem]", d.status === "live" ? "bg-paper text-clay" : "bg-paper/20")}>{statusLabel[d.status]}</p>
              <h2 className="mt-3 font-serif text-4xl">
                Drop {String(d.number).padStart(2, "0")} · {d.name}
              </h2>
              <p className="mt-1 text-sm text-paper/80">
                {d.status === "upcoming" ? `Opens ${formatDate(d.startsAt)}` : d.status === "live" ? `${d.unitsLeft} units left` : `Ended ${formatDate(d.endsAt)}`} · {d.productCount} pieces
              </p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

type DropDetailResponse = { drop: DropSummary; products: Product[]; queue: QueueState };

export function DropDetail() {
  const { slug = "" } = useParams();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const q = useQuery({
    queryKey: ["drop", slug],
    queryFn: () => api.get<DropDetailResponse>(`/drops/${slug}`),
    // Refresh stock counts while the drop is on.
    refetchInterval: (query) => (query.state.data?.drop.status === "live" ? 15_000 : false),
  });
  const d = q.data?.drop;
  useTitle(d ? `${d.name} — Drop ${d.number}` : "Drop");

  if (q.isLoading) return <Skeleton className="m-5 h-[70vh]" />;
  if (!d) return <EmptyState title="We couldn't find that drop" action={<Link to="/drops" className={buttonStyles()}>All drops</Link>} />;

  async function notify(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/newsletter", { email, drop: slug });
      toast.success("We'll email you when it opens.");
      setEmail("");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const upcoming = d.status === "upcoming";

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink text-paper">
        <div className="absolute inset-0 -z-10">
          <Img src={d.heroImage} tone="#3a3631" alt="" className="opacity-50" />
        </div>
        <div className="mx-auto grid max-w-[1600px] gap-12 px-5 py-20 lg:grid-cols-[1.2fr_1fr] lg:px-10 lg:py-28">
          <div>
            <p className="label">
              Drop {String(d.number).padStart(2, "0")} · {statusLabel[d.status]}
            </p>
            <h1 className="mt-4 font-serif text-6xl leading-[1] sm:text-8xl">
              The <em>{d.name}</em> collection
            </h1>
            {d.tagline && <p className="mt-5 text-lg text-paper/85">{d.tagline}</p>}
            {d.description && <p className="mt-3 max-w-xl text-paper/70">{d.description}</p>}
            <dl className="mt-8 flex gap-10 text-sm">
              <div>
                <dt className="label text-paper/60">Pieces</dt>
                <dd className="mt-1 font-serif text-3xl">{d.productCount}</dd>
              </div>
              <div>
                <dt className="label text-paper/60">Units left</dt>
                <dd className="mt-1 font-serif text-3xl">{d.unitsLeft}</dd>
              </div>
              <div>
                <dt className="label text-paper/60">Limit</dt>
                <dd className="mt-1 font-serif text-3xl">{d.maxPerCustomer} each</dd>
              </div>
            </dl>
          </div>

          <div className="self-end text-ink">
            <div className="mb-4 text-paper">
              <p className="label mb-3 text-paper/70">{upcoming ? "Opens in" : d.status === "live" ? "Closes in" : ""}</p>
              {d.status !== "ended" && <div className="[&_p]:text-paper [&_p.label]:text-paper/60"><Countdown to={upcoming ? d.startsAt : d.endsAt} /></div>}
            </div>
            <QueuePanel drop={d} maxPerCustomer={d.maxPerCustomer} />
            {upcoming && (
              <form className="mt-4 flex border-b border-paper/60 text-paper" onSubmit={notify}>
                <label htmlFor="notify" className="sr-only">
                  Email address
                </label>
                <input id="notify" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email me when it opens" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-paper/60" />
                <Button type="submit" variant="link" className="text-paper">
                  Notify me
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1600px] px-5 py-20 lg:px-10">
        <h2 className="font-serif text-4xl sm:text-5xl">The pieces</h2>
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
          {q.data!.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
          {q.data!.products.length === 0 && <ProductGridSkeleton count={4} />}
        </div>
      </section>
    </>
  );
}
