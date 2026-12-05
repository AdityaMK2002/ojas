import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { toUserDTO } from "../services/users.js";

export const accountRouter = Router();
accountRouter.use(requireAuth);

const loadUser = async (id: string) => {
  const u = await User.findById(id);
  if (!u) throw AppError.unauthorized();
  return u;
};

const profileBody = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number").optional().or(z.literal("")),
});

accountRouter.patch("/profile", async (req, res) => {
  const data = profileBody.parse(req.body);
  const user = await loadUser(req.user!.id);
  if (data.name) user.name = data.name;
  if (data.phone !== undefined) user.phone = data.phone || undefined;
  await user.save();
  res.json({ user: toUserDTO(user) });
});

accountRouter.post("/password", async (req, res) => {
  const body = z
    .object({
      current: z.string().min(1),
      next: z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/\d/),
    })
    .parse(req.body);
  const user = await loadUser(req.user!.id);
  if (!(await bcrypt.compare(body.current, user.passwordHash))) throw AppError.badRequest("Current password is incorrect.");
  user.passwordHash = await bcrypt.hash(body.next, 10);
  await user.save();
  res.json({ ok: true });
});

const addressBody = z.object({
  label: z.string().trim().max(30).optional(),
  name: z.string().trim().min(2, "Enter a name").max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  line1: z.string().trim().min(3, "Enter an address").max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, "Enter a city").max(60),
  state: z.string().trim().min(2, "Enter a state").max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code"),
  isDefault: z.boolean().optional(),
});

export { addressBody };

accountRouter.get("/addresses", async (req, res) => {
  res.json({ addresses: toUserDTO(await loadUser(req.user!.id)).addresses });
});

accountRouter.post("/addresses", async (req, res) => {
  const data = addressBody.parse(req.body);
  const user = await loadUser(req.user!.id);
  const makeDefault = data.isDefault || user.addresses.length === 0;
  if (makeDefault) user.addresses.forEach((a) => (a.isDefault = false));
  user.addresses.push({ ...data, isDefault: makeDefault });
  await user.save();
  res.status(201).json({ addresses: toUserDTO(user).addresses });
});

accountRouter.put("/addresses/:id", async (req, res) => {
  const data = addressBody.parse(req.body);
  const user = await loadUser(req.user!.id);
  const addr = user.addresses.id(req.params["id"]);
  if (!addr) throw AppError.notFound("Address not found");
  if (data.isDefault) user.addresses.forEach((a) => (a.isDefault = false));
  addr.set({ ...data, isDefault: data.isDefault ?? addr.isDefault });
  await user.save();
  res.json({ addresses: toUserDTO(user).addresses });
});

accountRouter.delete("/addresses/:id", async (req, res) => {
  const user = await loadUser(req.user!.id);
  const addr = user.addresses.id(req.params["id"]);
  if (!addr) throw AppError.notFound("Address not found");
  const wasDefault = addr.isDefault;
  addr.deleteOne();
  if (wasDefault && user.addresses[0]) user.addresses[0].isDefault = true;
  await user.save();
  res.json({ addresses: toUserDTO(user).addresses });
});
