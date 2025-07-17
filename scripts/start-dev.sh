#!/bin/bash

echo "🚀 Starting Dinarz Blockchain Development Environment..."

# Function to cleanup on exit
cleanup() {
    echo "🛑 Stopping all services..."
    kill $(jobs -p) 2>/dev/null
    exit
}

trap cleanup EXIT

# Start POW Chain
echo "⛏️  Starting POW Chain..."
cd pow-chain && npm start &
POW_PID=$!

sleep 5

# Start POS Chain
echo "🏦 Starting POS Chain..."
cd ../pos-chain && npm start &
POS_PID=$!

sleep 5

# Start Bridge
echo "🌉 Starting Bridge..."
cd ../bridge && npm start &
BRIDGE_PID=$!

sleep 5

# Start Dashboard Backend
echo "🖥️  Starting Dashboard Backend..."
cd ../dashboard/backend && npm run dev &
BACKEND_PID=$!

sleep 5

# Start Dashboard Frontend
echo "🎨 Starting Dashboard Frontend..."
cd ../frontend && npm run dev &
FRONTEND_PID=$!

sleep 5

# Start Explorer
echo "🔍 Starting Explorer..."
cd ../../explorer && npm start &
EXPLORER_PID=$!

echo "✅ All services started!"
echo ""
echo "📍 Service URLs:"
echo "  Dashboard: http://localhost:3000"
echo "  Explorer: http://localhost:8337"
echo "  POW RPC: http://localhost:8334"
echo "  POS RPC: http://localhost:9334"
echo "  Bridge: http://localhost:8335"
echo ""
echo "Press Ctrl+C to stop all services"

# Wait for all background processes
wait