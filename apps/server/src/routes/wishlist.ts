import { Router } from "express";
import { Types } from "mongoose";
import { AppError } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";
import { dropMap, toProductDTO, type ProductLean } from "../services/catalogue.js";

export const wishlistRouter = Router();
wishlistRouter.use(requireAuth);

wishlistRouter.get("/", async (req, res) => {
  const user = await User.findById(req.user!.id).select("wishlist").lean();
  const ids = user?.wishlist ?? [];
  const [rows, drops] = await Promise.all([
    Product.find({ _id: { $in: ids }, active: true }).lean() as unknown as Promise<ProductLean[]>,
    dropMap(),
  ]);
  // Most recently saved first
  const byId = new Map(rows.map((p) => [String(p._id), p]));
  const items = [...ids].reverse().map((id) => byId.get(String(id))).filter((p): p is ProductLean => Boolean(p));
  res.json({ items: items.map((p) => toProductDTO(p, drops)) });
});

function parseId(raw: string | undefined) {
  if (!raw || !Types.ObjectId.isValid(raw)) throw AppError.badRequest("Invalid product id");
  return new Types.ObjectId(raw);
}

wishlistRouter.post("/:productId", async (req, res) => {
  const id = parseId(req.params["productId"]);
  if (!(await Product.exists({ _id: id }))) throw AppError.notFound("Product not found");
  await User.updateOne({ _id: req.user!.id }, { $addToSet: { wishlist: id } });
  res.status(201).json({ ok: true });
});

wishlistRouter.delete("/:productId", async (req, res) => {
  await User.updateOne({ _id: req.user!.id }, { $pull: { wishlist: parseId(req.params["productId"]) } });
  res.json({ ok: true });
});
