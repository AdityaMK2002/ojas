import { createHmac, timingSafeEqual } from "node:crypto";
import { env, razorpayEnabled } from "../config/env.js";
import { AppError } from "../lib/errors.js";

export type PaymentSession =
  | { provider: "razorpay"; providerOrderId: string; amount: number; currency: "INR"; keyId: string }
  | { provider: "mock"; providerOrderId: string; amount: number; currency: "INR" };

const basicAuth = () =>
  "Basic " + Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");

/**
 * Starts a payment for an order. With Razorpay keys configured this creates a real Razorpay
 * order; otherwise a built-in test gateway is used so the whole flow works with no accounts.
 */
export async function createPaymentSession(order: { orderNumber: string; total: number }): Promise<PaymentSession> {
  const amount = order.total * 100; // paise
  if (!razorpayEnabled) {
    return { provider: "mock", providerOrderId: `mock_${order.orderNumber}`, amount, currency: "INR" };
  }
  const r = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
    body: JSON.stringify({ amount, currency: "INR", receipt: order.orderNumber }),
  });
  if (!r.ok) throw new AppError(502, "PAYMENT_UNAVAILABLE", "The payment provider is unavailable. Please try again.");
  const body = (await r.json()) as { id: string };
  return { provider: "razorpay", providerOrderId: body.id, amount, currency: "INR", keyId: env.RAZORPAY_KEY_ID! };
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

/** Checkout-complete signature: HMAC_SHA256(order_id|payment_id) with the key secret. */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!razorpayEnabled) return false;
  const expected = createHmac("sha256", env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw body) with the webhook secret. */
export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Returns true if the money is on its way back to the customer. */
export async function refundPayment(provider: string | undefined, paymentId: string | undefined, total: number): Promise<boolean> {
  if (provider === "mock") return true;
  if (provider !== "razorpay" || !paymentId || !razorpayEnabled) return false;
  try {
    const r = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
      method: "POST",
      headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: total * 100 }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
