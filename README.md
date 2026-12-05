# Ojas

Considered activewear, released in limited drops. A full-stack **MERN** (MongoDB, Express, React, Node) store built
around correctness under load: no overselling, idempotent checkout and payments, and a fair waiting room for live drops.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Ojas home page with a full-bleed studio hero" width="100%">
</p>

| Shop | Product |
| --- | --- |
| ![Women's shop with filters and sort](docs/screenshots/shop.jpg) | ![Product page with colour, size and live stock](docs/screenshots/product.jpg) |

| Live drop with waiting room | Mobile |
| --- | --- |
| ![The Solstice drop with countdown and waiting room](docs/screenshots/drop.jpg) | <img src="docs/screenshots/home-mobile.jpg" alt="Mobile home page" width="260"> |

## Highlights

- **Limited drops.** Timed collections with a fixed number of units. While a drop is live, shoppers join a Redis-backed
  waiting room (FIFO queue, admitted in batches by an atomic Lua script) and get a time-boxed shopping slot with a per-customer limit.
- **No overselling.** Stock is decremented with an atomic conditional update inside a MongoDB transaction
  (`findOneAndUpdate({ stock: { $gte: qty } }, { $inc: { stock: -qty } })`). A test fires 9 concurrent shoppers at 3 units: exactly 3 win.
- **Reservations.** Checkout holds stock for 10 minutes; a worker releases expired holds and expires the order.
- **Idempotent checkout and payments.** A client-generated idempotency key (partial unique index) makes retries safe; late payments for expired orders are reclaimed or refunded.
- **Payments.** Razorpay (order create, HMAC signature verification, raw-body webhook) with a built-in test gateway when keys are absent, so the whole flow works locally.
- **Auth.** httpOnly cookies: 15-minute access JWT, single-use rotating refresh token (Redis, with a short grace window for racing tabs), guest sessions with cart merge on login.
- **Performance.** Redis read-through cache for catalogue lists and facets, Redis-backed rate limiting, denormalised stock totals.
- **Storefront.** Search with suggestions, filter/sort with URL-synced state and infinite load, product pages with live per-variant stock, reviews, wishlist, cart drawer with coupons and free-shipping progress, account area, and an admin console (dashboard, stock, orders, drops, coupons).

## Layout

```
apps/
  server/   Express 5 + TypeScript API, Mongoose, zod, pino
  client/   React 19 + Vite + Tailwind v4, TanStack Query
infra/
  mongo/    replica-set bootstrap and healthcheck
docker-compose.yml       production-like stack (nginx serves the client and proxies /api)
docker-compose.dev.yml   hot-reload overrides
```

Services: `mongo` (single-node replica set), `redis`, `server` (API), `worker` (reservation expiry), `client` (nginx).

## Run it

Prerequisites: Docker Desktop. Node 22+ is only needed to run the tests or work outside Docker.

```powershell
docker compose up --build -d --wait
```

Open http://localhost:8080. On first start the API seeds an empty database with 34 products, three drops
(one live, one upcoming, one ended), coupons, reviews and sample orders.

| Account | Email | Password |
| --- | --- | --- |
| Shopper | `demo@ojas.test` | `Demo@12345` |
| Admin | `admin@ojas.test` | `Admin@12345` |

Coupons to try: `WELCOME10`, `OJAS500`. Payments use the test gateway unless you configure Razorpay (below).

Reset to a fresh seeded database:

```powershell
docker compose down -v; docker compose up --build -d --wait
```

Hot-reload dev stack (client on http://localhost:5173):

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Health: http://localhost:4000/api/v1/health/live and `/ready` (checks Mongo and Redis).

## Tests

An end-to-end suite drives the live API over HTTP (catalogue, auth, cart, coupons, checkout, payment lifecycle,
the concurrent-shopper stock race, drops and the waiting room, wishlist, account, admin):

```powershell
cd apps/server
node test/e2e.mjs
```

It writes data (orders, a drop, a coupon), so reset the database afterwards if you want a pristine demo.

## Configuration

Copy `.env.example` to `.env`. Notable settings:

- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`: change both outside local development.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: when set, checkout uses Razorpay (test mode keys work) and the built-in gateway is disabled.
  Point the Razorpay webhook at `/api/v1/webhooks/razorpay`.
- `RESERVATION_MINUTES`, `DROP_CONCURRENCY`, `DROP_SLOT_MINUTES`: tune the hold time and waiting-room throughput.
- `RATE_LIMIT_MULTIPLIER`: scales rate limits (raised in `.env` for running the e2e suite).

## API

Everything lives under `/api/v1`. Errors always look like `{ "error": { "code", "message", "details?" } }`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Catalogue | `GET /products`, `/products/facets`, `/products/:slug`, `/products/:slug/related`, `/products/:slug/reviews`, `GET /search/suggest` |
| Cart | `GET /cart`, `POST /cart/items`, `PATCH`/`DELETE /cart/items/:variantId`, `POST`/`DELETE /cart/coupon` |
| Checkout | `POST /checkout` (idempotency key), `POST /payments/verify`, `POST /payments/mock/confirm`, `POST /webhooks/razorpay` |
| Orders | `GET /orders`, `/orders/:id`, `POST /orders/:id/payment` (resume), `POST /orders/:id/cancel` |
| Drops | `GET /drops`, `/drops/:slug`, `GET`/`POST /drops/:slug/queue` |
| Account | `PATCH /account/profile`, `POST /account/password`, address CRUD, wishlist, newsletter |
| Admin | `GET /admin/stats`, products, variant stock, orders and status, drops, coupons |

## Photo credits

Photography is from Unsplash under the Unsplash License. Photographer credits are in
[`apps/client/public/images/CREDITS.md`](apps/client/public/images/CREDITS.md) and on the site's About page.
This is a portfolio project, not a real store.
