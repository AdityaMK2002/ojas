import { Router } from "express";
import { Types } from "mongoose";
import { AppError } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { Order } from "../models/Order.js";
import { cancelOrder, resumePayment, toOrderDTO } from "../services/orders.js";

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

ordersRouter.get("/", async (req, res) => {
  const orders = await Order.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(50);
  res.json({ items: orders.map(toOrderDTO) });
});

async function load(id: string, userId: string) {
  if (!Types.ObjectId.isValid(id)) throw AppError.notFound("Order not found");
  const order = await Order.findOne({ _id: id, userId });
  if (!order) throw AppError.notFound("Order not found");
  return order;
}

ordersRouter.get("/:id", async (req, res) => {
  res.json({ order: toOrderDTO(await load(req.params["id"]!, req.user!.id)) });
});

// Resume payment for an order still inside its payment window
ordersRouter.post("/:id/payment", async (req, res) => {
  if (!Types.ObjectId.isValid(req.params["id"]!)) throw AppError.notFound("Order not found");
  res.json(await resumePayment(req.params["id"]!, req.user!.id));
});

ordersRouter.post("/:id/cancel", async (req, res) => {
  const order = await load(req.params["id"]!, req.user!.id);
  res.json({ order: toOrderDTO(await cancelOrder(String(order._id), "customer")) });
});
