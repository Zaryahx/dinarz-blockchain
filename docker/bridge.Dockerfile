FROM node:18-alpine

WORKDIR /app

# Copy shared dependencies
COPY shared/package*.json ./shared/
COPY shared/tsconfig.json ./shared/
COPY shared/src ./shared/src

# Copy bridge
COPY bridge/package*.json ./bridge/
COPY bridge/tsconfig.json ./bridge/
COPY bridge/src ./bridge/src

# Install and build shared
WORKDIR /app/shared
RUN npm ci && npm run build

# Install and build bridge
WORKDIR /app/bridge
RUN npm ci && npm run build

# Create data directory
RUN mkdir -p /data

# Expose port
EXPOSE 8335

# Start bridge
CMD ["node", "dist/index.js"]