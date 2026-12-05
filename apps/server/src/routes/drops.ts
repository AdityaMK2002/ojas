import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { Drop, dropStatus } from "../models/Drop.js";
import { Product } from "../models/Product.js";
import { dropMap, toProductDTO, type ProductLean } from "../services/catalogue.js";
import { joinQueue, queueState } from "../services/drops.js";

export const dropsRouter = Router();

export async function summarise(d: { _id: unknown; slug: string; number: number; name: string; tagline?: string | null; description?: string | null; heroImage?: string | null; startsAt: Date; endsAt: Date; maxPerCustomer: number; concurrency: number; queueEnabled: boolean }) {
  const products = (await Product.find({ dropId: d._id }).select("stockTotal").lean()) as unknown as Pick<ProductLean, "stockTotal">[];
  return {
    id: String(d._id),
    slug: d.slug,
    number: d.number,
    name: d.name,
    tagline: d.tagline ?? undefined,
    description: d.description ?? undefined,
    heroImage: d.heroImage ?? undefined,
    startsAt: d.startsAt.toISOString(),
    endsAt: d.endsAt.toISOString(),
    status: dropStatus(d),
    maxPerCustomer: d.maxPerCustomer,
    queueEnabled: d.queueEnabled,
    productCount: products.length,
    unitsLeft: products.reduce((a, p) => a + p.stockTotal, 0),
  };
}

// GET /drops : live first, then upcoming (soonest first), then past
dropsRouter.get("/", async (_req, res) => {
  const rows = await Drop.find().lean();
  const items = await Promise.all(rows.map(summarise));
  const rank = { live: 0, upcoming: 1, ended: 2 } as const;
  items.sort((a, b) =>
    rank[a.status] - rank[b.status] ||
    (a.status === "ended" ? +new Date(b.endsAt) - +new Date(a.endsAt) : +new Date(a.startsAt) - +new Date(b.startsAt)),
  );
  res.json({ items });
});

dropsRouter.get("/:slug", async (req, res) => {
  const drop = await Drop.findOne({ slug: req.params["slug"] }).lean();
  if (!drop) throw AppError.notFound("Drop not found");
  const [summary, products, drops] = await Promise.all([
    summarise(drop),
    Product.find({ dropId: drop._id, active: true }).sort({ popularity: -1 }).lean() as unknown as Promise<ProductLean[]>,
    dropMap(),
  ]);
  const queue = req.user ? await queueState(drop, req.user.id) : { state: "none" as const };
  res.json({ drop: summary, products: products.map((p) => toProductDTO(p, drops)), queue });
});

dropsRouter.get("/:slug/queue", requireAuth, async (req, res) => {
  const drop = await Drop.findOne({ slug: req.params["slug"] }).lean();
  if (!drop) throw AppError.notFound("Drop not found");
  res.json(await queueState(drop, req.user!.id));
});

dropsRouter.post("/:slug/queue", requireAuth, async (req, res) => {
  const drop = await Drop.findOne({ slug: req.params["slug"] }).lean();
  if (!drop) throw AppError.notFound("Drop not found");
  const status = dropStatus(drop);
  if (status === "upcoming") throw new AppError(403, "DROP_NOT_LIVE", "This drop hasn't opened yet.");
  if (status === "ended") throw new AppError(403, "DROP_ENDED", "This drop has ended.");
  res.json(await joinQueue(drop, req.user!.id));
});
