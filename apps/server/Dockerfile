# syntax=docker/dockerfile:1
# Requires package-lock.json (run `npm install` once in this folder to create it).

FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# Hot-reload target (source is bind-mounted by docker-compose.dev.yml)
FROM deps AS dev
ENV NODE_ENV=development
COPY . .
CMD ["npm", "run", "dev:docker"]

FROM deps AS build
COPY . .
RUN npm run build && npm prune --omit=dev

# Minimal runtime image: prod deps + compiled JS, non-root
FROM base AS prod
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
