import { z } from "zod";

const bool = (def: "true" | "false") =>
  z
    .enum(["true", "false"])
    .default(def)
    .transform((v) => v === "true");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  // Defaults target a locally published compose stack (directConnection skips replica-set host discovery).
  MONGO_URI: z
    .string()
    .default("mongodb://127.0.0.1:27017/ojas?replicaSet=rs0&directConnection=true"),
  REDIS_URL: z.string().default("redis://127.0.0.1:6379"),
  // Comma-separated list of allowed browser origins.
  CORS_ORIGIN: z.string().default("http://localhost:5173"),

  // Auth. Override both secrets outside local development.
  JWT_ACCESS_SECRET: z.string().min(16).default("dev-access-secret-change-me-please"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-refresh-secret-change-me-please"),
  ACCESS_TTL_MIN: z.coerce.number().positive().default(15),
  REFRESH_TTL_DAYS: z.coerce.number().positive().default(7),
  COOKIE_SECURE: bool("false"),

  // Payments. With no Razorpay keys the API uses a built-in test gateway.
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),

  // Commerce rules
  RESERVATION_MINUTES: z.coerce.number().positive().default(10),
  FREE_SHIPPING_THRESHOLD: z.coerce.number().nonnegative().default(4999),
  SHIPPING_FEE: z.coerce.number().nonnegative().default(149),

  // Drops / waiting room
  DROP_CONCURRENCY: z.coerce.number().int().positive().default(25),
  DROP_SLOT_MINUTES: z.coerce.number().positive().default(10),

  SEED_ON_EMPTY: bool("false"),
});

export const env = schema.parse(process.env);
export const razorpayEnabled = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
