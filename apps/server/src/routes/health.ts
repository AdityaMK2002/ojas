import { Router } from "express";
import { pingMongo } from "../lib/db.js";
import { pingRedis } from "../lib/redis.js";

export const healthRouter = Router();

// Liveness: process is up. Used by the container healthcheck.
healthRouter.get("/live", (_req, res) => {
  res.json({ status: "ok" });
});

// Readiness: dependencies reachable.
healthRouter.get("/ready", async (_req, res) => {
  const [mongo, redis] = await Promise.all([pingMongo(), pingRedis()]);
  const ok = mongo && redis;
  res.status(ok ? 200 : 503).json({
    status: ok ? "ok" : "degraded",
    checks: { mongo: mongo ? "up" : "down", redis: redis ? "up" : "down" },
  });
});
