import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ProductCard } from "../components/product/ProductCard";
import { Button, buttonStyles } from "../components/ui/Button";
import { Placeholder } from "../components/ui/Placeholder";
import { Reveal } from "../components/ui/Reveal";
import { products } from "../data/mock";
import { useCountdown } from "../hooks/useCountdown";

const categories = [
  { name: "Studio", blurb: "Seamless, supportive, made for slow strength.", tone: "#c9bda9" },
  { name: "Run", blurb: "Light, breathable, built to disappear.", tone: "#5a6068" },
  { name: "Lounge", blurb: "Soft layers for everything after.", tone: "#a9b3a6" },
];

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-16 text-center">
      <p className="font-serif text-5xl tabular-nums sm:text-6xl">{String(value).padStart(2, "0")}</p>
      <p className="label mt-1 text-[0.625rem] text-stone">{label}</p>
    </div>
  );
}

function DropTeaser() {
  // Placeholder date; the real drop schedule comes from the API.
  const target = useMemo(() => Date.now() + 3 * 86_400_000 + 4 * 3_600_000, []);
  const t = useCountdown(target);

  return (
    <section className="bg-sand">
      <div className="mx-auto grid max-w-[1600px] items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-20 lg:px-10 lg:py-28">
        <Reveal>
          <Placeholder tone="#b4a48c" className="aspect-[4/5] max-h-[640px] w-full" />
        </Reveal>
        <Reveal delay={0.1}>
          <p className="label text-clay">Drop 04 · 200 pieces</p>
          <h2 className="mt-4 font-serif text-5xl leading-[1.05] sm:text-7xl">
            The <em>Solstice</em> collection
          </h2>
          <p className="mt-5 max-w-md text-stone">
            Recycled-nylon pieces in a single, numbered run. When the counter hits zero, they are gone —
            no restock.
          </p>
          <div className="mt-10 flex gap-4 sm:gap-6">
            <CountdownUnit value={t.days} label="Days" />
            <CountdownUnit value={t.hours} label="Hours" />
            <CountdownUnit value={t.minutes} label="Mins" />
            <CountdownUnit value={t.seconds} label="Secs" />
          </div>
          <form className="mt-10 flex max-w-md border-b border-ink" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="drop-email" className="sr-only">
              Email address
            </label>
            <input
              id="drop-email"
              type="email"
              required
              placeholder="Email me when it opens"
              className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-stone"
            />
            <Button type="submit" variant="link" className="pr-0">
              Notify me
            </Button>
          </form>
        </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="relative">
        <Placeholder tone="#3a3631" className="h-[78vh] min-h-[520px] w-full" />
        <div className="absolute inset-0 mx-auto flex max-w-[1600px] flex-col justify-end px-5 pb-12 text-paper lg:px-10 lg:pb-20">
          <p className="label">Spring / Summer</p>
          <h1 className="mt-4 max-w-4xl font-serif text-6xl leading-[0.98] sm:text-8xl lg:text-[8.5rem]">
            Move with <em>intention.</em>
          </h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop/new" className={buttonStyles({ variant: "light", size: "lg" })}>
              Shop new
            </Link>
            <Link
              to="/drops"
              className={buttonStyles({
                variant: "outline",
                size: "lg",
                className: "border-paper text-paper hover:bg-paper hover:text-ink",
              })}
            >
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
          {products.slice(0, 8).map((p, i) => (
            <Reveal key={p.id} delay={(i % 4) * 0.06}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </section>

      <div className="mt-28">
        <DropTeaser />
      </div>

      {/* Categories */}
      <section className="mx-auto max-w-[1600px] px-5 pt-28 lg:px-10">
        <Reveal>
          <h2 className="font-serif text-5xl sm:text-6xl">Shop by <em>practice</em></h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3 lg:gap-6">
          {categories.map((c, i) => (
            <Reveal key={c.name} delay={i * 0.08}>
              <Link to={`/shop/${c.name.toLowerCase()}`} className="group relative block">
                <Placeholder
                  tone={c.tone}
                  className="aspect-[4/5] transition-[filter] duration-700 ease-out-expo group-hover:brightness-90"
                />
                <div className="absolute inset-x-0 bottom-0 p-6 text-paper">
                  <h3 className="font-serif text-4xl">{c.name}</h3>
                  <p className="mt-1 text-sm text-paper/80">{c.blurb}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Statement */}
      <section className="mx-auto max-w-4xl px-5 pt-32 text-center">
        <Reveal>
          <p className="font-serif text-4xl leading-snug sm:text-5xl">
            Ojas is the quiet energy that comes from moving well. We make fewer things, in small runs,
            and make them <em>last.</em>
          </p>
          <Link to="/" className={buttonStyles({ variant: "link", className: "mt-10" })}>
            Our story
          </Link>
        </Reveal>
      </section>
    </>
  );
}
