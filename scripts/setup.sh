#!/bin/bash

echo "🚀 Setting up Dinarz Blockchain..."

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18 or higher is required"
    exit 1
fi

echo "✅ Node.js version check passed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Build shared components first
echo "🔨 Building shared components..."
cd shared && npm run build && cd ..

# Build all packages
echo "🔨 Building all packages..."
npm run build

# Create necessary directories
echo "📁 Creating data directories..."
mkdir -p pow-chain-data pos-chain-data bridge-data

# Copy environment example
echo "📄 Setting up environment..."
cp .env.example .env

echo "✅ Setup complete!"
echo ""
echo "To start the blockchain:"
echo "  1. Edit .env file with your configuration"
echo "  2. Run: npm run dev"
echo ""
echo "Or use Docker:"
echo "  docker-compose up -d"