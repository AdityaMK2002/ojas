import { Router } from "express";
import { Types, type FilterQuery } from "mongoose";
import { z } from "zod";
import { cached, invalidatePrefix } from "../lib/cache.js";
import { AppError } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Review } from "../models/Review.js";
import { User } from "../models/User.js";
import { Variant } from "../models/Variant.js";
import { dropMap, escapeRegex, toProductDTO, type ProductLean } from "../services/catalogue.js";

export const productsRouter = Router();

const csv = z
  .string()
  .optional()
  .transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []));

const listQuery = z.object({
  category: z.enum(["women", "men", "accessories"]).optional(),
  practice: z.enum(["studio", "run", "lounge"]).optional(),
  type: csv,
  color: csv,
  size: csv,
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  q: z.string().trim().max(60).optional(),
  collection: z.enum(["new", "sale", "bestsellers"]).optional(),
  drop: z.string().max(60).optional(),
  sort: z.enum(["featured", "new", "price-asc", "price-desc", "popular"]).default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});
type ListQuery = z.infer<typeof listQuery>;

const SORTS = {
  featured: { popularity: -1, _id: 1 },
  popular: { popularity: -1, _id: 1 },
  new: { newArrival: -1, popularity: -1, _id: 1 },
  "price-asc": { price: 1, _id: 1 },
  "price-desc": { price: -1, _id: 1 },
} as const;

/** Upcoming drops are kept secret from general browsing; their own page lists them. */
async function buildFilter(q: ListQuery, ignore: Array<keyof ListQuery> = []) {
  const skip = new Set(ignore);
  const drops = await dropMap();
  const filter: FilterQuery<ProductLean> = { active: true };

  if (q.drop) {
    const drop = [...drops.values()].find((d) => d.slug === q.drop);
    filter["dropId"] = drop ? new Types.ObjectId(drop.id) : new Types.ObjectId();
  } else {
    const upcoming = [...drops.values()].filter((d) => d.status === "upcoming").map((d) => new Types.ObjectId(d.id));
    if (upcoming.length) filter["dropId"] = { $nin: upcoming };
  }

  if (q.category && !skip.has("category")) filter["category"] = q.category;
  if (q.practice && !skip.has("practice")) filter["practice"] = q.practice;
  if (q.type.length && !skip.has("type")) filter["type"] = { $in: q.type };
  if (q.color.length && !skip.has("color")) filter["colors.name"] = { $in: q.color };
  if (q.size.length && !skip.has("size")) filter["sizes"] = { $in: q.size };
  if ((q.minPrice !== undefined || q.maxPrice !== undefined) && !skip.has("minPrice")) {
    filter["price"] = {
      ...(q.minPrice !== undefined && { $gte: q.minPrice }),
      ...(q.maxPrice !== undefined && { $lte: q.maxPrice }),
    };
  }
  if (q.collection === "new") filter["newArrival"] = true;
  if (q.collection === "sale") filter["compareAt"] = { $gt: 0 };

  if (q.q && !skip.has("q")) {
    // Every word must match the name, type, tags or description.
    filter["$and"] = q.q
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5)
      .map((w) => {
        const re = new RegExp(escapeRegex(w), "i");
        return { $or: [{ name: re }, { type: re }, { tags: re }, { description: re }] };
      });
  }
  return filter;
}

// GET /products : filtered, sorted, paginated
productsRouter.get("/", async (req, res) => {
  const q = listQuery.parse(req.query);
  const key = `plist:v1:${JSON.stringify(q)}`;
  const body = await cached(key, 30, async () => {
    const filter = await buildFilter(q);
    const sort = SORTS[q.collection === "bestsellers" ? "popular" : q.sort];
    const [rows, total, drops] = await Promise.all([
      Product.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
      Product.countDocuments(filter),
      dropMap(),
    ]);
    return {
      items: (rows as unknown as ProductLean[]).map((p) => toProductDTO(p, drops)),
      total,
      page: q.page,
      pages: Math.max(1, Math.ceil(total / q.limit)),
      limit: q.limit,
    };
  });
  res.json(body);
});

// GET /products/facets : what filters make sense for the current selection
productsRouter.get("/facets", async (req, res) => {
  const q = listQuery.parse(req.query);
  const key = `pfacets:v1:${JSON.stringify({ ...q, page: 1 })}`;
  const body = await cached(key, 120, async () => {
    const rows = (await Product.find(await buildFilter(q, ["type", "color", "size", "minPrice"]))
      .select("type colors sizes price")
      .lean()) as unknown as Pick<ProductLean, "type" | "colors" | "sizes" | "price">[];

    const types = new Map<string, number>();
    const colors = new Map<string, { hex: string; count: number }>();
    const sizes = new Map<string, number>();
    let min = Infinity;
    let max = 0;
    for (const p of rows) {
      types.set(p.type, (types.get(p.type) ?? 0) + 1);
      for (const c of p.colors) {
        const cur = colors.get(c.name);
        colors.set(c.name, { hex: c.hex, count: (cur?.count ?? 0) + 1 });
      }
      for (const s of p.sizes) sizes.set(s, (sizes.get(s) ?? 0) + 1);
      min = Math.min(min, p.price);
      max = Math.max(max, p.price);
    }
    const order = ["XS", "S", "M", "L", "XL", "XXL"];
    return {
      types: [...types].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count),
      colors: [...colors].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.count - a.count),
      sizes: [...sizes]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => (order.indexOf(a.value) + 99) % 99 - (order.indexOf(b.value) + 99) % 99),
      price: { min: rows.length ? min : 0, max },
    };
  });
  res.json(body);
});

// GET /products/:slug : full product with live variant stock
productsRouter.get("/:slug", async (req, res) => {
  const product = (await Product.findOne({ slug: req.params["slug"], active: true }).lean()) as unknown as ProductLean | null;
  if (!product) throw AppError.notFound("Product not found");
  const [variants, drops] = await Promise.all([Variant.find({ productId: product._id }).lean(), dropMap()]);
  res.json({
    ...toProductDTO(product, drops),
    variants: variants.map((v) => ({
      id: String(v._id),
      color: v.color,
      size: v.size,
      sku: v.sku,
      // Exact counts are only shown when it creates useful urgency.
      stock: Math.min(v.stock, 10),
    })),
  });
});

productsRouter.get("/:slug/related", async (req, res) => {
  const product = (await Product.findOne({ slug: req.params["slug"] }).lean()) as unknown as ProductLean | null;
  if (!product) throw AppError.notFound("Product not found");
  const drops = await dropMap();
  const upcoming = [...drops.values()].filter((d) => d.status === "upcoming").map((d) => new Types.ObjectId(d.id));
  const rows = (await Product.find({
    _id: { $ne: product._id },
    active: true,
    category: product.category,
    ...(upcoming.length && { dropId: { $nin: upcoming } }),
  })
    .sort({ popularity: -1 })
    .limit(30)
    .lean()) as unknown as ProductLean[];
  // Prefer the same type, then the same practice, then anything popular in the category.
  const score = (p: ProductLean) => (p.type === product.type ? 2 : 0) + (p.practice === product.practice ? 1 : 0);
  const items = rows.sort((a, b) => score(b) - score(a)).slice(0, 4).map((p) => toProductDTO(p, drops));
  res.json({ items });
});

// ── Reviews
productsRouter.get("/:slug/reviews", async (req, res) => {
  const product = await Product.findOne({ slug: req.params["slug"] }).select("_id").lean();
  if (!product) throw AppError.notFound("Product not found");
  const [items, dist] = await Promise.all([
    Review.find({ productId: product._id }).sort({ createdAt: -1 }).limit(50).lean(),
    Review.aggregate<{ _id: number; n: number }>([
      { $match: { productId: product._id } },
      { $group: { _id: "$rating", n: { $sum: 1 } } },
    ]),
  ]);
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  let sum = 0;
  for (const d of dist) {
    distribution[d._id] = d.n;
    total += d.n;
    sum += d._id * d.n;
  }
  res.json({
    summary: { avg: total ? Math.round((sum / total) * 10) / 10 : 0, count: total, distribution },
    items: items.map((r) => ({
      id: String(r._id),
      name: r.name,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verified: r.verified,
      createdAt: r.createdAt,
    })),
  });
});

const reviewBody = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(100).optional(),
  body: z.string().trim().max(2000).optional(),
});

productsRouter.post("/:slug/reviews", requireAuth, async (req, res) => {
  const data = reviewBody.parse(req.body);
  const product = await Product.findOne({ slug: req.params["slug"] }).select("_id").lean();
  if (!product) throw AppError.notFound("Product not found");
  const userId = new Types.ObjectId(req.user!.id);

  const purchased = await Order.exists({
    userId,
    status: { $in: ["paid", "packed", "shipped", "delivered"] },
    "items.productId": product._id,
  });
  if (!purchased) throw AppError.forbidden("Only customers who bought this item can review it");

  const user = await User.findById(userId).select("name").lean();
  await Review.findOneAndUpdate(
    { productId: product._id, userId },
    { $set: { ...data, name: user?.name ?? "Customer", verified: true } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const [agg] = await Review.aggregate<{ avg: number; n: number }>([
    { $match: { productId: product._id } },
    { $group: { _id: null, avg: { $avg: "$rating" }, n: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: product._id },
    { $set: { rating: { avg: Math.round((agg?.avg ?? 0) * 10) / 10, count: agg?.n ?? 0 } } },
  );
  await invalidatePrefix("plist:");
  res.status(201).json({ ok: true });
});
