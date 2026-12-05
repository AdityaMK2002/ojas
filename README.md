# Ojas

Considered activewear, released in limited drops. A MERN (MongoDB, Express, React, Node) e-commerce project
focused on correctness under load: no overselling, idempotent payments, and a drop waiting room.

## Layout

```
apps/
  server/   Express + TypeScript API
  client/   React + Vite + Tailwind
infra/
  mongo/    replica-set bootstrap/healthcheck
docker-compose.yml       production-like stack
docker-compose.dev.yml   hot-reload overrides
```

## Prerequisites

- Node.js 22 LTS or newer
- Docker Desktop (WSL2 backend)

## First run

Generate lockfiles once (the Dockerfiles use `npm ci`):

```powershell
cd apps/server; npm install; cd ../client; npm install; cd ../..
```

Production-like stack (client on http://localhost:8080, API on http://localhost:4000):

```powershell
docker compose up --build
```

Hot-reload dev stack (client on http://localhost:5173):

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Check health:

- http://localhost:4000/api/v1/health/live
- http://localhost:4000/api/v1/health/ready (Mongo + Redis)
