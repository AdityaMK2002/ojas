import { Tag, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { formatINR } from "../../lib/format";
import { Button, buttonStyles } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { QtyStepper, Skeleton } from "../ui/Misc";

export function CartDrawer() {
  const { cart, loading, drawerOpen, closeDrawer, setQty, remove, applyCoupon, removeCoupon } = useCart();
  const nav = useNavigate();
  const [code, setCode] = useState("");
  const [applying, setApplying] = useState(false);

  const empty = !cart || cart.items.length === 0;
  const progress = cart ? Math.min(100, ((cart.subtotal - cart.discount) / cart.freeShippingThreshold) * 100) : 0;

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setApplying(true);
    if (await applyCoupon(code.trim())) setCode("");
    setApplying(false);
  }

  return (
    <Drawer open={drawerOpen} onClose={closeDrawer} title={`Your bag${cart && cart.count ? ` (${cart.count})` : ""}`}>
      {loading ? (
        <div className="space-y-6 p-6">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : empty ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <p className="font-serif text-4xl">Your bag is empty</p>
          <p className="mt-3 text-sm text-stone">Pieces you add will wait for you here.</p>
          <Link to="/shop/new" onClick={closeDrawer} className={buttonStyles({ className: "mt-8" })}>
            Shop new arrivals
          </Link>
        </div>
      ) : (
        <>
          <div className="border-b border-line px-6 py-4">
            <p className="text-xs text-stone">
              {cart.freeShippingRemaining > 0 ? (
                <>
                  You're <span className="text-ink">{formatINR(cart.freeShippingRemaining)}</span> away from complimentary shipping
                </>
              ) : (
                "You've unlocked complimentary shipping"
              )}
            </p>
            <div className="mt-2 h-px bg-line">
              <div className="h-px bg-ink transition-all duration-700 ease-out-expo" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
            {cart.items.map((i) => (
              <li key={i.variantId} className="flex gap-4 py-5">
                <Link to={`/product/${i.slug}`} onClick={closeDrawer} className="block w-24 shrink-0 bg-sand">
                  {i.image ? <img src={i.image} alt={i.name} className="aspect-[3/4] w-full object-cover" /> : <div className="aspect-[3/4]" />}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/product/${i.slug}`} onClick={closeDrawer} className="label leading-snug">
                      {i.name}
                    </Link>
                    <button aria-label={`Remove ${i.name}`} className="-mr-1 grid size-7 shrink-0 place-items-center text-stone hover:text-ink" onClick={() => remove(i.variantId)}>
                      <X size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-stone">
                    {i.color} · {i.size}
                  </p>
                  {!i.ok && (
                    <p className="mt-1 text-xs text-clay" role="alert">
                      {i.stock === 0 ? "Sold out" : `Only ${i.stock} left`}. Please update the quantity.
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <QtyStepper size="sm" value={i.qty} max={Math.min(10, Math.max(i.stock, i.qty))} onChange={(n) => setQty(i.variantId, n)} />
                    <p className="text-sm">{formatINR(i.lineTotal)}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="space-y-4 border-t border-line px-6 py-5">
            {cart.coupon ? (
              <div className="flex items-center justify-between bg-bone px-4 py-3 text-sm">
                <span className="flex items-center gap-2">
                  <Tag size={14} strokeWidth={1.5} />
                  <span className="label">{cart.coupon.code}</span>
                </span>
                <button className="text-xs text-stone underline underline-offset-4 hover:text-ink" onClick={() => void removeCoupon()}>
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={submitCode} className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Discount code"
                  aria-label="Discount code"
                  className="min-w-0 flex-1 border border-line px-4 py-2.5 text-sm uppercase outline-none placeholder:normal-case placeholder:text-stone/70 focus:border-ink"
                />
                <Button type="submit" variant="outline" size="md" loading={applying}>
                  Apply
                </Button>
              </form>
            )}
            {cart.couponError && <p className="text-xs text-clay">{cart.couponError}</p>}

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-stone">Subtotal</dt>
                <dd>{formatINR(cart.subtotal)}</dd>
              </div>
              {cart.discount > 0 && (
                <div className="flex justify-between text-clay">
                  <dt>Discount</dt>
                  <dd>−{formatINR(cart.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-stone">Shipping</dt>
                <dd>{cart.shipping === 0 ? "Free" : formatINR(cart.shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt>Total</dt>
                <dd className="font-medium">{formatINR(cart.total)}</dd>
              </div>
            </dl>
            <p className="text-xs text-stone">Prices include GST.</p>
            <Button
              size="lg"
              className="w-full"
              disabled={cart.hasIssues}
              onClick={() => {
                closeDrawer();
                nav("/checkout");
              }}
            >
              Checkout
            </Button>
          </div>
        </>
      )}
    </Drawer>
  );
}
