# syntax=docker/dockerfile:1
# Requires package-lock.json (run `npm install` once in this folder to create it).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Hot-reload target (source is bind-mounted by docker-compose.dev.yml)
FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]

FROM deps AS build
COPY . .
RUN npm run build

# Static files served by nginx, which also proxies /api to the Express container
FROM nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
