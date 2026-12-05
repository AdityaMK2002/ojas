import { Schema, model } from "mongoose";

const dropSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    number: { type: Number, required: true }, // "Drop 04"
    name: { type: String, required: true },
    tagline: String,
    description: String,
    heroImage: String,
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    maxPerCustomer: { type: Number, default: 2, min: 1 },
    // Shoppers admitted to browse/buy at the same time while the drop is live.
    concurrency: { type: Number, default: 25, min: 1 },
    queueEnabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type DropStatus = "upcoming" | "live" | "ended";

export function dropStatus(d: { startsAt: Date; endsAt: Date }, now = new Date()): DropStatus {
  if (now < d.startsAt) return "upcoming";
  if (now > d.endsAt) return "ended";
  return "live";
}

export const Drop = model("Drop", dropSchema);
