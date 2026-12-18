FROM node:24-slim

WORKDIR /app

# Install the locked packages first (this layer is cached until package-lock.json changes)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production PORT=8501
EXPOSE 8501
CMD ["npx", "tsx", "src/server.ts"]
