import { Link } from "react-router-dom";
import { Button } from "../ui/Button";

const columns = [
  { title: "Shop", links: ["New arrivals", "Women", "Men", "Accessories", "Sale"] },
  { title: "Help", links: ["Shipping", "Returns", "Size guide", "Track order", "Contact"] },
  { title: "Ojas", links: ["Our story", "Drops", "Materials", "Careers"] },
];

export function Footer() {
  return (
    <footer className="mt-32 border-t border-line bg-bone">
      <div className="mx-auto grid max-w-[1600px] gap-14 px-5 py-16 lg:grid-cols-[1.4fr_2fr] lg:px-10">
        <div className="max-w-md">
          <p className="font-serif text-4xl leading-tight">
            Be first to the <em>next drop.</em>
          </p>
          <p className="mt-3 text-sm text-stone">Small runs sell out. Get a reminder before each release.</p>
          <form className="mt-6 flex border-b border-ink" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="footer-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-email"
              type="email"
              required
              placeholder="Email address"
              className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-stone"
            />
            <Button type="submit" variant="link" size="md" className="pr-0">
              Subscribe
            </Button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="label">{col.title}</h3>
              <ul className="mt-5 space-y-3 text-sm text-stone">
                {col.links.map((l) => (
                  <li key={l}>
                    <Link to="/" className="transition-colors hover:text-ink">
                      {l}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-5 py-6 text-xs text-stone sm:flex-row sm:justify-between lg:px-10">
          <span>© {new Date().getFullYear()} Ojas. A portfolio project, not a real store.</span>
          <span className="flex gap-6">
            <Link to="/" className="hover:text-ink">Privacy</Link>
            <Link to="/" className="hover:text-ink">Terms</Link>
            <Link to="/design" className="hover:text-ink">Design system</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
