#!/bin/bash

# Dinarz Blockchain DigitalOcean Deployment Script
# Optimized for DigitalOcean droplets with Ubuntu 22.04 LTS

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m'

# Configuration
DROPLET_SIZE="s-4vcpu-8gb"  # DigitalOcean optimized size
PROJECT_DIR="/opt/dinarz-testnet"
BACKUP_DIR="/opt/dinarz-backups"
SWAP_SIZE="4G"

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

success() {
    echo -e "${PURPLE}[SUCCESS] $1${NC}"
}

# Show usage
show_usage() {
    echo "Dinarz Blockchain DigitalOcean Deployment"
    echo ""
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  -h, --host HOST        Droplet IP address"
    echo "  -u, --user USER        SSH username (default: root)"
    echo "  -k, --key PATH         SSH private key path"
    echo "  -d, --domain DOMAIN    Domain name (optional)"
    echo "  --setup-droplet        Initial droplet setup and optimization"
    echo "  --deploy               Deploy blockchain application"
    echo "  --update               Update existing deployment"
    echo "  --ssl                  Setup SSL with Let's Encrypt"
    echo "  --monitor              Setup monitoring stack"
    echo "  --backup               Create backup before operations"
    echo "  --optimize             Optimize for DigitalOcean performance"
    echo "  --help                 Show this help"
    echo ""
    echo "Quick Start:"
    echo "  $0 --host YOUR_DROPLET_IP --setup-droplet"
    echo "  $0 --host YOUR_DROPLET_IP --deploy --ssl"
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
            -k|--key)
                SSH_KEY="$2"
                shift 2
                ;;
            -d|--domain)
                DOMAIN="$2"
                shift 2
                ;;
            --setup-droplet)
                SETUP_DROPLET=true
                shift
                ;;
            --deploy)
                DEPLOY=true
                shift
                ;;
            --update)
                UPDATE=true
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
            --backup)
                BACKUP=true
                shift
                ;;
            --optimize)
                OPTIMIZE=true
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
        RSYNC_CMD="$RSYNC_CMD -e 'ssh -i $SSH_KEY'"
    fi
    
    SSH_CMD="$SSH_CMD -o StrictHostKeyChecking=no $USER@$HOST"
    SCP_CMD="$SCP_CMD -o StrictHostKeyChecking=no"
}

# Test SSH connection
test_ssh() {
    log "Testing SSH connection to $USER@$HOST..."
    
    if ! $SSH_CMD "echo 'SSH connection successful'" >/dev/null 2>&1; then
        error "Cannot connect to droplet. Check your credentials and network."
    fi
    
    success "SSH connection established ✅"
}

# Setup DigitalOcean droplet
setup_droplet() {
    log "Setting up DigitalOcean droplet for Dinarz blockchain..."
    
    # Update system packages
    log "Updating system packages..."
    $SSH_CMD "apt update && DEBIAN_FRONTEND=noninteractive apt upgrade -y"
    
    # Install essential packages
    log "Installing essential packages..."
    $SSH_CMD "DEBIAN_FRONTEND=noninteractive apt install -y \
        curl \
        wget \
        git \
        htop \
        iotop \
        iftop \
        ncdu \
        tree \
        unzip \
        software-properties-common \
        apt-transport-https \
        ca-certificates \
        gnupg \
        lsb-release \
        ufw \
        fail2ban \
        nginx \
        certbot \
        python3-certbot-nginx \
        build-essential"
    
    # Install Docker (official method)
    log "Installing Docker..."
    $SSH_CMD "curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg"
    $SSH_CMD "echo \"deb [arch=\$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu \$(lsb_release -cs) stable\" | tee /etc/apt/sources.list.d/docker.list > /dev/null"
    $SSH_CMD "apt update && apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin"
    
    # Install Node.js (latest LTS)
    log "Installing Node.js..."
    $SSH_CMD "curl -fsSL https://deb.nodesource.com/setup_lts.x | bash -"
    $SSH_CMD "apt install -y nodejs"
    
    # Install PM2 globally
    log "Installing PM2..."
    $SSH_CMD "npm install -g pm2"
    
    # Configure swap (important for 8GB droplets)
    log "Configuring swap file..."
    $SSH_CMD "if [ ! -f /swapfile ]; then
        fallocate -l $SWAP_SIZE /swapfile
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile
        echo '/swapfile none swap sw 0 0' | tee -a /etc/fstab
    fi"
    
    # Optimize DigitalOcean droplet
    if [[ "$OPTIMIZE" == "true" ]]; then
        optimize_droplet
    fi
    
    # Configure firewall
    log "Configuring UFW firewall..."
    $SSH_CMD "ufw default deny incoming"
    $SSH_CMD "ufw default allow outgoing"
    $SSH_CMD "ufw allow ssh"
    $SSH_CMD "ufw allow 80/tcp"
    $SSH_CMD "ufw allow 443/tcp"
    $SSH_CMD "ufw allow 3333/tcp"    # Mining pool
    $SSH_CMD "ufw allow 8333/tcp"    # POW P2P
    $SSH_CMD "ufw allow 9333/tcp"    # POS P2P
    $SSH_CMD "ufw --force enable"
    
    # Configure fail2ban
    log "Configuring fail2ban..."
    $SSH_CMD "systemctl enable fail2ban && systemctl start fail2ban"
    
    # Create project directories
    log "Creating project directories..."
    $SSH_CMD "mkdir -p $PROJECT_DIR $BACKUP_DIR"
    $SSH_CMD "mkdir -p $PROJECT_DIR/{data,logs,backups,ssl}"
    $SSH_CMD "mkdir -p $PROJECT_DIR/data/{pow-chain,pos-chain,bridge,explorer}"
    
    # Create dinarz user
    log "Creating dinarz user..."
    $SSH_CMD "useradd -r -s /bin/bash -d $PROJECT_DIR -G docker dinarz 2>/dev/null || usermod -aG docker dinarz"
    $SSH_CMD "chown -R dinarz:dinarz $PROJECT_DIR"
    
    # Configure Docker
    log "Configuring Docker..."
    $SSH_CMD "systemctl enable docker && systemctl start docker"
    $SSH_CMD "usermod -aG docker $USER"
    
    # Set kernel parameters for blockchain performance
    log "Optimizing kernel parameters..."
    $SSH_CMD "cat >> /etc/sysctl.conf << 'EOF'
# Dinarz Blockchain Optimizations
net.core.rmem_max = 268435456
net.core.wmem_max = 268435456
net.ipv4.tcp_rmem = 4096 87380 268435456
net.ipv4.tcp_wmem = 4096 65536 268435456
net.core.netdev_max_backlog = 5000
vm.swappiness = 10
vm.dirty_ratio = 15
vm.dirty_background_ratio = 5
fs.file-max = 2097152
EOF"
    $SSH_CMD "sysctl -p"
    
    success "DigitalOcean droplet setup completed ✅"
}

# Optimize droplet for blockchain performance
optimize_droplet() {
    log "Applying DigitalOcean specific optimizations..."
    
    # Configure automatic security updates
    $SSH_CMD "DEBIAN_FRONTEND=noninteractive apt install -y unattended-upgrades"
    $SSH_CMD "echo 'Unattended-Upgrade::Automatic-Reboot \"false\";' >> /etc/apt/apt.conf.d/50unattended-upgrades"
    
    # Install and configure log rotation
    $SSH_CMD "apt install -y logrotate"
    $SSH_CMD "cat > /etc/logrotate.d/dinarz << 'EOF'
$PROJECT_DIR/logs/*.log {
    daily
    missingok
    rotate 7
    compress
    delaycompress
    notifempty
    create 644 dinarz dinarz
    postrotate
        systemctl reload rsyslog > /dev/null 2>&1 || true
    endscript
}
EOF"
    
    # Configure limits for dinarz user
    $SSH_CMD "cat >> /etc/security/limits.conf << 'EOF'
dinarz soft nofile 65536
dinarz hard nofile 65536
dinarz soft nproc 32768
dinarz hard nproc 32768
EOF"
    
    # Install monitoring tools
    $SSH_CMD "apt install -y htop iotop iftop nethogs"
    
    # Configure automatic cleanup
    $SSH_CMD "cat > /etc/cron.daily/dinarz-cleanup << 'EOF'
#!/bin/bash
# Clean Docker system
docker system prune -f --volumes
# Clean old logs
find $PROJECT_DIR/logs -name \"*.log.*.gz\" -mtime +30 -delete
# Clean package cache
apt autoremove -y && apt autoclean
EOF"
    $SSH_CMD "chmod +x /etc/cron.daily/dinarz-cleanup"
    
    success "DigitalOcean optimizations applied ✅"
}

# Deploy blockchain application
deploy_blockchain() {
    log "Deploying Dinarz blockchain to DigitalOcean..."
    
    # Generate production keys locally
    log "Generating production keys..."
    node scripts/generate-production-keys.js
    
    # Build application locally
    log "Building application locally..."
    npm install
    npm run build
    
    # Create backup if requested
    if [[ "$BACKUP" == "true" ]]; then
        create_backup
    fi
    
    # Upload application files
    log "Uploading application files to droplet..."
    $RSYNC_CMD -avz --progress \
        --exclude 'node_modules' \
        --exclude '.git' \
        --exclude 'data' \
        --exclude 'logs' \
        --exclude '*.log' \
        --exclude 'production-wallets' \
        ./ $USER@$HOST:$PROJECT_DIR/
    
    # Upload generated environment file
    log "Uploading production environment..."
    $SCP_CMD .env.production.generated $USER@$HOST:$PROJECT_DIR/.env
    
    # Upload production wallets securely
    log "Uploading wallet files securely..."
    $SSH_CMD "mkdir -p $PROJECT_DIR/wallets && chmod 700 $PROJECT_DIR/wallets"
    $SCP_CMD -r production-wallets/* $USER@$HOST:$PROJECT_DIR/wallets/
    $SSH_CMD "chown -R dinarz:dinarz $PROJECT_DIR/wallets && chmod 600 $PROJECT_DIR/wallets/*.json"
    
    # Set proper permissions
    log "Setting file permissions..."
    $SSH_CMD "chown -R dinarz:dinarz $PROJECT_DIR"
    $SSH_CMD "chmod 600 $PROJECT_DIR/.env"
    $SSH_CMD "chmod +x $PROJECT_DIR/scripts/*.sh"
    
    # Install dependencies on server
    log "Installing dependencies on server..."
    $SSH_CMD "cd $PROJECT_DIR && npm install --production"
    
    # Start services with Docker Compose
    log "Starting blockchain services..."
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml down || true"
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml pull"
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml up -d --build"
    
    # Wait for services to start
    log "Waiting for services to initialize..."
    sleep 60
    
    # Verify deployment
    verify_deployment
    
    success "Blockchain deployment completed ✅"
}

# Setup SSL certificates
setup_ssl() {
    if [[ "$SSL" == "true" && -n "$DOMAIN" ]]; then
        log "Setting up SSL certificates for $DOMAIN..."
        
        # Stop nginx temporarily
        $SSH_CMD "systemctl stop nginx || true"
        
        # Get certificates for main domain and subdomains
        log "Obtaining SSL certificates..."
        $SSH_CMD "certbot certonly --standalone \
            -d $DOMAIN \
            -d mine.$DOMAIN \
            -d explorer.$DOMAIN \
            -d faucet.$DOMAIN \
            --non-interactive \
            --agree-tos \
            --email admin@$DOMAIN \
            --rsa-key-size 4096"
        
        # Update nginx configuration
        log "Updating nginx configuration..."
        $SSH_CMD "sed -i 's/testnet.dinarz.network/$DOMAIN/g' $PROJECT_DIR/nginx/sites-enabled/dinarz-testnet.conf"
        
        # Start nginx
        $SSH_CMD "systemctl start nginx && systemctl enable nginx"
        
        # Setup auto-renewal
        $SSH_CMD "echo '0 12 * * * /usr/bin/certbot renew --quiet --deploy-hook \"systemctl reload nginx\"' | crontab -"
        
        success "SSL certificates configured ✅"
    else
        warn "SSL setup skipped (no domain specified or SSL not requested)"
    fi
}

# Verify deployment
verify_deployment() {
    log "Verifying deployment..."
    
    # Check Docker containers
    log "Checking Docker containers..."
    $SSH_CMD "docker-compose -f $PROJECT_DIR/docker-compose.production.yml ps"
    
    # Wait for services to be fully ready
    sleep 30
    
    # Test endpoints
    services=("pow-chain:8334" "pos-chain:9334" "bridge:8335" "dashboard-backend:8336")
    
    for service in "${services[@]}"; do
        name="${service%:*}"
        port="${service#*:}"
        
        log "Testing $name service..."
        if $SSH_CMD "curl -f http://localhost:$port/health >/dev/null 2>&1" || \
           $SSH_CMD "curl -f http://localhost:$port/info >/dev/null 2>&1"; then
            success "$name service: ✅ Healthy"
        else
            warn "$name service: ⚠️  Not responding (may still be starting)"
        fi
    done
    
    # Check disk space
    log "Checking disk space..."
    $SSH_CMD "df -h | grep -E '^/dev/'"
    
    # Check memory usage
    log "Checking memory usage..."
    $SSH_CMD "free -h"
    
    success "Deployment verification completed ✅"
}

# Setup monitoring
setup_monitoring() {
    if [[ "$MONITOR" == "true" ]]; then
        log "Setting up monitoring stack..."
        
        # Start Prometheus
        $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml up -d prometheus"
        
        # Create monitoring dashboard
        log "Setting up monitoring dashboard..."
        $SSH_CMD "mkdir -p $PROJECT_DIR/monitoring/dashboards"
        
        # Configure alerts
        $SSH_CMD "cat > $PROJECT_DIR/monitoring/alerts.yml << 'EOF'
groups:
  - name: dinarz_alerts
    rules:
      - alert: ServiceDown
        expr: up == 0
        for: 5m
        annotations:
          summary: \"Service {{ \$labels.instance }} is down\"
      - alert: HighMemoryUsage
        expr: (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes > 0.9
        for: 5m
        annotations:
          summary: \"High memory usage on {{ \$labels.instance }}\"
      - alert: HighDiskUsage
        expr: (node_filesystem_size_bytes - node_filesystem_free_bytes) / node_filesystem_size_bytes > 0.9
        for: 5m
        annotations:
          summary: \"High disk usage on {{ \$labels.instance }}\"
EOF"
        
        success "Monitoring configured ✅"
    fi
}

# Create backup
create_backup() {
    log "Creating backup..."
    
    BACKUP_NAME="dinarz-backup-$(date +%Y%m%d-%H%M%S)"
    $SSH_CMD "cd $PROJECT_DIR && tar -czf $BACKUP_DIR/$BACKUP_NAME.tar.gz data/ logs/ .env wallets/ 2>/dev/null || echo 'Backup created with some warnings'"
    
    success "Backup created: $BACKUP_NAME.tar.gz"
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
        --exclude 'wallets' \
        ./ $USER@$HOST:$PROJECT_DIR/
    
    # Update Docker images and restart
    log "Updating and restarting services..."
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml pull"
    $SSH_CMD "cd $PROJECT_DIR && docker-compose -f docker-compose.production.yml up -d --build"
    
    sleep 30
    verify_deployment
    
    success "Update completed ✅"
}

# Show deployment info
show_deployment_info() {
    local domain=${DOMAIN:-$HOST}
    
    echo ""
    echo -e "${GREEN}🎉 Dinarz Blockchain Successfully Deployed to DigitalOcean! 🎉${NC}"
    echo ""
    echo -e "${YELLOW}📊 Access URLs:${NC}"
    echo "  🌐 Main Dashboard: https://$domain"
    echo "  ⛏️  Mining Pool: https://mine.$domain"
    echo "  🔍 Explorer: https://explorer.$domain"
    echo "  💰 Faucet: https://faucet.$domain"
    echo ""
    echo -e "${YELLOW}🔗 Direct API Access:${NC}"
    echo "  POW Chain: https://$domain/rpc/pow/"
    echo "  POS Chain: https://$domain/rpc/pos/"
    echo "  Bridge: https://$domain/rpc/bridge/"
    echo ""
    echo -e "${YELLOW}⛏️  Mining Configuration:${NC}"
    echo "  Stratum URL: stratum+tcp://$HOST:3333"
    echo "  Web Mining: https://mine.$domain"
    echo ""
    echo -e "${YELLOW}🔧 Management Commands:${NC}"
    echo "  Check status: ssh $USER@$HOST 'cd $PROJECT_DIR && docker-compose ps'"
    echo "  View logs: ssh $USER@$HOST 'cd $PROJECT_DIR && docker-compose logs -f'"
    echo "  Restart: ssh $USER@$HOST 'cd $PROJECT_DIR && docker-compose restart'"
    echo "  Monitor: ssh $USER@$HOST 'htop'"
    echo ""
    echo -e "${YELLOW}📱 Monitoring:${NC}"
    echo "  Prometheus: http://$HOST:9090"
    echo "  System stats: ssh $USER@$HOST 'htop'"
    echo ""
    echo -e "${PURPLE}🔐 Important: Keep your wallet files secure!${NC}"
    echo "  Location: $PROJECT_DIR/wallets/"
}

# Main function
main() {
    echo -e "${BLUE}"
    echo "╔════════════════════════════════════════════════════════╗"
    echo "║           Dinarz Blockchain - DigitalOcean            ║"
    echo "║              Production Deployment                    ║"
    echo "╚════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    # Set defaults
    USER=${USER:-root}
    SETUP_DROPLET=false
    DEPLOY=false
    UPDATE=false
    SSL=false
    MONITOR=false
    BACKUP=false
    OPTIMIZE=false
    
    # Parse arguments
    parse_args "$@"
    
    # Show help if no arguments
    if [[ -z "$HOST" ]]; then
        show_usage
        exit 0
    fi
    
    # Setup SSH commands
    setup_ssh
    
    # Test connection
    test_ssh
    
    # Execute operations
    if [[ "$SETUP_DROPLET" == "true" ]]; then
        setup_droplet
    fi
    
    if [[ "$DEPLOY" == "true" ]]; then
        deploy_blockchain
        setup_ssl
        setup_monitoring
        show_deployment_info
    fi
    
    if [[ "$UPDATE" == "true" ]]; then
        update_deployment
    fi
    
    success "All operations completed successfully! 🎉"
}

# Check requirements
check_requirements() {
    command -v npm >/dev/null 2>&1 || error "npm is required but not installed"
    command -v rsync >/dev/null 2>&1 || error "rsync is required but not installed"
    command -v ssh >/dev/null 2>&1 || error "ssh is required but not installed"
    command -v node >/dev/null 2>&1 || error "node is required but not installed"
}

# Run main function
check_requirements
main "$@"