import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { checkoutLimiter } from "../middleware/rateLimit.js";
import { checkout } from "../services/orders.js";
import { addressBody } from "./account.js";

export const checkoutRouter = Router();
checkoutRouter.use(requireAuth, checkoutLimiter);

const body = z
  .object({
    // Generated once per checkout attempt by the client. Retrying with the same key is always safe.
    idempotencyKey: z.string().min(8).max(80),
    addressId: z.string().optional(),
    address: addressBody.omit({ label: true, isDefault: true }).optional(),
    saveAddress: z.boolean().optional(),
  })
  .refine((b) => b.addressId || b.address, { message: "Choose or add a delivery address.", path: ["address"] });

checkoutRouter.post("/", async (req, res) => {
  const input = body.parse(req.body);
  const result = await checkout(req.user!.id, input);
  res.status(201).json(result);
});
