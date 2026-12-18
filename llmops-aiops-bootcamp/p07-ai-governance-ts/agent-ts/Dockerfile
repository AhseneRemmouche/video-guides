# The SPIRE client binary comes from the official image; the rest is plain Node.
FROM ghcr.io/spiffe/spire-agent:1.9.0 AS spire

FROM node:24-slim
WORKDIR /srv
COPY --from=spire /opt/spire/bin/spire-agent /opt/spire/bin/spire-agent
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
# No USER line on purpose: the SPIRE entry of this demo matches uid 0.
CMD ["node", "--import", "tsx", "src/server.ts"]
