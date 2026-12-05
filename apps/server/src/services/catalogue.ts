import type { Types } from "mongoose";
import { cached } from "../lib/cache.js";
import { Drop, dropStatus, type DropStatus } from "../models/Drop.js";

export type DropInfo = {
  id: string;
  slug: string;
  number: number;
  name: string;
  startsAt: string;
  endsAt: string;
  status: DropStatus;
};

export type ProductLean = {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  category: string;
  type: string;
  practice?: string;
  description: string;
  fabric?: string;
  fit?: string;
  care?: string;
  details: string[];
  badges: string[];
  price: number;
  compareAt?: number;
  images: string[];
  colors: { name: string; hex: string }[];
  sizes: string[];
  newArrival: boolean;
  active: boolean;
  stockTotal: number;
  popularity: number;
  rating: { avg: number; count: number };
  dropId?: Types.ObjectId;
};

export type ProductDTO = {
  id: string;
  slug: string;
  name: string;
  category: string;
  type: string;
  practice?: string;
  description: string;
  fabric?: string;
  fit?: string;
  care?: string;
  details: string[];
  badges: string[];
  price: number;
  compareAt?: number;
  images: string[];
  colors: { name: string; hex: string }[];
  sizes: string[];
  newArrival: boolean;
  soldOut: boolean;
  rating: { avg: number; count: number };
  drop?: DropInfo;
};

/** All drops are tiny and read constantly, so keep them in a short-lived cache. */
export async function loadDrops(): Promise<DropInfo[]> {
  const rows = await cached("drops:all:v1", 15, async () => {
    const drops = await Drop.find().sort({ startsAt: -1 }).lean();
    return drops.map((d) => ({
      id: String(d._id),
      slug: d.slug,
      number: d.number,
      name: d.name,
      startsAt: d.startsAt.toISOString(),
      endsAt: d.endsAt.toISOString(),
    }));
  });
  // Status depends on "now", so it is derived after the cache, never stored in it.
  return rows.map((r) => ({
    ...r,
    status: dropStatus({ startsAt: new Date(r.startsAt), endsAt: new Date(r.endsAt) }),
  }));
}

export async function dropMap(): Promise<Map<string, DropInfo>> {
  return new Map((await loadDrops()).map((d) => [d.id, d]));
}

export function toProductDTO(p: ProductLean, drops: Map<string, DropInfo>): ProductDTO {
  return {
    id: String(p._id),
    slug: p.slug,
    name: p.name,
    category: p.category,
    type: p.type,
    practice: p.practice,
    description: p.description,
    fabric: p.fabric,
    fit: p.fit,
    care: p.care,
    details: p.details ?? [],
    badges: p.badges ?? [],
    price: p.price,
    compareAt: p.compareAt,
    images: p.images ?? [],
    colors: p.colors ?? [],
    sizes: p.sizes ?? [],
    newArrival: p.newArrival,
    soldOut: p.stockTotal <= 0,
    rating: p.rating ?? { avg: 0, count: 0 },
    drop: p.dropId ? drops.get(String(p.dropId)) : undefined,
  };
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
