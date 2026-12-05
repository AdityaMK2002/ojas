import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PayModal } from "../components/checkout/PayModal";
import { Button, buttonStyles } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { EmptyState, PageHeader } from "../components/ui/Misc";
import { Img } from "../components/ui/Img";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { api, errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatINR } from "../lib/format";
import type { Order, PaymentSession } from "../types";
import { fieldErrors } from "./Auth";

const blank = { name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

export default function Checkout() {
  useTitle("Checkout");
  const { user } = useAuth();
  const { cart, loading } = useCart();
  const toast = useToast();
  const qc = useQueryClient();
  const nav = useNavigate();

  const saved = user?.addresses ?? [];
  const [selected, setSelected] = useState<string | "new">(saved.find((a) => a.isDefault)?.id ?? saved[0]?.id ?? "new");
  const [form, setForm] = useState({ ...blank, name: user?.name ?? "", phone: user?.phone ?? "" });
  const [save, setSave] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<{ order: Order; payment: PaymentSession } | null>(null);

  // One idempotency key per distinct cart. Retrying the same cart can never create a second order.
  const keyRef = useRef({ sig: "", key: "" });
  const sig = cart ? JSON.stringify([cart.items.map((i) => [i.variantId, i.qty]), cart.coupon?.code, selected]) : "";
  if (keyRef.current.sig !== sig) keyRef.current = { sig, key: crypto.randomUUID() };

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (loading) return <div className="min-h-[50vh]" />;
  if (!cart || cart.items.length === 0)
    return (
      <EmptyState title="Your bag is empty" body="Add something you love before checking out." action={<Link to="/shop" className={buttonStyles()}>Start shopping</Link>} />
    );

  async function place() {
    if (!cart || busy) return;
    if (cart.hasIssues) return void toast.error("Some items in your bag need attention first.");
    setBusy(true);
    setErrors({});
    try {
      const body =
        selected === "new"
          ? { idempotencyKey: keyRef.current.key, address: { ...form, line2: form.line2 || undefined }, saveAddress: save }
          : { idempotencyKey: keyRef.current.key, addressId: selected };
      const res = await api.post<{ order: Order; payment: PaymentSession }>("/checkout", body);
      setSession(res);
      void qc.invalidateQueries({ queryKey: ["cart"] });
      if (selected === "new" && save) void qc.invalidateQueries({ queryKey: ["me"] });
    } catch (e) {
      const fe = fieldErrors(e);
      const flat = Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.replace(/^address\./, ""), v]));
      setErrors(flat);
      toast.error(errorMessage(e));
      void qc.invalidateQueries({ queryKey: ["cart"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="Secure checkout" title="Checkout" />
      <div className="mx-auto grid max-w-[1400px] gap-12 px-5 pb-24 lg:grid-cols-[1fr_26rem] lg:gap-20 lg:px-10">
        <div>
          <h2 className="label border-b border-line pb-4">1 · Delivery address</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {saved.map((a) => (
              <label key={a.id} className={cn("cursor-pointer border p-4 text-sm transition-colors", selected === a.id ? "border-ink" : "border-line hover:border-stone")}>
                <input type="radio" name="addr" className="sr-only" checked={selected === a.id} onChange={() => setSelected(a.id)} />
                <p className="font-medium">
                  {a.name} {a.label && <span className="label ml-2 text-stone">{a.label}</span>}
                </p>
                <p className="mt-1 text-stone">
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.pincode}
                </p>
                <p className="mt-1 text-stone">{a.phone}</p>
              </label>
            ))}
            <label className={cn("flex cursor-pointer items-center border p-4 text-sm transition-colors", selected === "new" ? "border-ink" : "border-line hover:border-stone")}>
              <input type="radio" name="addr" className="sr-only" checked={selected === "new"} onChange={() => setSelected("new")} />+ Deliver to a new address
            </label>
          </div>

          {selected === "new" && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Input label="Full name" autoComplete="name" value={form.name} onChange={set("name")} error={errors["name"]} />
              <Input label="Mobile number" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={form.phone} onChange={set("phone")} error={errors["phone"]} />
              <Input className="sm:col-span-2" label="Address" autoComplete="address-line1" value={form.line1} onChange={set("line1")} error={errors["line1"]} />
              <Input className="sm:col-span-2" label="Apartment, landmark (optional)" autoComplete="address-line2" value={form.line2} onChange={set("line2")} />
              <Input label="City" autoComplete="address-level2" value={form.city} onChange={set("city")} error={errors["city"]} />
              <Input label="State" autoComplete="address-level1" value={form.state} onChange={set("state")} error={errors["state"]} />
              <Input label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode} onChange={set("pincode")} error={errors["pincode"]} />
              <label className="flex items-center gap-3 self-end pb-3 text-sm">
                <input type="checkbox" className="size-4 accent-ink" checked={save} onChange={(e) => setSave(e.target.checked)} />
                Save for next time
              </label>
            </div>
          )}

          <h2 className="label mt-14 border-b border-line pb-4">2 · Payment</h2>
          <p className="mt-6 text-sm text-stone">You'll confirm payment on the next step. Your items are held for 10 minutes once you place the order.</p>
        </div>

        <aside className="h-fit bg-bone p-6 lg:sticky lg:top-24">
          <h2 className="label">Order summary</h2>
          <ul className="mt-6 space-y-5">
            {cart.items.map((i) => (
              <li key={i.variantId} className="flex gap-4">
                <div className="aspect-[3/4] w-16 shrink-0 overflow-hidden bg-sand">
                  <Img src={i.image} alt="" />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">{i.name}</p>
                  <p className="text-stone">
                    {i.color} · {i.size} · Qty {i.qty}
                  </p>
                  {!i.ok && <p className="text-xs text-clay">Not enough stock — adjust in your bag.</p>}
                </div>
                <p className="text-sm">{formatINR(i.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 border-t border-line pt-5 text-sm">
            <Row k="Subtotal" v={formatINR(cart.subtotal)} />
            {cart.discount > 0 && <Row k={`Discount (${cart.coupon?.code})`} v={`−${formatINR(cart.discount)}`} />}
            <Row k="Shipping" v={cart.shipping === 0 ? "Free" : formatINR(cart.shipping)} />
            <div className="flex justify-between border-t border-line pt-4 text-base font-medium">
              <dt>Total</dt>
              <dd>{formatINR(cart.total)}</dd>
            </div>
          </dl>
          <Button size="lg" className="mt-6 w-full" loading={busy} onClick={place}>
            Place order
          </Button>
          <Link to="/shop" className="mt-4 block text-center text-xs text-stone underline underline-offset-4">
            Continue shopping
          </Link>
        </aside>
      </div>

      {session && (
        <PayModal
          order={session.order}
          payment={session.payment}
          onPaid={(o) => {
            toast.success("Payment received — thank you!");
            void qc.invalidateQueries({ queryKey: ["orders"] });
            void qc.invalidateQueries({ queryKey: ["cart"] }); // the server empties the bag once payment lands
            nav(`/orders/${o.id}?placed=1`, { replace: true });
          }}
          onDismiss={() => {
            void qc.invalidateQueries({ queryKey: ["orders"] });
            nav(`/orders/${session.order.id}`, { replace: true });
          }}
        />
      )}
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-stone">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
