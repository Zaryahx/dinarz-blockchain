FROM node:18-alpine

WORKDIR /app

# Copy shared dependencies
COPY shared/package*.json ./shared/
COPY shared/tsconfig.json ./shared/
COPY shared/src ./shared/src

# Copy POS chain
COPY pos-chain/package*.json ./pos-chain/
COPY pos-chain/tsconfig.json ./pos-chain/
COPY pos-chain/src ./pos-chain/src

# Install and build shared
WORKDIR /app/shared
RUN npm ci && npm run build

# Install and build POS chain
WORKDIR /app/pos-chain
RUN npm ci && npm run build

# Create data directory
RUN mkdir -p /data

# Expose ports
EXPOSE 9333 9334

# Start POS chain
CMD ["node", "dist/index.js"]