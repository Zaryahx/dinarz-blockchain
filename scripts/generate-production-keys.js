#!/usr/bin/env node

/**
 * Dinarz Blockchain Production Key Generator
 * 
 * This script generates all the necessary cryptographic keys and secrets
 * required for a secure production deployment of the Dinarz blockchain.
 * 
 * Usage: node scripts/generate-production-keys.js
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Generate cryptographically secure random string
function generateSecureRandom(length = 32) {
    return crypto.randomBytes(length).toString('hex');
}

// Generate a strong password
function generatePassword(length = 24) {
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += charset.charAt(crypto.randomInt(0, charset.length));
    }
    return password;
}

// Generate blockchain private key (64 hex characters)
function generatePrivateKey() {
    return crypto.randomBytes(32).toString('hex');
}

// Generate public key from private key (simplified for demo)
function generatePublicKey(privateKey) {
    const hash = crypto.createHash('sha256').update(privateKey).digest('hex');
    return hash.substring(0, 64);
}

// Generate blockchain address from public key (simplified for demo)
function generateAddress(publicKey) {
    const hash = crypto.createHash('sha256').update(publicKey).digest('hex');
    return 'DZ' + hash.substring(0, 40);
}

// Generate JWT secret (minimum 32 characters)
function generateJWTSecret() {
    return generateSecureRandom(64);
}

// Generate API key
function generateAPIKey() {
    return 'DZ' + generateSecureRandom(48);
}

console.log('🔐 Dinarz Blockchain Production Key Generator');
console.log('================================================\n');

const keys = {
    // Database passwords
    postgresPassword: generatePassword(32),
    redisPassword: generatePassword(24),
    
    // JWT and API security
    jwtSecret: generateJWTSecret(),
    adminApiKey: generateAPIKey(),
    
    // Blockchain keys
    ownerPrivateKey: generatePrivateKey(),
    genesisPrivateKey: generatePrivateKey(),
    faucetPrivateKey: generatePrivateKey(),
    
    // Pool address
    poolPrivateKey: generatePrivateKey(),
    
    // Other secrets
    encryptionKey: generateSecureRandom(64),
    sessionSecret: generateSecureRandom(48),
};

// Generate derived values
keys.ownerPublicKey = generatePublicKey(keys.ownerPrivateKey);
keys.ownerAddress = generateAddress(keys.ownerPublicKey);

keys.genesisPublicKey = generatePublicKey(keys.genesisPrivateKey);
keys.genesisAddress = generateAddress(keys.genesisPublicKey);

keys.faucetPublicKey = generatePublicKey(keys.faucetPrivateKey);
keys.faucetAddress = generateAddress(keys.faucetPublicKey);

keys.poolPublicKey = generatePublicKey(keys.poolPrivateKey);
keys.poolAddress = generateAddress(keys.poolPublicKey);

console.log('✅ Generated secure production keys:');
console.log('=====================================\n');

console.log('🔑 Blockchain Keys:');
console.log(`Owner Address: ${keys.ownerAddress}`);
console.log(`Genesis Address: ${keys.genesisAddress}`);
console.log(`Faucet Address: ${keys.faucetAddress}`);
console.log(`Pool Address: ${keys.poolAddress}\n`);

console.log('🛡️  Security Keys:');
console.log(`JWT Secret: ${keys.jwtSecret.substring(0, 16)}...`);
console.log(`Admin API Key: ${keys.adminApiKey.substring(0, 16)}...`);
console.log(`Postgres Password: ${keys.postgresPassword.substring(0, 8)}...\n`);

// Create production environment file
const envContent = `# Dinarz Blockchain Production Environment
# Generated on: ${new Date().toISOString()}
# WARNING: Keep this file secure and never commit to version control

# Environment
NODE_ENV=production
NETWORK=testnet

# Server Configuration
SERVER_HOST=0.0.0.0
DOMAIN=testnet.dinarz.network

# POW Chain Configuration
POW_RPC_PORT=8334
POW_P2P_PORT=8333
POW_DB_PATH=/opt/dinarz-testnet/data/pow-chain
POW_DIFFICULTY_ADJUSTMENT_INTERVAL=144
POW_BLOCK_TIME=120
POW_MINING_REWARD=800000000000000000000
POW_MAX_BLOCK_SIZE=8388608

# POS Chain Configuration
POS_RPC_PORT=9334
POS_P2P_PORT=9333
POS_DB_PATH=/opt/dinarz-testnet/data/pos-chain
POS_BLOCK_TIME=3
POS_STAKING_REWARD=200000000000000000000
POS_MIN_STAKE=100000000000000000000000
POS_MAX_VALIDATORS=100

# Bridge Configuration
BRIDGE_RPC_PORT=8335
BRIDGE_DB_PATH=/opt/dinarz-testnet/data/bridge
POW_RPC_ENDPOINT=http://pow-chain:8334
POS_RPC_ENDPOINT=http://pos-chain:9334
BRIDGE_FEE_PERCENTAGE=0.001

# Dashboard Configuration
DASHBOARD_BACKEND_PORT=8336
DASHBOARD_FRONTEND_PORT=3000
FRONTEND_URL=https://testnet.dinarz.network
API_BASE_URL=https://testnet.dinarz.network/api

# Mining Pool Configuration
STRATUM_PORT=3333
MINING_API_PORT=8337
MINER_FEE=1.0
POOL_ADDRESS=${keys.poolAddress}

# Explorer Configuration
EXPLORER_PORT=8338

# Faucet Configuration
FAUCET_PORT=8339
FAUCET_AMOUNT=1000000000000000000000
FAUCET_COOLDOWN=3600
FAUCET_PRIVATE_KEY=${keys.faucetPrivateKey}

# Database Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=${keys.redisPassword}
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=dinarz_testnet
POSTGRES_USER=dinarz
POSTGRES_PASSWORD=${keys.postgresPassword}

# Security Configuration
JWT_SECRET=${keys.jwtSecret}
CORS_ORIGIN=https://testnet.dinarz.network
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=900
API_KEY_ADMIN=${keys.adminApiKey}

# Blockchain Security
OWNER_PRIVATE_KEY=${keys.ownerPrivateKey}
GENESIS_PRIVATE_KEY=${keys.genesisPrivateKey}
ENCRYPTION_KEY=${keys.encryptionKey}

# Monitoring Configuration
LOG_LEVEL=info
LOG_PATH=/opt/dinarz-testnet/logs
METRICS_ENABLED=true
PROMETHEUS_PORT=9090

# Backup Configuration
BACKUP_ENABLED=true
BACKUP_INTERVAL=86400
BACKUP_RETENTION=7
BACKUP_PATH=/opt/dinarz-testnet/backups

# SSL Configuration
SSL_ENABLED=true
SSL_CERT_PATH=/etc/letsencrypt/live/testnet.dinarz.network/fullchain.pem
SSL_KEY_PATH=/etc/letsencrypt/live/testnet.dinarz.network/privkey.pem

# Performance Configuration
MAX_CONNECTIONS=1000
WORKER_PROCESSES=4
CACHE_TTL=300
MAX_BLOCK_SIZE=8388608
MAX_TRANSACTION_SIZE=32768
MEMPOOL_MAX_SIZE=10000

# Network Configuration
P2P_MAX_PEERS=50
P2P_DISCOVERY_ENABLED=true
RPC_MAX_BATCH_SIZE=100

# Security Settings
FAIL2BAN_ENABLED=true
DDOS_PROTECTION=true
ADMIN_IP_WHITELIST=127.0.0.1,172.20.0.0/16

# Feature Flags
ENABLE_SMART_CONTRACTS=true
ENABLE_GOVERNANCE=true
ENABLE_STAKING=true
ENABLE_MINING_POOL=true
ENABLE_FAUCET=true
ENABLE_EXPLORER=true

# Development (disabled in production)
DEBUG_MODE=false
ENABLE_DEBUG_ROUTES=false
SKIP_SIGNATURE_VERIFICATION=false
ALLOW_INSECURE_CONNECTIONS=false
`;

// Write to file
const envFilePath = path.join(__dirname, '..', '.env.production.generated');
fs.writeFileSync(envFilePath, envContent);

// Create wallet files for important addresses
const walletDir = path.join(__dirname, '..', 'production-wallets');
if (!fs.existsSync(walletDir)) {
    fs.mkdirSync(walletDir, { recursive: true });
}

const wallets = {
    owner: {
        address: keys.ownerAddress,
        privateKey: keys.ownerPrivateKey,
        publicKey: keys.ownerPublicKey,
        purpose: 'Blockchain owner - can mint/burn tokens and manage governance'
    },
    genesis: {
        address: keys.genesisAddress,
        privateKey: keys.genesisPrivateKey,
        publicKey: keys.genesisPublicKey,
        purpose: 'Genesis wallet - receives initial token distribution'
    },
    faucet: {
        address: keys.faucetAddress,
        privateKey: keys.faucetPrivateKey,
        publicKey: keys.faucetPublicKey,
        purpose: 'Faucet wallet - distributes test tokens to users'
    },
    pool: {
        address: keys.poolAddress,
        privateKey: keys.poolPrivateKey,
        publicKey: keys.poolPublicKey,
        purpose: 'Mining pool wallet - receives mining rewards'
    }
};

// Write wallet files
Object.entries(wallets).forEach(([name, wallet]) => {
    const walletFile = path.join(walletDir, `${name}-wallet.json`);
    fs.writeFileSync(walletFile, JSON.stringify(wallet, null, 2));
    console.log(`💾 Created ${name} wallet: ${walletFile}`);
});

// Create secrets summary
const secretsFile = path.join(walletDir, 'secrets-summary.txt');
const secretsSummary = `Dinarz Blockchain Production Secrets
Generated on: ${new Date().toISOString()}

IMPORTANT ADDRESSES:
===================
Owner Address: ${keys.ownerAddress}
Genesis Address: ${keys.genesisAddress}
Faucet Address: ${keys.faucetAddress}
Pool Address: ${keys.poolAddress}

SECURITY KEYS (FIRST 16 CHARS ONLY):
===================================
JWT Secret: ${keys.jwtSecret.substring(0, 16)}...
Admin API Key: ${keys.adminApiKey.substring(0, 16)}...
Postgres Password: ${keys.postgresPassword.substring(0, 8)}...
Redis Password: ${keys.redisPassword.substring(0, 8)}...

FILES CREATED:
==============
- .env.production.generated (Complete environment file)
- production-wallets/owner-wallet.json
- production-wallets/genesis-wallet.json
- production-wallets/faucet-wallet.json
- production-wallets/pool-wallet.json

SECURITY WARNINGS:
==================
1. Keep all private keys secure and backed up
2. Never commit these files to version control
3. Use strong server security (firewall, SSH keys, etc.)
4. Regularly backup the blockchain data
5. Monitor for suspicious activity
6. Update passwords regularly

DEPLOYMENT CHECKLIST:
====================
[ ] Copy .env.production.generated to server as .env
[ ] Secure wallet files (chmod 600)
[ ] Configure SSL certificates
[ ] Setup monitoring alerts
[ ] Test all services
[ ] Create backup procedures
[ ] Document recovery procedures
`;

fs.writeFileSync(secretsFile, secretsSummary);

console.log(`\n📄 Created environment file: ${envFilePath}`);
console.log(`📄 Created secrets summary: ${secretsFile}`);

console.log('\n🚨 SECURITY WARNINGS:');
console.log('=====================');
console.log('1. Keep all generated files secure and backed up');
console.log('2. Never commit these files to version control');
console.log('3. Copy .env.production.generated to your server as .env');
console.log('4. Set proper file permissions (chmod 600) on sensitive files');
console.log('5. Create secure backups of all wallet files');

console.log('\n✅ Production key generation complete!');
console.log('Ready for secure deployment to DigitalOcean server.');