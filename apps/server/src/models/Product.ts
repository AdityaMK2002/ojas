import { Schema, model } from "mongoose";

export const CATEGORIES = ["women", "men", "accessories"] as const;
export const PRACTICES = ["studio", "run", "lounge"] as const;

const colorSchema = new Schema(
  {
    name: { type: String, required: true },
    hex: { type: String, required: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    type: { type: String, required: true, index: true }, // bra, legging, jacket, tee, mat...
    practice: { type: String, enum: PRACTICES, index: true },
    description: { type: String, required: true },
    fabric: String,
    fit: String,
    care: String,
    details: [String],
    badges: [String],
    tags: [String],

    price: { type: Number, required: true, min: 0 }, // whole rupees, GST-inclusive
    compareAt: Number,
    images: [String],
    colors: { type: [colorSchema], default: [] },
    sizes: [String],

    newArrival: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true },
    // Denormalised sum of variant stock, kept in step inside the same transactions.
    stockTotal: { type: Number, default: 0 },
    popularity: { type: Number, default: 0 },
    rating: {
      avg: { type: Number, default: 0 },
      count: { type: Number, default: 0 },
    },
    dropId: { type: Schema.Types.ObjectId, ref: "Drop", index: true },
  },
  { timestamps: true },
);

export const Product = model("Product", productSchema);
