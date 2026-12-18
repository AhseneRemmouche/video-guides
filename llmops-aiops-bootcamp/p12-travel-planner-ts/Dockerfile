## Parent image: Node 24 on Debian slim (the Python version uses python:3.12-slim)
FROM node:24-slim

ENV NODE_ENV=production \
    PORT=8501

WORKDIR /app

## Install the packages first (cached while only the code changes); tsx runs TypeScript directly
COPY package.json package-lock.json ./
RUN npm ci --include=dev

## Copy the code (see .dockerignore for what stays out)
COPY . .

# Same port as the Streamlit app, so k8s-deployment.yaml works unchanged
EXPOSE 8501

CMD ["npx", "tsx", "src/server.ts"]
