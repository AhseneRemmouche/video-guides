## Parent image: Node 24 on Debian slim (sharp and OpenCV.js need no extra system libraries)
FROM node:24-slim

WORKDIR /app

## Install the exact versions from package-lock.json first (cached while only the code changes)
COPY package.json package-lock.json ./
RUN npm ci

## Copy the code, compile TypeScript to dist/, then drop the dev tools
COPY . .
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
EXPOSE 5000
CMD ["node", "dist/server.js"]
