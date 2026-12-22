FROM node:24-slim
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
CMD ["npx", "tsx", "src/index.ts"]