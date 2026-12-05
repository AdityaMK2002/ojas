import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { Countdown } from "../ui/Countdown";
import { api, errorMessage } from "../../lib/api";
import { formatINR } from "../../lib/format";
import type { Order, PaymentSession } from "../../types";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: () => void) => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

type Props = {
  order: Order;
  payment: PaymentSession;
  /** Called with the updated order once payment succeeds. */
  onPaid: (order: Order) => void;
  /** Called when the shopper leaves without paying; the order stays reserved. */
  onDismiss: () => void;
};

/**
 * Payment step. With Razorpay keys configured it opens the real Razorpay popup;
 * otherwise it shows the built-in test gateway so the full flow works locally.
 */
export function PayModal({ order, payment, onPaid, onDismiss }: Props) {
  const [busy, setBusy] = useState<"success" | "failure" | null>(null);
  const [error, setError] = useState("");
  const opened = useRef(false);

  async function mock(outcome: "success" | "failure") {
    setBusy(outcome);
    setError("");
    try {
      const { order: updated } = await api.post<{ order: Order }>("/payments/mock/confirm", { orderId: order.id, outcome });
      if (outcome === "success") onPaid(updated);
      else {
        setError("Payment failed. You can try again.");
        setBusy(null);
      }
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  useEffect(() => {
    if (payment.provider !== "razorpay" || opened.current) return;
    opened.current = true;
    void (async () => {
      if (!(await loadRazorpay()) || !window.Razorpay) {
        setError("Couldn't load the payment window. Check your connection and try again.");
        return;
      }
      const rzp = new window.Razorpay({
        key: payment.keyId,
        amount: payment.amount,
        currency: payment.currency,
        order_id: payment.providerOrderId,
        name: "Ojas",
        description: `Order ${order.orderNumber}`,
        theme: { color: "#1b1b19" },
        modal: { ondismiss: onDismiss },
        handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            const { order: updated } = await api.post<{ order: Order }>("/payments/verify", { orderId: order.id, ...r });
            onPaid(updated);
          } catch (e) {
            setError(errorMessage(e));
          }
        },
      });
      rzp.open();
    })();
  }, [payment, order, onPaid, onDismiss]);

  const razorpay = payment.provider === "razorpay";

  return (
    <Modal open title={razorpay ? "Complete your payment" : "Test payment"} onClose={onDismiss}>
      <p className="text-sm text-stone">
        Order <span className="text-ink">{order.orderNumber}</span> · <span className="text-ink">{formatINR(order.total)}</span>
      </p>
      {order.reservedUntil && (
        <div className="mt-5 bg-bone p-4">
          <p className="label mb-2 text-stone">Your items are held for</p>
          <Countdown to={order.reservedUntil} size="sm" compact />
        </div>
      )}

      {razorpay ? (
        <p className="mt-6 text-sm text-stone">The secure Razorpay window should be open. If you closed it, you can resume from your order page.</p>
      ) : (
        <>
          <p className="mt-6 text-sm text-stone">
            Razorpay keys aren't configured, so this is the built-in test gateway. Choose an outcome to see how the order reacts.
          </p>
          <div className="mt-6 grid gap-3">
            <Button size="lg" loading={busy === "success"} disabled={busy !== null} onClick={() => mock("success")}>
              Pay {formatINR(order.total)}
            </Button>
            <Button variant="outline" loading={busy === "failure"} disabled={busy !== null} onClick={() => mock("failure")}>
              Simulate a failed payment
            </Button>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="mt-5 text-sm text-clay">
          {error}
        </p>
      )}
      <button className="mt-6 w-full text-center text-xs text-stone underline underline-offset-4" onClick={onDismiss}>
        Pay later from my orders
      </button>
    </Modal>
  );
}
