#!/bin/bash

# Dinarz Blockchain Server Setup Script
# Run this on a fresh Ubuntu 22.04 server

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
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

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   error "Please run this script as root: sudo $0"
fi

log "🚀 Starting Dinarz Blockchain Server Setup..."

# Get server IP
SERVER_IP=$(curl -s ifconfig.me || curl -s ipinfo.io/ip)
log "Server IP detected: $SERVER_IP"

# Update system
log "📦 Updating system packages..."
apt-get update && apt-get upgrade -y

# Install essential packages
log "🔧 Installing essential packages..."
apt-get install -y \
    curl \
    wget \
    git \
    unzip \
    software-properties-common \
    apt-transport-https \
    ca-certificates \
    gnupg \
    lsb-release \
    htop \
    nano \
    ufw \
    fail2ban

# Install Node.js 18
log "📦 Installing Node.js 18..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs
node --version

# Install PM2 for process management
log "🔄 Installing PM2..."
npm install -g pm2
pm2 startup

# Install Nginx
log "🌐 Installing Nginx..."
apt-get install -y nginx

# Install Redis
log "💾 Installing Redis..."
apt-get install -y redis-server
systemctl enable redis-server
systemctl start redis-server

# Configure firewall
log "🔒 Configuring firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing

# SSH access (be careful with this!)
ufw allow ssh
ufw allow 22/tcp

# Blockchain ports
ufw allow 8333/tcp  # POW P2P
ufw allow 8334/tcp  # POW RPC
ufw allow 9333/tcp  # POS P2P
ufw allow 9334/tcp  # POS RPC
ufw allow 8335/tcp  # Bridge
ufw allow 8336/tcp  # Dashboard Backend
ufw allow 8337/tcp  # Faucet

# Web ports
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3000/tcp  # Frontend (temporary)

ufw --force enable

# Create dinarz user
log "👤 Creating dinarz user..."
if ! id "dinarz" &>/dev/null; then
    useradd -r -s /bin/bash -d /home/dinarz -m dinarz
    usermod -aG sudo dinarz
fi

# Create project directory
log "📁 Setting up project directories..."
mkdir -p /opt/dinarz-testnet
chown dinarz:dinarz /opt/dinarz-testnet

# Set up swap (if needed)
if [[ $(free -m | awk '/^Swap:/ {print $2}') -eq 0 ]]; then
    log "💽 Setting up swap file..."
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Configure fail2ban
log "🛡️ Configuring fail2ban..."
cat > /etc/fail2ban/jail.local << EOF
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 3

[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
EOF

systemctl enable fail2ban
systemctl restart fail2ban

# Create SSL directory for future use
mkdir -p /etc/ssl/dinarz
chown dinarz:dinarz /etc/ssl/dinarz

# Install Docker (optional, for monitoring tools)
log "🐳 Installing Docker..."
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
usermod -aG docker dinarz
rm get-docker.sh

# Install Docker Compose
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Create deployment script for dinarz user
cat > /home/dinarz/deploy-blockchain.sh << 'EOF'
#!/bin/bash

set -e

log() {
    echo -e "\033[0;32m[$(date +'%H:%M:%S')] $1\033[0m"
}

log "📥 Downloading Dinarz Blockchain..."

cd /opt/dinarz-testnet

# If you have a Git repository, use this:
# git clone https://github.com/your-org/dinarz-blockchain.git .

# For now, we'll expect the files to be uploaded
if [[ ! -f "package.json" ]]; then
    echo "Please upload your blockchain files to /opt/dinarz-testnet first"
    echo "You can use scp, rsync, or git clone"
    exit 1
fi

log "📦 Installing dependencies..."
npm install

log "🔨 Building all components..."
npm run build

log "⚙️ Creating configuration..."
mkdir -p data logs config

# Create environment file
cat > config/production.env << ENVEOF
NODE_ENV=production
NETWORK=testnet

# Database paths
POW_DB_PATH=/opt/dinarz-testnet/data/pow-chain
POS_DB_PATH=/opt/dinarz-testnet/data/pos-chain
BRIDGE_DB_PATH=/opt/dinarz-testnet/data/bridge

# Network ports
POW_RPC_PORT=8334
POW_P2P_PORT=8333
POS_RPC_PORT=9334
POS_P2P_PORT=9333
BRIDGE_RPC_PORT=8335
DASHBOARD_PORT=8336
FAUCET_PORT=8337
FRONTEND_PORT=3000

# External configuration
EXTERNAL_IP=$(curl -s ifconfig.me)
CORS_ORIGIN=*
ENABLE_MINING=true
ENABLE_STAKING=true

# Logging
LOG_LEVEL=info
LOG_DIR=/opt/dinarz-testnet/logs

# Security
RATE_LIMIT_ENABLED=true
MAX_REQUESTS_PER_MINUTE=100
ENVEOF

log "🔄 Setting up PM2 processes..."

# Create PM2 ecosystem file
cat > ecosystem.config.js << ECOEOF
module.exports = {
  apps: [
    {
      name: 'dinarz-pow',
      script: 'pow-chain/dist/index.js',
      env_file: './config/production.env',
      instances: 1,
      exec_mode: 'fork',
      restart_delay: 5000,
      max_restarts: 10,
      log_file: './logs/pow.log',
      error_file: './logs/pow-error.log',
      out_file: './logs/pow-out.log'
    },
    {
      name: 'dinarz-pos',
      script: 'pos-chain/dist/index.js',
      env_file: './config/production.env',
      instances: 1,
      exec_mode: 'fork',
      restart_delay: 5000,
      max_restarts: 10,
      log_file: './logs/pos.log',
      error_file: './logs/pos-error.log',
      out_file: './logs/pos-out.log'
    },
    {
      name: 'dinarz-bridge',
      script: 'bridge/dist/index.js',
      env_file: './config/production.env',
      instances: 1,
      exec_mode: 'fork',
      restart_delay: 5000,
      max_restarts: 10,
      log_file: './logs/bridge.log',
      error_file: './logs/bridge-error.log',
      out_file: './logs/bridge-out.log'
    },
    {
      name: 'dinarz-dashboard',
      script: 'dashboard/backend/dist/index.js',
      env_file: './config/production.env',
      instances: 1,
      exec_mode: 'fork',
      restart_delay: 5000,
      max_restarts: 10,
      log_file: './logs/dashboard.log',
      error_file: './logs/dashboard-error.log',
      out_file: './logs/dashboard-out.log'
    },
    {
      name: 'dinarz-frontend',
      script: 'npm',
      args: 'run dev',
      cwd: './dashboard/frontend',
      env_file: './config/production.env',
      instances: 1,
      exec_mode: 'fork',
      restart_delay: 5000,
      max_restarts: 10,
      log_file: './logs/frontend.log',
      error_file: './logs/frontend-error.log',
      out_file: './logs/frontend-out.log'
    },
    {
      name: 'dinarz-faucet',
      script: 'faucet/dist/index.js',
      env_file: './config/production.env',
      instances: 1,
      exec_mode: 'fork',
      restart_delay: 5000,
      max_restarts: 10,
      log_file: './logs/faucet.log',
      error_file: './logs/faucet-error.log',
      out_file: './logs/faucet-out.log'
    }
  ]
};
ECOEOF

log "🚀 Starting services with PM2..."

# Stop all PM2 processes first
pm2 delete all 2>/dev/null || true

# Start POW chain first
pm2 start ecosystem.config.js --only dinarz-pow
sleep 10

# Start POS chain
pm2 start ecosystem.config.js --only dinarz-pos
sleep 10

# Start bridge
pm2 start ecosystem.config.js --only dinarz-bridge
sleep 5

# Start dashboard backend
pm2 start ecosystem.config.js --only dinarz-dashboard
sleep 5

# Start frontend
pm2 start ecosystem.config.js --only dinarz-frontend
sleep 5

# Start faucet
pm2 start ecosystem.config.js --only dinarz-faucet

# Save PM2 configuration
pm2 save

log "✅ All services started!"
log "📊 Service status:"
pm2 status

log "🌐 Your testnet is accessible at:"
echo "  Dashboard: http://$(curl -s ifconfig.me):3000"
echo "  API: http://$(curl -s ifconfig.me):8336"
echo "  Faucet: http://$(curl -s ifconfig.me):8337"
echo "  POW RPC: http://$(curl -s ifconfig.me):8334"
echo "  POS RPC: http://$(curl -s ifconfig.me):9334"

EOF

chown dinarz:dinarz /home/dinarz/deploy-blockchain.sh
chmod +x /home/dinarz/deploy-blockchain.sh

# Create Nginx configuration template
cat > /etc/nginx/sites-available/dinarz-testnet << 'EOF'
server {
    listen 80;
    server_name _;
    
    client_max_body_size 100M;
    
    # Dashboard frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 86400;
    }
    
    # API endpoints
    location /api/ {
        proxy_pass http://localhost:8336/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Faucet
    location /faucet/ {
        proxy_pass http://localhost:8337/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # RPC endpoints
    location /rpc/pow/ {
        proxy_pass http://localhost:8334/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    
    location /rpc/pos/ {
        proxy_pass http://localhost:9334/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    
    location /rpc/bridge/ {
        proxy_pass http://localhost:8335/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
EOF

# Enable the site
ln -sf /etc/nginx/sites-available/dinarz-testnet /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Test nginx configuration
nginx -t

# Start nginx
systemctl enable nginx
systemctl restart nginx

# Create monitoring script
cat > /home/dinarz/monitor.sh << 'EOF'
#!/bin/bash

# Simple monitoring script
log() {
    echo "[$(date)] $1" >> /opt/dinarz-testnet/logs/monitor.log
}

# Check if PM2 processes are running
if ! pm2 list | grep -q "online"; then
    log "WARNING: Some PM2 processes are down"
    pm2 restart all
fi

# Check disk space
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
if [[ $DISK_USAGE -gt 85 ]]; then
    log "WARNING: Disk usage is at ${DISK_USAGE}%"
fi

# Check memory
MEM_USAGE=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
if [[ $MEM_USAGE -gt 90 ]]; then
    log "WARNING: Memory usage is at ${MEM_USAGE}%"
fi
EOF

chown dinarz:dinarz /home/dinarz/monitor.sh
chmod +x /home/dinarz/monitor.sh

# Add monitoring to crontab for dinarz user
sudo -u dinarz crontab -l 2>/dev/null | { cat; echo "*/5 * * * * /home/dinarz/monitor.sh"; } | sudo -u dinarz crontab -

log "✅ Server setup completed!"
echo ""
echo -e "${GREEN}=== Next Steps ===${NC}"
echo -e "${YELLOW}1. Upload your blockchain code:${NC}"
echo "   scp -r /path/to/dinarz-blockchain/* root@$SERVER_IP:/opt/dinarz-testnet/"
echo ""
echo -e "${YELLOW}2. Switch to dinarz user and deploy:${NC}"
echo "   sudo su - dinarz"
echo "   cd /opt/dinarz-testnet"
echo "   ./deploy-blockchain.sh"
echo ""
echo -e "${YELLOW}3. Access your testnet:${NC}"
echo "   Dashboard: http://$SERVER_IP"
echo "   Faucet: http://$SERVER_IP/faucet"
echo ""
echo -e "${YELLOW}4. Monitor services:${NC}"
echo "   pm2 status"
echo "   pm2 logs"
echo ""
echo -e "${GREEN}Server is ready for deployment! 🚀${NC}"
EOF

chown dinarz:dinarz /home/dinarz/deploy-blockchain.sh
chmod +x /home/dinarz/deploy-blockchain.sh

log "✅ Server setup completed successfully!"
echo ""
echo -e "${GREEN}=== Setup Summary ===${NC}"
echo "✅ System updated and secured"
echo "✅ Node.js 18 installed"
echo "✅ PM2 process manager installed"
echo "✅ Nginx web server configured"
echo "✅ Redis database installed"
echo "✅ Firewall configured"
echo "✅ User 'dinarz' created"
echo "✅ Monitoring scripts setup"
echo ""
echo -e "${YELLOW}Next: Upload your blockchain code and run deployment${NC}"
echo "Server IP: $SERVER_IP"