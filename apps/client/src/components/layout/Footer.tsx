import { useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../../context/ToastContext";
import { api, errorMessage } from "../../lib/api";
import { Button } from "../ui/Button";

const columns = [
  {
    title: "Shop",
    links: [
      ["New arrivals", "/shop/new"],
      ["Women", "/shop/women"],
      ["Men", "/shop/men"],
      ["Accessories", "/shop/accessories"],
      ["Sale", "/shop/sale"],
    ],
  },
  {
    title: "Help",
    links: [
      ["Shipping", "/help#shipping"],
      ["Returns", "/help#returns"],
      ["Size guide", "/help#sizing"],
      ["Track an order", "/account/orders"],
      ["FAQ", "/help#faq"],
    ],
  },
  {
    title: "Ojas",
    links: [
      ["Our story", "/about"],
      ["Drops", "/drops"],
      ["Materials", "/about#materials"],
      ["Photo credits", "/about#credits"],
    ],
  },
] as const;

export function Footer() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/newsletter", { email });
      toast.success("You're on the list.");
      setEmail("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <footer className="mt-32 border-t border-line bg-bone">
      <div className="mx-auto grid max-w-[1600px] gap-14 px-5 py-16 lg:grid-cols-[1.4fr_2fr] lg:px-10">
        <div className="max-w-md">
          <p className="font-serif text-4xl leading-tight">
            Be first to the <em>next drop.</em>
          </p>
          <p className="mt-3 text-sm text-stone">Small runs sell out. Get a reminder before each release.</p>
          <form className="mt-6 flex border-b border-ink" onSubmit={subscribe}>
            <label htmlFor="footer-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-stone"
            />
            <Button type="submit" variant="link" size="md" className="pr-0" loading={busy}>
              Subscribe
            </Button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="label">{col.title}</h3>
              <ul className="mt-5 space-y-3 text-sm text-stone">
                {col.links.map(([label, to]) => (
                  <li key={label}>
                    <Link to={to} className="transition-colors hover:text-ink">
                      {label}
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
            <Link to="/help#privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/help#terms" className="hover:text-ink">Terms</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
