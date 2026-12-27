FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY gateway/package.json gateway/package-lock.json ./gateway/
RUN cd gateway && npm ci --omit=dev --no-audit --no-fund
COPY package.json ./
COPY lib/ ./lib/
COPY gateway/gateway.mjs gateway/core.mjs gateway/orbs-image.mjs gateway/railway-entry.mjs ./gateway/
WORKDIR /app/gateway
CMD ["node", "railway-entry.mjs"]
