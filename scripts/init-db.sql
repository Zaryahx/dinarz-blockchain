-- Dinarz Blockchain Database Initialization Script
-- This script initializes the PostgreSQL database for the Dinarz testnet

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create tables for blockchain analytics
CREATE TABLE IF NOT EXISTS blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    height BIGINT NOT NULL UNIQUE,
    hash VARCHAR(64) NOT NULL UNIQUE,
    previous_hash VARCHAR(64),
    merkle_root VARCHAR(64) NOT NULL,
    timestamp BIGINT NOT NULL,
    difficulty BIGINT NOT NULL,
    nonce BIGINT NOT NULL,
    chain_id VARCHAR(10) NOT NULL,
    transaction_count INTEGER DEFAULT 0,
    block_size INTEGER DEFAULT 0,
    miner_address VARCHAR(42),
    reward DECIMAL(30,0) DEFAULT 0,
    gas_used BIGINT DEFAULT 0,
    gas_limit BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_blocks_height (height),
    INDEX idx_blocks_hash (hash),
    INDEX idx_blocks_timestamp (timestamp),
    INDEX idx_blocks_chain_id (chain_id)
);

-- Create transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    hash VARCHAR(64) NOT NULL UNIQUE,
    block_hash VARCHAR(64) REFERENCES blocks(hash),
    block_height BIGINT,
    transaction_index INTEGER,
    from_address VARCHAR(42),
    to_address VARCHAR(42),
    amount DECIMAL(30,0) NOT NULL DEFAULT 0,
    fee DECIMAL(30,0) NOT NULL DEFAULT 0,
    gas_used BIGINT DEFAULT 0,
    gas_price DECIMAL(30,0) DEFAULT 0,
    nonce BIGINT,
    transaction_type VARCHAR(20) DEFAULT 'transfer',
    status VARCHAR(10) DEFAULT 'success',
    chain_id VARCHAR(10) NOT NULL,
    timestamp BIGINT NOT NULL,
    data TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_transactions_hash (hash),
    INDEX idx_transactions_from (from_address),
    INDEX idx_transactions_to (to_address),
    INDEX idx_transactions_block (block_hash),
    INDEX idx_transactions_timestamp (timestamp),
    INDEX idx_transactions_chain_id (chain_id)
);

-- Create validators table for POS chain
CREATE TABLE IF NOT EXISTS validators (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    address VARCHAR(42) NOT NULL UNIQUE,
    public_key VARCHAR(128) NOT NULL,
    stake DECIMAL(30,0) NOT NULL DEFAULT 0,
    delegated_stake DECIMAL(30,0) NOT NULL DEFAULT 0,
    commission_rate DECIMAL(5,4) NOT NULL DEFAULT 0.05,
    blocks_produced BIGINT DEFAULT 0,
    blocks_missed BIGINT DEFAULT 0,
    uptime_percentage DECIMAL(5,2) DEFAULT 100.0,
    is_active BOOLEAN DEFAULT true,
    is_jailed BOOLEAN DEFAULT false,
    jail_until TIMESTAMP NULL,
    last_active_block BIGINT DEFAULT 0,
    total_rewards DECIMAL(30,0) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_validators_address (address),
    INDEX idx_validators_stake (stake),
    INDEX idx_validators_active (is_active),
    INDEX idx_validators_jailed (is_jailed)
);

-- Create delegations table
CREATE TABLE IF NOT EXISTS delegations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    delegator_address VARCHAR(42) NOT NULL,
    validator_address VARCHAR(42) NOT NULL REFERENCES validators(address),
    amount DECIMAL(30,0) NOT NULL,
    rewards_claimed DECIMAL(30,0) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(delegator_address, validator_address),
    INDEX idx_delegations_delegator (delegator_address),
    INDEX idx_delegations_validator (validator_address)
);

-- Create bridge transfers table
CREATE TABLE IF NOT EXISTS bridge_transfers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transfer_id VARCHAR(64) NOT NULL UNIQUE,
    from_chain VARCHAR(10) NOT NULL,
    to_chain VARCHAR(10) NOT NULL,
    from_address VARCHAR(42) NOT NULL,
    to_address VARCHAR(42) NOT NULL,
    amount DECIMAL(30,0) NOT NULL,
    fee DECIMAL(30,0) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    source_tx_hash VARCHAR(64),
    dest_tx_hash VARCHAR(64),
    confirmations INTEGER DEFAULT 0,
    required_confirmations INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    INDEX idx_bridge_transfers_id (transfer_id),
    INDEX idx_bridge_transfers_from (from_address),
    INDEX idx_bridge_transfers_status (status),
    INDEX idx_bridge_transfers_chains (from_chain, to_chain)
);

-- Create mining statistics table
CREATE TABLE IF NOT EXISTS mining_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    miner_address VARCHAR(42) NOT NULL,
    pool_address VARCHAR(42),
    hashrate BIGINT NOT NULL,
    shares_submitted BIGINT DEFAULT 0,
    shares_accepted BIGINT DEFAULT 0,
    shares_rejected BIGINT DEFAULT 0,
    blocks_found BIGINT DEFAULT 0,
    total_earned DECIMAL(30,0) DEFAULT 0,
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_mining_stats_miner (miner_address),
    INDEX idx_mining_stats_pool (pool_address),
    INDEX idx_mining_stats_active (last_active)
);

-- Create network statistics table
CREATE TABLE IF NOT EXISTS network_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chain_id VARCHAR(10) NOT NULL,
    metric_name VARCHAR(50) NOT NULL,
    metric_value DECIMAL(30,6) NOT NULL,
    timestamp BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_network_stats_chain (chain_id),
    INDEX idx_network_stats_metric (metric_name),
    INDEX idx_network_stats_timestamp (timestamp)
);

-- Create system logs table
CREATE TABLE IF NOT EXISTS system_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    service_name VARCHAR(50) NOT NULL,
    log_level VARCHAR(10) NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB,
    timestamp BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_system_logs_service (service_name),
    INDEX idx_system_logs_level (log_level),
    INDEX idx_system_logs_timestamp (timestamp)
);

-- Create API analytics table
CREATE TABLE IF NOT EXISTS api_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    endpoint VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INTEGER NOT NULL,
    response_time_ms INTEGER NOT NULL,
    ip_address INET,
    user_agent TEXT,
    timestamp BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_api_analytics_endpoint (endpoint),
    INDEX idx_api_analytics_status (status_code),
    INDEX idx_api_analytics_timestamp (timestamp)
);

-- Create indexes for better performance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_blocks_composite ON blocks(chain_id, height DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transactions_composite ON transactions(chain_id, timestamp DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_validators_composite ON validators(is_active, stake DESC);

-- Create views for common queries
CREATE OR REPLACE VIEW latest_blocks AS
SELECT * FROM blocks
ORDER BY height DESC
LIMIT 100;

CREATE OR REPLACE VIEW validator_stats AS
SELECT 
    v.*,
    COALESCE(SUM(d.amount), 0) as total_delegated,
    COUNT(d.delegator_address) as delegator_count
FROM validators v
LEFT JOIN delegations d ON v.address = d.validator_address
GROUP BY v.id, v.address, v.public_key, v.stake, v.delegated_stake, 
         v.commission_rate, v.blocks_produced, v.blocks_missed, 
         v.uptime_percentage, v.is_active, v.is_jailed, v.jail_until, 
         v.last_active_block, v.total_rewards, v.created_at, v.updated_at;

CREATE OR REPLACE VIEW chain_statistics AS
SELECT 
    chain_id,
    COUNT(*) as total_blocks,
    MAX(height) as latest_height,
    COUNT(DISTINCT DATE(created_at)) as days_active,
    AVG(block_size) as avg_block_size,
    SUM(transaction_count) as total_transactions
FROM blocks
GROUP BY chain_id;

-- Insert initial network statistics
INSERT INTO network_stats (chain_id, metric_name, metric_value, timestamp) VALUES
('pow', 'total_supply', 4000000000, EXTRACT(EPOCH FROM NOW())),
('pos', 'total_supply', 0, EXTRACT(EPOCH FROM NOW())),
('pow', 'circulating_supply', 400000000, EXTRACT(EPOCH FROM NOW())),
('pos', 'circulating_supply', 0, EXTRACT(EPOCH FROM NOW()))
ON CONFLICT DO NOTHING;

-- Create user for application
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'dinarz_app') THEN
        CREATE ROLE dinarz_app WITH LOGIN PASSWORD 'dinarz_app_2025';
    END IF;
END
$$;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO dinarz_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO dinarz_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO dinarz_app;

-- Grant permissions on future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dinarz_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO dinarz_app;

-- Create backup function
CREATE OR REPLACE FUNCTION create_backup()
RETURNS void AS $$
BEGIN
    -- This would typically call pg_dump or similar
    INSERT INTO system_logs (service_name, log_level, message, timestamp)
    VALUES ('database', 'info', 'Backup function called', EXTRACT(EPOCH FROM NOW()));
END;
$$ LANGUAGE plpgsql;

-- Create cleanup function for old logs
CREATE OR REPLACE FUNCTION cleanup_old_logs()
RETURNS void AS $$
BEGIN
    -- Delete logs older than 30 days
    DELETE FROM system_logs WHERE created_at < NOW() - INTERVAL '30 days';
    DELETE FROM api_analytics WHERE created_at < NOW() - INTERVAL '30 days';
    
    -- Log cleanup action
    INSERT INTO system_logs (service_name, log_level, message, timestamp)
    VALUES ('database', 'info', 'Cleaned up old logs', EXTRACT(EPOCH FROM NOW()));
END;
$$ LANGUAGE plpgsql;

-- Create a scheduled cleanup (would need pg_cron extension in production)
-- SELECT cron.schedule('cleanup-logs', '0 2 * * *', 'SELECT cleanup_old_logs();');

COMMIT;