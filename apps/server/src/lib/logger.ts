import { pino } from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "ojas-server" },
  redact: ["req.headers.authorization", "req.headers.cookie"],
});
