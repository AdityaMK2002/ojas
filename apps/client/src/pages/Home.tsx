import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ProductCard, ProductGridSkeleton } from "../components/product/ProductCard";
import { Button, buttonStyles } from "../components/ui/Button";
import { Countdown } from "../components/ui/Countdown";
import { Img } from "../components/ui/Img";
import { Reveal } from "../components/ui/Reveal";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { api, errorMessage } from "../lib/api";
import type { DropSummary, Paged, Product } from "../types";

const practices = [
  { name: "Studio", blurb: "Seamless, supportive, made for slow strength.", img: "/images/editorial/editorial-01.jpg", tone: "#c9bda9" },
  { name: "Run", blurb: "Light, breathable, built to disappear.", img: "/images/editorial/editorial-04.jpg", tone: "#5a6068" },
  { name: "Lounge", blurb: "Soft layers for everything after.", img: "/images/editorial/editorial-05.jpg", tone: "#a9b3a6" },
];

function DropFeature({ drop }: { drop: DropSummary }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const live = drop.status === "live";

  async function notify(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/newsletter", { email, drop: drop.slug });
      toast.success("We'll email you when it opens.");
      setEmail("");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <section className="bg-sand">
      <div className="mx-auto grid max-w-[1600px] items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-20 lg:px-10 lg:py-28">
        <Reveal>
          <Link to={`/drops/${drop.slug}`} className="block overflow-hidden">
            <div className="aspect-[4/5] max-h-[680px] w-full overflow-hidden">
              <Img src={drop.heroImage} tone="#b4a48c" alt={`${drop.name} drop`} className="transition-transform duration-[1200ms] ease-out-expo hover:scale-[1.03]" />
            </div>
          </Link>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="label text-clay">
            Drop {String(drop.number).padStart(2, "0")} · {drop.productCount} pieces · {drop.unitsLeft} units
          </p>
          <h2 className="mt-4 font-serif text-5xl leading-[1.05] sm:text-7xl">
            The <em>{drop.name}</em> collection
          </h2>
          <p className="mt-5 max-w-md text-stone">{drop.tagline} Numbered runs, no restocks. When the counter hits zero, it's gone.</p>
          <div className="mt-10">
            <p className="label mb-4 text-stone">{live ? "Closes in" : "Opens in"}</p>
            <Countdown to={live ? drop.endsAt : drop.startsAt} />
          </div>
          {live ? (
            <Link to={`/drops/${drop.slug}`} className={buttonStyles({ size: "lg", className: "mt-10" })}>
              Enter the drop <ArrowRight size={14} />
            </Link>
          ) : (
            <form className="mt-10 flex max-w-md border-b border-ink" onSubmit={notify}>
              <label htmlFor="drop-email" className="sr-only">
                Email address
              </label>
              <input id="drop-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email me when it opens" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-stone" />
              <Button type="submit" variant="link" className="pr-0">
                Notify me
              </Button>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  useTitle();
  const arrivals = useQuery({ queryKey: ["products", "home-new"], queryFn: () => api.get<Paged<Product>>("/products?collection=new&limit=8&sort=new") });
  const best = useQuery({ queryKey: ["products", "home-best"], queryFn: () => api.get<Paged<Product>>("/products?collection=bestsellers&limit=4") });
  const drops = useQuery({ queryKey: ["drops"], queryFn: () => api.get<{ items: DropSummary[] }>("/drops") });

  const featured = drops.data?.items.find((d) => d.status === "live") ?? drops.data?.items.find((d) => d.status === "upcoming");

  return (
    <>
      {/* Hero */}
      <section className="relative h-[82vh] min-h-[540px] overflow-hidden bg-ink">
        <Img src="/images/hero/hero-01.jpg" tone="#3a3631" alt="" fetchPriority="high" className="object-[53%_center] opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
        <div className="absolute inset-0 mx-auto flex max-w-[1600px] flex-col justify-end px-5 pb-12 text-paper lg:px-10 lg:pb-20">
          <p className="label">Spring / Summer</p>
          <h1 className="mt-4 max-w-4xl font-serif text-6xl leading-[0.98] sm:text-8xl lg:text-[8.5rem]">
            Move with <em>intention.</em>
          </h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop/new" className={buttonStyles({ variant: "light", size: "lg" })}>
              Shop new
            </Link>
            <Link to="/drops" className={buttonStyles({ variant: "outline", size: "lg", className: "border-paper text-paper hover:bg-paper hover:text-ink" })}>
              Join the drop
            </Link>
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="mx-auto max-w-[1600px] px-5 pt-24 lg:px-10">
        <Reveal className="flex items-end justify-between gap-6">
          <div>
            <p className="label text-stone">Just landed</p>
            <h2 className="mt-3 font-serif text-5xl sm:text-6xl">New arrivals</h2>
          </div>
          <Link to="/shop/new" className={buttonStyles({ variant: "link" })}>
            View all <ArrowRight size={14} />
          </Link>
        </Reveal>
        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">
          {arrivals.isLoading ? <ProductGridSkeleton /> : arrivals.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {featured && <div className="mt-28"><DropFeature drop={featured} /></div>}

      {/* Practices */}
      <section className="mx-auto max-w-[1600px] px-5 pt-28 lg:px-10">
        <Reveal>
          <h2 className="font-serif text-5xl sm:text-6xl">
            Shop by <em>practice</em>
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3 lg:gap-6">
          {practices.map((c, i) => (
            <Reveal key={c.name} delay={i * 0.08}>
              <Link to={`/shop/${c.name.toLowerCase()}`} className="group relative block overflow-hidden">
                <div className="aspect-[4/5] overflow-hidden">
                  <Img src={c.img} tone={c.tone} alt="" className="transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.04]" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-paper">
                  <h3 className="font-serif text-4xl">{c.name}</h3>
                  <p className="mt-1 text-sm text-paper/80">{c.blurb}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Bestsellers */}
      <section className="mx-auto max-w-[1600px] px-5 pt-28 lg:px-10">
        <Reveal className="flex items-end justify-between gap-6">
          <div>
            <p className="label text-stone">Most loved</p>
            <h2 className="mt-3 font-serif text-5xl sm:text-6xl">Bestsellers</h2>
          </div>
          <Link to="/shop/bestsellers" className={buttonStyles({ variant: "link" })}>
            View all <ArrowRight size={14} />
          </Link>
        </Reveal>
        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">
          {best.isLoading ? <ProductGridSkeleton count={4} /> : best.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* Statement */}
      <section className="mx-auto max-w-4xl px-5 pt-32 text-center">
        <Reveal>
          <p className="font-serif text-4xl leading-snug sm:text-5xl">
            Ojas is the quiet energy that comes from moving well. We make fewer things, in small runs, and make them <em>last.</em>
          </p>
          <Link to="/about" className={buttonStyles({ variant: "link", className: "mt-10" })}>
            Our story
          </Link>
        </Reveal>
      </section>
    </>
  );
}
