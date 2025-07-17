#!/bin/bash

# Dinarz Blockchain Testnet Deployment Script

set -e

echo "🚀 Deploying Dinarz Blockchain Testnet..."

# Configuration
TESTNET_DIR="/opt/dinarz-testnet"
SERVICE_USER="dinarz"
NODE_VERSION="18"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   error "This script must be run as root"
fi

# System requirements check
check_requirements() {
    log "Checking system requirements..."
    
    # Check OS
    if [[ "$OSTYPE" != "linux-gnu"* ]]; then
        error "This script is designed for Linux systems"
    fi
    
    # Check memory (minimum 4GB)
    TOTAL_MEM=$(free -m | awk 'NR==2{printf "%.0f", $2}')
    if [[ $TOTAL_MEM -lt 4000 ]]; then
        error "Minimum 4GB RAM required. Found: ${TOTAL_MEM}MB"
    fi
    
    # Check disk space (minimum 50GB)
    AVAILABLE_SPACE=$(df / | awk 'NR==2 {print $4}')
    if [[ $AVAILABLE_SPACE -lt 52428800 ]]; then # 50GB in KB
        error "Minimum 50GB disk space required"
    fi
    
    log "System requirements check passed ✅"
}

# Install dependencies
install_dependencies() {
    log "Installing system dependencies..."
    
    # Update package list
    apt-get update
    
    # Install required packages
    apt-get install -y \
        curl \
        wget \
        git \
        build-essential \
        python3 \
        python3-pip \
        nginx \
        redis-server \
        ufw \
        fail2ban \
        htop \
        supervisor \
        jq
    
    # Install Node.js
    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
    apt-get install -y nodejs
    
    # Verify installations
    node --version || error "Node.js installation failed"
    npm --version || error "npm installation failed"
    
    log "Dependencies installed successfully ✅"
}

# Create system user
create_user() {
    log "Creating system user..."
    
    if ! id "$SERVICE_USER" &>/dev/null; then
        useradd -r -s /bin/bash -d "$TESTNET_DIR" -m "$SERVICE_USER"
        log "User $SERVICE_USER created"
    else
        log "User $SERVICE_USER already exists"
    fi
}

# Setup directories and permissions
setup_directories() {
    log "Setting up directories..."
    
    mkdir -p "$TESTNET_DIR"/{data,logs,config,backups}
    mkdir -p "$TESTNET_DIR"/data/{pow-chain,pos-chain,bridge}
    
    chown -R "$SERVICE_USER:$SERVICE_USER" "$TESTNET_DIR"
    chmod 755 "$TESTNET_DIR"
    
    log "Directories created ✅"
}

# Install blockchain software
install_blockchain() {
    log "Installing Dinarz Blockchain..."
    
    # Clone repository (assuming public repo or provide tarball)
    cd "$TESTNET_DIR"
    
    # For now, we'll copy from current directory
    if [[ -d "/tmp/dinarz-blockchain" ]]; then
        cp -r /tmp/dinarz-blockchain/* .
    else
        error "Blockchain source not found. Please ensure source is available."
    fi
    
    # Install dependencies
    sudo -u "$SERVICE_USER" npm install
    
    # Build all components
    sudo -u "$SERVICE_USER" npm run build
    
    log "Blockchain software installed ✅"
}

# Generate configuration
generate_config() {
    log "Generating configuration..."
    
    # Copy testnet configuration
    cp config/testnet.json "$TESTNET_DIR"/config/
    
    # Generate environment configuration
    cat > "$TESTNET_DIR"/config/testnet.env << EOF
# Dinarz Testnet Configuration
NODE_ENV=production
NETWORK=testnet

# POW Chain
POW_DB_PATH=$TESTNET_DIR/data/pow-chain
POW_RPC_PORT=8334
POW_P2P_PORT=8333
POW_EXTERNAL_IP=$(curl -s ifconfig.me)

# POS Chain
POS_DB_PATH=$TESTNET_DIR/data/pos-chain
POS_RPC_PORT=9334
POS_P2P_PORT=9333

# Bridge
BRIDGE_DB_PATH=$TESTNET_DIR/data/bridge
BRIDGE_RPC_PORT=8335

# Dashboard
DASHBOARD_PORT=8336
FRONTEND_PORT=3000

# Faucet
FAUCET_PORT=8337
FAUCET_DAILY_LIMIT=10000
FAUCET_PER_REQUEST_LIMIT=1000

# Security
ENABLE_CORS=true
RATE_LIMIT_ENABLED=true
MAX_REQUESTS_PER_MINUTE=60

# Logging
LOG_LEVEL=info
LOG_DIR=$TESTNET_DIR/logs
EOF

    chown "$SERVICE_USER:$SERVICE_USER" "$TESTNET_DIR"/config/testnet.env
    
    log "Configuration generated ✅"
}

# Setup systemd services
setup_services() {
    log "Setting up systemd services..."
    
    # POW Chain service
    cat > /etc/systemd/system/dinarz-pow.service << EOF
[Unit]
Description=Dinarz POW Chain
After=network.target
Wants=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$TESTNET_DIR
EnvironmentFile=$TESTNET_DIR/config/testnet.env
ExecStart=/usr/bin/node pow-chain/dist/index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=dinarz-pow

[Install]
WantedBy=multi-user.target
EOF

    # POS Chain service
    cat > /etc/systemd/system/dinarz-pos.service << EOF
[Unit]
Description=Dinarz POS Chain
After=network.target dinarz-pow.service
Wants=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$TESTNET_DIR
EnvironmentFile=$TESTNET_DIR/config/testnet.env
ExecStart=/usr/bin/node pos-chain/dist/index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=dinarz-pos

[Install]
WantedBy=multi-user.target
EOF

    # Bridge service
    cat > /etc/systemd/system/dinarz-bridge.service << EOF
[Unit]
Description=Dinarz Cross-Chain Bridge
After=network.target dinarz-pow.service dinarz-pos.service
Wants=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$TESTNET_DIR
EnvironmentFile=$TESTNET_DIR/config/testnet.env
ExecStart=/usr/bin/node bridge/dist/index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=dinarz-bridge

[Install]
WantedBy=multi-user.target
EOF

    # Dashboard service
    cat > /etc/systemd/system/dinarz-dashboard.service << EOF
[Unit]
Description=Dinarz Dashboard Backend
After=network.target dinarz-bridge.service
Wants=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$TESTNET_DIR
EnvironmentFile=$TESTNET_DIR/config/testnet.env
ExecStart=/usr/bin/node dashboard/backend/dist/index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=dinarz-dashboard

[Install]
WantedBy=multi-user.target
EOF

    # Faucet service
    cat > /etc/systemd/system/dinarz-faucet.service << EOF
[Unit]
Description=Dinarz Testnet Faucet
After=network.target dinarz-bridge.service
Wants=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$TESTNET_DIR
EnvironmentFile=$TESTNET_DIR/config/testnet.env
ExecStart=/usr/bin/node faucet/dist/index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=dinarz-faucet

[Install]
WantedBy=multi-user.target
EOF

    # Reload systemd
    systemctl daemon-reload
    
    log "Systemd services created ✅"
}

# Configure firewall
setup_firewall() {
    log "Configuring firewall..."
    
    # Reset UFW
    ufw --force reset
    
    # Default policies
    ufw default deny incoming
    ufw default allow outgoing
    
    # SSH access
    ufw allow ssh
    
    # Blockchain ports
    ufw allow 8333/tcp  # POW P2P
    ufw allow 8334/tcp  # POW RPC
    ufw allow 9333/tcp  # POS P2P
    ufw allow 9334/tcp  # POS RPC
    ufw allow 8335/tcp  # Bridge
    ufw allow 8336/tcp  # Dashboard Backend
    ufw allow 3000/tcp  # Dashboard Frontend
    ufw allow 8337/tcp  # Faucet
    
    # HTTP/HTTPS for web interface
    ufw allow 80/tcp
    ufw allow 443/tcp
    
    # Enable firewall
    ufw --force enable
    
    log "Firewall configured ✅"
}

# Configure nginx
setup_nginx() {
    log "Configuring nginx..."
    
    cat > /etc/nginx/sites-available/dinarz-testnet << EOF
server {
    listen 80;
    server_name \$host;
    
    # Dashboard frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
    
    # API endpoints
    location /api/ {
        proxy_pass http://localhost:8336/;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
    
    # Faucet
    location /faucet/ {
        proxy_pass http://localhost:8337/;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
    
    # RPC endpoints (optional, for public access)
    location /rpc/pow/ {
        proxy_pass http://localhost:8334/;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }
    
    location /rpc/pos/ {
        proxy_pass http://localhost:9334/;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }
}
EOF

    # Enable site
    ln -sf /etc/nginx/sites-available/dinarz-testnet /etc/nginx/sites-enabled/
    rm -f /etc/nginx/sites-enabled/default
    
    # Test configuration
    nginx -t || error "Nginx configuration error"
    
    log "Nginx configured ✅"
}

# Start services
start_services() {
    log "Starting services..."
    
    # Start Redis
    systemctl enable redis-server
    systemctl start redis-server
    
    # Start Nginx
    systemctl enable nginx
    systemctl restart nginx
    
    # Start blockchain services in order
    systemctl enable dinarz-pow
    systemctl start dinarz-pow
    sleep 10
    
    systemctl enable dinarz-pos
    systemctl start dinarz-pos
    sleep 10
    
    systemctl enable dinarz-bridge
    systemctl start dinarz-bridge
    sleep 5
    
    systemctl enable dinarz-dashboard
    systemctl start dinarz-dashboard
    sleep 5
    
    systemctl enable dinarz-faucet
    systemctl start dinarz-faucet
    
    log "Services started ✅"
}

# Setup monitoring
setup_monitoring() {
    log "Setting up monitoring..."
    
    # Create monitoring script
    cat > "$TESTNET_DIR"/scripts/monitor.sh << 'EOF'
#!/bin/bash

# Dinarz Testnet Monitoring Script

SERVICES=("dinarz-pow" "dinarz-pos" "dinarz-bridge" "dinarz-dashboard" "dinarz-faucet")
LOG_FILE="/opt/dinarz-testnet/logs/monitor.log"

for service in "${SERVICES[@]}"; do
    if ! systemctl is-active --quiet "$service"; then
        echo "$(date): $service is down, attempting restart" >> "$LOG_FILE"
        systemctl restart "$service"
    fi
done

# Check disk space
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
if [[ $DISK_USAGE -gt 80 ]]; then
    echo "$(date): WARNING: Disk usage is at ${DISK_USAGE}%" >> "$LOG_FILE"
fi

# Check memory usage
MEM_USAGE=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
if [[ $MEM_USAGE -gt 85 ]]; then
    echo "$(date): WARNING: Memory usage is at ${MEM_USAGE}%" >> "$LOG_FILE"
fi
EOF

    chmod +x "$TESTNET_DIR"/scripts/monitor.sh
    chown "$SERVICE_USER:$SERVICE_USER" "$TESTNET_DIR"/scripts/monitor.sh
    
    # Add to crontab
    (crontab -l 2>/dev/null; echo "*/5 * * * * $TESTNET_DIR/scripts/monitor.sh") | crontab -
    
    log "Monitoring configured ✅"
}

# Main deployment function
main() {
    log "Starting Dinarz Blockchain Testnet deployment..."
    
    check_requirements
    install_dependencies
    create_user
    setup_directories
    install_blockchain
    generate_config
    setup_services
    setup_firewall
    setup_nginx
    start_services
    setup_monitoring
    
    log "🎉 Testnet deployment completed successfully!"
    
    echo -e "\n${GREEN}=== Deployment Summary ===${NC}"
    echo -e "${BLUE}Installation Directory:${NC} $TESTNET_DIR"
    echo -e "${BLUE}Service User:${NC} $SERVICE_USER"
    echo -e "${BLUE}Web Interface:${NC} http://$(curl -s ifconfig.me)"
    echo -e "${BLUE}Faucet:${NC} http://$(curl -s ifconfig.me)/faucet"
    echo -e "\n${GREEN}Service Status:${NC}"
    
    for service in dinarz-pow dinarz-pos dinarz-bridge dinarz-dashboard dinarz-faucet; do
        if systemctl is-active --quiet "$service"; then
            echo -e "  ${GREEN}✅ $service${NC}"
        else
            echo -e "  ${RED}❌ $service${NC}"
        fi
    done
    
    echo -e "\n${YELLOW}Important:${NC}"
    echo -e "  • Save your owner wallet: DZOwner1234567890abcdefghijklmnopqrstuv"
    echo -e "  • Monitor logs: journalctl -f -u dinarz-pow"
    echo -e "  • Check status: systemctl status dinarz-pow"
    echo -e "  • Configuration: $TESTNET_DIR/config/testnet.env"
}

# Run deployment
main "$@"