## Parent image: Node 24 runs the .ts files directly (type stripping)
FROM node:24-slim

WORKDIR /app

## Install the packages first, so this layer is reused when only the code changes
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

## Copy the code and the data
COPY . .

## Build the vector store inside the image (downloads the embedding model once, at build time)
RUN node src/buildPipeline.ts

EXPOSE 8501

CMD ["node", "src/server.ts"]
