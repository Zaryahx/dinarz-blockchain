# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy dashboard frontend
COPY dashboard/frontend/package*.json ./
COPY dashboard/frontend/tsconfig*.json ./
COPY dashboard/frontend/vite.config.ts ./
COPY dashboard/frontend/index.html ./
COPY dashboard/frontend/postcss.config.js ./
COPY dashboard/frontend/tailwind.config.js ./
COPY dashboard/frontend/src ./src
COPY dashboard/frontend/public ./public

# Install and build
RUN npm ci && npm run build

# Production stage
FROM nginx:alpine

# Copy built files
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx config
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Expose port
EXPOSE 3000

# Start nginx
CMD ["nginx", "-g", "daemon off;"]