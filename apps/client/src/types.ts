// Shapes returned by the API (mirrors the server DTOs).

export type Swatch = { name: string; hex: string };
export type DropStatus = "upcoming" | "live" | "ended";

export type DropInfo = {
  id: string;
  slug: string;
  number: number;
  name: string;
  startsAt: string;
  endsAt: string;
  status: DropStatus;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: "women" | "men" | "accessories";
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
  colors: Swatch[];
  sizes: string[];
  newArrival: boolean;
  soldOut: boolean;
  rating: { avg: number; count: number };
  drop?: DropInfo;
};

export type Variant = { id: string; color: string; size: string; sku: string; stock: number };
export type ProductDetail = Product & { variants: Variant[] };

export type Paged<T> = { items: T[]; total: number; page: number; pages: number; limit: number };

export type Facets = {
  types: { value: string; count: number }[];
  colors: { name: string; hex: string; count: number }[];
  sizes: { value: string; count: number }[];
  price: { min: number; max: number };
};

export type Review = {
  id: string;
  name: string;
  rating: number;
  title?: string;
  body?: string;
  verified: boolean;
  createdAt: string;
};
export type ReviewsResponse = {
  summary: { avg: number; count: number; distribution: Record<string, number> };
  items: Review[];
};

export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image?: string;
  color: string;
  size: string;
  sku: string;
  unitPrice: number;
  compareAt?: number;
  qty: number;
  stock: number;
  lineTotal: number;
  ok: boolean;
  drop?: DropInfo;
};

export type Cart = {
  items: CartLine[];
  count: number;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon?: { code: string; discount: number; description?: string };
  couponError?: string;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  hasIssues: boolean;
};

export type Address = {
  id: string;
  label?: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  phone?: string;
  addresses: Address[];
  wishlist: string[];
};

export type OrderStatus = "pending_payment" | "paid" | "packed" | "shipped" | "delivered" | "cancelled" | "expired";

export type Order = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  items: { productId: string; slug?: string; name?: string; image?: string; color?: string; size?: string; unitPrice: number; qty: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon?: { code: string; discount: number };
  address?: { name: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string };
  payment: { provider?: "razorpay" | "mock"; status?: string };
  reservedUntil?: string;
  timeline: { status: string; at: string; note?: string }[];
  canCancel: boolean;
  createdAt: string;
};

export type PaymentSession =
  | { provider: "razorpay"; providerOrderId: string; amount: number; currency: "INR"; keyId: string }
  | { provider: "mock"; providerOrderId: string; amount: number; currency: "INR" };

export type DropSummary = DropInfo & {
  tagline?: string;
  description?: string;
  heroImage?: string;
  maxPerCustomer: number;
  queueEnabled: boolean;
  productCount: number;
  unitsLeft: number;
};

export type QueueState =
  | { state: "none" }
  | { state: "waiting"; position: number; ahead: number; total: number; etaMinutes: number }
  | { state: "admitted"; expiresAt: string };
