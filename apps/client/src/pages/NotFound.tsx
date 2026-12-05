import { Link } from "react-router-dom";
import { buttonStyles } from "../components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
      <p className="label text-stone">Coming soon</p>
      <h1 className="mt-4 font-serif text-6xl">This page is <em>still being made.</em></h1>
      <Link to="/" className={buttonStyles({ className: "mt-10" })}>
        Back home
      </Link>
    </div>
  );
}
