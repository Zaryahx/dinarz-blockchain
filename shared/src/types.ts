export interface BlockHeader {
  version: number;
  previousHash: string;
  merkleRoot: string;
  timestamp: number;
  difficulty: number;
  nonce: number;
  height: number;
  chainId: 'pow' | 'pos';
}

export interface Transaction {
  id: string;
  from: string;
  to: string;
  amount: bigint;
  fee: bigint;
  nonce: number;
  timestamp: number;
  signature: string;
  data?: string;
  type?: 'transfer' | 'mint' | 'burn' | 'stake' | 'unstake' | 'contract';
}

export interface Block {
  header: BlockHeader;
  transactions: Transaction[];
  hash: string;
}

export interface WalletKeyPair {
  privateKey: string;
  publicKey: string;
  address: string;
}

export interface ValidatorInfo {
  address: string;
  stake: bigint;
  commission: number;
  status: 'active' | 'pending' | 'slashed' | 'inactive';
  lastActiveBlock: number;
  totalRewards: bigint;
  delegators: Map<string, bigint>;
}

export interface BridgeTransfer {
  id: string;
  fromChain: 'pow' | 'pos';
  toChain: 'pow' | 'pos';
  from: string;
  to: string;
  amount: bigint;
  fee: bigint;
  status: 'pending' | 'confirmed' | 'completed' | 'failed';
  sourceBlockHeight: number;
  targetBlockHeight?: number;
  validators: string[];
  signatures: Map<string, string>;
}

export interface MiningInfo {
  hashrate: bigint;
  difficulty: bigint;
  blockReward: bigint;
  nextDifficultyAdjustment: number;
  miningPool?: string;
  gpuInfo?: GPUInfo[];
}

export interface GPUInfo {
  id: string;
  name: string;
  temperature: number;
  hashrate: bigint;
  power: number;
  memory: number;
  utilization: number;
}

export interface NetworkStats {
  chainId: 'pow' | 'pos';
  height: number;
  difficulty: bigint;
  hashrate: bigint;
  totalSupply: bigint;
  circulatingSupply: bigint;
  marketCap?: bigint;
  transactionCount: number;
  activeValidators?: number;
  totalStaked?: bigint;
}

export const CONSTANTS = {
  INITIAL_SUPPLY: BigInt(4_000_000_000) * BigInt(10 ** 18),
  POW_BLOCK_TIME: 120,
  POS_BLOCK_TIME: 3,
  POW_BLOCK_REWARD: BigInt(800) * BigInt(10 ** 18),
  POS_BLOCK_REWARD: BigInt(200) * BigInt(10 ** 18),
  MIN_VALIDATOR_STAKE: BigInt(100_000) * BigInt(10 ** 18),
  MAX_VALIDATORS: 100,
  BRIDGE_FEE_RATE: 0.001,
  MIN_BRIDGE_TRANSFER: BigInt(1) * BigInt(10 ** 18),
  POW_FINALITY_BLOCKS: 10,
  POS_FINALITY_BLOCKS: 100,
  DIFFICULTY_ADJUSTMENT_INTERVAL: 144,
  POW_PORT: 8333,
  POW_RPC_PORT: 8334,
  POS_PORT: 9333,
  POS_RPC_PORT: 9334,
  OWNER_ADDRESS: 'DZOwner1234567890abcdefghijklmnopqrstuv',
  MAX_SUPPLY: BigInt(100_000_000_000) * BigInt(10 ** 18), // 100 billion max
};

export interface GovernanceAction {
  id: string;
  type: 'mint' | 'burn' | 'change_reward' | 'change_fee';
  proposer: string;
  chainId: 'pow' | 'pos';
  amount?: bigint;
  newValue?: bigint;
  reason: string;
  executed: boolean;
  executedAt?: number;
  createdAt: number;
}

export interface ChainConfig {
  chainId: 'pow' | 'pos';
  networkId: number;
  genesisBlock: Block;
  ports: {
    p2p: number;
    rpc: number;
  };
}