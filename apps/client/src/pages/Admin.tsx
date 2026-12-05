import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input, Select, Textarea } from "../components/ui/Field";
import { Img } from "../components/ui/Img";
import { Modal } from "../components/ui/Modal";
import { Skeleton, StatusBadge } from "../components/ui/Misc";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { api, errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDate, formatDateTime, formatINR, titleCase } from "../lib/format";
import type { DropSummary, Order, OrderStatus, Variant } from "../types";

const tabs = [
  ["dashboard", "Dashboard"],
  ["products", "Products"],
  ["orders", "Orders"],
  ["drops", "Drops"],
  ["coupons", "Coupons"],
] as const;

export default function Admin() {
  useTitle("Admin");
  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-12 lg:px-10">
      <p className="label text-stone">Console</p>
      <h1 className="mt-3 font-serif text-5xl">Admin</h1>
      <nav className="mt-8 flex gap-8 overflow-x-auto border-b border-line" aria-label="Admin sections">
        {tabs.map(([to, label]) => (
          <NavLink key={to} to={`/admin/${to}`} className={({ isActive }) => cn("label -mb-px whitespace-nowrap border-b pb-4 transition-colors", isActive ? "border-ink text-ink" : "border-transparent text-stone hover:text-ink")}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="pt-10">
        <Routes>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="orders" element={<Orders />} />
          <Route path="drops" element={<Drops />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </div>
    </div>
  );
}

// ── shared bits
function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto border border-line">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-bone">
          <tr>
            {head.map((h) => (
              <th key={h} className="label px-4 py-3 font-normal text-stone">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-center gap-4 text-sm">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Prev
      </Button>
      <span className="text-stone">
        Page {page} of {pages}
      </span>
      <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

// ── Dashboard
type Stats = {
  revenue: number;
  orders: number;
  averageOrderValue: number;
  customers: number;
  subscribers: number;
  products: number;
  byStatus: Record<string, number>;
  series: { day: string; revenue: number; orders: number }[];
  topProducts: { id: string; name?: string; image?: string; units: number; revenue: number }[];
  lowStock: { id: string; name: string; color: string; size: string; stock: number }[];
};

function Dashboard() {
  const q = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get<Stats>("/admin/stats") });
  if (q.isLoading || !q.data) return <Skeleton className="h-96" />;
  const s = q.data;
  const max = Math.max(1, ...s.series.map((d) => d.revenue));

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Revenue", formatINR(s.revenue)],
          ["Orders", String(s.orders)],
          ["Avg. order", formatINR(s.averageOrderValue)],
          ["Customers", String(s.customers)],
        ].map(([k, v]) => (
          <div key={k} className="border border-line p-5">
            <p className="label text-stone">{k}</p>
            <p className="mt-3 font-serif text-4xl">{v}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="label mb-4">Revenue · last 14 days</h2>
        <div className="flex h-48 gap-2 border-b border-line" role="img" aria-label="Daily revenue for the last 14 days">
          {s.series.map((d) => (
            <div key={d.day} className="group relative flex flex-1 items-end">
              <div className="w-full bg-ink/80 transition-colors group-hover:bg-clay" style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }} />
              <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap bg-ink px-2 py-1 text-[0.625rem] text-paper group-hover:block">
                {formatDate(d.day)} · {formatINR(d.revenue)} · {d.orders} orders
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="label mb-4">Top products</h2>
          <ul className="divide-y divide-line border-y border-line">
            {s.topProducts.map((p) => (
              <li key={p.id} className="flex items-center gap-4 py-3">
                <div className="aspect-[3/4] w-10 overflow-hidden bg-sand">
                  <Img src={p.image} alt="" />
                </div>
                <p className="flex-1 text-sm">{p.name}</p>
                <p className="text-xs text-stone">{p.units} sold</p>
                <p className="w-24 text-right text-sm">{formatINR(p.revenue)}</p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="label mb-4">Low stock</h2>
          {s.lowStock.length === 0 ? (
            <p className="text-sm text-stone">Everything is well stocked.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {s.lowStock.map((v) => (
                <li key={v.id} className="flex items-center justify-between py-3 text-sm">
                  <span>
                    {v.name} <span className="text-stone">· {v.color} · {v.size}</span>
                  </span>
                  <span className={cn("label", v.stock === 0 ? "text-clay" : "text-stone")}>{v.stock === 0 ? "Sold out" : `${v.stock} left`}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section>
        <h2 className="label mb-4">Orders by status</h2>
        <div className="flex flex-wrap gap-3">
          {Object.entries(s.byStatus).map(([k, n]) => (
            <div key={k} className="flex items-center gap-3 border border-line px-4 py-2">
              <StatusBadge status={k} /> <span className="font-serif text-2xl">{n}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ── Products
type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAt?: number;
  images: string[];
  active: boolean;
  stockTotal: number;
  variants: Variant[];
};

function Products() {
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["admin", "products", page, search],
    queryFn: () => api.get<{ items: AdminProduct[]; pages: number }>(`/admin/products?page=${page}${search ? `&q=${encodeURIComponent(search)}` : ""}`),
    placeholderData: (prev) => prev,
  });

  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => api.patch(`/admin/products/${id}`, body),
    onSuccess: () => {
      toast.success("Saved");
      void qc.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const stock = useMutation({
    mutationFn: ({ id, stock }: { id: string; stock: number }) => api.patch(`/admin/variants/${id}`, { stock }),
    onSuccess: () => {
      toast.success("Stock updated");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <div className="mb-6 max-w-sm">
        <Input label="Search products" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
      </div>
      <Table head={["Product", "Price", "Stock", "Active", ""]}>
        {q.data?.items.map((p) => (
          <FragmentRow key={p.id}>
            <tr>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="aspect-[3/4] w-9 overflow-hidden bg-sand">
                    <Img src={p.images[0]} alt="" />
                  </div>
                  <span>{p.name}</span>
                </div>
              </td>
              <td className="px-4 py-3">
                <PriceEdit value={p.price} onSave={(price) => patch.mutate({ id: p.id, body: { price } })} />
              </td>
              <td className="px-4 py-3">{p.stockTotal}</td>
              <td className="px-4 py-3">
                <input type="checkbox" className="size-4 accent-ink" aria-label={`${p.name} active`} checked={p.active} onChange={(e) => patch.mutate({ id: p.id, body: { active: e.target.checked } })} />
              </td>
              <td className="px-4 py-3 text-right">
                <button className="text-xs underline underline-offset-4" onClick={() => setOpen(open === p.id ? null : p.id)}>
                  {open === p.id ? "Hide stock" : "Edit stock"}
                </button>
              </td>
            </tr>
            {open === p.id && (
              <tr className="bg-bone/50">
                <td colSpan={5} className="px-4 py-4">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {p.variants.map((v) => (
                      <StockEdit key={v.id + v.stock} v={v} onSave={(n) => stock.mutate({ id: v.id, stock: n })} />
                    ))}
                  </div>
                </td>
              </tr>
            )}
          </FragmentRow>
        ))}
      </Table>
      <Pager page={page} pages={q.data?.pages ?? 1} onChange={setPage} />
    </>
  );
}

const FragmentRow = ({ children }: { children: ReactNode }) => <>{children}</>;

function PriceEdit({ value, onSave }: { value: number; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(value));
  return (
    <input
      aria-label="Price"
      inputMode="numeric"
      className="w-24 border border-line bg-paper px-2 py-1 outline-none focus:border-ink"
      value={v}
      onChange={(e) => setV(e.target.value.replace(/\D/g, ""))}
      onBlur={() => v !== "" && Number(v) !== value && onSave(Number(v))}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

function StockEdit({ v, onSave }: { v: Variant; onSave: (n: number) => void }) {
  const [n, setN] = useState(String(v.stock));
  return (
    <label className="flex items-center justify-between gap-3 border border-line bg-paper px-3 py-2 text-xs">
      <span>
        {v.color} · {v.size}
      </span>
      <input
        inputMode="numeric"
        className="w-16 border border-line px-2 py-1 text-right text-sm outline-none focus:border-ink"
        value={n}
        onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
        onBlur={() => n !== "" && Number(n) !== v.stock && onSave(Number(n))}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    </label>
  );
}

// ── Orders
const next: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "cancelled", "expired"],
  paid: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
};
type AdminOrder = Order & { customer: { name: string; email: string } };

function Orders() {
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["admin", "orders", page, status, search],
    queryFn: () => api.get<{ items: AdminOrder[]; pages: number }>(`/admin/orders?page=${page}${status ? `&status=${status}` : ""}${search ? `&search=${encodeURIComponent(search)}` : ""}`),
    placeholderData: (prev) => prev,
  });
  const advance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/admin/orders/${id}/status`, { status }),
    onSuccess: () => {
      toast.success("Order updated");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <div className="mb-6 grid max-w-xl grid-cols-2 gap-4">
        <Input label="Order number" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        <Select label="Status" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">All</option>
          {Object.keys(next).map((s) => (
            <option key={s} value={s}>
              {titleCase(s)}
            </option>
          ))}
        </Select>
      </div>
      <Table head={["Order", "Customer", "Placed", "Total", "Status", "Move to"]}>
        {q.data?.items.map((o) => (
          <tr key={o.id}>
            <td className="px-4 py-3 font-medium">{o.orderNumber}</td>
            <td className="px-4 py-3">
              {o.customer.name}
              <span className="block text-xs text-stone">{o.customer.email}</span>
            </td>
            <td className="px-4 py-3 text-stone">{formatDateTime(o.createdAt)}</td>
            <td className="px-4 py-3">{formatINR(o.total)}</td>
            <td className="px-4 py-3">
              <StatusBadge status={o.status} />
            </td>
            <td className="px-4 py-3">
              {next[o.status].length === 0 ? (
                <span className="text-xs text-stone">—</span>
              ) : (
                <select
                  aria-label={`Move order ${o.orderNumber}`}
                  className="border border-line bg-paper px-2 py-1 text-xs outline-none focus:border-ink"
                  value=""
                  onChange={(e) => e.target.value && advance.mutate({ id: o.id, status: e.target.value })}
                >
                  <option value="">Select…</option>
                  {next[o.status].map((s) => (
                    <option key={s} value={s}>
                      {titleCase(s)}
                    </option>
                  ))}
                </select>
              )}
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={q.data?.pages ?? 1} onChange={setPage} />
    </>
  );
}

// ── Drops
type AdminDrop = DropSummary & { productIds: string[] };
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function Drops() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["admin", "drops"], queryFn: () => api.get<{ items: AdminDrop[] }>("/admin/drops") });
  const [editing, setEditing] = useState<AdminDrop | "new" | null>(null);
  const [form, setForm] = useState({ name: "", number: "1", tagline: "", description: "", startsAt: "", endsAt: "", maxPerCustomer: "2", concurrency: "25" });

  function open(d: AdminDrop | "new") {
    const hour = 3_600_000;
    setForm(
      d === "new"
        ? { name: "", number: String((q.data?.items.length ?? 0) + 1), tagline: "", description: "", startsAt: toLocal(new Date(Date.now() + 24 * hour).toISOString()), endsAt: toLocal(new Date(Date.now() + 72 * hour).toISOString()), maxPerCustomer: "2", concurrency: "25" }
        : { name: d.name, number: String(d.number), tagline: d.tagline ?? "", description: d.description ?? "", startsAt: toLocal(d.startsAt), endsAt: toLocal(d.endsAt), maxPerCustomer: String(d.maxPerCustomer), concurrency: "25" },
    );
    setEditing(d);
  }

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name,
        number: Number(form.number),
        tagline: form.tagline || undefined,
        description: form.description || undefined,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: new Date(form.endsAt).toISOString(),
        maxPerCustomer: Number(form.maxPerCustomer),
        ...(editing === "new" && { concurrency: Number(form.concurrency) }),
      };
      return editing === "new" ? api.post("/admin/drops", body) : api.patch(`/admin/drops/${(editing as AdminDrop).id}`, body);
    },
    onSuccess: () => {
      toast.success("Drop saved");
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["admin", "drops"] });
      void qc.invalidateQueries({ queryKey: ["drops"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <div className="mb-6 flex justify-end">
        <Button onClick={() => open("new")}>New drop</Button>
      </div>
      <Table head={["Drop", "Window", "Status", "Pieces", "Units left", ""]}>
        {q.data?.items.map((d) => (
          <tr key={d.id}>
            <td className="px-4 py-3 font-medium">
              #{d.number} {d.name}
            </td>
            <td className="px-4 py-3 text-stone">
              {formatDateTime(d.startsAt)} → {formatDateTime(d.endsAt)}
            </td>
            <td className="px-4 py-3">
              <span className={cn("label", d.status === "live" && "text-clay")}>{d.status}</span>
            </td>
            <td className="px-4 py-3">{d.productCount}</td>
            <td className="px-4 py-3">{d.unitsLeft}</td>
            <td className="px-4 py-3 text-right">
              <button className="text-xs underline underline-offset-4" onClick={() => open(d)}>
                Edit
              </button>
            </td>
          </tr>
        ))}
      </Table>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New drop" : "Edit drop"}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid grid-cols-[1fr_5rem] gap-4">
            <Input label="Name" value={form.name} onChange={set("name")} required />
            <Input label="No." inputMode="numeric" value={form.number} onChange={set("number")} required />
          </div>
          <Input label="Tagline" value={form.tagline} onChange={set("tagline")} />
          <Textarea label="Description" value={form.description} onChange={set("description")} className="[&_textarea]:min-h-20" />
          <Input label="Opens" type="datetime-local" value={form.startsAt} onChange={set("startsAt")} required />
          <Input label="Closes" type="datetime-local" value={form.endsAt} onChange={set("endsAt")} required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Max per customer" inputMode="numeric" value={form.maxPerCustomer} onChange={set("maxPerCustomer")} />
            {editing === "new" && <Input label="Concurrent shoppers" inputMode="numeric" value={form.concurrency} onChange={set("concurrency")} />}
          </div>
          <Button type="submit" className="w-full" loading={save.isPending}>
            Save drop
          </Button>
        </form>
      </Modal>
    </>
  );
}

// ── Coupons
type CouponRow = { _id: string; code: string; description?: string; type: "percent" | "flat"; value: number; minSubtotal: number; expiresAt?: string; active: boolean; used: number };

function Coupons() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["admin", "coupons"], queryFn: () => api.get<{ items: CouponRow[] }>("/admin/coupons") });
  const [form, setForm] = useState({ code: "", type: "percent", value: "10", minSubtotal: "0", description: "" });
  const [open, setOpen] = useState(false);

  const create = useMutation({
    mutationFn: () => api.post("/admin/coupons", { code: form.code, type: form.type, value: Number(form.value), minSubtotal: Number(form.minSubtotal), description: form.description || undefined }),
    onSuccess: () => {
      toast.success("Coupon created");
      setOpen(false);
      setForm({ code: "", type: "percent", value: "10", minSubtotal: "0", description: "" });
      void qc.invalidateQueries({ queryKey: ["admin", "coupons"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.patch(`/admin/coupons/${id}`, { active }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "coupons"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <div className="mb-6 flex justify-end">
        <Button onClick={() => setOpen(true)}>New coupon</Button>
      </div>
      <Table head={["Code", "Discount", "Min. spend", "Expires", "Used", "Active"]}>
        {q.data?.items.map((c) => (
          <tr key={c._id}>
            <td className="px-4 py-3 font-medium">
              {c.code}
              {c.description && <span className="block text-xs font-normal text-stone">{c.description}</span>}
            </td>
            <td className="px-4 py-3">{c.type === "percent" ? `${c.value}%` : formatINR(c.value)}</td>
            <td className="px-4 py-3">{c.minSubtotal ? formatINR(c.minSubtotal) : "—"}</td>
            <td className="px-4 py-3 text-stone">{c.expiresAt ? formatDate(c.expiresAt) : "Never"}</td>
            <td className="px-4 py-3">{c.used}</td>
            <td className="px-4 py-3">
              <input type="checkbox" className="size-4 accent-ink" aria-label={`${c.code} active`} checked={c.active} onChange={(e) => toggle.mutate({ id: c._id, active: e.target.checked })} />
            </td>
          </tr>
        ))}
      </Table>

      <Modal open={open} onClose={() => setOpen(false)} title="New coupon">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Input label="Code" value={form.code} onChange={set("code")} required />
          <Input label="Description" value={form.description} onChange={set("description")} />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Type" value={form.type} onChange={set("type")}>
              <option value="percent">Percent</option>
              <option value="flat">Flat (₹)</option>
            </Select>
            <Input label="Value" inputMode="numeric" value={form.value} onChange={set("value")} required />
          </div>
          <Input label="Minimum spend (₹)" inputMode="numeric" value={form.minSubtotal} onChange={set("minSubtotal")} />
          <Button type="submit" className="w-full" loading={create.isPending}>
            Create coupon
          </Button>
        </form>
      </Modal>
    </>
  );
}
