FROM node:24-slim

WORKDIR /app

# Install exact versions from package-lock.json first (cached while only code changes)
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production \
    PORT=8501

EXPOSE 8501

CMD ["node", "dist/server.js"]
