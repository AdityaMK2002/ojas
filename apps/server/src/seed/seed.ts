import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { logger } from "../lib/logger.js";
import { newOrderNumber } from "../lib/ids.js";
import { slugify } from "../lib/slug.js";
import { Cart } from "../models/Cart.js";
import { Coupon } from "../models/Coupon.js";
import { Drop } from "../models/Drop.js";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Review } from "../models/Review.js";
import { Subscriber } from "../models/Subscriber.js";
import { User } from "../models/User.js";
import { Variant } from "../models/Variant.js";
import {
  COLOR_HEX,
  MEN_SIZES,
  WOMEN_SIZES,
  copyByType,
  products as productDefs,
  reviewSnippets,
} from "./catalogue.js";
import manifest from "./image-manifest.json" with { type: "json" };

// Demo accounts. Documented in the README; these only exist in seeded dev data.
export const DEMO_ADMIN = { email: "admin@ojas.test", password: "Admin@12345", name: "Ojas Admin" };
export const DEMO_USER = { email: "demo@ojas.test", password: "Demo@12345", name: "Demo Shopper" };

const pools = manifest.pools as unknown as Record<string, { file: string }[]>;

// Deterministic PRNG so every fresh database looks the same.
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = rng(20260101);
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;

function poolFor(category: string, type: string): string {
  if (category === "accessories") return "accessories";
  if (type === "jacket") return "outerwear";
  if (category === "men") return ["short", "jogger", "pant"].includes(type) ? "men-bottoms" : "men-tops";
  return ["bra", "top"].includes(type) ? "women-tops" : "women-bottoms";
}

const cursors: Record<string, number> = {};
function imagesFor(category: string, type: string): string[] {
  const name = poolFor(category, type);
  const pool = pools[name] ?? [];
  if (pool.length === 0) return [];
  const start = (cursors[name] ?? 0) % pool.length;
  cursors[name] = start + 1;
  const count = Math.min(3, pool.length);
  return Array.from({ length: count }, (_, i) => `/images/${pool[(start + i) % pool.length]!.file}`);
}

function heroFor(i: number): string | undefined {
  // hero-01 and editorial-01/04/05 headline the home page, so drops draw from the rest.
  const all = [...(pools["hero"] ?? []), ...(pools["editorial"] ?? [])];
  const pool = all.filter((p) => !/hero-01|editorial-0[145]/.test(p.file));
  const use = pool.length ? pool : all;
  return use.length ? `/images/${use[i % use.length]!.file}` : undefined;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;

export async function seedIfEmpty(): Promise<boolean> {
  if ((await Product.estimatedDocumentCount()) > 0) return false;
  await runSeed();
  return true;
}

export async function runSeed(): Promise<void> {
  logger.info("seeding database");
  await Promise.all([
    Cart.deleteMany({}),
    Coupon.deleteMany({}),
    Drop.deleteMany({}),
    Order.deleteMany({}),
    Product.deleteMany({}),
    Review.deleteMany({}),
    Subscriber.deleteMany({}),
    User.deleteMany({}),
    Variant.deleteMany({}),
  ]);
  const now = Date.now();

  // ── Users
  const hash = (pw: string) => bcrypt.hash(pw, 10);
  const [adminHash, demoHash, reviewerHash] = await Promise.all([
    hash(DEMO_ADMIN.password),
    hash(DEMO_USER.password),
    hash("Reviewer@12345"),
  ]);
  const admin = await User.create({ name: DEMO_ADMIN.name, email: DEMO_ADMIN.email, passwordHash: adminHash, role: "admin" });
  const demo = await User.create({
    name: DEMO_USER.name,
    email: DEMO_USER.email,
    passwordHash: demoHash,
    phone: "9876543210",
    addresses: [
      {
        label: "Home",
        name: DEMO_USER.name,
        phone: "9876543210",
        line1: "14, Lakeview Residency, 5th Cross",
        line2: "Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560038",
        isDefault: true,
      },
    ],
  });
  const reviewerNames = ["Ananya R.", "Rohan K.", "Meera S.", "Kabir M.", "Ishita P.", "Arjun D.", "Tara N.", "Vikram S."];
  const reviewers = await User.insertMany(
    reviewerNames.map((n, i) => ({
      name: n,
      email: `${slugify(n)}${i}@ojas.test`,
      passwordHash: reviewerHash,
      addresses: [
        { name: n, phone: "9000000000", line1: "12, MG Road", city: pick(["Mumbai", "Delhi", "Pune", "Chennai", "Hyderabad"]), state: "India", pincode: "400001", isDefault: true },
      ],
    })),
  );

  // ── Drops
  const heroes = [heroFor(0), heroFor(1), heroFor(2)];
  const [solstice, monsoon, aarambh] = await Drop.insertMany([
    {
      slug: "solstice", number: 4, name: "Solstice",
      tagline: "Built for the longest light of the year.",
      description: "Recycled-nylon pieces in a single, numbered run. When the counter hits zero they are gone, with no restock.",
      heroImage: heroes[0], startsAt: new Date(now - 2 * HOUR), endsAt: new Date(now + 3 * DAY),
      maxPerCustomer: 2, concurrency: 25, queueEnabled: true,
    },
    {
      slug: "monsoon-edit", number: 5, name: "Monsoon Edit",
      tagline: "Water-ready layers for the grey season.",
      description: "Lightweight shells, quick-dry shorts and soft layers designed for rain-soaked runs and slow mornings.",
      heroImage: heroes[1], startsAt: new Date(now + 2 * DAY + 4 * HOUR), endsAt: new Date(now + 9 * DAY),
      maxPerCustomer: 2, concurrency: 25, queueEnabled: true,
    },
    {
      slug: "aarambh", number: 3, name: "Aarambh",
      tagline: "The beginning. Sold out in 41 minutes.",
      description: "Our first numbered run. A small group of pieces that sold out and will not return.",
      heroImage: heroes[2], startsAt: new Date(now - 20 * DAY), endsAt: new Date(now - 10 * DAY),
      maxPerCustomer: 2, concurrency: 25, queueEnabled: true,
    },
  ]);
  const dropIds: Record<string, Types.ObjectId> = {
    solstice: solstice!._id, monsoon: monsoon!._id, aarambh: aarambh!._id,
  };

  // ── Products + variants
  const productDocs = [];
  for (const [idx, def] of productDefs.entries()) {
    const slug = slugify(def.name);
    const copy = copyByType[def.type]!;
    const sizes = def.sizes ?? (def.category === "men" ? MEN_SIZES : WOMEN_SIZES);
    const badges: string[] = [];
    if (def.drop && def.drop !== "aarambh") badges.push("Drop");
    if (def.newArrival) badges.push("New");

    const product = await Product.create({
      slug,
      name: def.name,
      category: def.category,
      type: def.type,
      practice: def.practice,
      description: def.blurb,
      fabric: copy.fabric,
      fit: copy.fit,
      care: copy.care,
      details: copy.details,
      badges,
      tags: [def.type, def.category, def.practice ?? "", ...def.colors.map((c) => c.toLowerCase())].filter(Boolean),
      price: def.price,
      compareAt: def.compareAt,
      images: imagesFor(def.category, def.type),
      colors: def.colors.map((c) => ({ name: c, hex: COLOR_HEX[c] ?? "#999999" })),
      sizes,
      newArrival: Boolean(def.newArrival),
      popularity: def.popularity,
      dropId: def.drop ? dropIds[def.drop] : undefined,
    });

    let stockTotal = 0;
    const variants = [];
    for (const color of def.colors) {
      for (const size of sizes) {
        let stock: number;
        if (def.drop === "aarambh") stock = 0;
        else if (def.drop === "solstice") stock = rand() < 0.12 ? 0 : randInt(2, 9);
        else if (def.drop === "monsoon") stock = randInt(12, 24);
        else stock = rand() < 0.06 ? 0 : randInt(6, 40);
        stockTotal += stock;
        variants.push({
          productId: product._id,
          color,
          size,
          sku: `OJ-${String(idx + 1).padStart(3, "0")}-${color.slice(0, 3).toUpperCase()}-${size.replace(/[^A-Z0-9]/gi, "")}`,
          stock,
        });
      }
    }
    await Variant.insertMany(variants);
    product.stockTotal = stockTotal;
    await product.save();
    productDocs.push(product);
  }

  // ── Coupons
  await Coupon.insertMany([
    { code: "WELCOME10", description: "10% off your first order", type: "percent", value: 10, maxDiscount: 1000, minSubtotal: 1999 },
    { code: "OJAS500", description: "₹500 off orders over ₹4,999", type: "flat", value: 500, minSubtotal: 4999 },
    { code: "SUMMER20", description: "Expired summer offer", type: "percent", value: 20, minSubtotal: 0, expiresAt: new Date(now - 30 * DAY) },
  ]);

  // ── Reviews (verified-looking, from reviewers)
  const sellable = productDocs.filter((p) => !p.dropId || p.dropId.equals(dropIds["solstice"]!) || p.dropId.equals(dropIds["aarambh"]!));
  for (const p of sellable) {
    const n = randInt(2, 6);
    const chosen = [...reviewers].sort(() => rand() - 0.5).slice(0, n);
    const docs = chosen.map((r) => {
      const s = pick(reviewSnippets);
      return {
        productId: p._id, userId: r._id, name: r.name, rating: s.rating, title: s.title, body: s.body,
        verified: true, createdAt: new Date(now - randInt(2, 90) * DAY),
      };
    });
    await Review.insertMany(docs);
    const avg = docs.reduce((a, d) => a + d.rating, 0) / docs.length;
    p.rating = { avg: Math.round(avg * 10) / 10, count: docs.length };
    await p.save();
  }

  // ── Historical orders so the admin dashboard has a story
  const customers = [demo, ...reviewers];
  const orderable = productDocs.filter((p) => !p.dropId || !p.dropId.equals(dropIds["monsoon"]!));
  const statusPool = ["delivered", "delivered", "delivered", "delivered", "shipped", "packed", "paid", "cancelled"] as const;
  const orders = [];
  for (let i = 0; i < 48; i++) {
    const customer = pick(customers);
    const address = customer.addresses[0]!;
    const lineCount = randInt(1, 3);
    const items = [];
    for (let l = 0; l < lineCount; l++) {
      const p = pick(orderable);
      const color = pick(p.colors).name;
      const size = pick(p.sizes);
      items.push({
        productId: p._id,
        variantId: new Types.ObjectId(),
        name: p.name, slug: p.slug, image: p.images[0], color, size,
        sku: `OJ-HIST-${i}-${l}`, unitPrice: p.price, qty: randInt(1, 2),
      });
    }
    const subtotal = items.reduce((a, it) => a + it.unitPrice * it.qty, 0);
    const shipping = subtotal >= 4999 ? 0 : 149;
    const status = pick(statusPool);
    const createdAt = new Date(now - randInt(0, 30) * DAY - randInt(0, 20) * HOUR);
    orders.push({
      orderNumber: newOrderNumber(),
      userId: customer._id,
      items, subtotal, discount: 0, shipping, total: subtotal + shipping,
      address: { name: address.name, phone: address.phone, line1: address.line1, city: address.city, state: address.state, pincode: address.pincode },
      status,
      payment: { provider: "mock", providerOrderId: `mock_hist_${i}`, providerPaymentId: `pay_hist_${i}`, status: status === "cancelled" ? "refunded" : "captured" },
      timeline: [{ status: "paid", at: createdAt, note: "Payment received" }],
      createdAt, updatedAt: createdAt,
    });
  }
  // Native insert so the back-dated createdAt/updatedAt values are kept as written.
  await Order.collection.insertMany(orders);

  await Subscriber.insertMany([
    { email: "hello@example.test", dropIds: [dropIds["monsoon"]!] },
    { email: "runner@example.test", dropIds: [dropIds["monsoon"]!] },
  ]);

  logger.info(
    { products: productDocs.length, drops: 3, users: reviewers.length + 2, admin: admin.email },
    "seed complete",
  );
}
