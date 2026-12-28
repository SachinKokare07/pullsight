FROM node:24-slim AS build
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci || npm install
COPY frontend/ ./
ENV VITE_USE_MOCK=false
RUN npm run build

FROM caddy:2
COPY --from=build /build/dist /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile