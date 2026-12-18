FROM node:24-slim AS build
WORKDIR /app
COPY services/gateway/package.json services/gateway/package-lock.json ./
RUN npm ci
COPY services/gateway/ .
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY services/gateway/package.json services/gateway/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
CMD ["node", "dist/main.js"]
