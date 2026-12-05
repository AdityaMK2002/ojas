import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

// Every error leaves the API in one shape: { error: { code, message, details? } }
export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    // Surface the first field message so forms can show something human, plus the full map.
    const flat = err.flatten();
    const first = err.issues[0];
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: first ? first.message : "Invalid request",
        details: flat.fieldErrors,
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: "Invalid identifier" } });
    return;
  }

  if ((err as { code?: number })?.code === 11000) {
    res.status(409).json({ error: { code: "CONFLICT", message: "That already exists" } });
    return;
  }

  if ((err as { type?: string })?.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: "Malformed JSON body" } });
    return;
  }

  logger.error({ err, path: req.path }, "unhandled error");
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
};
