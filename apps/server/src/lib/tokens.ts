import { randomUUID } from "node:crypto";
import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";
import { redis } from "./redis.js";

export const ACCESS_COOKIE = "ojas_at";
export const REFRESH_COOKIE = "ojas_rt";
export const SESSION_COOKIE = "ojas_sid";

export type Role = "customer" | "admin";

const REFRESH_PATH = "/api/v1/auth";
const base: CookieOptions = { httpOnly: true, sameSite: "lax", secure: env.COOKIE_SECURE };

export function signAccess(user: { id: string; role: Role }): string {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    expiresIn: Math.round(env.ACCESS_TTL_MIN * 60),
  });
}

export function verifyAccess(token: string): { id: string; role: Role } | null {
  try {
    const p = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (typeof p === "string" || !p.sub) return null;
    const role = p["role"] === "admin" ? "admin" : "customer";
    return { id: p.sub, role };
  } catch {
    return null;
  }
}

/** Refresh tokens are single-use: the jti lives in Redis and is deleted on rotation. */
export async function issueRefresh(userId: string): Promise<string> {
  const jti = randomUUID();
  const ttl = Math.round(env.REFRESH_TTL_DAYS * 86_400);
  await redis.set(`rt:${jti}`, userId, "EX", ttl);
  return jwt.sign({}, env.JWT_REFRESH_SECRET, { subject: userId, jwtid: jti, expiresIn: ttl });
}

export async function rotateRefresh(token: string): Promise<string> {
  let payload: jwt.JwtPayload;
  try {
    const p = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (typeof p === "string" || !p.sub || !p.jti) throw new Error("bad token");
    payload = p;
  } catch {
    throw AppError.unauthorized("Session expired");
  }
  // Single-use with a short grace window, so two tabs (or React StrictMode) refreshing at the
  // same instant don't knock each other out. After 10s the old token is dead for good.
  const key = `rt:${payload.jti}`;
  const owner = await redis.get(key);
  if (owner !== payload.sub) throw AppError.unauthorized("Session expired");
  await redis.expire(key, 10);
  return payload.sub as string;
}

export async function revokeRefresh(token: string | undefined): Promise<void> {
  if (!token) return;
  const p = jwt.decode(token);
  if (p && typeof p !== "string" && p.jti) await redis.del(`rt:${p.jti}`);
}

export async function startSession(res: Response, user: { id: string; role: Role }): Promise<void> {
  const [access, refresh] = [signAccess(user), await issueRefresh(user.id)];
  res.cookie(ACCESS_COOKIE, access, { ...base, path: "/", maxAge: env.ACCESS_TTL_MIN * 60_000 });
  res.cookie(REFRESH_COOKIE, refresh, { ...base, path: REFRESH_PATH, maxAge: env.REFRESH_TTL_DAYS * 86_400_000 });
}

export function endSession(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: "/" });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}
