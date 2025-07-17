FROM node:18-alpine

WORKDIR /app

# Copy dashboard backend
COPY dashboard/backend/package*.json ./dashboard/backend/
COPY dashboard/backend/tsconfig.json ./dashboard/backend/
COPY dashboard/backend/src ./dashboard/backend/src

# Install and build
WORKDIR /app/dashboard/backend
RUN npm ci && npm run build

# Expose port
EXPOSE 8336

# Start backend
CMD ["node", "dist/index.js"]