import { useEffect, useState, type ReactNode } from "react";
import { ProductCard } from "../components/product/ProductCard";
import { Button } from "../components/ui/Button";
import { products } from "../data/mock";

const colors = [
  { name: "ink", cls: "bg-ink", note: "#151513 · text, primary" },
  { name: "paper", cls: "bg-paper border border-line", note: "#FFFFFF · surface" },
  { name: "bone", cls: "bg-bone", note: "#F6F4EF · soft surface" },
  { name: "sand", cls: "bg-sand", note: "#E9E4DA · feature blocks" },
  { name: "stone", cls: "bg-stone", note: "#7D796F · secondary text" },
  { name: "line", cls: "bg-line", note: "#DEDAD1 · borders" },
  { name: "clay", cls: "bg-clay", note: "#A84E33 · drops, sale" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-14">
      <h2 className="label mb-8 text-stone">{title}</h2>
      {children}
    </section>
  );
}

type Status = "checking" | "up" | "down";

function ApiStatus() {
  const [status, setStatus] = useState<Status>("checking");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    fetch("/api/v1/health/ready")
      .then(async (r) => {
        const body = (await r.json()) as { status: string; checks: Record<string, string> };
        setStatus(body.status === "ok" ? "up" : "down");
        setDetail(Object.entries(body.checks).map(([k, v]) => `${k}: ${v}`).join(" · "));
      })
      .catch(() => setStatus("down"));
  }, []);

  const dot = status === "up" ? "bg-emerald-500" : status === "down" ? "bg-red-500" : "bg-stone";
  return (
    <p className="inline-flex items-center gap-3 border border-line px-4 py-3 text-sm">
      <span className={`size-2 rounded-full ${dot}`} />
      {status === "checking" ? "Checking API…" : status === "up" ? "API healthy" : "API unreachable"}
      {detail && <span className="text-stone">{detail}</span>}
    </p>
  );
}

export default function DesignSystem() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-16 lg:px-10">
      <p className="label text-stone">Ojas</p>
      <h1 className="mt-3 font-serif text-6xl">Design system</h1>
      <p className="mt-4 max-w-xl text-stone">
        Tokens and components used across the storefront. Calm, editorial, and generous with whitespace.
      </p>

      <Section title="Colour">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {colors.map((c) => (
            <div key={c.name}>
              <div className={`h-24 ${c.cls}`} />
              <p className="label mt-3">{c.name}</p>
              <p className="mt-1 text-xs text-stone">{c.note}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="space-y-8">
          <div>
            <p className="font-serif text-7xl leading-none">
              Move with <em>intention.</em>
            </p>
            <p className="mt-3 text-xs text-stone">Cormorant Garamond · display, editorial moments</p>
          </div>
          <div>
            <p className="text-2xl font-light">Considered activewear, made in small runs.</p>
            <p className="mt-3 text-xs text-stone">Jost · body and interface</p>
          </div>
          <div>
            <p className="label">Label — navigation, buttons, product names</p>
            <p className="mt-3 text-xs text-stone">Jost · 11px, 500, +0.14em, uppercase</p>
          </div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-4">
          <Button>Primary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="link">Link</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
          <div className="bg-ink p-3">
            <Button variant="light">Light</Button>
          </div>
        </div>
      </Section>

      <Section title="Product card">
        <div className="grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-3">
          {[products[0], products[3], products[1]].map((p) => p && <ProductCard key={p.id} product={p} />)}
        </div>
        <p className="mt-6 text-xs text-stone">
          Hover for quick add. Badge, wishlist toggle, colour swatches and sale price are all states of one
          component.
        </p>
      </Section>

      <Section title="System">
        <ApiStatus />
      </Section>
    </div>
  );
}
