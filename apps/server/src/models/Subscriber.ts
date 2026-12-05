import { Schema, model } from "mongoose";

const subscriberSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    dropIds: [{ type: Schema.Types.ObjectId, ref: "Drop" }],
  },
  { timestamps: true },
);

export const Subscriber = model("Subscriber", subscriberSchema);
