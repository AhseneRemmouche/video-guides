# TypeScript version of the course's Dockerfile: same port 8501, so the Kubernetes files and Jenkinsfile do not change.
FROM node:24-slim

WORKDIR /app

# Exact package versions from package-lock.json, cached between builds
COPY package.json package-lock.json ./
RUN npm ci

# Copy the code (.dockerignore keeps .env and node_modules out) and build the React page into web/dist
COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 8501

# One process serves the API and the built page
CMD ["node", "--import", "tsx", "server/index.ts"]
