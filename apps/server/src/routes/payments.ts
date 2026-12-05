import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { razorpayEnabled } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { requireAuth } from "../middleware/auth.js";
import { Order } from "../models/Order.js";
import { markPaid, toOrderDTO } from "../services/orders.js";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../services/payments.js";

export const paymentsRouter = Router();
export const webhooksRouter = Router();

const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), "Invalid id");

async function ownOrder(id: string, userId: string) {
  const order = await Order.findOne({ _id: id, userId });
  if (!order) throw AppError.notFound("Order not found");
  return order;
}

// ── Razorpay: the browser hands us the signed result of the checkout popup.
paymentsRouter.post("/verify", requireAuth, async (req, res) => {
  const b = z
    .object({
      orderId: objectId,
      razorpay_order_id: z.string(),
      razorpay_payment_id: z.string(),
      razorpay_signature: z.string(),
    })
    .parse(req.body);
  if (!razorpayEnabled) throw AppError.badRequest("Razorpay is not configured.");

  const order = await ownOrder(b.orderId, req.user!.id);
  if (order.payment?.providerOrderId !== b.razorpay_order_id) throw AppError.badRequest("Payment does not match this order.");
  if (!verifyCheckoutSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) {
    throw AppError.badRequest("Payment signature could not be verified.");
  }
  const paid = await markPaid(order._id, b.razorpay_payment_id);
  res.json({ order: toOrderDTO(paid) });
});

// ── Built-in test gateway: used whenever Razorpay keys are not configured.
paymentsRouter.post("/mock/confirm", requireAuth, async (req, res) => {
  const b = z.object({ orderId: objectId, outcome: z.enum(["success", "failure"]) }).parse(req.body);
  if (razorpayEnabled) throw AppError.forbidden("The test gateway is disabled when Razorpay is configured.");

  const order = await ownOrder(b.orderId, req.user!.id);
  if (order.payment?.provider !== "mock") throw AppError.badRequest("This order is not using the test gateway.");

  if (b.outcome === "success") {
    const paid = await markPaid(order._id, `mock_pay_${Date.now().toString(36)}`);
    return void res.json({ order: toOrderDTO(paid) });
  }
  const failed = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending_payment" },
    { $set: { "payment.status": "failed" }, $push: { timeline: { status: "pending_payment", at: new Date(), note: "Payment failed. You can try again." } } },
    { new: true },
  );
  res.json({ order: toOrderDTO(failed ?? order) });
});

// ── Razorpay webhook. Receives the raw body (see app.ts) so the signature can be verified.
webhooksRouter.post("/razorpay", async (req, res) => {
  const signature = req.header("x-razorpay-signature");
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw) || !signature || !verifyWebhookSignature(raw, signature)) {
    throw new AppError(400, "BAD_SIGNATURE", "Invalid webhook signature");
  }

  const event = JSON.parse(raw.toString("utf8")) as {
    event: string;
    payload?: { payment?: { entity?: { id: string; order_id: string } } };
  };
  const payment = event.payload?.payment?.entity;
  if (payment) {
    const order = await Order.findOne({ "payment.providerOrderId": payment.order_id });
    if (order && event.event === "payment.captured") await markPaid(order._id, payment.id);
    else if (order && event.event === "payment.failed") {
      await Order.updateOne({ _id: order._id, status: "pending_payment" }, { $set: { "payment.status": "failed" } });
    } else if (!order) logger.warn({ providerOrderId: payment.order_id }, "webhook for unknown order");
  }
  res.json({ received: true }); // always 200 so the provider stops retrying
});
