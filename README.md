# Dinarz Blockchain

A fully functional dual-chain blockchain network with native cryptocurrency DNZ (Dinarz) featuring a GPU-mined POW main chain and a POS smart contract chain, connected via cross-chain bridge.

## Overview

- **Total Supply**: 4,000,000,000 DNZ (4 billion)
- **Architecture**: Dual-chain (POW Main Chain + POS Smart Chain)
- **Native Token**: DNZ (Dinarz)
- **Cross-chain Bridge**: Atomic swaps and pegged transfers

### Chain 1 - POW Main Chain
- **Consensus**: GPU-optimized Proof-of-Work
- **Algorithm**: KawPow (ASIC-resistant)
- **Block Time**: 2 minutes
- **Mining Reward**: 800 DNZ per block
- **Port**: 8333 (P2P), 8334 (RPC)

### Chain 2 - POS Smart Chain
- **Consensus**: Proof-of-Stake with validators
- **Block Time**: 3 seconds
- **Validator Requirements**: 100,000 DNZ minimum stake
- **Validator Rewards**: 200 DNZ per block
- **Port**: 9333 (P2P), 9334 (RPC)

## Quick Start

### Prerequisites
- Node.js v18+
- npm or yarn
- GPU with 3GB+ memory (for mining)

### Installation

```bash
# Clone the repository
git clone https://github.com/dinarz/dinarz-blockchain.git
cd dinarz-blockchain

# Install dependencies
npm install

# Build all packages
npm run build
```

### Running the Blockchain

1. **Start POW Chain**:
```bash
cd pow-chain
npm start
```

2. **Start POS Chain**:
```bash
cd pos-chain
npm start
```

3. **Start Bridge**:
```bash
cd bridge
npm start
```

4. **Start Dashboard**:
```bash
# Backend
cd dashboard/backend
npm run dev

# Frontend (in another terminal)
cd dashboard/frontend
npm run dev
```

Access the dashboard at http://localhost:3000

## Mining

### GPU Mining Setup

1. Configure your wallet address in the mining settings
2. Select a mining pool or solo mine
3. Start mining from the dashboard

Supported GPUs:
- NVIDIA RTX 30/40 series
- AMD RX 6000/7000 series

## Staking

### Become a Validator

1. Minimum stake: 100,000 DNZ
2. Register as validator through the dashboard
3. Maintain 99% uptime to avoid slashing

## API Endpoints

### POW Chain
- `GET /info` - Chain information
- `GET /block/:height` - Get block by height
- `POST /transaction` - Submit transaction
- `GET /balance/:address` - Get address balance

### POS Chain
- `GET /info` - Chain information
- `GET /validators` - List validators
- `POST /stake/register` - Register validator
- `POST /stake/delegate` - Delegate to validator

### Bridge
- `POST /transfer` - Initiate cross-chain transfer
- `GET /transfer/:id` - Get transfer status
- `POST /atomic-swap/create` - Create atomic swap

## Dashboard Features

- Real-time network monitoring
- GPU mining control center
- Staking and validator management
- Cross-chain bridge interface
- DeFi trading terminal
- Smart contract deployment
- Advanced analytics

## Development

### Project Structure
```
dinarz-blockchain/
├── shared/           # Shared blockchain components
├── pow-chain/        # POW chain implementation
├── pos-chain/        # POS chain implementation
├── bridge/           # Cross-chain bridge
├── wallet/           # Wallet implementation
├── mining/           # GPU mining components
├── dashboard/        # Web dashboard
│   ├── frontend/     # React frontend
│   └── backend/      # Express backend
├── explorer/         # Blockchain explorer
├── cli/              # Command-line tools
└── docs/             # Documentation
```

### Running Tests
```bash
npm test
```

### Building for Production
```bash
npm run build
```

## Security

- Never share your private keys
- Always verify transaction details
- Use hardware wallets for large amounts
- Keep your validator node updated

## License

MIT License

## Support

- Documentation: https://docs.dinarz.network
- Discord: https://discord.gg/dinarz
- Telegram: https://t.me/dinarzofficial