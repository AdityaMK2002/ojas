import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { cn } from "../../lib/cn";
import { Drawer } from "../ui/Drawer";
import { SearchOverlay } from "./SearchOverlay";

const nav = [
  { label: "New", to: "/shop/new" },
  { label: "Women", to: "/shop/women" },
  { label: "Men", to: "/shop/men" },
  { label: "Accessories", to: "/shop/accessories" },
  { label: "Drops", to: "/drops", accent: true },
  { label: "Sale", to: "/shop/sale" },
];

const iconBtn = "relative grid size-9 place-items-center transition-opacity hover:opacity-60";

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute right-0 top-0 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.625rem] leading-4 text-paper">
      {n > 9 ? "9+" : n}
    </span>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const { count, openDrawer } = useCart();
  const { user } = useAuth();
  const wishCount = user?.wishlist.length ?? 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("sticky top-0 z-40 border-b bg-paper/95 backdrop-blur transition-colors duration-300", scrolled ? "border-line" : "border-transparent")}>
      <div className="mx-auto grid h-16 max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center px-5 lg:px-10">
        <div className="flex items-center">
          <button className={cn(iconBtn, "-ml-2 xl:hidden")} aria-label="Open menu" onClick={() => setMenu(true)}>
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

        <div className="flex items-center justify-end gap-0.5 lg:gap-2">
          <button className={iconBtn} aria-label="Search" onClick={() => setSearch(true)}>
            <Search size={19} strokeWidth={1.5} />
          </button>
          <Link to="/account/wishlist" className={cn(iconBtn, "hidden sm:grid")} aria-label={`Wishlist, ${wishCount} items`}>
            <Heart size={19} strokeWidth={1.5} />
            <Badge n={wishCount} />
          </Link>
          <Link to={user ? "/account" : "/login"} className={cn(iconBtn, "hidden sm:grid")} aria-label={user ? "Your account" : "Sign in"}>
            <User size={19} strokeWidth={1.5} />
            {user && <span className="absolute bottom-1.5 right-1.5 size-1.5 rounded-full bg-emerald-500" />}
          </Link>
          <button className={cn(iconBtn, "-mr-2")} aria-label={`Bag, ${count} items`} onClick={openDrawer}>
            <ShoppingBag size={19} strokeWidth={1.5} />
            <Badge n={count} />
          </button>
        </div>
      </div>

      <SearchOverlay open={search} onClose={() => setSearch(false)} />

      <Drawer open={menu} onClose={() => setMenu(false)} title="Menu" side="left">
        <nav className="flex flex-1 flex-col overflow-y-auto px-6 pb-6" aria-label="Mobile">
          {nav.map((item) => (
            <Link key={item.label} to={item.to} onClick={() => setMenu(false)} className={cn("border-b border-line py-4 font-serif text-3xl", item.accent && "text-clay")}>
              {item.label}
            </Link>
          ))}
          <div className="mt-8 grid gap-4 text-sm">
            <Link to={user ? "/account" : "/login"} onClick={() => setMenu(false)} className="label">
              {user ? `Hi, ${user.name.split(" ")[0]}` : "Sign in or create account"}
            </Link>
            <Link to="/account/wishlist" onClick={() => setMenu(false)} className="label">
              Wishlist {wishCount > 0 && `(${wishCount})`}
            </Link>
            <Link to="/help" onClick={() => setMenu(false)} className="label">
              Help
            </Link>
          </div>
        </nav>
      </Drawer>
    </header>
  );
}
