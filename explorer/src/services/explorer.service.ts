import axios from 'axios';

export interface BlockInfo {
  hash: string;
  height: number;
  timestamp: number;
  transactions: number;
  miner?: string;
  validator?: string;
  difficulty?: number;
  size?: number;
}

export interface TransactionInfo {
  id: string;
  from: string;
  to: string;
  amount: string;
  fee: string;
  timestamp: number;
  blockHeight: number;
  status: string;
}

export interface AddressInfo {
  address: string;
  powBalance: string;
  posBalance: string;
  totalBalance: string;
  transactionCount: number;
  firstSeen?: number;
  lastSeen?: number;
}

export class ExplorerService {
  private powEndpoint: string;
  private posEndpoint: string;
  private bridgeEndpoint: string;
  private cache: Map<string, any> = new Map();
  private cacheTimeout: number = 10000;

  constructor(powEndpoint: string, posEndpoint: string, bridgeEndpoint: string) {
    this.powEndpoint = powEndpoint;
    this.posEndpoint = posEndpoint;
    this.bridgeEndpoint = bridgeEndpoint;
  }

  startCaching(): void {
    setInterval(() => {
      this.clearExpiredCache();
    }, 60000);
  }

  private clearExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > this.cacheTimeout) {
        this.cache.delete(key);
      }
    }
  }

  private getCached(key: string): any | null {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }
    return null;
  }

  private setCache(key: string, data: any): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  async getLatestBlocks(chain: 'pow' | 'pos', limit: number = 10): Promise<BlockInfo[]> {
    const cacheKey = `latest-blocks-${chain}-${limit}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const endpoint = chain === 'pow' ? this.powEndpoint : this.posEndpoint;
      const info = await axios.get(`${endpoint}/info`);
      const currentHeight = info.data.height;
      
      const blocks: BlockInfo[] = [];
      for (let i = 0; i < limit && currentHeight - i >= 0; i++) {
        const block = await this.getBlock(chain, currentHeight - i);
        if (block) blocks.push(block);
      }
      
      this.setCache(cacheKey, blocks);
      return blocks;
    } catch (error) {
      console.error('Failed to get latest blocks:', error);
      return [];
    }
  }

  async getBlock(chain: 'pow' | 'pos', heightOrHash: number | string): Promise<BlockInfo | null> {
    const cacheKey = `block-${chain}-${heightOrHash}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const endpoint = chain === 'pow' ? this.powEndpoint : this.posEndpoint;
      const response = await axios.get(`${endpoint}/block/${heightOrHash}`);
      const block = response.data;
      
      const blockInfo: BlockInfo = {
        hash: block.hash,
        height: block.header.height,
        timestamp: block.header.timestamp,
        transactions: block.transactions.length,
        miner: chain === 'pow' ? block.transactions[0]?.to : undefined,
        validator: chain === 'pos' ? block.transactions[0]?.to : undefined,
        difficulty: block.header.difficulty,
        size: JSON.stringify(block).length,
      };
      
      this.setCache(cacheKey, blockInfo);
      return blockInfo;
    } catch (error) {
      return null;
    }
  }

  async getTransaction(txId: string): Promise<TransactionInfo | null> {
    const cacheKey = `tx-${txId}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    // Search in both chains
    for (const chain of ['pow', 'pos']) {
      try {
        const endpoint = chain === 'pow' ? this.powEndpoint : this.posEndpoint;
        const info = await axios.get(`${endpoint}/info`);
        const currentHeight = info.data.height;
        
        // This is a simplified search - in production, you'd have a proper index
        for (let height = currentHeight; height >= Math.max(0, currentHeight - 100); height--) {
          const block = await axios.get(`${endpoint}/block/${height}`);
          const tx = block.data.transactions.find((t: any) => t.id === txId);
          
          if (tx) {
            const txInfo: TransactionInfo = {
              id: tx.id,
              from: tx.from,
              to: tx.to,
              amount: tx.amount,
              fee: tx.fee,
              timestamp: tx.timestamp,
              blockHeight: height,
              status: 'confirmed',
            };
            
            this.setCache(cacheKey, txInfo);
            return txInfo;
          }
        }
      } catch (error) {
        continue;
      }
    }
    
    return null;
  }

  async getAddress(address: string): Promise<AddressInfo | null> {
    const cacheKey = `address-${address}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const [powBalance, posBalance] = await Promise.all([
        axios.get(`${this.powEndpoint}/balance/${address}`),
        axios.get(`${this.posEndpoint}/balance/${address}`),
      ]);
      
      const addressInfo: AddressInfo = {
        address,
        powBalance: powBalance.data.balance,
        posBalance: posBalance.data.balance,
        totalBalance: (BigInt(powBalance.data.balance) + BigInt(posBalance.data.balance)).toString(),
        transactionCount: 0, // Would need proper indexing
      };
      
      this.setCache(cacheKey, addressInfo);
      return addressInfo;
    } catch (error) {
      return null;
    }
  }

  async getNetworkStats(): Promise<any> {
    const cacheKey = 'network-stats';
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const [powInfo, posInfo] = await Promise.all([
        axios.get(`${this.powEndpoint}/info`),
        axios.get(`${this.posEndpoint}/info`),
      ]);
      
      const stats = {
        pow: powInfo.data,
        pos: posInfo.data,
        totalSupply: '4000000000',
        marketCap: '0', // Would integrate with price feeds
        transactions24h: 0, // Would need proper tracking
      };
      
      this.setCache(cacheKey, stats);
      return stats;
    } catch (error) {
      return null;
    }
  }

  async searchBlockOrTransaction(query: string): Promise<any> {
    // Check if it's a valid address
    if (query.length === 30 && query.startsWith('DZ')) {
      const address = await this.getAddress(query);
      if (address) return { type: 'address', data: address };
    }
    
    // Check if it's a number (block height)
    if (/^\d+$/.test(query)) {
      const height = parseInt(query);
      const powBlock = await this.getBlock('pow', height);
      if (powBlock) return { type: 'block', chain: 'pow', data: powBlock };
      
      const posBlock = await this.getBlock('pos', height);
      if (posBlock) return { type: 'block', chain: 'pos', data: posBlock };
    }
    
    // Check if it's a hash (block or transaction)
    if (/^[a-fA-F0-9]{64}$/.test(query)) {
      // Try as transaction first
      const tx = await this.getTransaction(query);
      if (tx) return { type: 'transaction', data: tx };
      
      // Try as block hash
      const powBlock = await this.getBlock('pow', query);
      if (powBlock) return { type: 'block', chain: 'pow', data: powBlock };
      
      const posBlock = await this.getBlock('pos', query);
      if (posBlock) return { type: 'block', chain: 'pos', data: posBlock };
    }
    
    return null;
  }
}