import { Schema, model } from "mongoose";

const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true, sparse: true },
    sessionId: { type: String, index: true, sparse: true },
    items: [
      {
        variantId: { type: Schema.Types.ObjectId, ref: "Variant", required: true },
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        qty: { type: Number, required: true, min: 1 },
        addedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    couponCode: String,
    // Abandoned carts clean themselves up after 30 days of inactivity.
    updatedAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
  },
  { timestamps: false },
);

// Keep the TTL clock honest: every save counts as activity.
cartSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});

export const Cart = model("Cart", cartSchema);
export type CartDoc = InstanceType<typeof Cart>;
