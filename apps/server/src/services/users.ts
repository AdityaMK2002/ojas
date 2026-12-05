import type { HydratedDocument } from "mongoose";
import type { UserShape } from "../models/User.js";

export function toUserDTO(u: HydratedDocument<UserShape>) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone ?? undefined,
    addresses: u.addresses.map((a) => ({
      id: String(a._id),
      label: a.label ?? undefined,
      name: a.name,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2 ?? undefined,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
      isDefault: a.isDefault,
    })),
    wishlist: u.wishlist.map(String),
  };
}
