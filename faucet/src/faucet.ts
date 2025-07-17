import { Transaction, CryptoUtil, WalletKeyPair } from '@dinarz/shared';
import axios from 'axios';
import { EventEmitter } from 'events';

export interface FaucetConfig {
  powEndpoint: string;
  posEndpoint: string;
  dailyLimit: bigint;
  perRequestLimit: bigint;
  cooldownMinutes: number;
  faucetWallet: WalletKeyPair;
}

export interface FaucetRequest {
  address: string;
  chain: 'pow' | 'pos';
  amount: bigint;
  ip: string;
  timestamp: number;
  txId?: string;
}

export class TestnetFaucet extends EventEmitter {
  private config: FaucetConfig;
  private requestHistory: Map<string, FaucetRequest[]> = new Map();
  private ipHistory: Map<string, FaucetRequest[]> = new Map();

  constructor(config: FaucetConfig) {
    super();
    this.config = config;
  }

  async requestTokens(address: string, chain: 'pow' | 'pos', ip: string): Promise<FaucetRequest> {
    // Validate address format
    if (!this.isValidAddress(address)) {
      throw new Error('Invalid address format');
    }

    // Check rate limits
    await this.checkRateLimits(address, ip);

    // Determine amount based on chain
    const amount = chain === 'pow' 
      ? BigInt(1000) * BigInt(10 ** 18)  // 1000 DNZ for POW
      : BigInt(500) * BigInt(10 ** 18);  // 500 DNZ for POS

    if (amount > this.config.perRequestLimit) {
      throw new Error('Amount exceeds per-request limit');
    }

    // Create and send transaction
    const transaction = await this.createFaucetTransaction(address, amount, chain);
    const txResult = await this.sendTransaction(transaction, chain);

    // Record request
    const request: FaucetRequest = {
      address,
      chain,
      amount,
      ip,
      timestamp: Date.now(),
      txId: txResult.txId
    };

    this.recordRequest(address, ip, request);

    this.emit('tokens:sent', {
      address,
      chain,
      amount: amount.toString(),
      txId: txResult.txId
    });

    return request;
  }

  private async checkRateLimits(address: string, ip: string): Promise<void> {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const cooldownMs = this.config.cooldownMinutes * 60 * 1000;

    // Check address limits
    const addressRequests = this.requestHistory.get(address) || [];
    const recentAddressRequests = addressRequests.filter(r => now - r.timestamp < dayMs);
    
    if (recentAddressRequests.length > 0) {
      const lastRequest = recentAddressRequests[recentAddressRequests.length - 1];
      if (now - lastRequest.timestamp < cooldownMs) {
        const waitTime = Math.ceil((cooldownMs - (now - lastRequest.timestamp)) / 60000);
        throw new Error(`Please wait ${waitTime} minutes before requesting again`);
      }
    }

    const dailyTotal = recentAddressRequests.reduce((sum, r) => sum + r.amount, BigInt(0));
    if (dailyTotal >= this.config.dailyLimit) {
      throw new Error('Daily limit reached for this address');
    }

    // Check IP limits
    const ipRequests = this.ipHistory.get(ip) || [];
    const recentIpRequests = ipRequests.filter(r => now - r.timestamp < dayMs);
    
    if (recentIpRequests.length >= 10) { // Max 10 requests per IP per day
      throw new Error('Daily IP limit reached');
    }
  }

  private async createFaucetTransaction(
    recipient: string, 
    amount: bigint, 
    chain: 'pow' | 'pos'
  ): Promise<Transaction> {
    const txData = {
      from: this.config.faucetWallet.address,
      to: recipient,
      amount,
      fee: BigInt(10 ** 16), // 0.01 DNZ fee
      nonce: Date.now(),
      timestamp: Date.now(),
      data: `faucet:testnet:${chain}`
    };

    return CryptoUtil.signTransaction(txData, this.config.faucetWallet.privateKey);
  }

  private async sendTransaction(transaction: Transaction, chain: 'pow' | 'pos'): Promise<any> {
    const endpoint = chain === 'pow' ? this.config.powEndpoint : this.config.posEndpoint;
    
    const response = await axios.post(`${endpoint}/transaction`, {
      ...transaction,
      amount: transaction.amount.toString(),
      fee: transaction.fee.toString()
    });

    if (!response.data.success) {
      throw new Error('Failed to send faucet transaction');
    }

    return response.data;
  }

  private recordRequest(address: string, ip: string, request: FaucetRequest): void {
    // Record by address
    if (!this.requestHistory.has(address)) {
      this.requestHistory.set(address, []);
    }
    this.requestHistory.get(address)!.push(request);

    // Record by IP
    if (!this.ipHistory.has(ip)) {
      this.ipHistory.set(ip, []);
    }
    this.ipHistory.get(ip)!.push(request);

    // Cleanup old records (older than 7 days)
    this.cleanupOldRecords();
  }

  private cleanupOldRecords(): void {
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - weekMs;

    for (const [address, requests] of this.requestHistory.entries()) {
      const filtered = requests.filter(r => r.timestamp > cutoff);
      if (filtered.length === 0) {
        this.requestHistory.delete(address);
      } else {
        this.requestHistory.set(address, filtered);
      }
    }

    for (const [ip, requests] of this.ipHistory.entries()) {
      const filtered = requests.filter(r => r.timestamp > cutoff);
      if (filtered.length === 0) {
        this.ipHistory.delete(ip);
      } else {
        this.ipHistory.set(ip, filtered);
      }
    }
  }

  private isValidAddress(address: string): boolean {
    // Basic Dinarz address validation
    return address.startsWith('DZ') && address.length === 34;
  }

  async getBalance(chain: 'pow' | 'pos'): Promise<bigint> {
    const endpoint = chain === 'pow' ? this.config.powEndpoint : this.config.posEndpoint;
    
    try {
      const response = await axios.get(`${endpoint}/balance/${this.config.faucetWallet.address}`);
      return BigInt(response.data.balance);
    } catch (error) {
      return BigInt(0);
    }
  }

  getStats(): {
    totalRequests: number;
    totalDistributed: string;
    dailyRequests: number;
    uniqueAddresses: number;
    faucetBalance: {
      pow: string;
      pos: string;
    };
  } {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    
    let totalRequests = 0;
    let totalDistributed = BigInt(0);
    let dailyRequests = 0;
    const uniqueAddresses = new Set<string>();

    for (const requests of this.requestHistory.values()) {
      totalRequests += requests.length;
      
      for (const request of requests) {
        totalDistributed += request.amount;
        uniqueAddresses.add(request.address);
        
        if (now - request.timestamp < dayMs) {
          dailyRequests++;
        }
      }
    }

    return {
      totalRequests,
      totalDistributed: totalDistributed.toString(),
      dailyRequests,
      uniqueAddresses: uniqueAddresses.size,
      faucetBalance: {
        pow: '0', // Will be fetched dynamically
        pos: '0'  // Will be fetched dynamically
      }
    };
  }

  canRequest(address: string, ip: string): {
    canRequest: boolean;
    reason?: string;
    waitTime?: number;
  } {
    try {
      this.checkRateLimits(address, ip);
      return { canRequest: true };
    } catch (error) {
      return {
        canRequest: false,
        reason: (error as Error).message
      };
    }
  }
}