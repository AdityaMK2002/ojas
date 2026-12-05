// End-to-end smoke test against a running stack:  npm run test:e2e
// Exercises the real HTTP API (auth, catalogue, cart, drops, checkout, payments, admin) and
// proves the headline guarantee: concurrent shoppers can never oversell a variant.
const API = process.env.API_URL ?? "http://localhost:4000/api/v1";

class Client {
  cookies = new Map();
  async req(method, path, body) {
    const headers = { "content-type": "application/json" };
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      const [k, v] = [pair.slice(0, i), pair.slice(i + 1)];
      if (!v || /expires=thu, 01 jan 1970/i.test(c)) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
    let json = null;
    try {
      json = await res.json();
    } catch {}
    return { status: res.status, body: json };
  }
  get = (p) => this.req("GET", p);
  post = (p, b) => this.req("POST", p, b ?? {});
  patch = (p, b) => this.req("PATCH", p, b);
  del = (p) => this.req("DELETE", p);
}

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) {
    passed++;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL ${name}${detail !== undefined ? "  ->  " + JSON.stringify(detail).slice(0, 300) : ""}`);
  }
}
const section = (t) => console.log(`\n${t}`);
const key = () => `k_${Math.random().toString(36).slice(2)}_${Date.now()}`;
const ADDRESS = { name: "Test Shopper", phone: "9876543210", line1: "1 Test Street", city: "Pune", state: "Maharashtra", pincode: "411001" };

async function login(email, password) {
  const c = new Client();
  const r = await c.post("/auth/login", { email, password });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${r.status} ${JSON.stringify(r.body)}`);
  return c;
}

async function variantOf(slug, color, size) {
  const r = await new Client().get(`/products/${slug}`);
  const v = r.body.variants.find((x) => x.color === color && x.size === size);
  if (!v) throw new Error(`no variant ${slug} ${color} ${size}`);
  return { id: v.id, product: r.body };
}

const admin = await login("admin@ojas.test", "Admin@12345");
const adminStock = async (variantId) => {
  // Exact stock via the admin product list (the public API caps what it reveals)
  for (let page = 1; page < 10; page++) {
    const r = await admin.get(`/admin/products?page=${page}`);
    for (const p of r.body.items) for (const v of p.variants) if (v.id === variantId) return v.stock;
    if (page >= r.body.pages) break;
  }
  throw new Error("variant not found in admin list");
};

// ───────────────────────────────────────────────────────────────
section("Health");
{
  const r = await new Client().get("/health/ready");
  check("ready endpoint reports mongo + redis up", r.status === 200 && r.body.checks.mongo === "up" && r.body.checks.redis === "up", r.body);
}

section("Catalogue");
{
  const c = new Client();
  const all = await c.get("/products?limit=48");
  check("lists products", all.status === 200 && all.body.items.length > 20, all.body.total);
  check("hides products from upcoming drops", !all.body.items.some((p) => p.drop?.status === "upcoming"));
  check("every product has price and images field", all.body.items.every((p) => p.price > 0 && Array.isArray(p.images)));

  const men = await c.get("/products?category=men");
  check("filters by category", men.body.items.length > 0 && men.body.items.every((p) => p.category === "men"));

  const sale = await c.get("/products?collection=sale");
  check("sale collection only has discounted items", sale.body.items.length > 0 && sale.body.items.every((p) => p.compareAt > p.price));

  const asc = (await c.get("/products?sort=price-asc&limit=48")).body.items.map((p) => p.price);
  check("sorts by price ascending", asc.every((v, i) => i === 0 || asc[i - 1] <= v));

  const search = await c.get("/products?q=legging");
  check("search matches by keyword", search.body.items.length > 0 && search.body.items.every((p) => /legging/i.test(p.name + p.type + p.tags)), search.body.total);

  const page2 = await c.get("/products?limit=10&page=2");
  check("paginates", page2.body.page === 2 && page2.body.items.length > 0 && page2.body.pages >= 2);

  const facets = await c.get("/products/facets?category=women");
  check("facets list types, colours, sizes, price range", facets.body.types.length > 0 && facets.body.colors.length > 0 && facets.body.sizes.length > 0 && facets.body.price.max > 0, facets.body);

  const pdp = await c.get("/products/solace-high-waist-legging");
  check("product page includes variants with stock", pdp.status === 200 && pdp.body.variants.length > 0 && pdp.body.variants.every((v) => v.stock <= 10));
  check("unknown product is a clean 404", (await c.get("/products/does-not-exist")).status === 404);
  check("malformed query is a 400 not a 500", (await c.get("/products?sort=banana")).status === 400);

  const sug = await c.get("/search/suggest?q=leg");
  check("search suggestions", sug.status === 200 && sug.body.products.length > 0 && sug.body.terms.includes("legging"), sug.body);

  const rel = await c.get("/products/aura-seamless-bra/related");
  check("related products", rel.body.items.length > 0 && rel.body.items.every((p) => p.slug !== "aura-seamless-bra"));

  const rev = await c.get("/products/aura-seamless-bra/reviews");
  check("reviews with summary", rev.body.summary.count > 0 && rev.body.items.length > 0);
}

section("Auth");
const email = `e2e_${Date.now()}@ojas.test`;
const buyer = new Client();
{
  check("rejects a weak password", (await buyer.post("/auth/register", { name: "E2E Buyer", email, password: "short" })).status === 400);
  const reg = await buyer.post("/auth/register", { name: "E2E Buyer", email, password: "Passw0rd!x" });
  check("registers and signs in", reg.status === 201 && reg.body.user.email === email, reg.body);
  check("rejects duplicate email", (await new Client().post("/auth/register", { name: "Dup", email, password: "Passw0rd!x" })).status === 409);
  check("/auth/me returns the user", (await buyer.get("/auth/me")).body.user?.email === email);
  check("visitor gets user:null, not an error", (await new Client().get("/auth/me")).body.user === null);
  check("wrong password -> 401", (await new Client().post("/auth/login", { email, password: "nope-nope1" })).status === 401);
  check("protected route needs auth", (await new Client().get("/orders")).status === 401);
  check("customer is not admin", (await buyer.get("/admin/stats")).status === 403);

  // Expired access token should be silently renewed from the refresh cookie
  buyer.cookies.delete("ojas_at");
  check("session survives an expired access token (refresh)", (await buyer.get("/auth/me")).body.user?.email === email);
  check("refresh endpoint works", (await buyer.post("/auth/refresh")).status === 200);
}

section("Cart and coupons");
const tee = await variantOf("tempo-training-tee", "Slate", "M");
{
  const guest = new Client();
  const add = await guest.post("/cart/items", { variantId: tee.id, qty: 2 });
  check("guest can add to bag", add.status === 201 && add.body.count === 2, add.body);
  check("price is computed server-side", add.body.subtotal === 2 * tee.product.price);

  const r = await guest.post("/auth/login", { email, password: "Passw0rd!x" });
  check("guest cart merges into the account on sign-in", r.status === 200 && (await guest.get("/cart")).body.count === 2);

  check("rejects an unknown coupon", (await guest.post("/cart/coupon", { code: "NOPE" })).status === 400);
  check("rejects an expired coupon", (await guest.post("/cart/coupon", { code: "SUMMER20" })).status === 400);
  const coupon = await guest.post("/cart/coupon", { code: "welcome10" });
  check("applies WELCOME10", coupon.status === 200 && coupon.body.discount === Math.floor(coupon.body.subtotal * 0.1), coupon.body);

  const upd = await guest.patch(`/cart/items/${tee.id}`, { qty: 1 });
  check("updates quantity", upd.body.count === 1);
  check("quantity above the per-line cap is rejected", (await guest.patch(`/cart/items/${tee.id}`, { qty: 11 })).status === 400);
  const rm = await guest.del(`/cart/items/${tee.id}`);
  check("removes an item", rm.body.count === 0);
}

section("Checkout, payment, order lifecycle");
const sku = await variantOf("pace-training-short", "Onyx", "M");
let orderId;
{
  const before = await adminStock(sku.id);
  await buyer.post("/cart/items", { variantId: sku.id, qty: 1 });
  const id = key();
  const co = await buyer.post("/checkout", { idempotencyKey: id, address: ADDRESS, saveAddress: true });
  check("checkout creates a pending order with a payment session", co.status === 201 && co.body.order.status === "pending_payment" && co.body.payment.provider === "mock", co.body);
  orderId = co.body.order.id;
  check("stock is reserved immediately", (await adminStock(sku.id)) === before - 1);

  const again = await buyer.post("/checkout", { idempotencyKey: id, address: ADDRESS });
  check("same idempotency key returns the same order (no double hold)", again.status === 201 && again.body.order.id === orderId && (await adminStock(sku.id)) === before - 1, again.body);

  check("cannot pay for someone else's order", (await new Client().post("/payments/mock/confirm", { orderId, outcome: "success" })).status === 401);
  const fail = await buyer.post("/payments/mock/confirm", { orderId, outcome: "failure" });
  check("failed payment leaves the order retryable", fail.body.order.status === "pending_payment" && fail.body.order.payment.status === "failed");
  const ok = await buyer.post("/payments/mock/confirm", { orderId, outcome: "success" });
  check("successful payment marks the order paid", ok.body.order.status === "paid" && ok.body.order.payment.status === "captured", ok.body);
  const ok2 = await buyer.post("/payments/mock/confirm", { orderId, outcome: "success" });
  check("paying twice is idempotent", ok2.status === 200 && ok2.body.order.status === "paid");
  check("bag is emptied after payment", (await buyer.get("/cart")).body.count === 0);

  const list = await buyer.get("/orders");
  check("order appears in history", list.body.items.some((o) => o.id === orderId));
  check("admin can see the customer's order", (await admin.get("/admin/orders?search=" + ok.body.order.orderNumber)).body.items.length === 1);

  const bad = await admin.patch(`/admin/orders/${orderId}/status`, { status: "delivered" });
  check("illegal state transition is rejected", bad.status === 409, bad.body);
  for (const s of ["packed", "shipped", "delivered"]) {
    const r = await admin.patch(`/admin/orders/${orderId}/status`, { status: s });
    check(`admin advances order to ${s}`, r.status === 200 && r.body.order.status === s, r.body);
  }
  check("delivered order cannot be cancelled", (await buyer.post(`/orders/${orderId}/cancel`)).status === 409);

  // Verified-purchase reviews
  const review = await buyer.post("/products/pace-training-short/reviews", { rating: 5, title: "Great", body: "Lovely fit." });
  check("verified buyer can review", review.status === 201, review.body);
  const stranger = new Client();
  await stranger.post("/auth/register", { name: "Never Bought", email: `stranger_${Date.now()}@ojas.test`, password: "Passw0rd!x" });
  check("non-buyer cannot review", (await stranger.post("/products/pace-training-short/reviews", { rating: 5 })).status === 403);
  check("review updates the product rating", (await new Client().get("/products/pace-training-short/reviews")).body.items.some((r) => r.name === "E2E Buyer"));

  // Cancel a paid order -> stock restored, refund recorded
  await buyer.post("/cart/items", { variantId: sku.id, qty: 1 });
  const mid = await adminStock(sku.id);
  const co2 = await buyer.post("/checkout", { idempotencyKey: key(), addressId: (await buyer.get("/auth/me")).body.user.addresses[0].id });
  await buyer.post("/payments/mock/confirm", { orderId: co2.body.order.id, outcome: "success" });
  check("stock drops when order is paid", (await adminStock(sku.id)) === mid - 1);
  const cancelled = await buyer.post(`/orders/${co2.body.order.id}/cancel`);
  check("customer can cancel a paid order", cancelled.body.order.status === "cancelled" && cancelled.body.order.payment.status === "refunded", cancelled.body);
  check("cancelling restocks inventory", (await adminStock(sku.id)) === mid);
}

section("Concurrency: nobody can oversell");
{
  const hot = await variantOf("airlift-sculpt-legging", "Onyx", "M");
  const STOCK = 3;
  await admin.patch(`/admin/variants/${hot.id}`, { stock: STOCK });
  const reviewers = ["ananya-r0", "rohan-k1", "meera-s2", "kabir-m3", "ishita-p4", "arjun-d5", "tara-n6", "vikram-s7"].map((u) => `${u}@ojas.test`);
  const shoppers = await Promise.all([login("demo@ojas.test", "Demo@12345"), ...reviewers.map((e) => login(e, "Reviewer@12345"))]);
  // Clean slate for each shopper
  for (const s of shoppers) {
    const c = (await s.get("/cart")).body;
    for (const i of c.items) await s.del(`/cart/items/${i.variantId}`);
    const mine = await s.get("/orders");
    for (const o of mine.body.items.filter((o) => o.status === "pending_payment")) await s.post(`/orders/${o.id}/cancel`);
  }
  await admin.patch(`/admin/variants/${hot.id}`, { stock: STOCK });
  const adds = await Promise.all(shoppers.map((s) => s.post("/cart/items", { variantId: hot.id, qty: 1 })));
  const added = adds.filter((r) => r.status === 201).length;
  const addrs = await Promise.all(shoppers.map(async (s) => (await s.get("/auth/me")).body.user.addresses[0].id));

  const results = await Promise.all(shoppers.map((s, i) => s.post("/checkout", { idempotencyKey: key(), addressId: addrs[i] })));
  const won = results.filter((r) => r.status === 201);
  const lost = results.filter((r) => r.status !== 201);
  console.log(`       ${shoppers.length} shoppers, ${STOCK} units: ${won.length} won, ${lost.length} lost (${added} added to bag)`);
  check(`exactly ${STOCK} checkouts succeed`, won.length === STOCK, results.map((r) => r.status));
  check("the rest are told it sold out (409)", lost.every((r) => r.status === 409), lost.map((r) => r.body));
  check("stock is exactly zero, never negative", (await adminStock(hot.id)) === 0);

  // Release the holds: cancel winners, stock returns
  for (const r of won) {
    const owner = shoppers[results.indexOf(r)];
    await owner.post(`/orders/${r.body.order.id}/cancel`);
  }
  check("cancelling the holds restores all stock", (await adminStock(hot.id)) === STOCK);
  await admin.patch(`/admin/variants/${hot.id}`, { stock: 25 });
}

section("Drops and waiting room");
{
  const list = await new Client().get("/drops");
  const status = Object.fromEntries(list.body.items.map((d) => [d.slug, d.status]));
  check("drops report live / upcoming / ended", status["solstice"] === "live" && status["monsoon-edit"] === "upcoming" && status["aarambh"] === "ended", status);

  const u = new Client();
  await u.post("/auth/register", { name: "Drop Fan", email: `drop_${Date.now()}@ojas.test`, password: "Passw0rd!x" });

  const upcoming = await variantOf("stride-lined-short", "Midnight", "M");
  const up = await u.post("/cart/items", { variantId: upcoming.id });
  check("cannot buy from an upcoming drop", up.status === 403 && up.body.error.code === "DROP_NOT_LIVE", up.body);

  const ended = await variantOf("cove-support-bra", "Slate", "M");
  const en = await u.post("/cart/items", { variantId: ended.id });
  check("cannot buy from an ended drop", en.status === 403 && en.body.error.code === "DROP_ENDED", en.body);

  const live = await variantOf("soft-terry-hoodie", "Bone", "M");
  await admin.patch(`/admin/variants/${live.id}`, { stock: 9 });
  const guest = await new Client().post("/cart/items", { variantId: live.id });
  check("guests must sign in for a live drop", guest.status === 401, guest.body);
  const gated = await u.post("/cart/items", { variantId: live.id });
  check("signed-in shopper must join the waiting room first", gated.status === 403 && gated.body.error.code === "DROP_QUEUE_REQUIRED", gated.body);

  const join = await u.post("/drops/solstice/queue");
  check("joining the queue admits when capacity is free", join.status === 200 && join.body.state === "admitted", join.body);
  check("queue status endpoint agrees", (await u.get("/drops/solstice/queue")).body.state === "admitted");

  const first = await u.post("/cart/items", { variantId: live.id, qty: 2 });
  check("admitted shopper can add to bag", first.status === 201, first.body);
  const over = await u.post("/cart/items", { variantId: live.id, qty: 1 });
  check("per-customer limit is enforced (max 2)", over.status === 409 && over.body.error.code === "DROP_LIMIT", over.body);

  const detail = await u.get("/drops/solstice");
  check("drop page shows products, units left and queue state", detail.body.products.length > 0 && detail.body.drop.unitsLeft >= 0 && detail.body.queue.state === "admitted");
}

section("Wishlist, newsletter, account");
{
  const prod = (await buyer.get("/products/aura-seamless-bra")).body;
  check("adds to wishlist", (await buyer.post(`/wishlist/${prod.id}`)).status === 201);
  check("wishlist lists it", (await buyer.get("/wishlist")).body.items.some((p) => p.id === prod.id));
  check("wishlist ids on the user", (await buyer.get("/auth/me")).body.user.wishlist.includes(prod.id));
  await buyer.del(`/wishlist/${prod.id}`);
  check("removes from wishlist", !(await buyer.get("/wishlist")).body.items.some((p) => p.id === prod.id));

  check("newsletter signup", (await new Client().post("/newsletter", { email: `news_${Date.now()}@ojas.test`, drop: "monsoon-edit" })).status === 201);
  check("newsletter validates email", (await new Client().post("/newsletter", { email: "not-an-email" })).status === 400);

  const addr = await buyer.post("/account/addresses", { ...ADDRESS, label: "Work" });
  check("adds an address", addr.status === 201 && addr.body.addresses.length >= 2);
  check("rejects a bad PIN code", (await buyer.post("/account/addresses", { ...ADDRESS, pincode: "12" })).status === 400);
  const prof = await buyer.patch("/account/profile", { name: "E2E Renamed", phone: "9123456789" });
  check("updates profile", prof.body.user.name === "E2E Renamed");
}

section("Admin");
{
  const stats = await admin.get("/admin/stats");
  check("dashboard stats", stats.status === 200 && stats.body.revenue > 0 && stats.body.series.length === 14 && stats.body.topProducts.length > 0, stats.body.revenue);
  const prods = await admin.get("/admin/products");
  check("product list with variants", prods.body.items.length > 0 && prods.body.items[0].variants.length > 0);
  const p = prods.body.items[0];
  const patched = await admin.patch(`/admin/products/${p.id}`, { price: p.price });
  check("edits a product", patched.status === 200);
  const dr = await admin.post("/admin/drops", {
    name: `E2E Drop ${Date.now()}`, number: 99, startsAt: new Date(Date.now() + 86400000).toISOString(), endsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
    productIds: [],
  });
  check("creates a drop", dr.status === 201 && dr.body.drop.status === "upcoming", dr.body);
  const cp = await admin.post("/admin/coupons", { code: `E2E${Date.now().toString(36)}`.slice(0, 12), type: "flat", value: 100 });
  check("creates a coupon", cp.status === 201, cp.body);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log("Failures:\n - " + failures.join("\n - "));
  process.exit(1);
}
