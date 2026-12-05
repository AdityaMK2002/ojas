import { AnimatePresence, motion } from "motion/react";
import { Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn";

const nav = [
  { label: "New", to: "/shop/new" },
  { label: "Women", to: "/shop/women" },
  { label: "Men", to: "/shop/men" },
  { label: "Accessories", to: "/shop/accessories" },
  { label: "Drops", to: "/drops", accent: true },
  { label: "Sale", to: "/shop/sale" },
];

const iconBtn = "grid size-9 place-items-center transition-opacity hover:opacity-60";

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const bagCount = 0; // wired to the cart in a later phase

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b bg-paper/95 backdrop-blur transition-colors duration-300",
        scrolled ? "border-line" : "border-transparent",
      )}
    >
      <div className="mx-auto grid h-16 max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center px-5 lg:px-10">
        <div className="flex items-center">
          <button
            className={cn(iconBtn, "-ml-2 xl:hidden")}
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} strokeWidth={1.5} />
          </button>
          <nav className="hidden items-center gap-8 xl:flex" aria-label="Primary">
            {nav.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "label relative py-2 after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 hover:after:scale-x-100",
                  item.accent && "text-clay",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <Link to="/" className="text-xl font-light uppercase tracking-display" aria-label="Ojas home">
          Ojas
        </Link>

        <div className="flex items-center justify-end gap-1 lg:gap-2">
          <button className={iconBtn} aria-label="Search">
            <Search size={19} strokeWidth={1.5} />
          </button>
          <button className={cn(iconBtn, "hidden sm:grid")} aria-label="Wishlist">
            <Heart size={19} strokeWidth={1.5} />
          </button>
          <button className={cn(iconBtn, "hidden sm:grid")} aria-label="Account">
            <User size={19} strokeWidth={1.5} />
          </button>
          <button className={cn(iconBtn, "relative -mr-2")} aria-label={`Bag, ${bagCount} items`}>
            <ShoppingBag size={19} strokeWidth={1.5} />
            {bagCount > 0 && (
              <span className="absolute right-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-ink text-[0.625rem] text-paper">
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Portal: backdrop-blur on <header> would otherwise become the containing block for these fixed elements */}
      {createPortal(
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-50 bg-ink/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 flex w-[86%] max-w-sm flex-col bg-paper px-6 py-5"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Menu"
            >
              <div className="flex items-center justify-between">
                <span className="text-xl font-light uppercase tracking-display">Ojas</span>
                <button className={cn(iconBtn, "-mr-2")} aria-label="Close menu" onClick={() => setOpen(false)}>
                  <X size={20} strokeWidth={1.5} />
                </button>
              </div>
              <nav className="mt-10 flex flex-col" aria-label="Mobile">
                {nav.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "border-b border-line py-4 font-serif text-3xl",
                      item.accent && "text-clay",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>,
        document.body,
      )}
    </header>
  );
}
