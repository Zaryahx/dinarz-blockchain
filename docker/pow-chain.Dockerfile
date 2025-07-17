FROM node:18-alpine

WORKDIR /app

# Copy shared dependencies
COPY shared/package*.json ./shared/
COPY shared/tsconfig.json ./shared/
COPY shared/src ./shared/src

# Copy POW chain
COPY pow-chain/package*.json ./pow-chain/
COPY pow-chain/tsconfig.json ./pow-chain/
COPY pow-chain/src ./pow-chain/src

# Install and build shared
WORKDIR /app/shared
RUN npm ci && npm run build

# Install and build POW chain
WORKDIR /app/pow-chain
RUN npm ci && npm run build

# Create data directory
RUN mkdir -p /data

# Expose ports
EXPOSE 8333 8334

# Start POW chain
CMD ["node", "dist/index.js"]