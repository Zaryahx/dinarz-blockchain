#!/bin/bash

# Quick start script for Dinarz mining
# This script starts everything needed for mining in one command

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${YELLOW}"
echo "╔══════════════════════════════════════════════╗"
echo "║          DINARZ QUICK MINING START           ║"
echo "╚══════════════════════════════════════════════╝"
echo -e "${NC}"

# Get IP address
IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)

echo -e "${BLUE}Starting Dinarz mining services...${NC}\n"

# Check if services are already running
if lsof -i:8334 >/dev/null 2>&1; then
    echo -e "${GREEN}✓ Blockchain already running${NC}"
else
    echo "Starting blockchain..."
    npm run pow-chain > pow-chain.log 2>&1 &
    sleep 3
fi

# Start mining pool
echo "Starting mining pool..."
cd mining
npm run pool-server > pool-server.log 2>&1 &
POOL_PID=$!

echo -e "\n${GREEN}Waiting for services to start...${NC}"
sleep 5

# Clear screen and show connection info
clear

echo -e "${GREEN}"
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                  MINING POOL IS READY! 🚀                      ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo -e "${NC}\n"

echo -e "${YELLOW}📱 CONNECT ANY DEVICE TO START MINING:${NC}\n"

echo -e "${BLUE}Option 1 - Web Browser (Easiest!)${NC}"
echo -e "On any device, open your browser and go to:"
echo -e "${GREEN}http://${IP}:8337/miner${NC}\n"

echo -e "${BLUE}Option 2 - Mobile Quick Mine${NC}"
echo -e "On your phone, visit:"
echo -e "${GREEN}http://${IP}:8337/miner/mobile.html${NC}\n"

echo -e "${BLUE}Option 3 - Mining Software${NC}"
echo -e "Configure your miner with:"
echo -e "URL: ${GREEN}stratum+tcp://${IP}:3333${NC}"
echo -e "User: ${GREEN}YOUR_WALLET.WORKER_NAME${NC}"
echo -e "Pass: ${GREEN}x${NC}\n"

# Generate QR code if available
if command -v qrencode >/dev/null 2>&1; then
    echo -e "${YELLOW}📱 SCAN WITH YOUR PHONE:${NC}"
    qrencode -t UTF8 "http://${IP}:8337/miner/mobile.html"
fi

echo -e "\n${YELLOW}Press Ctrl+C to stop mining${NC}\n"

# Keep script running
trap "echo -e '\n${YELLOW}Stopping mining services...${NC}'; pkill -f pool-server; pkill -f pow-chain; exit" INT
tail -f /dev/null