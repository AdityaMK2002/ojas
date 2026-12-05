import { Router } from "express";
import { z } from "zod";
import { Drop } from "../models/Drop.js";
import { Subscriber } from "../models/Subscriber.js";

export const newsletterRouter = Router();

const body = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  drop: z.string().max(60).optional(),
});

// POST /newsletter : join the list, optionally for a specific drop's reminder
newsletterRouter.post("/", async (req, res) => {
  const { email, drop } = body.parse(req.body);
  const update: Record<string, unknown> = { $setOnInsert: { email } };
  if (drop) {
    const d = await Drop.findOne({ slug: drop }).select("_id").lean();
    if (d) update["$addToSet"] = { dropIds: d._id };
  }
  await Subscriber.findOneAndUpdate({ email }, update, { upsert: true });
  res.status(201).json({ ok: true });
});
