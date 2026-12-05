// Background worker. Releases stock held by orders whose payment window has run out.
// Runs as its own container so the sweep never competes with request handling.
import { connectMongo, disconnectMongo } from "./lib/db.js";
import { logger } from "./lib/logger.js";
import { connectRedis, disconnectRedis } from "./lib/redis.js";
import { initModels } from "./models/index.js";
import { Order } from "./models/Order.js";
import { expireOrder } from "./services/orders.js";

const INTERVAL_MS = 15_000;

await connectMongo();
await connectRedis();
await initModels();

async function sweep(): Promise<void> {
  const due = await Order.find({ status: "pending_payment", reservedUntil: { $lt: new Date() } })
    .select("_id orderNumber")
    .limit(200);
  for (const o of due) {
    try {
      // expireOrder is idempotent and status-guarded, so overlapping sweeps are harmless.
      if (await expireOrder(o._id)) logger.info({ order: o.orderNumber }, "released expired reservation");
    } catch (err) {
      logger.error({ err, order: o.orderNumber }, "failed to release reservation");
    }
  }
}

let running = false;
const timer = setInterval(async () => {
  if (running) return;
  running = true;
  try {
    await sweep();
  } catch (err) {
    logger.error({ err }, "sweep failed");
  } finally {
    running = false;
  }
}, INTERVAL_MS);

logger.info({ everyMs: INTERVAL_MS }, "worker started");

async function shutdown(signal: string) {
  logger.info({ signal }, "worker shutting down");
  clearInterval(timer);
  await Promise.allSettled([disconnectMongo(), disconnectRedis()]);
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
