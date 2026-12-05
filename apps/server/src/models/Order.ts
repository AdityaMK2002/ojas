import { Schema, model } from "mongoose";

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "expired",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** The only legal moves. Everything else is rejected. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "cancelled", "expired"],
  paid: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
};

const itemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, ref: "Variant", required: true },
    name: String,
    slug: String,
    image: String,
    color: String,
    size: String,
    sku: String,
    unitPrice: { type: Number, required: true },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    items: { type: [itemSchema], required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    shipping: { type: Number, default: 0 },
    total: { type: Number, required: true },
    coupon: { code: String, discount: Number },
    address: {
      name: String,
      phone: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
    },
    status: { type: String, enum: ORDER_STATUSES, default: "pending_payment", index: true },
    payment: {
      provider: { type: String, enum: ["razorpay", "mock"] },
      providerOrderId: String,
      providerPaymentId: String,
      status: {
        type: String,
        enum: ["created", "captured", "failed", "refunded", "refund_required"],
        default: "created",
      },
    },
    // While pending_payment, stock is held for this order until this moment.
    reservedUntil: { type: Date, index: true },
    idempotencyKey: { type: String },
    timeline: [{ status: String, at: { type: Date, default: Date.now }, note: String, _id: false }],
  },
  { timestamps: true },
);

// Partial (not sparse): a compound sparse index still indexes every doc that has userId,
// so orders without a key would collide with each other.
orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } },
);

export const Order = model("Order", orderSchema);
