import { Schema, model } from "mongoose";

// One sellable unit: product x colour x size. `stock` is only ever changed with
// conditional atomic updates (see services/inventory.ts), never read-modify-write.
const variantSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    color: { type: String, required: true },
    size: { type: String, required: true },
    sku: { type: String, required: true, unique: true },
    stock: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

variantSchema.index({ productId: 1, color: 1, size: 1 }, { unique: true });

export const Variant = model("Variant", variantSchema);
