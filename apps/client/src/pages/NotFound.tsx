import { Link } from "react-router-dom";
import { buttonStyles } from "../components/ui/Button";
import { useTitle } from "../hooks/useTitle";

export default function NotFound() {
  useTitle("Page not found");
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
      <p className="label text-stone">404</p>
      <h1 className="mt-4 font-serif text-6xl">
        We couldn't find <em>that page.</em>
      </h1>
      <p className="mt-4 text-stone">It may have moved, or the link might be mistyped.</p>
      <div className="mt-10 flex gap-3">
        <Link to="/" className={buttonStyles()}>
          Back home
        </Link>
        <Link to="/shop" className={buttonStyles({ variant: "outline" })}>
          Shop all
        </Link>
      </div>
    </div>
  );
}
