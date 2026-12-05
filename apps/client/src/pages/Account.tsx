import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { ProductCard, ProductGridSkeleton } from "../components/product/ProductCard";
import { Button, buttonStyles } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { Img } from "../components/ui/Img";
import { EmptyState, Skeleton, StatusBadge } from "../components/ui/Misc";
import { Modal } from "../components/ui/Modal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { api, errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDate, formatINR } from "../lib/format";
import type { Address, Order, Product } from "../types";
import { fieldErrors } from "./Auth";

const tabs = [
  ["orders", "Orders"],
  ["wishlist", "Wishlist"],
  ["addresses", "Addresses"],
  ["profile", "Profile"],
] as const;

export default function Account() {
  useTitle("My account");
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-14 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-stone">My account</p>
          <h1 className="mt-3 font-serif text-5xl">Hello, {user.name.split(" ")[0]}</h1>
        </div>
        <div className="flex gap-3">
          {user.role === "admin" && (
            <Link to="/admin" className={buttonStyles({ variant: "outline", size: "sm" })}>
              Admin
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await logout();
              nav("/");
            }}
          >
            Sign out
          </Button>
        </div>
      </div>

      <nav className="mt-10 flex gap-8 overflow-x-auto border-b border-line" aria-label="Account sections">
        {tabs.map(([to, label]) => (
          <NavLink key={to} to={`/account/${to}`} className={({ isActive }) => cn("label -mb-px whitespace-nowrap border-b pb-4 transition-colors", isActive ? "border-ink text-ink" : "border-transparent text-stone hover:text-ink")}>
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="pt-10">
        <Routes>
          <Route index element={<Navigate to="orders" replace />} />
          <Route path="orders" element={<Orders />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="addresses" element={<Addresses />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="orders" replace />} />
        </Routes>
      </div>
    </div>
  );
}

function Orders() {
  const q = useQuery({ queryKey: ["orders"], queryFn: () => api.get<{ items: Order[] }>("/orders") });
  if (q.isLoading) return <Skeleton className="h-48" />;
  if (!q.data?.items.length)
    return <EmptyState title="No orders yet" body="When you place an order, it'll show up here." action={<Link to="/shop" className={buttonStyles()}>Start shopping</Link>} />;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {q.data.items.map((o) => (
        <li key={o.id}>
          <Link to={`/orders/${o.id}`} className="flex flex-wrap items-center gap-5 py-5 transition-colors hover:bg-bone/60 sm:px-3">
            <div className="flex -space-x-3">
              {o.items.slice(0, 3).map((i, idx) => (
                <div key={idx} className="size-14 overflow-hidden rounded-full border-2 border-paper bg-sand">
                  <Img src={i.image} alt="" />
                </div>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{o.orderNumber}</p>
              <p className="text-sm text-stone">
                {formatDate(o.createdAt)} · {o.items.reduce((a, i) => a + i.qty, 0)} items
              </p>
            </div>
            <StatusBadge status={o.status} />
            <p className="w-24 text-right text-sm">{formatINR(o.total)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Wishlist() {
  const q = useQuery({ queryKey: ["wishlist"], queryFn: () => api.get<{ items: Product[] }>("/wishlist") });
  const { user } = useAuth();
  // Items un-hearted here disappear from the grid straight away.
  const items = (q.data?.items ?? []).filter((p) => user?.wishlist.includes(p.id));
  if (!q.isLoading && items.length === 0)
    return <EmptyState title="Your wishlist is empty" body="Tap the heart on anything you love to save it here." action={<Link to="/shop" className={buttonStyles()}>Browse the shop</Link>} />;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:gap-x-6">
      {q.isLoading ? <ProductGridSkeleton count={3} /> : items.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

const blank = { label: "", name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

function Addresses() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const apply = (addresses: Address[]) => setUser({ ...user, addresses });

  function open(a: Address | "new") {
    setErrors({});
    setForm(a === "new" ? { ...blank, name: user!.name } : { label: a.label ?? "", name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state, pincode: a.pincode });
    setEditing(a);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const body = { ...form, label: form.label || undefined, line2: form.line2 || undefined };
      const res =
        editing === "new"
          ? await api.post<{ addresses: Address[] }>("/account/addresses", body)
          : await api.put<{ addresses: Address[] }>(`/account/addresses/${(editing as Address).id}`, body);
      apply(res.addresses);
      setEditing(null);
      toast.success("Address saved");
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(a: Address) {
    if (!confirm("Delete this address?")) return;
    try {
      apply((await api.del<{ addresses: Address[] }>(`/account/addresses/${a.id}`)).addresses);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function makeDefault(a: Address) {
    try {
      apply((await api.put<{ addresses: Address[] }>(`/account/addresses/${a.id}`, { ...a, isDefault: true, id: undefined })).addresses);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {user.addresses.map((a) => (
          <div key={a.id} className="border border-line p-5 text-sm">
            <div className="flex items-center justify-between">
              <p className="font-medium">
                {a.name} {a.label && <span className="label ml-2 text-stone">{a.label}</span>}
              </p>
              {a.isDefault && <span className="label text-clay">Default</span>}
            </div>
            <p className="mt-2 leading-relaxed text-stone">
              {a.line1}
              {a.line2 && `, ${a.line2}`}
              <br />
              {a.city}, {a.state} {a.pincode}
              <br />
              {a.phone}
            </p>
            <div className="mt-4 flex gap-5 text-xs">
              <button className="underline underline-offset-4" onClick={() => open(a)}>
                Edit
              </button>
              <button className="underline underline-offset-4" onClick={() => remove(a)}>
                Delete
              </button>
              {!a.isDefault && (
                <button className="underline underline-offset-4" onClick={() => makeDefault(a)}>
                  Make default
                </button>
              )}
            </div>
          </div>
        ))}
        <button onClick={() => open("new")} className="grid min-h-40 place-items-center border border-dashed border-stone text-sm text-stone transition-colors hover:border-ink hover:text-ink">
          + Add an address
        </button>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New address" : "Edit address"}>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Input className="sm:col-span-2" label="Label (e.g. Home)" value={form.label} onChange={set("label")} />
          <Input label="Full name" value={form.name} onChange={set("name")} error={errors["name"]} />
          <Input label="Mobile" inputMode="numeric" maxLength={10} value={form.phone} onChange={set("phone")} error={errors["phone"]} />
          <Input className="sm:col-span-2" label="Address" value={form.line1} onChange={set("line1")} error={errors["line1"]} />
          <Input className="sm:col-span-2" label="Apartment, landmark (optional)" value={form.line2} onChange={set("line2")} />
          <Input label="City" value={form.city} onChange={set("city")} error={errors["city"]} />
          <Input label="State" value={form.state} onChange={set("state")} error={errors["state"]} />
          <Input label="PIN code" inputMode="numeric" maxLength={6} value={form.pincode} onChange={set("pincode")} error={errors["pincode"]} />
          <div className="flex items-end">
            <Button type="submit" className="w-full" loading={busy}>
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const profile = useMutation({
    mutationFn: () => api.patch<{ user: NonNullable<typeof user> }>("/account/profile", { name, phone }),
    onSuccess: (r) => {
      setUser(r.user);
      setErrors({});
      toast.success("Profile updated");
    },
    onError: (e) => {
      setErrors(fieldErrors(e));
      toast.error(errorMessage(e));
    },
  });
  const password = useMutation({
    mutationFn: () => api.post("/account/password", pw),
    onSuccess: () => {
      setPw({ current: "", next: "" });
      toast.success("Password changed");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="grid gap-16 lg:grid-cols-2">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          profile.mutate();
        }}
      >
        <h2 className="font-serif text-3xl">Details</h2>
        <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errors["name"]} />
        <Input label="Email" value={user?.email ?? ""} disabled hint="Email can't be changed." />
        <Input label="Mobile" inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value)} error={errors["phone"]} />
        <Button type="submit" loading={profile.isPending}>
          Save changes
        </Button>
      </form>

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          password.mutate();
        }}
      >
        <h2 className="font-serif text-3xl">Password</h2>
        <Input label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <Input label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint="At least 8 characters, with a letter and a number." />
        <Button type="submit" variant="outline" loading={password.isPending} disabled={!pw.current || !pw.next}>
          Change password
        </Button>
      </form>
    </div>
  );
}
