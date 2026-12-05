import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { useAuth } from "../context/AuthContext";
import { useTitle } from "../hooks/useTitle";
import { ApiError, errorMessage } from "../lib/api";

/** Only follow same-site paths from ?next= so the redirect can't be abused. */
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/");

export function fieldErrors(e: unknown): Record<string, string> {
  if (e instanceof ApiError && e.code === "VALIDATION_ERROR" && e.details && typeof e.details === "object") {
    return Object.fromEntries(Object.entries(e.details as Record<string, string[]>).map(([k, v]) => [k, v?.[0] ?? ""]));
  }
  return {};
}

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  useTitle(isLogin ? "Sign in" : "Create account");
  const auth = useAuth();
  const [sp] = useSearchParams();
  const next = safeNext(sp.get("next"));
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (auth.user) return <Navigate to={next} replace />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setErrors({});
    try {
      if (isLogin) await auth.login(form.email, form.password);
      else await auth.register(form.name, form.email, form.password);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const other = `${isLogin ? "/register" : "/login"}${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-5 py-16">
      <form onSubmit={submit} className="w-full" noValidate>
        <p className="label text-stone">{isLogin ? "Welcome back" : "Join Ojas"}</p>
        <h1 className="mt-3 font-serif text-5xl">{isLogin ? "Sign in" : "Create account"}</h1>

        <div className="mt-10 space-y-5">
          {!isLogin && <Input label="Full name" autoComplete="name" value={form.name} onChange={set("name")} error={errors["name"]} required />}
          <Input label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors["email"]} required />
          <Input
            label="Password"
            type="password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            value={form.password}
            onChange={set("password")}
            error={errors["password"]}
            hint={isLogin ? undefined : "At least 8 characters, with a letter and a number."}
            required
          />
        </div>

        {error && !Object.keys(errors).length && (
          <p role="alert" className="mt-5 text-sm text-clay">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="mt-8 w-full" loading={busy}>
          {isLogin ? "Sign in" : "Create account"}
        </Button>

        <p className="mt-6 text-center text-sm text-stone">
          {isLogin ? "New to Ojas?" : "Already have an account?"}{" "}
          <Link to={other} className="text-ink underline underline-offset-4">
            {isLogin ? "Create an account" : "Sign in"}
          </Link>
        </p>

        {isLogin && (
          <div className="mt-10 border border-line p-4 text-xs text-stone">
            <p className="label mb-2 text-ink">Demo accounts</p>
            <button type="button" className="block underline underline-offset-4" onClick={() => setForm((f) => ({ ...f, email: "demo@ojas.test", password: "Demo@12345" }))}>
              Fill shopper: demo@ojas.test
            </button>
            <button type="button" className="mt-1 block underline underline-offset-4" onClick={() => setForm((f) => ({ ...f, email: "admin@ojas.test", password: "Admin@12345" }))}>
              Fill admin: admin@ojas.test
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
