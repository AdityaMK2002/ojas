import type { Request } from "express";
import { env } from "../config/env.js";
import { Cart, type CartDoc } from "../models/Cart.js";
import { Product } from "../models/Product.js";
import { Variant } from "../models/Variant.js";
import { evaluateCoupon } from "./coupons.js";
import { dropMap, type DropInfo, type ProductLean } from "./catalogue.js";

export const MAX_QTY_PER_LINE = 10;

export type CartCtx = { userId?: string; sessionId?: string };
export const ctxFrom = (req: Request): CartCtx => ({ userId: req.user?.id, sessionId: req.sessionId });

export async function getCart(ctx: CartCtx, create = false): Promise<CartDoc | null> {
  const filter = ctx.userId ? { userId: ctx.userId } : { sessionId: ctx.sessionId, userId: { $exists: false } };
  let cart = await Cart.findOne(filter);
  if (!cart && create) {
    cart = await Cart.create(ctx.userId ? { userId: ctx.userId, items: [] } : { sessionId: ctx.sessionId, items: [] });
  }
  return cart;
}

/** On sign-in, fold the anonymous cart into the account cart. */
export async function mergeGuestCart(sessionId: string | undefined, userId: string): Promise<void> {
  if (!sessionId) return;
  const guest = await Cart.findOne({ sessionId, userId: { $exists: false } });
  if (!guest) return;
  if (guest.items.length > 0 || guest.couponCode) {
    const mine = (await getCart({ userId }, true))!;
    for (const g of guest.items) {
      const existing = mine.items.find((i) => i.variantId.equals(g.variantId));
      if (existing) existing.qty = Math.min(MAX_QTY_PER_LINE, existing.qty + g.qty);
      else mine.items.push({ variantId: g.variantId, productId: g.productId, qty: g.qty, addedAt: g.addedAt });
    }
    if (!mine.couponCode && guest.couponCode) mine.couponCode = guest.couponCode;
    await mine.save();
  }
  await guest.deleteOne();
}

export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image?: string;
  color: string;
  size: string;
  sku: string;
  unitPrice: number;
  compareAt?: number;
  qty: number;
  stock: number;
  lineTotal: number;
  /** false when the requested quantity can't be fulfilled right now */
  ok: boolean;
  drop?: DropInfo;
};

export type CartView = {
  items: CartLine[];
  count: number;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon?: { code: string; discount: number; description?: string };
  couponError?: string;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  hasIssues: boolean;
};

export const shippingFor = (amountAfterDiscount: number) =>
  amountAfterDiscount === 0 || amountAfterDiscount >= env.FREE_SHIPPING_THRESHOLD ? 0 : env.SHIPPING_FEE;

/** The single source of truth for what a cart costs. Checkout re-runs this, never trusts the client. */
export async function buildCartView(cart: CartDoc | null): Promise<CartView> {
  const entries = cart?.items ?? [];
  const [variants, products, drops] = await Promise.all([
    Variant.find({ _id: { $in: entries.map((i) => i.variantId) } }).lean(),
    Product.find({ _id: { $in: entries.map((i) => i.productId) } }).lean() as unknown as Promise<ProductLean[]>,
    dropMap(),
  ]);
  const vById = new Map(variants.map((v) => [String(v._id), v]));
  const pById = new Map(products.map((p) => [String(p._id), p]));

  const items: CartLine[] = [];
  for (const e of [...entries].sort((a, b) => +a.addedAt - +b.addedAt)) {
    const v = vById.get(String(e.variantId));
    const p = pById.get(String(e.productId));
    if (!v || !p || !p.active) continue; // silently drop lines whose product no longer exists
    items.push({
      variantId: String(v._id),
      productId: String(p._id),
      slug: p.slug,
      name: p.name,
      image: p.images?.[0],
      color: v.color,
      size: v.size,
      sku: v.sku,
      unitPrice: p.price,
      compareAt: p.compareAt,
      qty: e.qty,
      stock: v.stock,
      lineTotal: p.price * e.qty,
      ok: v.stock >= e.qty,
      drop: p.dropId ? drops.get(String(p.dropId)) : undefined,
    });
  }

  const subtotal = items.reduce((a, i) => a + i.lineTotal, 0);
  let discount = 0;
  let coupon: CartView["coupon"];
  let couponError: string | undefined;
  if (cart?.couponCode && subtotal > 0) {
    const r = await evaluateCoupon(cart.couponCode, subtotal);
    if (r.ok) {
      discount = r.discount;
      coupon = { code: r.code, discount: r.discount, description: r.description };
    } else couponError = r.error;
  }

  const afterDiscount = subtotal - discount;
  const shipping = shippingFor(afterDiscount);
  return {
    items,
    count: items.reduce((a, i) => a + i.qty, 0),
    subtotal,
    discount,
    shipping,
    total: afterDiscount + shipping,
    coupon,
    couponError,
    freeShippingThreshold: env.FREE_SHIPPING_THRESHOLD,
    freeShippingRemaining: Math.max(0, env.FREE_SHIPPING_THRESHOLD - afterDiscount),
    hasIssues: items.some((i) => !i.ok),
  };
}
