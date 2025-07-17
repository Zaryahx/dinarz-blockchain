# 🚀 Dinarz Blockchain Testnet Launch Guide

Welcome to the Dinarz Blockchain Testnet! This guide will help you launch a fully functional testnet with real mining and staking capabilities.

## 📋 Prerequisites

### System Requirements

**Minimum Requirements:**
- **OS**: Ubuntu 20.04+ or CentOS 8+
- **CPU**: 4 cores (8+ recommended)
- **RAM**: 4GB (8GB+ recommended)
- **Storage**: 50GB SSD (100GB+ recommended)
- **Network**: Stable internet connection with public IP

**Recommended for Production:**
- **CPU**: 8+ cores
- **RAM**: 16GB+
- **Storage**: 200GB+ NVMe SSD
- **Network**: 1Gbps connection

### Software Requirements
- Docker & Docker Compose **OR** Node.js 18+
- Git
- Basic Linux administration knowledge

## 🎯 Quick Start (Recommended)

### Option 1: Docker Deployment (Easiest)

```bash
# 1. Clone the repository
git clone https://github.com/your-org/dinarz-blockchain.git
cd dinarz-blockchain

# 2. Configure environment
cp .env.example .env.testnet
# Edit .env.testnet with your settings

# 3. Start the testnet
docker-compose -f docker-compose.testnet.yml up -d

# 4. Monitor logs
docker-compose logs -f
```

### Option 2: Automated Script Deployment

```bash
# 1. Download and run the deployment script
wget https://raw.githubusercontent.com/your-org/dinarz-blockchain/main/scripts/deploy-testnet.sh
sudo chmod +x deploy-testnet.sh
sudo ./deploy-testnet.sh
```

### Option 3: Manual Installation

Follow the detailed steps below for a custom installation.

## 🔧 Manual Installation Steps

### Step 1: Server Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y curl wget git build-essential python3 nginx redis-server

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installations
node --version  # Should be 18.x
npm --version
```

### Step 2: Create System User

```bash
# Create dedicated user for security
sudo useradd -r -s /bin/bash -d /opt/dinarz-testnet -m dinarz
sudo mkdir -p /opt/dinarz-testnet/{data,logs,config}
sudo chown -R dinarz:dinarz /opt/dinarz-testnet
```

### Step 3: Install Blockchain Software

```bash
# Clone repository
cd /opt/dinarz-testnet
sudo -u dinarz git clone https://github.com/your-org/dinarz-blockchain.git .

# Install dependencies
sudo -u dinarz npm install

# Build all components
sudo -u dinarz npm run build
```

### Step 4: Configure Services

```bash
# Copy testnet configuration
sudo -u dinarz cp config/testnet.json config/active.json

# Create environment file
sudo -u dinarz tee config/testnet.env << EOF
NODE_ENV=production
NETWORK=testnet

# Chain Configuration
POW_DB_PATH=/opt/dinarz-testnet/data/pow-chain
POS_DB_PATH=/opt/dinarz-testnet/data/pos-chain
BRIDGE_DB_PATH=/opt/dinarz-testnet/data/bridge

# Ports
POW_RPC_PORT=8334
POW_P2P_PORT=8333
POS_RPC_PORT=9334
POS_P2P_PORT=9333
BRIDGE_RPC_PORT=8335
DASHBOARD_PORT=8336
FAUCET_PORT=8337

# External access
EXTERNAL_IP=$(curl -s ifconfig.me)
CORS_ORIGIN=*

# Logging
LOG_LEVEL=info
LOG_DIR=/opt/dinarz-testnet/logs
EOF
```

### Step 5: Create Systemd Services

Create service files for each component:

```bash
# POW Chain service
sudo tee /etc/systemd/system/dinarz-pow.service << EOF
[Unit]
Description=Dinarz POW Chain
After=network.target

[Service]
Type=simple
User=dinarz
WorkingDirectory=/opt/dinarz-testnet
EnvironmentFile=/opt/dinarz-testnet/config/testnet.env
ExecStart=/usr/bin/node pow-chain/dist/index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

# Similar for other services (pos, bridge, dashboard, faucet)
# ... (use the deployment script for complete service definitions)
```

### Step 6: Start Services

```bash
# Reload systemd and start services
sudo systemctl daemon-reload

# Start in dependency order
sudo systemctl enable --now dinarz-pow
sleep 10
sudo systemctl enable --now dinarz-pos
sleep 10
sudo systemctl enable --now dinarz-bridge
sleep 5
sudo systemctl enable --now dinarz-dashboard
sudo systemctl enable --now dinarz-faucet

# Check status
sudo systemctl status dinarz-pow dinarz-pos dinarz-bridge
```

## 🌐 Configure Public Access

### Nginx Configuration

```bash
# Configure nginx proxy
sudo tee /etc/nginx/sites-available/dinarz-testnet << EOF
server {
    listen 80;
    server_name your-domain.com;
    
    # Dashboard
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_cache_bypass \$http_upgrade;
    }
    
    # API
    location /api/ {
        proxy_pass http://localhost:8336/;
    }
    
    # Faucet
    location /faucet/ {
        proxy_pass http://localhost:8337/;
    }
}
EOF

# Enable site
sudo ln -s /etc/nginx/sites-available/dinarz-testnet /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### Firewall Configuration

```bash
# Configure UFW firewall
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 8333/tcp  # POW P2P
sudo ufw allow 9333/tcp  # POS P2P
sudo ufw --force enable
```

## ⛏️ Mining Setup

### For Individual Miners

```bash
# Install mining software
npm install -g @dinarz/miner

# Create miner wallet
dinarz wallet create --file miner-wallet.json

# Start mining
dinarz mining start \
  --pool http://your-testnet-server:8334 \
  --wallet $(cat miner-wallet.json | jq -r .address) \
  --threads 4
```

### For Mining Pool Operators

```bash
# Install pool software
git clone https://github.com/your-org/dinarz-mining-pool.git
cd dinarz-mining-pool
npm install && npm run build

# Configure pool
cp config.example.json config.json
# Edit config.json with your settings

# Start pool
npm start
```

## 🏦 Staking Setup

### Becoming a Validator

```bash
# Create validator wallet
dinarz wallet create --file validator-wallet.json

# Get testnet tokens from faucet
curl -X POST http://your-server/faucet/request \
  -H "Content-Type: application/json" \
  -d '{"address":"YOUR_WALLET_ADDRESS","chain":"pos"}'

# Register as validator (minimum 100,000 DNZ)
dinarz staking create-validator \
  --wallet validator-wallet.json \
  --stake 100000 \
  --commission 5 \
  --moniker "My Testnet Validator"
```

### Delegating to Validators

```bash
# List available validators
dinarz staking validators

# Delegate to a validator
dinarz staking delegate \
  --wallet delegator-wallet.json \
  --validator VALIDATOR_ADDRESS \
  --amount 10000
```

## 🚰 Testnet Faucet

Users can request testnet tokens from the faucet:

### Web Interface
Visit: `http://your-server/faucet`

### API Usage
```bash
curl -X POST http://your-server/faucet/request \
  -H "Content-Type: application/json" \
  -d '{
    "address": "DZYourAddressHere123456789012345678",
    "chain": "pow"
  }'
```

### Rate Limits
- **Per Address**: 1,000 DNZ per day
- **Per IP**: 10 requests per day
- **Cooldown**: 60 minutes between requests

## 📊 Monitoring & Maintenance

### Service Health Checks

```bash
# Check all services
sudo systemctl status dinarz-*

# View logs
sudo journalctl -f -u dinarz-pow
sudo journalctl -f -u dinarz-pos

# Check resource usage
htop
df -h
free -h
```

### Blockchain Status

```bash
# POW chain info
curl http://localhost:8334/info

# POS chain info
curl http://localhost:9334/info

# Bridge status
curl http://localhost:8335/status

# Mining statistics
curl http://localhost:8334/mining/stats
```

### Backup Strategy

```bash
# Create backup script
sudo tee /opt/dinarz-testnet/scripts/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/opt/dinarz-testnet/backups"
DATE=$(date +%Y%m%d_%H%M%S)

# Stop services
systemctl stop dinarz-*

# Create backup
tar -czf "$BACKUP_DIR/testnet_backup_$DATE.tar.gz" \
  /opt/dinarz-testnet/data/

# Restart services
systemctl start dinarz-pow
sleep 10
systemctl start dinarz-pos dinarz-bridge dinarz-dashboard dinarz-faucet

# Keep only last 7 days of backups
find "$BACKUP_DIR" -name "testnet_backup_*.tar.gz" -mtime +7 -delete
EOF

# Schedule daily backups
echo "0 2 * * * /opt/dinarz-testnet/scripts/backup.sh" | sudo crontab -
```

## 🔐 Security Best Practices

### Server Security

1. **Keep system updated**:
   ```bash
   sudo apt update && sudo apt upgrade
   ```

2. **Configure fail2ban**:
   ```bash
   sudo apt install fail2ban
   sudo systemctl enable fail2ban
   ```

3. **Use SSH keys** instead of passwords
4. **Regular security audits**
5. **Monitor logs** for suspicious activity

### Wallet Security

1. **Backup private keys** securely
2. **Use hardware wallets** for large amounts
3. **Never share private keys**
4. **Use strong passwords**

## 🐛 Troubleshooting

### Common Issues

#### Services Won't Start
```bash
# Check logs
sudo journalctl -u dinarz-pow -n 50

# Check disk space
df -h

# Check memory
free -h

# Restart services
sudo systemctl restart dinarz-pow
```

#### Mining Issues
```bash
# Check mining status
curl http://localhost:8334/mining/status

# Verify wallet address
dinarz wallet validate ADDRESS

# Check network connectivity
ping your-server-ip
```

#### Staking Issues
```bash
# Check validator status
dinarz staking validator YOUR_ADDRESS

# Verify minimum stake
dinarz chain balance YOUR_ADDRESS -c pos

# Check delegation
dinarz staking delegations YOUR_ADDRESS
```

### Getting Help

1. **Check logs** first: `sudo journalctl -u dinarz-*`
2. **Review configuration**: Verify all settings in config files
3. **Community support**: Join our Discord/Telegram
4. **Documentation**: Read the full docs at docs.dinarz.io
5. **Report bugs**: Create issues on GitHub

## 📈 Performance Optimization

### System Tuning

```bash
# Increase file descriptor limits
echo "dinarz soft nofile 65536" >> /etc/security/limits.conf
echo "dinarz hard nofile 65536" >> /etc/security/limits.conf

# Optimize network settings
echo "net.core.rmem_max = 16777216" >> /etc/sysctl.conf
echo "net.core.wmem_max = 16777216" >> /etc/sysctl.conf
sysctl -p
```

### Database Optimization

```bash
# Configure Redis for caching
echo "maxmemory 1gb" >> /etc/redis/redis.conf
echo "maxmemory-policy allkeys-lru" >> /etc/redis/redis.conf
sudo systemctl restart redis
```

## 🎉 Success Metrics

Your testnet is successful when:

✅ **All services running** without errors  
✅ **Blocks being produced** every 2 minutes (POW) and 3 seconds (POS)  
✅ **Miners connecting** and finding blocks  
✅ **Validators participating** in consensus  
✅ **Bridge transfers** working between chains  
✅ **Dashboard accessible** and showing real-time data  
✅ **Faucet dispensing** tokens to users  

## 🚀 Going Live

Once your testnet is stable:

1. **Announce to community**
2. **Provide documentation** for users
3. **Create mining guides**
4. **Set up support channels**
5. **Monitor performance**
6. **Plan mainnet launch**

---

**Need help?** Join our community:
- Discord: [discord.gg/dinarz](https://discord.gg/dinarz)
- Telegram: [@dinarz_blockchain](https://t.me/dinarz_blockchain)
- Twitter: [@DinarzBlockchain](https://twitter.com/DinarzBlockchain)

**Happy Mining & Staking! 🎉**