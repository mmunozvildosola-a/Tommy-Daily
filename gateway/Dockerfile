FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV OMP_THREAD_LIMIT=1
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng imagemagick && rm -rf /var/lib/apt/lists/*
COPY gateway/package.json gateway/package-lock.json ./gateway/
RUN cd gateway && npm ci --omit=dev --no-audit --no-fund
COPY package.json ./
COPY lib/ ./lib/
COPY gateway/gateway.mjs gateway/core.mjs gateway/orbs-image.mjs gateway/native-ocr.mjs gateway/railway-entry.mjs ./gateway/
WORKDIR /app/gateway
CMD ["node", "railway-entry.mjs"]
