import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import {
  REFRESH_COOKIE,
  endSession,
  revokeRefresh,
  rotateRefresh,
  startSession,
} from "../lib/tokens.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { User } from "../models/User.js";
import { mergeGuestCart } from "../services/cart.js";
import { toUserDTO } from "../services/users.js";

export const authRouter = Router();

const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Password is too long")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

const registerBody = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password,
});

authRouter.post("/register", authLimiter, async (req, res) => {
  const { name, email, password: pw } = registerBody.parse(req.body);
  if (await User.exists({ email })) throw AppError.conflict("An account with that email already exists.");

  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(pw, 10) });
  await startSession(res, { id: String(user._id), role: user.role });
  await mergeGuestCart(req.sessionId, String(user._id));
  res.status(201).json({ user: toUserDTO(user) });
});

const loginBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

// Same bcrypt work whether or not the account exists (no timing leak), and one message for both failures.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

authRouter.post("/login", authLimiter, async (req, res) => {
  const { email, password: pw } = loginBody.parse(req.body);
  const user = await User.findOne({ email });
  const ok = await bcrypt.compare(pw, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized("Incorrect email or password.");

  await startSession(res, { id: String(user._id), role: user.role });
  await mergeGuestCart(req.sessionId, String(user._id));
  res.json({ user: toUserDTO(user) });
});

authRouter.post("/logout", async (req, res) => {
  await revokeRefresh(req.cookies?.[REFRESH_COOKIE]);
  endSession(res);
  res.json({ ok: true });
});

/** Exchange a refresh cookie for fresh cookies. Used by the client after a 401. */
authRouter.post("/refresh", async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (typeof token !== "string") throw AppError.unauthorized();
  const userId = await rotateRefresh(token);
  const user = await User.findById(userId);
  if (!user) throw AppError.unauthorized();
  await startSession(res, { id: String(user._id), role: user.role });
  res.json({ user: toUserDTO(user) });
});

/**
 * Who am I? Returns { user: null } for visitors (not an error), and quietly refreshes an
 * expired access token from the refresh cookie so a returning shopper stays signed in.
 */
authRouter.get("/me", async (req, res) => {
  let userId = req.user?.id;
  if (!userId) {
    const rt = req.cookies?.[REFRESH_COOKIE];
    if (typeof rt === "string") {
      try {
        const id = await rotateRefresh(rt);
        const u = await User.findById(id);
        if (u) {
          await startSession(res, { id: String(u._id), role: u.role });
          userId = String(u._id);
        }
      } catch {
        endSession(res);
      }
    }
  }
  const user = userId ? await User.findById(userId) : null;
  res.json({ user: user ? toUserDTO(user) : null });
});
