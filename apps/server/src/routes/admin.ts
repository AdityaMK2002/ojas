import { Router } from "express";
import mongoose, { Types } from "mongoose";
import { z } from "zod";
import { invalidatePrefix } from "../lib/cache.js";
import { AppError } from "../lib/errors.js";
import { slugify } from "../lib/slug.js";
import { requireAdmin } from "../middleware/auth.js";
import { Coupon } from "../models/Coupon.js";
import { Drop } from "../models/Drop.js";
import { ORDER_STATUSES, Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Subscriber } from "../models/Subscriber.js";
import { User } from "../models/User.js";
import { Variant } from "../models/Variant.js";
import { dropMap, toProductDTO, type ProductLean } from "../services/catalogue.js";
import { advanceOrder, toOrderDTO } from "../services/orders.js";
import { summarise } from "./drops.js";

export const adminRouter = Router();
adminRouter.use(requireAdmin);

const DAY = 86_400_000;
const REVENUE_STATUSES = ["paid", "packed", "shipped", "delivered"];
const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), "Invalid id");
const bust = () => Promise.all([invalidatePrefix("plist:"), invalidatePrefix("pfacets:"), invalidatePrefix("drops:"), invalidatePrefix("suggest:")]);

// ── Dashboard
adminRouter.get("/stats", async (_req, res) => {
  const since14 = new Date(Date.now() - 14 * DAY);
  const [totals, byStatus, daily, top, low, customers, subscribers, products] = await Promise.all([
    Order.aggregate<{ revenue: number; orders: number }>([
      { $match: { status: { $in: REVENUE_STATUSES } } },
      { $group: { _id: null, revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
    ]),
    Order.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    Order.aggregate<{ _id: string; revenue: number; orders: number }>([
      { $match: { status: { $in: REVENUE_STATUSES }, createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { status: { $in: REVENUE_STATUSES } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          name: { $first: "$items.name" },
          slug: { $first: "$items.slug" },
          image: { $first: "$items.image" },
          units: { $sum: "$items.qty" },
          revenue: { $sum: { $multiply: ["$items.unitPrice", "$items.qty"] } },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
    ]),
    Variant.aggregate([
      { $match: { stock: { $lte: 3 } } },
      { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      { $match: { "p.active": true } },
      { $sort: { stock: 1, "p.name": 1 } },
      { $limit: 10 },
      { $project: { _id: 0, id: { $toString: "$_id" }, name: "$p.name", color: 1, size: 1, sku: 1, stock: 1 } },
    ]),
    User.countDocuments({ role: "customer" }),
    Subscriber.countDocuments(),
    Product.countDocuments(),
  ]);

  // Fill gaps so the chart always has 14 points
  const series = Array.from({ length: 14 }, (_, i) => {
    const day = new Date(Date.now() - (13 - i) * DAY).toISOString().slice(0, 10);
    const hit = daily.find((d) => d._id === day);
    return { day, revenue: hit?.revenue ?? 0, orders: hit?.orders ?? 0 };
  });

  const t = totals[0] ?? { revenue: 0, orders: 0 };
  res.json({
    revenue: t.revenue,
    orders: t.orders,
    averageOrderValue: t.orders ? Math.round(t.revenue / t.orders) : 0,
    customers,
    subscribers,
    products,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.n])),
    series,
    topProducts: top.map((p) => ({ ...p, id: String(p._id), _id: undefined })),
    lowStock: low,
  });
});

// ── Products & inventory
adminRouter.get("/products", async (req, res) => {
  const { q, page } = z.object({ q: z.string().trim().max(60).optional(), page: z.coerce.number().int().min(1).default(1) }).parse(req.query);
  const filter = q ? { name: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") } : {};
  const limit = 15;
  const [rows, total, drops] = await Promise.all([
    Product.find(filter).sort({ createdAt: 1, name: 1 }).skip((page - 1) * limit).limit(limit).lean() as unknown as Promise<ProductLean[]>,
    Product.countDocuments(filter),
    dropMap(),
  ]);
  const variants = await Variant.find({ productId: { $in: rows.map((p) => p._id) } }).sort({ color: 1 }).lean();
  res.json({
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
    items: rows.map((p) => ({
      ...toProductDTO(p, drops),
      active: p.active,
      stockTotal: p.stockTotal,
      variants: variants
        .filter((v) => String(v.productId) === String(p._id))
        .map((v) => ({ id: String(v._id), color: v.color, size: v.size, sku: v.sku, stock: v.stock })),
    })),
  });
});

const productPatch = z.object({
  price: z.number().int().min(0).optional(),
  compareAt: z.number().int().min(0).nullable().optional(),
  active: z.boolean().optional(),
  newArrival: z.boolean().optional(),
});

adminRouter.patch("/products/:id", async (req, res) => {
  const { compareAt, ...rest } = productPatch.parse(req.body);
  const update: Record<string, unknown> = { $set: { ...rest } };
  if (compareAt === null) update["$unset"] = { compareAt: 1 };
  else if (compareAt !== undefined) (update["$set"] as Record<string, unknown>)["compareAt"] = compareAt;
  const product = await Product.findByIdAndUpdate(req.params["id"], update, { new: true });
  if (!product) throw AppError.notFound("Product not found");
  await bust();
  res.json({ ok: true });
});

adminRouter.patch("/variants/:id", async (req, res) => {
  const { stock } = z.object({ stock: z.number().int().min(0).max(100_000) }).parse(req.body);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const before = await Variant.findOneAndUpdate({ _id: req.params["id"] }, { $set: { stock } }, { session, new: false });
      if (!before) throw AppError.notFound("Variant not found");
      // Keep the denormalised product total in step, in the same transaction
      await Product.updateOne({ _id: before.productId }, { $inc: { stockTotal: stock - before.stock } }, { session });
    });
  } finally {
    await session.endSession();
  }
  await bust();
  res.json({ ok: true });
});

// ── Orders
adminRouter.get("/orders", async (req, res) => {
  const q = z
    .object({
      status: z.enum(ORDER_STATUSES).optional(),
      search: z.string().trim().max(40).optional(),
      page: z.coerce.number().int().min(1).default(1),
    })
    .parse(req.query);
  const filter: Record<string, unknown> = {};
  if (q.status) filter["status"] = q.status;
  if (q.search) filter["orderNumber"] = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const limit = 15;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  const users = await User.find({ _id: { $in: orders.map((o) => o.userId) } }).select("name email").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  res.json({
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
    items: orders.map((o) => ({
      ...toOrderDTO(o),
      customer: { name: byId.get(String(o.userId))?.name ?? "Unknown", email: byId.get(String(o.userId))?.email ?? "" },
    })),
  });
});

adminRouter.patch("/orders/:id/status", async (req, res) => {
  const { status, note } = z.object({ status: z.enum(ORDER_STATUSES), note: z.string().max(200).optional() }).parse(req.body);
  if (!Types.ObjectId.isValid(req.params["id"]!)) throw AppError.notFound("Order not found");
  res.json({ order: toOrderDTO(await advanceOrder(req.params["id"]!, status, note)) });
});

// ── Drops
const dropBody = z.object({
  name: z.string().trim().min(2).max(60),
  number: z.number().int().min(1),
  tagline: z.string().trim().max(120).optional(),
  description: z.string().trim().max(600).optional(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  maxPerCustomer: z.number().int().min(1).max(10).default(2),
  concurrency: z.number().int().min(1).max(5000).default(25),
  queueEnabled: z.boolean().default(true),
  productIds: z.array(objectId).default([]),
});

async function assignProducts(dropId: Types.ObjectId, productIds: string[]) {
  await Product.updateMany({ dropId, _id: { $nin: productIds } }, { $unset: { dropId: 1 } });
  if (productIds.length) await Product.updateMany({ _id: { $in: productIds } }, { $set: { dropId } });
}

adminRouter.get("/drops", async (_req, res) => {
  const drops = await Drop.find().sort({ startsAt: -1 }).lean();
  const items = await Promise.all(
    drops.map(async (d) => ({
      ...(await summarise(d)),
      productIds: (await Product.find({ dropId: d._id }).select("_id").lean()).map((p) => String(p._id)),
    })),
  );
  res.json({ items });
});

adminRouter.post("/drops", async (req, res) => {
  const { productIds, ...data } = dropBody.parse(req.body);
  if (data.endsAt <= data.startsAt) throw AppError.badRequest("A drop must end after it starts.");
  const base = slugify(data.name);
  const slug = (await Drop.exists({ slug: base })) ? `${base}-${data.number}` : base;
  const drop = await Drop.create({ ...data, slug });
  await assignProducts(drop._id, productIds);
  await bust();
  res.status(201).json({ drop: await summarise(drop.toObject()) });
});

adminRouter.patch("/drops/:id", async (req, res) => {
  const { productIds, ...data } = dropBody.partial().parse(req.body);
  const drop = await Drop.findById(req.params["id"]);
  if (!drop) throw AppError.notFound("Drop not found");
  drop.set(data);
  if (drop.endsAt <= drop.startsAt) throw AppError.badRequest("A drop must end after it starts.");
  await drop.save();
  if (productIds) await assignProducts(drop._id, productIds);
  await bust();
  res.json({ drop: await summarise(drop.toObject()) });
});

// ── Coupons
adminRouter.get("/coupons", async (_req, res) => {
  res.json({ items: await Coupon.find().sort({ createdAt: -1 }).lean() });
});

adminRouter.post("/coupons", async (req, res) => {
  const data = z
    .object({
      code: z.string().trim().min(3).max(24).regex(/^[A-Za-z0-9]+$/, "Letters and numbers only"),
      description: z.string().trim().max(120).optional(),
      type: z.enum(["percent", "flat"]),
      value: z.number().int().min(1),
      maxDiscount: z.number().int().min(1).optional(),
      minSubtotal: z.number().int().min(0).default(0),
      expiresAt: z.coerce.date().optional(),
    })
    .refine((c) => c.type !== "percent" || c.value <= 90, { message: "Percent discounts are capped at 90%", path: ["value"] })
    .parse(req.body);
  if (await Coupon.exists({ code: data.code.toUpperCase() })) throw AppError.conflict("That code already exists.");
  res.status(201).json({ coupon: await Coupon.create(data) });
});

adminRouter.patch("/coupons/:id", async (req, res) => {
  const { active } = z.object({ active: z.boolean() }).parse(req.body);
  const coupon = await Coupon.findByIdAndUpdate(req.params["id"], { $set: { active } }, { new: true });
  if (!coupon) throw AppError.notFound("Coupon not found");
  res.json({ coupon });
});
