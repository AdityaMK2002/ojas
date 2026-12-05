// Temporary storefront data. Replaced by the catalogue API in the next phase.

export type Swatch = { name: string; hex: string };

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  compareAt?: number;
  tone: string; // placeholder image colour until real photography exists
  swatches: Swatch[];
  badge?: "New" | "Drop" | "Low stock";
  sizes: string[];
};

const sizes = ["XS", "S", "M", "L", "XL"];

export const products: Product[] = [
  {
    id: "p1",
    slug: "aura-seamless-bra",
    name: "Aura Seamless Bra",
    category: "Studio",
    price: 3490,
    tone: "#d9cfc0",
    swatches: [
      { name: "Oat", hex: "#d9cfc0" },
      { name: "Onyx", hex: "#26262a" },
      { name: "Sage", hex: "#8b9a8a" },
    ],
    badge: "New",
    sizes,
  },
  {
    id: "p2",
    slug: "solace-high-waist-legging",
    name: "Solace High-Waist Legging",
    category: "Studio",
    price: 5990,
    tone: "#2b2b28",
    swatches: [
      { name: "Onyx", hex: "#26262a" },
      { name: "Espresso", hex: "#4a3a31" },
    ],
    badge: "Drop",
    sizes,
  },
  {
    id: "p3",
    slug: "drift-cropped-tank",
    name: "Drift Cropped Tank",
    category: "Run",
    price: 2490,
    tone: "#b9a58b",
    swatches: [
      { name: "Dune", hex: "#b9a58b" },
      { name: "Bone", hex: "#ece7dc" },
      { name: "Slate", hex: "#4a4f57" },
    ],
    sizes,
  },
  {
    id: "p4",
    slug: "haven-zip-jacket",
    name: "Haven Zip Jacket",
    category: "Lounge",
    price: 8990,
    compareAt: 10990,
    tone: "#8b9a8a",
    swatches: [
      { name: "Sage", hex: "#8b9a8a" },
      { name: "Oat", hex: "#d9cfc0" },
    ],
    badge: "Low stock",
    sizes,
  },
  {
    id: "p5",
    slug: "ember-wide-leg-pant",
    name: "Ember Wide-Leg Pant",
    category: "Lounge",
    price: 6490,
    tone: "#c7b8b0",
    swatches: [
      { name: "Rose clay", hex: "#c7b8b0" },
      { name: "Onyx", hex: "#26262a" },
    ],
    sizes,
  },
  {
    id: "p6",
    slug: "cadence-run-short",
    name: "Cadence Run Short",
    category: "Run",
    price: 3990,
    tone: "#4a4f57",
    swatches: [
      { name: "Slate", hex: "#4a4f57" },
      { name: "Dune", hex: "#b9a58b" },
      { name: "Onyx", hex: "#26262a" },
    ],
    badge: "New",
    sizes,
  },
  {
    id: "p7",
    slug: "lumen-longline-bra",
    name: "Lumen Longline Bra",
    category: "Studio",
    price: 3290,
    tone: "#e4ddd0",
    swatches: [
      { name: "Bone", hex: "#ece7dc" },
      { name: "Sage", hex: "#8b9a8a" },
    ],
    sizes,
  },
  {
    id: "p8",
    slug: "orbit-oversized-tee",
    name: "Orbit Oversized Tee",
    category: "Lounge",
    price: 2990,
    tone: "#7a6a5c",
    swatches: [
      { name: "Umber", hex: "#7a6a5c" },
      { name: "Bone", hex: "#ece7dc" },
    ],
    sizes,
  },
];
