import { ChevronDown, Minus, Plus, Star } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn";

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} strokeWidth={1.5} className={i <= Math.round(value) ? "fill-ink" : "text-line"} />
      ))}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-sand/70", className)} aria-hidden />;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-5 animate-spin rounded-full border-2 border-ink/20 border-t-ink", className)} role="status" aria-label="Loading" />;
}

export function QtyStepper({ value, onChange, min = 1, max = 10, size = "md" }: { value: number; onChange: (n: number) => void; min?: number; max?: number; size?: "sm" | "md" }) {
  const btn = cn("grid place-items-center transition-colors hover:bg-bone disabled:opacity-30 disabled:hover:bg-transparent", size === "sm" ? "size-8" : "size-11");
  return (
    <div className="inline-flex items-center border border-line">
      <button className={btn} aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={14} strokeWidth={1.5} />
      </button>
      <span className={cn("text-center text-sm tabular-nums", size === "sm" ? "w-7" : "w-10")} aria-live="polite">
        {value}
      </span>
      <button className={btn} aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={14} strokeWidth={1.5} />
      </button>
    </div>
  );
}

export function Accordion({ items }: { items: { title: string; body: ReactNode; defaultOpen?: boolean }[] }) {
  const [open, setOpen] = useState<number | null>(items.findIndex((i) => i.defaultOpen));
  return (
    <div className="border-t border-line">
      {items.map((it, i) => (
        <div key={it.title} className="border-b border-line">
          <button
            className="flex w-full items-center justify-between py-5 text-left"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            <span className="label">{it.title}</span>
            <ChevronDown size={16} strokeWidth={1.5} className={cn("transition-transform duration-300", open === i && "rotate-180")} />
          </button>
          <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out-expo", open === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <div className="overflow-hidden">
              <div className="pb-6 text-sm leading-relaxed text-stone">{it.body}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
      <h2 className="font-serif text-4xl">{title}</h2>
      {body && <p className="mt-3 text-stone">{body}</p>}
      {action && <div className="mt-8">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-8 pt-14 lg:px-10 lg:pt-20">
      {eyebrow && <p className="label text-stone">{eyebrow}</p>}
      <h1 className="mt-3 font-serif text-5xl leading-[1.05] sm:text-7xl">{title}</h1>
      {children && <div className="mt-4 max-w-2xl text-stone">{children}</div>}
    </div>
  );
}

export const StatusBadge = ({ status }: { status: string }) => {
  const tone: Record<string, string> = {
    paid: "bg-emerald-100 text-emerald-900",
    delivered: "bg-emerald-100 text-emerald-900",
    shipped: "bg-sky-100 text-sky-900",
    packed: "bg-sky-100 text-sky-900",
    pending_payment: "bg-amber-100 text-amber-900",
    cancelled: "bg-red-100 text-red-900",
    expired: "bg-stone/20 text-stone",
  };
  return (
    <span className={cn("label inline-block px-2.5 py-1 text-[0.625rem]", tone[status] ?? "bg-sand")}>
      {status.replace("_", " ")}
    </span>
  );
};
