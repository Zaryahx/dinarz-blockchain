#!/bin/bash

# Dinarz Easy Mining Setup Script
# This script makes it easy to start mining and connect devices

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Get the machine's IP addresses
LOCAL_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
PUBLIC_IP=$(curl -s https://api.ipify.org 2>/dev/null || echo "Unable to detect")

# Function to display banner
show_banner() {
    clear
    echo -e "${YELLOW}"
    echo "╔══════════════════════════════════════════════╗"
    echo "║        DINARZ EASY MINING SETUP              ║"
    echo "║      Connect Any Device in Seconds!          ║"
    echo "╚══════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Function to check if pool server is running
check_pool_status() {
    if lsof -i:3333 >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Function to start pool server
start_pool_server() {
    echo -e "${BLUE}Starting mining pool server...${NC}"
    
    # Set environment variables
    export STRATUM_PORT=3333
    export API_PORT=8337
    export MINER_FEE=1.0
    export POW_RPC_ENDPOINT=http://localhost:8334
    
    # Start the pool server in background
    cd "$(dirname "$0")"
    npm run pool-server > pool-server.log 2>&1 &
    POOL_PID=$!
    
    # Wait for server to start
    echo -n "Waiting for pool server to start"
    for i in {1..10}; do
        if check_pool_status; then
            echo -e "\n${GREEN}✓ Pool server started successfully!${NC}"
            return 0
        fi
        echo -n "."
        sleep 1
    done
    
    echo -e "\n${RED}✗ Failed to start pool server${NC}"
    return 1
}

# Function to display connection info
show_connection_info() {
    echo -e "\n${GREEN}════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}       MINING POOL IS READY TO ACCEPT MINERS!${NC}"
    echo -e "${GREEN}════════════════════════════════════════════════${NC}\n"
    
    echo -e "${YELLOW}📱 CONNECT FROM ANY DEVICE:${NC}\n"
    
    echo -e "${BLUE}1. WEB BROWSER MINING (Easiest - Works on Any Device):${NC}"
    echo -e "   Open your browser and go to:"
    echo -e "   ${GREEN}http://${LOCAL_IP}:8337/miner${NC}"
    echo -e "   - Works on phones, tablets, laptops"
    echo -e "   - No installation required!\n"
    
    echo -e "${BLUE}2. MINING SOFTWARE (For Advanced Users):${NC}"
    echo -e "   Stratum URL: ${GREEN}stratum+tcp://${LOCAL_IP}:3333${NC}"
    echo -e "   Username: ${GREEN}YOUR_WALLET_ADDRESS.WORKER_NAME${NC}"
    echo -e "   Password: ${GREEN}x${NC}\n"
    
    if [ "$PUBLIC_IP" != "Unable to detect" ]; then
        echo -e "${BLUE}3. INTERNET ACCESS (External Devices):${NC}"
        echo -e "   Web Miner: ${GREEN}http://${PUBLIC_IP}:8337/miner${NC}"
        echo -e "   Stratum: ${GREEN}stratum+tcp://${PUBLIC_IP}:3333${NC}"
        echo -e "   ${YELLOW}⚠️  Requires port forwarding: 3333 & 8337${NC}\n"
    fi
    
    echo -e "${YELLOW}📊 MONITOR YOUR MINERS:${NC}"
    echo -e "   Dashboard: ${GREEN}http://${LOCAL_IP}:8337/api/mining/stats${NC}\n"
    
    # Generate QR code for easy mobile access
    if command -v qrencode >/dev/null 2>&1; then
        echo -e "${YELLOW}📱 SCAN QR CODE WITH YOUR PHONE:${NC}"
        qrencode -t UTF8 "http://${LOCAL_IP}:8337/miner"
    fi
}

# Function to create simple wallet
create_wallet() {
    echo -e "${BLUE}Creating a mining wallet...${NC}"
    WALLET_ADDRESS="DZ$(openssl rand -hex 20)"
    echo -e "${GREEN}✓ Wallet created: ${WALLET_ADDRESS}${NC}"
    echo -e "${YELLOW}⚠️  Save this address to receive mining rewards!${NC}\n"
    echo "$WALLET_ADDRESS" > mining-wallet.txt
}

# Main menu
main_menu() {
    while true; do
        show_banner
        
        if check_pool_status; then
            echo -e "${GREEN}✓ Mining pool is running${NC}\n"
            echo "1) Show connection information"
            echo "2) Stop mining pool"
            echo "3) View mining stats"
            echo "4) Create new wallet"
            echo "5) Exit"
        else
            echo -e "${RED}✗ Mining pool is not running${NC}\n"
            echo "1) Start mining pool"
            echo "2) Create new wallet"
            echo "3) Exit"
        fi
        
        echo -n -e "\n${YELLOW}Choose an option: ${NC}"
        read choice
        
        case $choice in
            1)
                if check_pool_status; then
                    show_connection_info
                else
                    start_pool_server && show_connection_info
                fi
                ;;
            2)
                if check_pool_status; then
                    echo -e "${YELLOW}Stopping mining pool...${NC}"
                    pkill -f "pool-server" || true
                    echo -e "${GREEN}✓ Mining pool stopped${NC}"
                else
                    create_wallet
                fi
                ;;
            3)
                if check_pool_status; then
                    echo -e "${BLUE}Fetching mining stats...${NC}"
                    curl -s "http://localhost:8337/api/mining/stats" | jq . || echo "Unable to fetch stats"
                else
                    echo -e "${YELLOW}Exiting...${NC}"
                    exit 0
                fi
                ;;
            4)
                if check_pool_status; then
                    create_wallet
                fi
                ;;
            5)
                if check_pool_status; then
                    echo -e "${YELLOW}Exiting...${NC}"
                    exit 0
                fi
                ;;
            *)
                echo -e "${RED}Invalid option${NC}"
                ;;
        esac
        
        echo -e "\n${YELLOW}Press Enter to continue...${NC}"
        read
    done
}

# Install dependencies if needed
install_dependencies() {
    if ! command -v qrencode >/dev/null 2>&1; then
        echo -e "${YELLOW}Installing QR code generator...${NC}"
        if [[ "$OSTYPE" == "darwin"* ]]; then
            brew install qrencode 2>/dev/null || true
        elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
            sudo apt-get install -y qrencode 2>/dev/null || true
        fi
    fi
}

# Main execution
show_banner
install_dependencies
main_menu