#!/bin/bash

# Dinarz Blockchain Deployment Helper
# This script helps you deploy to your server

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

log() {
    echo -e "${GREEN}[$(date +'%H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%H:%M:%S')] $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

info() {
    echo -e "${BLUE}[INFO] $1${NC}"
}

# Check if required tools are installed
check_requirements() {
    command -v rsync >/dev/null 2>&1 || error "rsync is required but not installed"
    command -v ssh >/dev/null 2>&1 || error "ssh is required but not installed"
}

# Show usage
show_usage() {
    echo "Dinarz Blockchain Deployment Script"
    echo ""
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  -h, --host HOST        Server IP address or hostname"
    echo "  -u, --user USER        SSH username (default: root)"
    echo "  -p, --port PORT        SSH port (default: 22)"
    echo "  -k, --key PATH         SSH private key path"
    echo "  --setup                Run initial server setup"
    echo "  --deploy               Deploy blockchain code"
    echo "  --update               Update existing deployment"
    echo "  --help                 Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 --host 192.168.1.100 --setup"
    echo "  $0 --host myserver.com --user root --deploy"
    echo "  $0 --host 10.0.0.1 --key ~/.ssh/id_rsa --update"
}

# Parse command line arguments
parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--host)
                HOST="$2"
                shift 2
                ;;
            -u|--user)
                USER="$2"
                shift 2
                ;;
            -p|--port)
                PORT="$2"
                shift 2
                ;;
            -k|--key)
                SSH_KEY="$2"
                shift 2
                ;;
            --setup)
                ACTION="setup"
                shift
                ;;
            --deploy)
                ACTION="deploy"
                shift
                ;;
            --update)
                ACTION="update"
                shift
                ;;
            --help)
                show_usage
                exit 0
                ;;
            *)
                error "Unknown option: $1"
                ;;
        esac
    done
}

# Test SSH connection
test_ssh() {
    local ssh_cmd="ssh"
    
    if [[ -n "$SSH_KEY" ]]; then
        ssh_cmd="$ssh_cmd -i $SSH_KEY"
    fi
    
    ssh_cmd="$ssh_cmd -p $PORT $USER@$HOST"
    
    log "Testing SSH connection to $USER@$HOST:$PORT..."
    
    if ! $ssh_cmd "echo 'SSH connection successful'" >/dev/null 2>&1; then
        error "Cannot connect to server. Please check your credentials and network connectivity."
    fi
    
    log "SSH connection successful ✅"
}

# Run server setup
run_setup() {
    log "Running server setup on $HOST..."
    
    local ssh_cmd="ssh"
    local scp_cmd="scp"
    
    if [[ -n "$SSH_KEY" ]]; then
        ssh_cmd="$ssh_cmd -i $SSH_KEY"
        scp_cmd="$scp_cmd -i $SSH_KEY"
    fi
    
    ssh_cmd="$ssh_cmd -p $PORT $USER@$HOST"
    scp_cmd="$scp_cmd -P $PORT"
    
    # Upload setup script
    log "Uploading setup script..."
    $scp_cmd scripts/server-setup.sh $USER@$HOST:/tmp/
    
    # Run setup script
    log "Executing setup script on server..."
    $ssh_cmd "chmod +x /tmp/server-setup.sh && sudo /tmp/server-setup.sh"
    
    log "Server setup completed ✅"
}

# Deploy blockchain code
deploy_blockchain() {
    log "Deploying blockchain to $HOST..."
    
    local ssh_cmd="ssh"
    local rsync_cmd="rsync"
    
    if [[ -n "$SSH_KEY" ]]; then
        ssh_cmd="$ssh_cmd -i $SSH_KEY"
        rsync_cmd="$rsync_cmd -e 'ssh -i $SSH_KEY -p $PORT'"
    else
        rsync_cmd="$rsync_cmd -e 'ssh -p $PORT'"
    fi
    
    ssh_cmd="$ssh_cmd -p $PORT $USER@$HOST"
    
    # Create project directory if it doesn't exist
    $ssh_cmd "sudo mkdir -p /opt/dinarz-testnet && sudo chown dinarz:dinarz /opt/dinarz-testnet"
    
    # Build project locally first
    log "Building project locally..."
    npm install
    npm run build
    
    # Sync files to server
    log "Uploading blockchain files..."
    $rsync_cmd -avz --progress \
        --exclude 'node_modules' \
        --exclude '.git' \
        --exclude 'pow-chain-data' \
        --exclude 'pos-chain-data' \
        --exclude 'bridge-data' \
        --exclude '*.log' \
        ./ dinarz@$HOST:/opt/dinarz-testnet/
    
    # Run deployment on server
    log "Running deployment on server..."
    $ssh_cmd "sudo su - dinarz -c 'cd /opt/dinarz-testnet && ./deploy-blockchain.sh'"
    
    # Get server status
    $ssh_cmd "sudo su - dinarz -c 'cd /opt/dinarz-testnet && pm2 status'"
    
    log "Deployment completed ✅"
    
    # Show access information
    SERVER_IP=$($ssh_cmd "curl -s ifconfig.me")
    echo ""
    echo -e "${GREEN}=== Deployment Successful! ===${NC}"
    echo -e "${YELLOW}Access your testnet:${NC}"
    echo "  🌐 Dashboard: http://$SERVER_IP"
    echo "  💰 Faucet: http://$SERVER_IP/faucet"
    echo "  ⛏️  POW RPC: http://$SERVER_IP:8334"
    echo "  🏦 POS RPC: http://$SERVER_IP:9334"
    echo "  🌉 Bridge: http://$SERVER_IP:8335"
    echo ""
    echo -e "${YELLOW}Monitor services:${NC}"
    echo "  ssh $USER@$HOST 'sudo su - dinarz -c \"pm2 status\"'"
    echo "  ssh $USER@$HOST 'sudo su - dinarz -c \"pm2 logs\"'"
}

# Update existing deployment
update_deployment() {
    log "Updating deployment on $HOST..."
    
    local ssh_cmd="ssh"
    local rsync_cmd="rsync"
    
    if [[ -n "$SSH_KEY" ]]; then
        ssh_cmd="$ssh_cmd -i $SSH_KEY"
        rsync_cmd="$rsync_cmd -e 'ssh -i $SSH_KEY -p $PORT'"
    else
        rsync_cmd="$rsync_cmd -e 'ssh -p $PORT'"
    fi
    
    ssh_cmd="$ssh_cmd -p $PORT $USER@$HOST"
    
    # Build locally
    log "Building updated code..."
    npm install
    npm run build
    
    # Stop services
    log "Stopping services..."
    $ssh_cmd "sudo su - dinarz -c 'cd /opt/dinarz-testnet && pm2 stop all'"
    
    # Sync updated files
    log "Uploading updated files..."
    $rsync_cmd -avz --progress \
        --exclude 'node_modules' \
        --exclude '.git' \
        --exclude 'data' \
        --exclude 'logs' \
        --exclude '*.log' \
        ./ dinarz@$HOST:/opt/dinarz-testnet/
    
    # Restart services
    log "Restarting services..."
    $ssh_cmd "sudo su - dinarz -c 'cd /opt/dinarz-testnet && npm install && pm2 restart all'"
    
    log "Update completed ✅"
}

# Create quick deployment config
create_config() {
    if [[ ! -f ".deploy-config" ]]; then
        log "Creating deployment configuration..."
        
        echo "# Dinarz Blockchain Deployment Configuration" > .deploy-config
        echo "# Edit this file with your server details" >> .deploy-config
        echo "" >> .deploy-config
        echo "HOST=" >> .deploy-config
        echo "USER=root" >> .deploy-config
        echo "PORT=22" >> .deploy-config
        echo "SSH_KEY=" >> .deploy-config
        
        warn "Created .deploy-config file. Please edit it with your server details."
        info "Then run: $0 --deploy"
        exit 0
    fi
}

# Load config if exists
load_config() {
    if [[ -f ".deploy-config" ]]; then
        source .deploy-config
    fi
}

# Main function
main() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════╗"
    echo "║     Dinarz Blockchain Deployment    ║"
    echo "║            Helper Script             ║"
    echo "╚══════════════════════════════════════╝"
    echo -e "${NC}"
    
    # Set defaults
    USER=${USER:-root}
    PORT=${PORT:-22}
    ACTION=""
    
    check_requirements
    load_config
    parse_args "$@"
    
    # If no arguments, show interactive menu
    if [[ -z "$ACTION" && -z "$HOST" ]]; then
        create_config
        exit 0
    fi
    
    # Validate required parameters
    if [[ -z "$HOST" ]]; then
        error "Host is required. Use --host option or edit .deploy-config file."
    fi
    
    if [[ -z "$ACTION" ]]; then
        error "Action is required. Use --setup, --deploy, or --update."
    fi
    
    # Test SSH connection
    test_ssh
    
    # Execute action
    case $ACTION in
        setup)
            run_setup
            ;;
        deploy)
            deploy_blockchain
            ;;
        update)
            update_deployment
            ;;
        *)
            error "Unknown action: $ACTION"
            ;;
    esac
    
    log "All operations completed successfully! 🎉"
}

# Run main function
main "$@"