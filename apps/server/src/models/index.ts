import mongoose from "mongoose";
import "./Cart.js";
import "./Coupon.js";
import "./Drop.js";
import "./Order.js";
import "./Product.js";
import "./Review.js";
import "./Subscriber.js";
import "./User.js";
import "./Variant.js";

/** Build indexes (unique constraints, TTLs) before taking traffic, so they can be relied on. */
export async function initModels(): Promise<void> {
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
