import { z } from "zod";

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
});

export const env = schema.parse(process.env);
