#!/bin/bash

# Dinarz Blockchain Production Deployment Script
# This script deploys the Dinarz testnet to a production server

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
DEFAULT_USER="root"
DEFAULT_PORT="22"
DEFAULT_DOMAIN="testnet.dinarz.network"
PROJECT_DIR="/opt/dinarz-testnet"
BACKUP_DIR="/opt/dinarz-backups"

# Functions
log() {
    echo -e "${GREEN}[$(date +'%H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

info() {
    echo -e "${BLUE}[INFO] $1${NC}"
}

# Show usage
show_usage() {
    echo "Dinarz Blockchain Production Deployment"
    echo ""
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  -h, --host HOST        Server IP address or hostname"
    echo "  -u, --user USER        SSH username (default: root)"
    echo "  -p, --port PORT        SSH port (default: 22)"
    echo "  -d, --domain DOMAIN    Domain name (default: testnet.dinarz.network)"
    echo "  -k, --key PATH         SSH private key path"
    echo "  --setup-server         Run initial server setup"
    echo "  --deploy               Deploy the application"
    echo "  --update               Update existing deployment"
    echo "  --backup               Create backup before deployment"
    echo "  --ssl                  Setup SSL certificates"
    echo "  --monitor              Setup monitoring"
    echo "  --help                 Show this help"
    echo ""
    echo "Examples:"
    echo "  $0 --host 192.168.1.100 --setup-server"
    echo "  $0 --host server.com --user root --deploy --ssl"
    echo "  $0 --host 10.0.0.1 --update --backup"
}

# Parse arguments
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
            -d|--domain)
                DOMAIN="$2"
                shift 2
                ;;
            -k|--key)
                SSH_KEY="$2"
                shift 2
                ;;
            --setup-server)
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
            --backup)
                BACKUP=true
                shift
                ;;
            --ssl)
                SSL=true
                shift
                ;;
            --monitor)
                MONITOR=true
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

# Setup SSH command
setup_ssh() {
    SSH_CMD="ssh"
    SCP_CMD="scp"
    RSYNC_CMD="rsync"
    
    if [[ -n "$SSH_KEY" ]]; then
        SSH_CMD="$SSH_CMD -i $SSH_KEY"
        SCP_CMD="$SCP_CMD -i $SSH_KEY"
        RSYNC_CMD="$RSYNC_CMD -e 'ssh -i $SSH_KEY -p $PORT'"
    else
        RSYNC_CMD="$RSYNC_CMD -e 'ssh -p $PORT'"
    fi
    
    SSH_CMD="$SSH_CMD -p $PORT $USER@$HOST"
    SCP_CMD="$SCP_CMD -P $PORT"
}

# Test SSH connection
test_ssh() {
    log "Testing SSH connection to $USER@$HOST:$PORT..."
    
    if ! $SSH_CMD "echo 'SSH connection successful'" >/dev/null 2>&1; then
        error "Cannot connect to server. Check your credentials and network."
    fi
    
    log "SSH connection successful ✅"
}

# Server setup
setup_server() {
    log "Setting up production server..."
    
    # Update system
    log "Updating system packages..."
    $SSH_CMD "apt update && apt upgrade -y"
    
    # Install required packages
    log "Installing required packages..."
    $SSH_CMD "apt install -y docker.io docker-compose nginx certbot python3-certbot-nginx ufw fail2ban htop curl wget git"
    
    # Setup firewall
    log "Configuring firewall..."
    $SSH_CMD "ufw default deny incoming && ufw default allow outgoing"
    $SSH_CMD "ufw allow ssh"
    $SSH_CMD "ufw allow 80/tcp"
    $SSH_CMD "ufw allow 443/tcp"
    $SSH_CMD "ufw allow 3333/tcp"  # Mining pool
    $SSH_CMD "ufw --force enable"
    
    # Create project directories
    log "Creating project directories..."
    $SSH_CMD "mkdir -p $PROJECT_DIR $BACKUP_DIR"
    $SSH_CMD "mkdir -p $PROJECT_DIR/{data,logs,backups}"
    
    # Setup Docker
    log "Configuring Docker..."
    $SSH_CMD "systemctl enable docker && systemctl start docker"
    $SSH_CMD "usermod -aG docker $USER"
    
    # Create dinarz user
    log "Creating dinarz user..."
    $SSH_CMD "useradd -r -s /bin/bash -d $PROJECT_DIR dinarz || true"
    $SSH_CMD "chown -R dinarz:dinarz $PROJECT_DIR"
    
    log "Server setup completed ✅"
}

# Create backup
create_backup() {
    if [[ "$BACKUP" == "true" ]]; then
        log "Creating backup..."
        
        BACKUP_NAME="dinarz-backup-$(date +%Y%m%d-%H%M%S)"
        $SSH_CMD "cd $PROJECT_DIR && tar -czf $BACKUP_DIR/$BACKUP_NAME.tar.gz data/ logs/ .env.production"
        
        log "Backup created: $BACKUP_NAME.tar.gz"
    fi
}

# Deploy application
deploy_application() {
    log "Deploying Dinarz blockchain..."
    
    # Create backup if requested
    create_backup
    
    # Build locally
    log "Building application locally..."
    npm install
    npm run build
    
    # Upload files
    log "Uploading application files..."
    $RSYNC_CMD -avz --progress \
        --exclude 'node_modules' \
        --exclude '.git' \
        --exclude 'data' \
        --exclude 'logs' \
        --exclude '*.log' \
        ./ $USER@$HOST:$PROJECT_DIR/
    
    # Setup environment
    log "Configuring production environment..."
    $SSH_CMD "cd $PROJECT_DIR && cp .env.production .env"
    $SSH_CMD "cd $PROJECT_DIR && sed -i 's/testnet.dinarz.network/$DOMAIN/g' .env"
    
    # Start services
    log "Starting services..."
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml down || true"
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml up -d --build"
    
    # Wait for services to start
    log "Waiting for services to start..."
    sleep 30
    
    # Check service health
    check_services
    
    log "Application deployed successfully ✅"
}

# Setup SSL certificates
setup_ssl() {
    if [[ "$SSL" == "true" ]]; then
        log "Setting up SSL certificates..."
        
        # Stop nginx temporarily
        $SSH_CMD "systemctl stop nginx || true"
        
        # Get certificates
        $SSH_CMD "certbot certonly --standalone -d $DOMAIN -d mine.$DOMAIN -d explorer.$DOMAIN -d faucet.$DOMAIN --non-interactive --agree-tos --email admin@$DOMAIN"
        
        # Start nginx
        $SSH_CMD "systemctl start nginx"
        $SSH_CMD "systemctl enable nginx"
        
        # Setup auto-renewal
        $SSH_CMD "echo '0 12 * * * /usr/bin/certbot renew --quiet' | crontab -"
        
        log "SSL certificates configured ✅"
    fi
}

# Check service health
check_services() {
    log "Checking service health..."
    
    # Wait a bit more for full startup
    sleep 10
    
    services=("pow-chain:8334" "pos-chain:9334" "bridge:8335" "dashboard-backend:8336" "mining-pool:8337")
    
    for service in "${services[@]}"; do
        name="${service%:*}"
        port="${service#*:}"
        
        if $SSH_CMD "docker exec dinarz-$name curl -f http://localhost:$port/health >/dev/null 2>&1" || $SSH_CMD "docker exec dinarz-$name curl -f http://localhost:$port/info >/dev/null 2>&1"; then
            log "$name service: ✅ Healthy"
        else
            warn "$name service: ⚠️  Not responding"
        fi
    done
}

# Setup monitoring
setup_monitoring() {
    if [[ "$MONITOR" == "true" ]]; then
        log "Setting up monitoring..."
        
        # Create monitoring configuration
        $SSH_CMD "mkdir -p $PROJECT_DIR/monitoring"
        
        # Upload monitoring config
        $SCP_CMD monitoring/prometheus.yml $USER@$HOST:$PROJECT_DIR/monitoring/
        
        # Start monitoring services
        $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml up -d prometheus"
        
        log "Monitoring configured ✅"
    fi
}

# Update deployment
update_deployment() {
    log "Updating deployment..."
    
    create_backup
    
    # Build locally
    log "Building updated application..."
    npm install
    npm run build
    
    # Upload updated files
    log "Uploading updated files..."
    $RSYNC_CMD -avz --progress \
        --exclude 'node_modules' \
        --exclude '.git' \
        --exclude 'data' \
        --exclude 'logs' \
        --exclude '.env' \
        ./ $USER@$HOST:$PROJECT_DIR/
    
    # Restart services
    log "Restarting services..."
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml restart"
    
    sleep 20
    check_services
    
    log "Update completed ✅"
}

# Show deployment info
show_deployment_info() {
    echo ""
    echo -e "${GREEN}🎉 Dinarz Testnet Deployment Complete! 🎉${NC}"
    echo ""
    echo -e "${YELLOW}📊 Access URLs:${NC}"
    echo "  🌐 Main Dashboard: https://$DOMAIN"
    echo "  ⛏️  Mining Pool: https://mine.$DOMAIN"
    echo "  🔍 Explorer: https://explorer.$DOMAIN"
    echo "  💰 Faucet: https://faucet.$DOMAIN"
    echo ""
    echo -e "${YELLOW}🔗 Direct API Access:${NC}"
    echo "  POW Chain: https://$DOMAIN/rpc/pow/"
    echo "  POS Chain: https://$DOMAIN/rpc/pos/"
    echo "  Bridge: https://$DOMAIN/rpc/bridge/"
    echo ""
    echo -e "${YELLOW}⛏️  Mining Configuration:${NC}"
    echo "  Stratum URL: stratum+tcp://$HOST:3333"
    echo "  Web Mining: https://mine.$DOMAIN"
    echo ""
    echo -e "${YELLOW}🔧 Management Commands:${NC}"
    echo "  Check status: ssh $USER@$HOST 'cd $PROJECT_DIR && docker-compose ps'"
    echo "  View logs: ssh $USER@$HOST 'cd $PROJECT_DIR && docker-compose logs -f'"
    echo "  Restart: ssh $USER@$HOST 'cd $PROJECT_DIR && docker-compose restart'"
}

# Main function
main() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════╗"
    echo "║       Dinarz Blockchain Production           ║"
    echo "║           Deployment Script                  ║"
    echo "╚══════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    # Set defaults
    USER=${USER:-$DEFAULT_USER}
    PORT=${PORT:-$DEFAULT_PORT}
    DOMAIN=${DOMAIN:-$DEFAULT_DOMAIN}
    ACTION=""
    BACKUP=false
    SSL=false
    MONITOR=false
    
    # Parse arguments
    parse_args "$@"
    
    # Show interactive menu if no arguments
    if [[ -z "$ACTION" && -z "$HOST" ]]; then
        show_usage
        exit 0
    fi
    
    # Validate required parameters
    if [[ -z "$HOST" ]]; then
        error "Host is required. Use --host option."
    fi
    
    if [[ -z "$ACTION" ]]; then
        error "Action is required. Use --setup-server, --deploy, or --update."
    fi
    
    # Setup SSH commands
    setup_ssh
    
    # Test connection
    test_ssh
    
    # Execute action
    case $ACTION in
        setup)
            setup_server
            ;;
        deploy)
            deploy_application
            setup_ssl
            setup_monitoring
            show_deployment_info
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

# Check requirements
check_requirements() {
    command -v npm >/dev/null 2>&1 || error "npm is required but not installed"
    command -v rsync >/dev/null 2>&1 || error "rsync is required but not installed"
    command -v ssh >/dev/null 2>&1 || error "ssh is required but not installed"
}

# Run main function
check_requirements
main "$@"