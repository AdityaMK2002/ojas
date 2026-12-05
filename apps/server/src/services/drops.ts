import { Types } from "mongoose";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { redis } from "../lib/redis.js";
import { Drop, dropStatus } from "../models/Drop.js";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";

type DropLean = {
  _id: Types.ObjectId;
  slug: string;
  startsAt: Date;
  endsAt: Date;
  maxPerCustomer: number;
  concurrency: number;
  queueEnabled: boolean;
};

const queueKey = (id: string) => `drop:${id}:queue`; // ZSET member=userId score=join time
const slotKey = (id: string) => `drop:${id}:admitted`; // ZSET member=userId score=slot expiry (ms)

/**
 * Atomically expire stale slots, then move the head of the queue into any free slots.
 * Runs inside Redis so concurrent callers can never admit more than `capacity` shoppers.
 */
const ADMIT = `
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[1])
local free = tonumber(ARGV[2]) - redis.call('ZCARD', KEYS[2])
if free > 0 then
  local heads = redis.call('ZPOPMIN', KEYS[1], free)
  for i = 1, #heads, 2 do
    redis.call('ZADD', KEYS[2], tonumber(ARGV[1]) + tonumber(ARGV[3]), heads[i])
  end
end
return 1`;

export type QueueState =
  | { state: "none" }
  | { state: "waiting"; position: number; ahead: number; total: number; etaMinutes: number }
  | { state: "admitted"; expiresAt: string };

async function admit(drop: DropLean): Promise<void> {
  const id = String(drop._id);
  await redis.eval(ADMIT, 2, queueKey(id), slotKey(id), Date.now(), drop.concurrency, env.DROP_SLOT_MINUTES * 60_000);
}

export async function queueState(drop: DropLean, userId: string): Promise<QueueState> {
  const id = String(drop._id);
  await admit(drop);
  const slot = await redis.zscore(slotKey(id), userId);
  if (slot && Number(slot) > Date.now()) return { state: "admitted", expiresAt: new Date(Number(slot)).toISOString() };

  const rank = await redis.zrank(queueKey(id), userId);
  if (rank === null) return { state: "none" };
  const total = await redis.zcard(queueKey(id));
  return {
    state: "waiting",
    position: rank + 1,
    ahead: rank,
    total,
    etaMinutes: Math.max(1, Math.ceil(((rank + 1) / drop.concurrency) * env.DROP_SLOT_MINUTES)),
  };
}

export async function joinQueue(drop: DropLean, userId: string): Promise<QueueState> {
  const id = String(drop._id);
  const slot = await redis.zscore(slotKey(id), userId);
  if (!slot || Number(slot) <= Date.now()) {
    await redis.zadd(queueKey(id), "NX", Date.now(), userId); // keeps your original place if you re-join
  }
  return queueState(drop, userId);
}

export async function releaseSlot(dropId: string, userId: string): Promise<void> {
  await redis.zrem(slotKey(dropId), userId);
}

/** Throws unless this shopper may add to cart / check out items from this drop right now. */
export async function assertDropPurchasable(drop: DropLean, userId: string | undefined): Promise<void> {
  const status = dropStatus(drop);
  if (status === "upcoming") throw new AppError(403, "DROP_NOT_LIVE", "This drop hasn't opened yet.");
  if (status === "ended") throw new AppError(403, "DROP_ENDED", "This drop has ended.");
  if (!drop.queueEnabled) return;
  if (!userId) throw new AppError(401, "DROP_SIGN_IN", "Sign in to join the drop.");
  const s = await queueState(drop, userId);
  if (s.state !== "admitted") {
    throw new AppError(403, "DROP_QUEUE_REQUIRED", "Join the waiting room to shop this drop.");
  }
}

/** Units of this drop the shopper already holds in live (non-cancelled) orders. */
export async function unitsOrdered(drop: DropLean, userId: string): Promise<number> {
  const ids = (await Product.find({ dropId: drop._id }).select("_id").lean()).map((p) => p._id);
  const [row] = await Order.aggregate<{ n: number }>([
    { $match: { userId: new Types.ObjectId(userId), status: { $nin: ["cancelled", "expired"] } } },
    { $unwind: "$items" },
    { $match: { "items.productId": { $in: ids } } },
    { $group: { _id: null, n: { $sum: "$items.qty" } } },
  ]);
  return row?.n ?? 0;
}

export async function assertDropLimit(drop: DropLean, userId: string, qtyInCart: number): Promise<void> {
  const already = await unitsOrdered(drop, userId);
  if (already + qtyInCart > drop.maxPerCustomer) {
    const left = Math.max(0, drop.maxPerCustomer - already);
    throw new AppError(
      409,
      "DROP_LIMIT",
      left === 0
        ? `You've reached the limit of ${drop.maxPerCustomer} pieces for this drop.`
        : `Limit ${drop.maxPerCustomer} pieces per customer. You can add ${left} more.`,
    );
  }
}

export const findDrop = (id: Types.ObjectId | string) => Drop.findById(id).lean() as Promise<DropLean | null>;
