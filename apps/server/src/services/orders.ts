import mongoose, { Types } from "mongoose";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { newOrderNumber } from "../lib/ids.js";
import { logger } from "../lib/logger.js";
import { Cart } from "../models/Cart.js";
import { Coupon } from "../models/Coupon.js";
import { Order, TRANSITIONS, type OrderStatus } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";
import { buildCartView, getCart } from "./cart.js";
import { afterStockChange, release, reserve, type StockLine } from "./inventory.js";
import { assertDropLimit, assertDropPurchasable, findDrop } from "./drops.js";
import { createPaymentSession, refundPayment, type PaymentSession } from "./payments.js";

type OrderDoc = InstanceType<typeof Order>;

export type AddressInput = {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
};

export type CheckoutInput = {
  idempotencyKey: string;
  addressId?: string;
  address?: AddressInput;
  saveAddress?: boolean;
};

const toLines = (o: OrderDoc): StockLine[] =>
  o.items.map((i) => ({ variantId: i.variantId, productId: i.productId, qty: i.qty }));

export function toOrderDTO(o: OrderDoc) {
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    status: o.status,
    items: o.items.map((i) => ({
      productId: String(i.productId),
      slug: i.slug,
      name: i.name,
      image: i.image ?? undefined,
      color: i.color,
      size: i.size,
      unitPrice: i.unitPrice,
      qty: i.qty,
    })),
    subtotal: o.subtotal,
    discount: o.discount,
    shipping: o.shipping,
    total: o.total,
    coupon: o.coupon?.code ? { code: o.coupon.code, discount: o.coupon.discount ?? 0 } : undefined,
    address: o.address,
    payment: { provider: o.payment?.provider, status: o.payment?.status },
    reservedUntil: o.reservedUntil ?? undefined,
    timeline: o.timeline.map((t) => ({ status: t.status, at: t.at, note: t.note ?? undefined })),
    canCancel: o.status === "pending_payment" || o.status === "paid",
    createdAt: o.createdAt,
  };
}

export type CheckoutResult = { order: ReturnType<typeof toOrderDTO>; payment: PaymentSession };

/** Rebuilds the payment session for an order that is still waiting for payment. */
async function sessionFor(order: OrderDoc): Promise<CheckoutResult> {
  const payment: PaymentSession = order.payment?.providerOrderId
    ? order.payment.provider === "razorpay"
      ? { provider: "razorpay", providerOrderId: order.payment.providerOrderId, amount: order.total * 100, currency: "INR", keyId: env.RAZORPAY_KEY_ID ?? "" }
      : { provider: "mock", providerOrderId: order.payment.providerOrderId, amount: order.total * 100, currency: "INR" }
    : await createPaymentSession(order);
  return { order: toOrderDTO(order), payment };
}

/** Payment session for an existing order that is still waiting for payment (e.g. after a failed attempt). */
export async function resumePayment(orderId: string, userId: string): Promise<CheckoutResult> {
  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) throw AppError.notFound("Order not found");
  if (order.status !== "pending_payment") throw AppError.conflict("This order is no longer waiting for payment.");
  return sessionFor(order);
}

const isDuplicateKey =(e: unknown) => typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;

/**
 * Cart -> order. Re-prices the cart on the server, enforces drop rules, then reserves stock and
 * writes the order in ONE transaction. An idempotency key makes retries and double-clicks safe.
 */
export async function checkout(userId: string, input: CheckoutInput): Promise<CheckoutResult> {
  const replay = await Order.findOne({ userId, idempotencyKey: input.idempotencyKey });
  if (replay) {
    if (replay.status !== "pending_payment") return { order: toOrderDTO(replay), payment: await createPaymentSession(replay) };
    return sessionFor(replay);
  }

  const user = await User.findById(userId);
  if (!user) throw AppError.unauthorized();

  let address: AddressInput;
  if (input.addressId) {
    const a = user.addresses.id(input.addressId);
    if (!a) throw AppError.badRequest("Choose a delivery address.");
    address = { name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 ?? undefined, city: a.city, state: a.state, pincode: a.pincode };
  } else if (input.address) {
    address = input.address;
    if (input.saveAddress) {
      user.addresses.push({ ...address, isDefault: user.addresses.length === 0 });
      await user.save();
    }
  } else {
    throw AppError.badRequest("Add a delivery address.");
  }

  const cart = await getCart({ userId });
  const view = await buildCartView(cart);
  if (view.items.length === 0) throw AppError.badRequest("Your bag is empty.");
  if (view.hasIssues) {
    throw AppError.conflict(
      "Some items in your bag are no longer available in the quantity you chose. Update your bag and try again.",
      { variantIds: view.items.filter((i) => !i.ok).map((i) => i.variantId) },
    );
  }

  // Drop rules are re-checked at the till, not just when adding to the bag.
  const byDrop = new Map<string, number>();
  for (const line of view.items) if (line.drop) byDrop.set(line.drop.id, (byDrop.get(line.drop.id) ?? 0) + line.qty);
  for (const [dropId, qty] of byDrop) {
    const drop = await findDrop(dropId);
    if (!drop) continue;
    await assertDropPurchasable(drop, userId);
    await assertDropLimit(drop, userId, qty);
  }

  // A shopper only ever holds one reservation: starting a new checkout frees the old one.
  const stale = await Order.find({ userId, status: "pending_payment" }).select("_id");
  for (const s of stale) await expireOrder(s._id, "Replaced by a newer checkout");

  const lines: StockLine[] = view.items.map((i) => ({
    variantId: new Types.ObjectId(i.variantId),
    productId: new Types.ObjectId(i.productId),
    qty: i.qty,
  }));

  const session = await mongoose.startSession();
  let order: OrderDoc | undefined;
  try {
    await session.withTransaction(async () => {
      await reserve(lines, session);
      const [doc] = await Order.create(
        [
          {
            orderNumber: newOrderNumber(),
            userId,
            items: view.items.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              name: i.name,
              slug: i.slug,
              image: i.image,
              color: i.color,
              size: i.size,
              sku: i.sku,
              unitPrice: i.unitPrice,
              qty: i.qty,
            })),
            subtotal: view.subtotal,
            discount: view.discount,
            shipping: view.shipping,
            total: view.total,
            coupon: view.coupon ? { code: view.coupon.code, discount: view.coupon.discount } : undefined,
            address,
            status: "pending_payment",
            reservedUntil: new Date(Date.now() + env.RESERVATION_MINUTES * 60_000),
            idempotencyKey: input.idempotencyKey,
            timeline: [{ status: "pending_payment", at: new Date(), note: "Order placed, awaiting payment" }],
          },
        ],
        { session },
      );
      order = doc;
    });
  } catch (e) {
    // Two identical submits raced: the loser's transaction (and its stock hold) rolled back.
    if (isDuplicateKey(e)) {
      const winner = await Order.findOne({ userId, idempotencyKey: input.idempotencyKey });
      if (winner) return sessionFor(winner);
    }
    throw e;
  } finally {
    await session.endSession();
  }
  if (!order) throw new AppError(500, "INTERNAL", "Could not create the order.");

  try {
    const payment = await createPaymentSession(order);
    order.payment = { provider: payment.provider, providerOrderId: payment.providerOrderId, status: "created" };
    await order.save();
    void afterStockChange();
    return { order: toOrderDTO(order), payment };
  } catch (e) {
    await expireOrder(order._id, "Payment provider unavailable");
    throw e;
  }
}

async function runInTransaction<T>(fn: (s: mongoose.ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let out!: T;
    await session.withTransaction(async () => {
      out = await fn(session);
    });
    return out;
  } finally {
    await session.endSession();
  }
}

/** Idempotent. Safe to call from verify, webhook and the mock gateway, in any order, any number of times. */
export async function markPaid(orderId: string | Types.ObjectId, providerPaymentId: string): Promise<OrderDoc> {
  const paid = await Order.findOneAndUpdate(
    { _id: orderId, status: "pending_payment" },
    {
      $set: { status: "paid", "payment.status": "captured", "payment.providerPaymentId": providerPaymentId },
      $unset: { reservedUntil: 1 },
      $push: { timeline: { status: "paid", at: new Date(), note: "Payment received" } },
    },
    { new: true },
  );
  if (paid) {
    await afterPaid(paid);
    return paid;
  }

  const current = await Order.findById(orderId);
  if (!current) throw AppError.notFound("Order not found");
  if (current.status !== "expired" && current.status !== "cancelled") return current; // already processed

  // Money arrived after we released the stock (slow bank, closed tab). Try to take the stock back.
  try {
    const revived = await runInTransaction(async (session) => {
      await reserve(toLines(current), session);
      return Order.findOneAndUpdate(
        { _id: orderId, status: { $in: ["expired", "cancelled"] } },
        {
          $set: { status: "paid", "payment.status": "captured", "payment.providerPaymentId": providerPaymentId },
          $unset: { reservedUntil: 1 },
          $push: { timeline: { status: "paid", at: new Date(), note: "Late payment received; stock re-reserved" } },
        },
        { new: true, session },
      );
    });
    if (revived) {
      await afterPaid(revived);
      return revived;
    }
  } catch (e) {
    if (!(e instanceof AppError && e.code === "OUT_OF_STOCK")) throw e;
  }
  current.payment = { ...(current.payment ?? {}), providerPaymentId, status: "refund_required" } as OrderDoc["payment"];
  current.timeline.push({ status: current.status, at: new Date(), note: "Payment arrived after the items sold out. Refund required." });
  await current.save();
  logger.warn({ orderId: String(current._id) }, "late payment could not be fulfilled, refund required");
  return current;
}

async function afterPaid(order: OrderDoc): Promise<void> {
  await Cart.updateOne({ userId: order.userId }, { $set: { items: [], updatedAt: new Date() }, $unset: { couponCode: 1 } });
  if (order.coupon?.code) await Coupon.updateOne({ code: order.coupon.code }, { $inc: { used: 1 } });
  await Product.updateMany({ _id: { $in: order.items.map((i) => i.productId) } }, { $inc: { popularity: 1 } });
  await afterStockChange();
  logger.info({ order: order.orderNumber, total: order.total }, "order paid; confirmation email would be sent here");
}

/** Release a pending order's stock hold. Idempotent: the status guard means it only ever runs once. */
export async function expireOrder(orderId: string | Types.ObjectId, note = "Payment window expired"): Promise<boolean> {
  const done = await runInTransaction(async (session) => {
    const o = await Order.findOneAndUpdate(
      { _id: orderId, status: "pending_payment" },
      {
        $set: { status: "expired" },
        $unset: { reservedUntil: 1 },
        $push: { timeline: { status: "expired", at: new Date(), note } },
      },
      { new: true, session },
    );
    if (!o) return false;
    await release(toLines(o), session);
    return true;
  });
  if (done) await afterStockChange();
  return done;
}

/** Cancel + restock (+ refund if it was already paid). `by` decides what the customer may cancel. */
export async function cancelOrder(orderId: string, by: "customer" | "admin"): Promise<OrderDoc> {
  const order = await Order.findById(orderId);
  if (!order) throw AppError.notFound("Order not found");
  const allowed: OrderStatus[] = by === "admin" ? ["pending_payment", "paid", "packed"] : ["pending_payment", "paid"];
  if (!allowed.includes(order.status)) {
    throw AppError.conflict(`This order is ${order.status.replace("_", " ")} and can no longer be cancelled.`);
  }

  const wasPaid = order.status !== "pending_payment";
  const updated = await runInTransaction(async (session) => {
    const o = await Order.findOneAndUpdate(
      { _id: orderId, status: { $in: allowed } },
      {
        $set: { status: "cancelled" },
        $unset: { reservedUntil: 1 },
        $push: { timeline: { status: "cancelled", at: new Date(), note: by === "admin" ? "Cancelled by Ojas" : "Cancelled by you" } },
      },
      { new: true, session },
    );
    if (!o) throw AppError.conflict("This order changed while you were cancelling it. Please refresh.");
    await release(toLines(o), session);
    return o;
  });

  if (wasPaid) {
    const ok = await refundPayment(updated.payment?.provider ?? undefined, updated.payment?.providerPaymentId ?? undefined, updated.total);
    updated.set("payment.status", ok ? "refunded" : "refund_required");
    updated.timeline.push({ status: "cancelled", at: new Date(), note: ok ? "Refund initiated" : "Refund needs manual review" });
    await updated.save();
  }
  await afterStockChange();
  return updated;
}

/** Admin-driven fulfilment steps, restricted to the legal state machine. */
export async function advanceOrder(orderId: string, to: OrderStatus, note?: string): Promise<OrderDoc> {
  if (to === "cancelled") return cancelOrder(orderId, "admin");
  const order = await Order.findById(orderId);
  if (!order) throw AppError.notFound("Order not found");
  if (!TRANSITIONS[order.status].includes(to)) {
    throw AppError.conflict(`An order can't move from "${order.status}" to "${to}".`);
  }
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: order.status },
    { $set: { status: to }, $push: { timeline: { status: to, at: new Date(), note } } },
    { new: true },
  );
  if (!updated) throw AppError.conflict("This order changed while you were updating it. Please refresh.");
  return updated;
}
