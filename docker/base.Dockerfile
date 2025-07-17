# Base image for all Node.js services
FROM node:18-alpine AS base

# Install build dependencies
RUN apk add --no-cache python3 make g++ git

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY lerna.json ./

# Copy all workspace package.json files
COPY shared/package*.json ./shared/
COPY pow-chain/package*.json ./pow-chain/
COPY pos-chain/package*.json ./pos-chain/
COPY bridge/package*.json ./bridge/
COPY wallet/package*.json ./wallet/
COPY mining/package*.json ./mining/
COPY dashboard/frontend/package*.json ./dashboard/frontend/
COPY dashboard/backend/package*.json ./dashboard/backend/
COPY explorer/package*.json ./explorer/
COPY cli/package*.json ./cli/

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build all packages
RUN npm run build