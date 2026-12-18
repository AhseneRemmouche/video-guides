## Parent image: Node 24 on Debian slim (the Python track uses python:3.12-slim)
FROM node:24-slim

ENV NODE_ENV=production \
    PORT=8501

WORKDIR /app

## Packages first, so a code change does not reinstall them (tsx runs TypeScript directly)
COPY package.json package-lock.json ./
RUN npm ci --include=dev

## Then the code (.dockerignore keeps .env, node_modules and logs out)
COPY . .

# One process serves the page and the API on 8501, the port the ECS task maps
EXPOSE 8501

CMD ["npx", "tsx", "src/server.ts"]
