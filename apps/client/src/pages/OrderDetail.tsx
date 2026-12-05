import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { PayModal } from "../components/checkout/PayModal";
import { Button, buttonStyles } from "../components/ui/Button";
import { Img } from "../components/ui/Img";
import { EmptyState, Skeleton, StatusBadge } from "../components/ui/Misc";
import { useToast } from "../context/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { api, errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDateTime, formatINR, titleCase } from "../lib/format";
import type { Order, PaymentSession } from "../types";

const steps = ["paid", "packed", "shipped", "delivered"] as const;

export default function OrderDetail() {
  const { id = "" } = useParams();
  const [sp] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const [pay, setPay] = useState<{ order: Order; payment: PaymentSession } | null>(null);

  const q = useQuery({
    queryKey: ["orders", id],
    queryFn: () => api.get<{ order: Order }>(`/orders/${id}`).then((r) => r.order),
    // A pending order may flip to expired or paid in the background.
    refetchInterval: (query) => (query.state.data?.status === "pending_payment" ? 10_000 : false),
  });
  const o = q.data;
  useTitle(o ? `Order ${o.orderNumber}` : "Order");

  const refresh = (order: Order) => {
    qc.setQueryData(["orders", id], order);
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["cart"] });
  };

  const cancel = useMutation({
    mutationFn: () => api.post<{ order: Order }>(`/orders/${id}/cancel`).then((r) => r.order),
    onSuccess: (order) => {
      refresh(order);
      toast.success("Order cancelled.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const resume = useMutation({
    mutationFn: () => api.post<{ order: Order; payment: PaymentSession }>(`/orders/${id}/payment`),
    onSuccess: setPay,
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (q.isLoading)
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-5 py-16">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  if (!o) return <EmptyState title="Order not found" action={<Link to="/account/orders" className={buttonStyles()}>My orders</Link>} />;

  const reached = steps.findIndex((s) => s === o.status);
  const terminal = o.status === "cancelled" || o.status === "expired";

  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-14 lg:px-10">
      {sp.get("placed") && o.status === "paid" && (
        <div className="mb-10 flex items-center gap-4 bg-bone p-6">
          <span className="grid size-10 place-items-center rounded-full bg-ink text-paper">
            <Check size={18} />
          </span>
          <div>
            <p className="font-serif text-2xl">Thank you — your order is confirmed.</p>
            <p className="text-sm text-stone">We'll pack it within 2 working days.</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/account/orders" className="label text-stone hover:text-ink">
            ← My orders
          </Link>
          <h1 className="mt-3 font-serif text-5xl">Order {o.orderNumber}</h1>
          <p className="mt-2 text-sm text-stone">Placed {formatDateTime(o.createdAt)}</p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      {o.status === "pending_payment" && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border border-clay/40 p-5">
          <p className="text-sm">
            Payment pending. Your items are held until <strong>{o.reservedUntil ? formatDateTime(o.reservedUntil) : "soon"}</strong>.
          </p>
          <Button loading={resume.isPending} onClick={() => resume.mutate()}>
            Complete payment
          </Button>
        </div>
      )}

      {!terminal && o.status !== "pending_payment" && (
        <ol className="mt-12 grid grid-cols-4" aria-label="Order progress">
          {steps.map((s, i) => (
            <li key={s} className="relative text-center">
              <span className={cn("mx-auto grid size-8 place-items-center rounded-full border text-xs", i <= reached ? "border-ink bg-ink text-paper" : "border-line text-stone")}>
                {i <= reached ? <Check size={14} /> : i + 1}
              </span>
              {i < steps.length - 1 && <span className={cn("absolute left-1/2 top-4 h-px w-full", i < reached ? "bg-ink" : "bg-line")} aria-hidden />}
              <p className={cn("label mt-3 text-[0.625rem]", i <= reached ? "text-ink" : "text-stone")}>{titleCase(s)}</p>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_20rem]">
        <section>
          <h2 className="label border-b border-line pb-4">Items</h2>
          <ul className="divide-y divide-line">
            {o.items.map((i, idx) => (
              <li key={idx} className="flex gap-5 py-5">
                <Link to={i.slug ? `/product/${i.slug}` : "#"} className="aspect-[3/4] w-20 shrink-0 overflow-hidden bg-sand">
                  <Img src={i.image} alt="" />
                </Link>
                <div className="flex-1 text-sm">
                  <p className="font-medium">{i.name}</p>
                  <p className="mt-1 text-stone">
                    {i.color} · {i.size} · Qty {i.qty}
                  </p>
                </div>
                <p className="text-sm">{formatINR(i.unitPrice * i.qty)}</p>
              </li>
            ))}
          </ul>

          <h2 className="label mb-4 mt-12 border-b border-line pb-4">Timeline</h2>
          <ol className="space-y-4 text-sm">
            {[...o.timeline].reverse().map((t, i) => (
              <li key={i} className="flex gap-4">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-ink" aria-hidden />
                <div>
                  <p>
                    {titleCase(t.status)}
                    {t.note && <span className="text-stone"> — {t.note}</span>}
                  </p>
                  <p className="text-xs text-stone">{formatDateTime(t.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <aside className="space-y-8 text-sm">
          <div className="bg-bone p-6">
            <h2 className="label mb-4">Summary</h2>
            <dl className="space-y-2">
              <Line k="Subtotal" v={formatINR(o.subtotal)} />
              {o.discount > 0 && <Line k={`Discount${o.coupon ? ` (${o.coupon.code})` : ""}`} v={`−${formatINR(o.discount)}`} />}
              <Line k="Shipping" v={o.shipping === 0 ? "Free" : formatINR(o.shipping)} />
              <div className="flex justify-between border-t border-line pt-3 text-base font-medium">
                <dt>Total</dt>
                <dd>{formatINR(o.total)}</dd>
              </div>
            </dl>
            {o.payment.provider && <p className="mt-4 text-xs text-stone">Paid via {o.payment.provider === "mock" ? "test gateway" : "Razorpay"} · {o.payment.status}</p>}
          </div>
          {o.address && (
            <div>
              <h2 className="label mb-3">Delivering to</h2>
              <p className="leading-relaxed text-stone">
                {o.address.name}
                <br />
                {o.address.line1}
                {o.address.line2 && `, ${o.address.line2}`}
                <br />
                {o.address.city}, {o.address.state} {o.address.pincode}
                <br />
                {o.address.phone}
              </p>
            </div>
          )}
          {o.canCancel && (
            <Button
              variant="danger"
              className="w-full"
              loading={cancel.isPending}
              onClick={() => confirm("Cancel this order? Your items will be released.") && cancel.mutate()}
            >
              Cancel order
            </Button>
          )}
        </aside>
      </div>

      {pay && (
        <PayModal
          order={pay.order}
          payment={pay.payment}
          onPaid={(order) => {
            setPay(null);
            refresh(order);
            toast.success("Payment received — thank you!");
          }}
          onDismiss={() => {
            setPay(null);
            void q.refetch();
          }}
        />
      )}
    </div>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-stone">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
