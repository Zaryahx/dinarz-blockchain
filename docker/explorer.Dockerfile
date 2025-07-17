FROM node:18-alpine

WORKDIR /app

# Copy explorer
COPY explorer/package*.json ./explorer/
COPY explorer/tsconfig.json ./explorer/
COPY explorer/src ./explorer/src
COPY explorer/views ./explorer/views
COPY explorer/public ./explorer/public

# Install and build
WORKDIR /app/explorer
RUN npm ci && npm run build

# Expose port
EXPOSE 8337

# Start explorer
CMD ["node", "dist/index.js"]