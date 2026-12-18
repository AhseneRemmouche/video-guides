# TypeScript version of app/Dockerfile. Same build command in deploy.yml: docker build -f app/Dockerfile .
FROM node:24-slim
WORKDIR /app

COPY package.json package-lock.json tsconfig.json ./
RUN npm ci

COPY src/ ./src/
RUN npx tsc && npm prune --omit=dev

# Download all-MiniLM-L6-v2 at build time (like the Python image), then never call the Hub at runtime.
ENV HF_HOME=/app/.hf-cache
RUN node -e "import('@huggingface/transformers').then(async ({env, pipeline}) => { env.cacheDir = '/app/.hf-cache'; await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'fp32' }); })"

COPY index.html ./index.html
ENV PORT=8000 INDEX_HTML=/app/index.html
EXPOSE 8000
CMD ["node", "dist/src/main.js"]
