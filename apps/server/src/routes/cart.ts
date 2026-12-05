import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { Product } from "../models/Product.js";
import { Variant } from "../models/Variant.js";
import { buildCartView, ctxFrom, getCart, MAX_QTY_PER_LINE } from "../services/cart.js";
import { evaluateCoupon } from "../services/coupons.js";
import { assertDropLimit, assertDropPurchasable, findDrop } from "../services/drops.js";

export const cartRouter = Router();

const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), "Invalid id");

cartRouter.get("/", async (req, res) => {
  res.json(await buildCartView(await getCart(ctxFrom(req))));
});

const addBody = z.object({ variantId: objectId, qty: z.number().int().min(1).max(MAX_QTY_PER_LINE).default(1) });

cartRouter.post("/items", async (req, res) => {
  const { variantId, qty } = addBody.parse(req.body);
  const variant = await Variant.findById(variantId).lean();
  if (!variant) throw AppError.notFound("That size and colour isn't available.");
  const product = await Product.findById(variant.productId).select("active dropId name").lean();
  if (!product || !product.active) throw AppError.notFound("That product isn't available.");

  const cart = (await getCart(ctxFrom(req), true))!;
  const line = cart.items.find((i) => i.variantId.equals(variant._id));
  const nextQty = (line?.qty ?? 0) + qty;

  if (product.dropId) {
    const drop = await findDrop(product.dropId);
    if (drop) {
      await assertDropPurchasable(drop, req.user?.id);
      if (req.user) {
        const sameDrop = await Product.find({ dropId: product.dropId }).select("_id").lean();
        const ids = new Set(sameDrop.map((p) => String(p._id)));
        const inCart = cart.items.filter((i) => ids.has(String(i.productId))).reduce((a, i) => a + i.qty, 0);
        await assertDropLimit(drop, req.user.id, inCart + qty);
      }
    }
  }

  if (variant.stock <= 0) throw AppError.conflict("Sorry, that size just sold out.");
  if (nextQty > Math.min(variant.stock, MAX_QTY_PER_LINE)) {
    const room = Math.max(0, Math.min(variant.stock, MAX_QTY_PER_LINE) - (line?.qty ?? 0));
    throw AppError.conflict(room === 0 ? "You already have the maximum available in your bag." : `Only ${room} more available.`);
  }

  if (line) line.qty = nextQty;
  else cart.items.push({ variantId: variant._id, productId: variant.productId, qty, addedAt: new Date() });
  await cart.save();
  res.status(201).json(await buildCartView(cart));
});

cartRouter.patch("/items/:variantId", async (req, res) => {
  const { qty } = z.object({ qty: z.number().int().min(0).max(MAX_QTY_PER_LINE) }).parse(req.body);
  const cart = await getCart(ctxFrom(req));
  const line = cart?.items.find((i) => String(i.variantId) === req.params["variantId"]);
  if (!cart || !line) throw AppError.notFound("That item isn't in your bag.");

  if (qty === 0) {
    cart.items = cart.items.filter((i) => i !== line) as typeof cart.items;
  } else {
    const variant = await Variant.findById(line.variantId).select("stock").lean();
    if (!variant || qty > variant.stock) {
      throw AppError.conflict(variant && variant.stock > 0 ? `Only ${variant.stock} available.` : "Sorry, that size just sold out.");
    }
    line.qty = qty;
  }
  await cart.save();
  res.json(await buildCartView(cart));
});

cartRouter.delete("/items/:variantId", async (req, res) => {
  const cart = await getCart(ctxFrom(req));
  if (cart) {
    cart.items = cart.items.filter((i) => String(i.variantId) !== req.params["variantId"]) as typeof cart.items;
    await cart.save();
  }
  res.json(await buildCartView(cart));
});

cartRouter.post("/coupon", async (req, res) => {
  const { code } = z.object({ code: z.string().trim().min(1).max(30) }).parse(req.body);
  const cart = (await getCart(ctxFrom(req), true))!;
  const view = await buildCartView(cart);
  const result = await evaluateCoupon(code, view.subtotal);
  if (!result.ok) throw AppError.badRequest(result.error);
  cart.couponCode = result.code;
  await cart.save();
  res.json(await buildCartView(cart));
});

cartRouter.delete("/coupon", async (req, res) => {
  const cart = await getCart(ctxFrom(req));
  if (cart) {
    cart.couponCode = undefined;
    await cart.save();
  }
  res.json(await buildCartView(cart));
});
