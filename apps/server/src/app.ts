import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Router } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { attachUser, ensureSession } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { accountRouter } from "./routes/account.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { cartRouter } from "./routes/cart.js";
import { checkoutRouter } from "./routes/checkout.js";
import { dropsRouter } from "./routes/drops.js";
import { healthRouter } from "./routes/health.js";
import { newsletterRouter } from "./routes/newsletter.js";
import { ordersRouter } from "./routes/orders.js";
import { paymentsRouter, webhooksRouter } from "./routes/payments.js";
import { productsRouter } from "./routes/products.js";
import { searchRouter } from "./routes/search.js";
import { wishlistRouter } from "./routes/wishlist.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1); // we sit behind nginx / the Vite proxy
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(","), credentials: true }));
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url?.includes("/health") ?? false },
    }),
  );

  // Webhooks need the untouched bytes to verify signatures, so they are mounted before express.json().
  app.use("/api/v1/webhooks", express.raw({ type: "application/json", limit: "100kb" }), webhooksRouter);

  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/api/v1/health", healthRouter);

  const api = Router();
  api.use(apiLimiter, ensureSession, attachUser);
  api.use("/auth", authRouter);
  api.use("/account", accountRouter);
  api.use("/products", productsRouter);
  api.use("/search", searchRouter);
  api.use("/cart", cartRouter);
  api.use("/checkout", checkoutRouter);
  api.use("/payments", paymentsRouter);
  api.use("/orders", ordersRouter);
  api.use("/wishlist", wishlistRouter);
  api.use("/drops", dropsRouter);
  api.use("/newsletter", newsletterRouter);
  api.use("/admin", adminRouter);
  app.use("/api/v1", api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
