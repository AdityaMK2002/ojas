import type { ClientSession, Types } from "mongoose";
import { invalidatePrefix } from "../lib/cache.js";
import { AppError } from "../lib/errors.js";
import { Product } from "../models/Product.js";
import { Variant } from "../models/Variant.js";

export type StockLine = { variantId: Types.ObjectId; productId: Types.ObjectId; qty: number };

/** Lock-order by id so two checkouts touching the same variants never wait on each other in a cycle. */
const ordered = (lines: StockLine[]) => [...lines].sort((a, b) => String(a.variantId).localeCompare(String(b.variantId)));

/**
 * Take stock. The `stock: { $gte: qty }` guard makes check-and-decrement a single atomic
 * operation, so stock can never go negative however many shoppers race. Must run inside a
 * transaction: if any line fails the whole reservation rolls back.
 */
export async function reserve(lines: StockLine[], session: ClientSession): Promise<void> {
  for (const line of ordered(lines)) {
    const hit = await Variant.findOneAndUpdate(
      { _id: line.variantId, stock: { $gte: line.qty } },
      { $inc: { stock: -line.qty } },
      { session, new: true },
    );
    if (!hit) {
      throw new AppError(409, "OUT_OF_STOCK", "Sorry, an item in your bag just sold out.", {
        variantId: String(line.variantId),
      });
    }
    await Product.updateOne({ _id: line.productId }, { $inc: { stockTotal: -line.qty } }, { session });
  }
}

export async function release(lines: StockLine[], session: ClientSession): Promise<void> {
  for (const line of ordered(lines)) {
    await Variant.updateOne({ _id: line.variantId }, { $inc: { stock: line.qty } }, { session });
    await Product.updateOne({ _id: line.productId }, { $inc: { stockTotal: line.qty } }, { session });
  }
}

/** Listings show a "sold out" flag derived from stock, so drop their short-lived cache. */
export const afterStockChange = () => invalidatePrefix("plist:");
