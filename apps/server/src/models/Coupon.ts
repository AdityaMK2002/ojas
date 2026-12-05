import { Schema, model } from "mongoose";

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: String,
    type: { type: String, enum: ["percent", "flat"], required: true },
    value: { type: Number, required: true, min: 0 },
    maxDiscount: Number, // cap for percent coupons
    minSubtotal: { type: Number, default: 0 },
    expiresAt: Date,
    active: { type: Boolean, default: true },
    usageLimit: Number,
    used: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Coupon = model("Coupon", couponSchema);
