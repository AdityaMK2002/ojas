import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redis } from "../lib/redis.js";

// RATE_LIMIT_MULTIPLIER lets local testing relax every limit without touching code.
const scale = Number(process.env["RATE_LIMIT_MULTIPLIER"] ?? 1) || 1;

function limiter(prefix: string, windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit: Math.round(limit * scale),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // Shared across API instances, so the limit holds when the server is scaled out.
    store: new RedisStore({
      prefix: `rl:${prefix}:`,
      sendCommand: (command: string, ...args: string[]) =>
        redis.call(command, ...args) as Promise<never>,
    }),
    message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down and try again shortly." } },
  });
}

export const apiLimiter = limiter("api", 60_000, 600);
export const authLimiter = limiter("auth", 15 * 60_000, 30);
export const checkoutLimiter = limiter("checkout", 60_000, 20);
