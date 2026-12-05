import { Coupon } from "../models/Coupon.js";

export type CouponResult =
  | { ok: true; code: string; discount: number; description?: string }
  | { ok: false; error: string };

/** Pure validation + maths. Redemption is counted only when an order is paid. */
export async function evaluateCoupon(rawCode: string, subtotal: number): Promise<CouponResult> {
  const code = rawCode.trim().toUpperCase();
  const c = await Coupon.findOne({ code }).lean();
  if (!c || !c.active) return { ok: false, error: "That code isn't valid." };
  if (c.expiresAt && c.expiresAt.getTime() < Date.now()) return { ok: false, error: "That code has expired." };
  if (c.usageLimit !== undefined && c.usageLimit !== null && c.used >= c.usageLimit) {
    return { ok: false, error: "That code has been fully redeemed." };
  }
  if (subtotal < c.minSubtotal) {
    return { ok: false, error: `Spend ₹${c.minSubtotal.toLocaleString("en-IN")} or more to use this code.` };
  }

  let discount = c.type === "percent" ? Math.floor((subtotal * c.value) / 100) : c.value;
  if (c.type === "percent" && c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
  discount = Math.max(0, Math.min(discount, subtotal));
  return { ok: true, code: c.code, discount, description: c.description ?? undefined };
}
