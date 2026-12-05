import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useDebounced } from "../../hooks/useDebounced";
import { api, qs } from "../../lib/api";
import { formatINR } from "../../lib/format";

type Suggest = {
  products: { slug: string; name: string; price: number; category: string; image?: string }[];
  terms: string[];
};

const popular = ["leggings", "bra", "jacket", "tee", "mat"];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const debounced = useDebounced(q.trim(), 200);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);

  const { data, isFetching } = useQuery({
    queryKey: ["suggest", debounced],
    queryFn: () => api.get<Suggest>(`/search/suggest${qs({ q: debounced })}`),
    enabled: debounced.length >= 1,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!open) return;
    setQ("");
    const t = setTimeout(() => input.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  function go(term: string) {
    const t = term.trim();
    if (!t) return;
    onClose();
    nav(`/search${qs({ q: t })}`);
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            className="fixed inset-x-0 top-0 z-50 max-h-[90vh] overflow-y-auto bg-paper shadow-xl"
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mx-auto max-w-4xl px-5 pb-10 pt-5 lg:px-10">
              <form
                className="flex items-center gap-4 border-b border-ink py-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  go(q);
                }}
              >
                <Search size={20} strokeWidth={1.5} className="shrink-0" />
                <input
                  ref={input}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search leggings, jackets, mats…"
                  aria-label="Search products"
                  className="min-w-0 flex-1 bg-transparent font-serif text-3xl outline-none placeholder:text-stone/60"
                />
                <button type="button" aria-label="Close search" className="grid size-9 place-items-center hover:opacity-60" onClick={onClose}>
                  <X size={20} strokeWidth={1.5} />
                </button>
              </form>

              {debounced.length === 0 ? (
                <div className="mt-8">
                  <p className="label text-stone">Popular searches</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {popular.map((t) => (
                      <button key={t} onClick={() => go(t)} className="label border border-line px-4 py-2 transition-colors hover:border-ink">
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-8" aria-live="polite">
                  {data && data.terms.length > 0 && (
                    <div className="mb-6 flex flex-wrap gap-2">
                      {data.terms.map((t) => (
                        <button key={t} onClick={() => go(t)} className="label border border-line px-4 py-2 transition-colors hover:border-ink">
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                  {data && data.products.length === 0 && !isFetching && <p className="text-stone">No matches for “{debounced}”. Try a different word.</p>}
                  <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                    {data?.products.map((p) => (
                      <li key={p.slug}>
                        <Link to={`/product/${p.slug}`} onClick={onClose} className="flex items-center gap-4 py-1 transition-opacity hover:opacity-70">
                          <div className="size-16 shrink-0 overflow-hidden bg-sand">
                            {p.image && <img src={p.image} alt="" loading="lazy" className="size-full object-cover" />}
                          </div>
                          <div className="min-w-0">
                            <p className="label truncate">{p.name}</p>
                            <p className="mt-1 text-sm text-stone">{formatINR(p.price)}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {data && data.products.length > 0 && (
                    <button onClick={() => go(q)} className="label mt-8 underline underline-offset-[6px]">
                      See all results for “{debounced}”
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
