import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { cached } from "../lib/cache.js";
import { Product } from "../models/Product.js";
import { dropMap, escapeRegex, type ProductLean } from "../services/catalogue.js";

export const searchRouter = Router();

const query = z.object({ q: z.string().trim().min(1).max(60) });

// GET /search/suggest?q=leg : instant results for the search overlay
searchRouter.get("/suggest", async (req, res) => {
  const { q } = query.parse(req.query);
  const body = await cached(`suggest:v1:${q.toLowerCase()}`, 60, async () => {
    const re = new RegExp(escapeRegex(q), "i");
    const drops = await dropMap();
    const upcoming = [...drops.values()].filter((d) => d.status === "upcoming").map((d) => new Types.ObjectId(d.id));

    const [rows, types] = await Promise.all([
      Product.find({
        active: true,
        ...(upcoming.length && { dropId: { $nin: upcoming } }),
        $or: [{ name: re }, { type: re }, { tags: re }],
      })
        .sort({ popularity: -1 })
        .limit(6)
        .lean() as unknown as Promise<ProductLean[]>,
      Product.distinct("type", { active: true, type: re }),
    ]);

    return {
      products: rows.map((p) => ({
        slug: p.slug,
        name: p.name,
        price: p.price,
        category: p.category,
        image: p.images?.[0],
      })),
      terms: types.slice(0, 4),
    };
  });
  res.json(body);
});
