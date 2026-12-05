import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { ACCESS_COOKIE, SESSION_COOKIE, verifyAccess } from "../lib/tokens.js";

/** Gives every visitor a stable anonymous id so guests can have a cart. */
export const ensureSession: RequestHandler = (req, res, next) => {
  let sid: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof sid !== "string" || sid.length < 16 || sid.length > 64) {
    sid = randomUUID();
    res.cookie(SESSION_COOKIE, sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.COOKIE_SECURE,
      maxAge: 30 * 86_400_000,
      path: "/",
    });
  }
  req.sessionId = sid as string;
  next();
};

/** Populates req.user when a valid access cookie is present; never rejects. */
export const attachUser: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (typeof token === "string") {
    const user = verifyAccess(token);
    if (user) req.user = user;
  }
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) throw AppError.unauthorized();
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) throw AppError.unauthorized();
  if (req.user.role !== "admin") throw AppError.forbidden("Admin access required");
  next();
};
