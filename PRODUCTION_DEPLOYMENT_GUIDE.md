# 🚀 Dinarz Blockchain Production Deployment Guide

## Quick Deployment to DigitalOcean

### Prerequisites
- DigitalOcean account
- Domain name (optional but recommended)
- Local machine with Node.js, npm, and SSH access

### 📋 Deployment Checklist

#### 1. Pre-Deployment Setup
```bash
# Generate production keys and configurations
node scripts/generate-production-keys.js

# Review generated files
ls -la .env.production.generated
ls -la production-wallets/
```

#### 2. Create DigitalOcean Droplet
- **Size**: 8GB RAM, 4 CPUs (s-4vcpu-8gb)
- **OS**: Ubuntu 22.04 LTS
- **Region**: Choose closest to your users
- **Authentication**: SSH Key (recommended)
- **Networking**: Enable monitoring

#### 3. Deploy to Server
```bash
# Setup the droplet (one-time)
./scripts/deploy-digitalocean.sh --host YOUR_DROPLET_IP --setup-droplet --optimize

# Deploy the blockchain
./scripts/deploy-digitalocean.sh --host YOUR_DROPLET_IP --deploy --ssl --monitor
```

#### 4. Post-Deployment Verification
```bash
# Check all services are running
ssh root@YOUR_DROPLET_IP "docker ps"

# Test endpoints
curl http://YOUR_DROPLET_IP:8334/info  # POW chain
curl http://YOUR_DROPLET_IP:9334/info  # POS chain
curl http://YOUR_DROPLET_IP:8335/status  # Bridge
```

## 🔧 Detailed Configuration

### Server Requirements
| Component | Minimum | Recommended | 
|-----------|---------|-------------|
| CPU | 2 cores | 4+ cores |
| RAM | 4GB | 8GB+ |
| Storage | 50GB SSD | 100GB+ SSD |
| Network | 1Gbps | 1Gbps+ |

### Service Ports
| Service | Port | Purpose |
|---------|------|---------|
| POW Chain P2P | 8333 | Blockchain network |
| POW Chain RPC | 8334 | API access |
| POS Chain P2P | 9333 | Blockchain network |
| POS Chain RPC | 9334 | API access |
| Bridge RPC | 8335 | Cross-chain transfers |
| Dashboard Backend | 8336 | Web API |
| Mining Pool Stratum | 3333 | Mining protocol |
| Mining Pool Web | 8337 | Web interface |
| Explorer | 8338 | Blockchain explorer |
| Faucet | 8339 | Test token faucet |
| HTTP | 80 | Web traffic |
| HTTPS | 443 | Secure web traffic |
| Prometheus | 9090 | Monitoring |

### Environment Configuration

#### Required Environment Variables
```bash
# Blockchain configuration
POW_BLOCK_TIME=120
POS_BLOCK_TIME=3
POW_MINING_REWARD=800000000000000000000
POS_STAKING_REWARD=200000000000000000000

# Security (generate unique values)
JWT_SECRET=your_jwt_secret_here
POSTGRES_PASSWORD=your_postgres_password
REDIS_PASSWORD=your_redis_password

# Wallet keys (generate securely)
OWNER_PRIVATE_KEY=your_owner_private_key
FAUCET_PRIVATE_KEY=your_faucet_private_key
```

#### Performance Optimization
```bash
# Docker resource limits
DOCKER_CPU_LIMIT=4
DOCKER_MEMORY_LIMIT=6g

# Database connections
POSTGRES_MAX_CONNECTIONS=100
REDIS_MAX_MEMORY=512mb

# Network settings
P2P_MAX_PEERS=50
RPC_MAX_BATCH_SIZE=100
```

## 🔐 Security Checklist

### ✅ Essential Security Measures
- [ ] Firewall configured (UFW enabled)
- [ ] SSH key authentication (disable password auth)
- [ ] Fail2ban installed and configured
- [ ] SSL certificates installed
- [ ] Strong database passwords
- [ ] Private keys secured (chmod 600)
- [ ] Regular security updates enabled
- [ ] Monitoring and alerting configured

### 🔒 Security Best Practices
1. **Private Key Management**
   - Store wallet private keys offline
   - Use hardware security modules for production
   - Regular key rotation for service accounts

2. **Network Security**
   - Use VPN for administrative access
   - Implement IP whitelisting for admin endpoints
   - Regular security audits

3. **Data Protection**
   - Encrypt backups
   - Secure database access
   - Monitor for suspicious activity

## 📊 Monitoring & Maintenance

### Health Check URLs
```bash
# Service health checks
curl http://YOUR_IP:8334/health  # POW Chain
curl http://YOUR_IP:9334/health  # POS Chain
curl http://YOUR_IP:8335/status  # Bridge
curl http://YOUR_IP:8336/health  # Dashboard
```

### Log Monitoring
```bash
# View logs
docker-compose logs -f pow-chain
docker-compose logs -f pos-chain
docker-compose logs -f bridge

# System monitoring
htop                    # CPU/Memory usage
iotop                   # Disk I/O
iftop                   # Network usage
```

### Automated Backups
```bash
# Setup automated backups
./scripts/backup-restore.sh schedule

# Manual backup
./scripts/backup-restore.sh backup --full --compress --verify

# List backups
./scripts/backup-restore.sh list
```

## 🚀 Performance Optimization

### DigitalOcean Optimizations
1. **Enable monitoring** in DigitalOcean dashboard
2. **Setup load balancer** for high availability
3. **Configure block storage** for database persistence
4. **Enable backup snapshots** for disaster recovery

### Database Optimization
```sql
-- PostgreSQL tuning
ALTER SYSTEM SET shared_buffers = '2GB';
ALTER SYSTEM SET effective_cache_size = '6GB';
ALTER SYSTEM SET maintenance_work_mem = '512MB';
ALTER SYSTEM SET checkpoint_completion_target = 0.9;
```

### Docker Optimization
```bash
# Limit container resources
docker update --memory=2g --cpus=2 dinarz-pow-chain
docker update --memory=2g --cpus=2 dinarz-pos-chain
docker update --memory=1g --cpus=1 dinarz-bridge
```

## 🔄 Update Procedures

### Rolling Update (Zero Downtime)
```bash
# Update with backup
./scripts/deploy-digitalocean.sh --host YOUR_IP --update --backup
```

### Manual Update
```bash
# 1. Create backup
./scripts/backup-restore.sh backup --full

# 2. Update code
git pull origin main
npm install
npm run build

# 3. Update services
docker-compose -f docker-compose.production.yml up -d --build

# 4. Verify deployment
./scripts/deploy-digitalocean.sh --host YOUR_IP --verify
```

## 🆘 Troubleshooting

### Common Issues

#### Services Won't Start
```bash
# Check system resources
free -h && df -h

# Check Docker logs
docker-compose logs pow-chain
docker-compose logs pos-chain

# Restart services
docker-compose restart pow-chain
```

#### High Resource Usage
```bash
# Check resource usage
docker stats

# Clean up Docker
docker system prune -f
docker volume prune -f

# Restart problematic containers
docker-compose restart SERVICE_NAME
```

#### Database Issues
```bash
# Check PostgreSQL status
docker exec dinarz-postgres pg_isready

# Check Redis status
docker exec dinarz-redis redis-cli ping

# View database logs
docker-compose logs postgres
```

### Emergency Recovery
```bash
# Stop all services
docker-compose down

# Restore from backup
./scripts/backup-restore.sh restore --file latest-backup.tar.gz

# Verify restoration
./scripts/backup-restore.sh verify
```

## 📈 Scaling Considerations

### Horizontal Scaling
- **Load Balancer**: Distribute web traffic
- **Database Clustering**: PostgreSQL replication
- **Cache Layer**: Redis clustering
- **CDN**: Static asset delivery

### Vertical Scaling
- **Upgrade Droplet**: More CPU/RAM
- **Block Storage**: Dedicated database storage
- **Memory Optimization**: Tune application settings

## 📞 Support & Maintenance

### Regular Maintenance Tasks
- [ ] Weekly security updates
- [ ] Monthly backup verification
- [ ] Quarterly performance review
- [ ] Semi-annual security audit

### Monitoring Alerts
- Service downtime
- High resource usage
- Low disk space
- Failed transactions
- Security incidents

### Documentation
- Keep deployment logs
- Document configuration changes
- Maintain runbook for incidents
- Update recovery procedures

## 🎯 Success Metrics

Your deployment is successful when:
- ✅ All Docker containers are running
- ✅ Health checks pass for all services
- ✅ POW chain produces blocks every ~2 minutes
- ✅ POS chain produces blocks every ~3 seconds
- ✅ Bridge processes transfers successfully
- ✅ Mining pool accepts connections
- ✅ Dashboard loads and shows live data
- ✅ SSL certificates are valid
- ✅ Monitoring alerts are working
- ✅ Backups are created successfully

---

**🎉 Congratulations! Your Dinarz Blockchain testnet is now live and production-ready!**

For additional support, refer to the troubleshooting section or check the GitHub issues page.