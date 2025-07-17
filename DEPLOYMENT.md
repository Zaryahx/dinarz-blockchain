# 🚀 Dinarz Blockchain Server Deployment

## Quick Start (3 Steps)

### Step 1: Get a Server

**Recommended Providers:**
- **DigitalOcean**: $40/month (8GB RAM, 4 CPUs)
- **Vultr**: $24/month (8GB RAM, 4 CPUs) 
- **Linode**: $48/month (8GB RAM, 4 CPUs)
- **AWS EC2**: t3.large instance

**Server Requirements:**
```
OS: Ubuntu 22.04 LTS
CPU: 4+ cores
RAM: 8GB+
Storage: 100GB+ SSD
```

### Step 2: Run Auto-Deployment

**Option A: One-Command Deploy**
```bash
# Replace YOUR_SERVER_IP with your actual server IP
./scripts/deploy-to-server.sh --host YOUR_SERVER_IP --setup
./scripts/deploy-to-server.sh --host YOUR_SERVER_IP --deploy
```

**Option B: Interactive Setup**
```bash
# This will create a config file for your server
./scripts/deploy-to-server.sh

# Edit the config file with your details
nano .deploy-config

# Then deploy
./scripts/deploy-to-server.sh --deploy
```

### Step 3: Access Your Testnet

After deployment, access your testnet at:
- **Dashboard**: `http://YOUR_SERVER_IP`
- **Faucet**: `http://YOUR_SERVER_IP/faucet`
- **API**: `http://YOUR_SERVER_IP:8336`

## Detailed Deployment Steps

### 1. Server Creation

#### DigitalOcean (Recommended for beginners)

1. Go to [DigitalOcean](https://digitalocean.com)
2. Create new droplet
3. Choose:
   - **Image**: Ubuntu 22.04 LTS
   - **Size**: 8GB RAM / 4 CPUs ($40/month)
   - **Region**: Closest to your location
   - **Authentication**: SSH Key (recommended) or Password
4. Click "Create Droplet"
5. Note the IP address

#### AWS EC2

1. Go to AWS Console → EC2
2. Launch Instance:
   - **AMI**: Ubuntu Server 22.04 LTS
   - **Instance Type**: t3.large
   - **Storage**: 100GB gp3
   - **Security Group**: Allow SSH (22), HTTP (80), Custom TCP (8333-8337)
3. Launch and note the public IP

### 2. Local Preparation

```bash
# Ensure you're in the project directory
cd /Users/zaryah/Zaryahx\ Mainnet/dinarz-blockchain

# Make sure all scripts are executable
chmod +x scripts/*.sh

# Test build locally (optional but recommended)
npm install
npm run build
```

### 3. Deploy to Server

#### Method 1: Automated Deployment

```bash
# Replace with your server details
export SERVER_IP="YOUR_SERVER_IP"
export SSH_USER="root"  # or ubuntu for AWS

# Setup server
./scripts/deploy-to-server.sh \
  --host $SERVER_IP \
  --user $SSH_USER \
  --setup

# Deploy blockchain
./scripts/deploy-to-server.sh \
  --host $SERVER_IP \
  --user $SSH_USER \
  --deploy
```

#### Method 2: Manual Steps

```bash
# 1. Setup server
scp scripts/server-setup.sh root@YOUR_SERVER_IP:/tmp/
ssh root@YOUR_SERVER_IP "chmod +x /tmp/server-setup.sh && /tmp/server-setup.sh"

# 2. Upload blockchain code
rsync -avz --progress \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '*-data' \
  ./ dinarz@YOUR_SERVER_IP:/opt/dinarz-testnet/

# 3. Deploy on server
ssh dinarz@YOUR_SERVER_IP "cd /opt/dinarz-testnet && ./deploy-blockchain.sh"
```

### 4. Verify Deployment

```bash
# Check service status
ssh dinarz@YOUR_SERVER_IP "pm2 status"

# Check logs
ssh dinarz@YOUR_SERVER_IP "pm2 logs --lines 20"

# Test endpoints
curl http://YOUR_SERVER_IP:8334/info  # POW chain
curl http://YOUR_SERVER_IP:9334/info  # POS chain
curl http://YOUR_SERVER_IP:8335/status  # Bridge
```

## Post-Deployment Setup

### 1. Configure Domain (Optional)

If you have a domain name:

```bash
# Point your domain to the server IP
# Then update Nginx config
ssh root@YOUR_SERVER_IP

# Edit nginx config
nano /etc/nginx/sites-available/dinarz-testnet
# Change 'server_name _;' to 'server_name yourdomain.com;'

# Restart nginx
systemctl reload nginx

# Install SSL certificate (optional)
apt install certbot python3-certbot-nginx
certbot --nginx -d yourdomain.com
```

### 2. Setup Monitoring

```bash
# Install monitoring dashboard (optional)
ssh dinarz@YOUR_SERVER_IP

# Install htop for resource monitoring
sudo apt install htop

# View real-time resource usage
htop

# Monitor blockchain logs
pm2 logs
```

### 3. Create Admin Wallet

```bash
# SSH to server
ssh dinarz@YOUR_SERVER_IP

# Create owner wallet for governance
cd /opt/dinarz-testnet
node -e "
const { CryptoUtil } = require('./shared/dist/crypto');
const wallet = CryptoUtil.generateKeyPair();
console.log('SAVE THIS WALLET (DO NOT LOSE IT):');
console.log(JSON.stringify(wallet, null, 2));
" > owner-wallet.json

# View the wallet
cat owner-wallet.json
```

## Maintenance Commands

### Check Status
```bash
ssh dinarz@YOUR_SERVER_IP "pm2 status"
```

### View Logs
```bash
ssh dinarz@YOUR_SERVER_IP "pm2 logs dinarz-pow --lines 50"
ssh dinarz@YOUR_SERVER_IP "pm2 logs dinarz-pos --lines 50"
```

### Restart Services
```bash
ssh dinarz@YOUR_SERVER_IP "pm2 restart all"
```

### Update Deployment
```bash
./scripts/deploy-to-server.sh --host YOUR_SERVER_IP --update
```

### Backup Data
```bash
ssh dinarz@YOUR_SERVER_IP "tar -czf backup-$(date +%Y%m%d).tar.gz /opt/dinarz-testnet/data/"
```

## Troubleshooting

### Services Won't Start
```bash
# Check system resources
ssh dinarz@YOUR_SERVER_IP "free -h && df -h"

# Check logs for errors
ssh dinarz@YOUR_SERVER_IP "pm2 logs --err"

# Restart services one by one
ssh dinarz@YOUR_SERVER_IP "pm2 restart dinarz-pow && sleep 10 && pm2 restart dinarz-pos"
```

### Can't Access Website
```bash
# Check nginx status
ssh root@YOUR_SERVER_IP "systemctl status nginx"

# Check firewall
ssh root@YOUR_SERVER_IP "ufw status"

# Check if ports are open
ssh root@YOUR_SERVER_IP "netstat -tlnp | grep :80"
```

### Out of Disk Space
```bash
# Check disk usage
ssh dinarz@YOUR_SERVER_IP "df -h"

# Clean logs
ssh dinarz@YOUR_SERVER_IP "pm2 flush"

# Clean old data (careful!)
ssh dinarz@YOUR_SERVER_IP "find /opt/dinarz-testnet/logs -name '*.log' -mtime +7 -delete"
```

## Security Checklist

✅ **Firewall configured** (UFW blocking unnecessary ports)  
✅ **SSH key authentication** (disable password auth)  
✅ **Fail2ban installed** (prevents brute force attacks)  
✅ **Regular updates** (`apt update && apt upgrade`)  
✅ **Strong passwords** for any accounts  
✅ **Backup wallet files** securely  
✅ **Monitor logs** for suspicious activity  

## Cost Estimation

**Monthly Server Costs:**
- **Small testnet** (4GB RAM): $20-30/month
- **Medium testnet** (8GB RAM): $40-60/month  
- **Large testnet** (16GB RAM): $80-120/month

**Additional costs:**
- Domain name: $10-15/year (optional)
- SSL certificate: Free (Let's Encrypt)
- Monitoring tools: Free (basic) or $10-20/month (advanced)

## Support

If you encounter issues:

1. **Check logs first**: `pm2 logs`
2. **Review this guide**: Most issues are covered here
3. **Search errors**: Google the specific error message
4. **Community help**: Ask in Discord/Telegram
5. **Create issue**: GitHub issues for bugs

## Success Metrics

Your testnet is successful when:

✅ All PM2 processes show "online"  
✅ Dashboard accessible from browser  
✅ Blocks being produced every 2 minutes (POW) and 3 seconds (POS)  
✅ Faucet dispensing tokens  
✅ Mining endpoints responding  
✅ Bridge transfers working  

**Congratulations! Your Dinarz Blockchain testnet is now live! 🎉**