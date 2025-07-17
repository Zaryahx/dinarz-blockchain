import { BridgeTransfer, CONSTANTS, CryptoUtil, Transaction } from '@dinarz/shared';
import { EventEmitter } from 'events';
import { Level } from 'level';
import axios from 'axios';

export interface BridgeValidator {
  address: string;
  endpoint: string;
  stake: bigint;
  active: boolean;
}

export class CrossChainBridge extends EventEmitter {
  private db: Level<string, string>;
  private transfers: Map<string, BridgeTransfer> = new Map();
  private validators: Map<string, BridgeValidator> = new Map();
  private powEndpoint: string;
  private posEndpoint: string;
  private bridgeFeeRate: number = CONSTANTS.BRIDGE_FEE_RATE;
  private minTransfer: bigint = CONSTANTS.MIN_BRIDGE_TRANSFER;
  private requiredConfirmations: Map<string, number> = new Map([
    ['pow', CONSTANTS.POW_FINALITY_BLOCKS],
    ['pos', CONSTANTS.POS_FINALITY_BLOCKS],
  ]);

  constructor(powEndpoint: string, posEndpoint: string) {
    super();
    this.powEndpoint = powEndpoint;
    this.posEndpoint = posEndpoint;
    this.db = new Level('./bridge-data', { valueEncoding: 'json' });
  }

  async initialize(): Promise<void> {
    await this.db.open();
    await this.loadTransfers();
    await this.loadValidators();
    this.startMonitoring();
  }

  private async loadTransfers(): Promise<void> {
    try {
      const transfersData = await this.db.get('transfers');
      const transfers = JSON.parse(transfersData);
      
      for (const [id, transfer] of Object.entries(transfers)) {
        this.transfers.set(id, {
          ...(transfer as any),
          amount: BigInt((transfer as any).amount),
          fee: BigInt((transfer as any).fee),
          signatures: new Map(Object.entries((transfer as any).signatures)),
        });
      }
    } catch (error) {
      if ((error as any).code !== 'LEVEL_NOT_FOUND') {
        throw error;
      }
    }
  }

  private async loadValidators(): Promise<void> {
    try {
      const response = await axios.get(`${this.posEndpoint}/validators`);
      const activeValidators = response.data.activeValidators.slice(0, 21);
      
      activeValidators.forEach((address: string, index: number) => {
        this.validators.set(address, {
          address,
          endpoint: `http://validator-${index}.dinarz.network:9335`,
          stake: BigInt(100000) * BigInt(10 ** 18),
          active: true,
        });
      });
    } catch (error) {
      console.error('Failed to load validators:', error);
      
      for (let i = 0; i < 21; i++) {
        const address = `validator-${i}`;
        this.validators.set(address, {
          address,
          endpoint: `http://localhost:${9335 + i}`,
          stake: BigInt(100000) * BigInt(10 ** 18),
          active: true,
        });
      }
    }
  }

  async initiateTransfer(
    from: string,
    to: string,
    amount: bigint,
    fromChain: 'pow' | 'pos',
    toChain: 'pow' | 'pos'
  ): Promise<BridgeTransfer> {
    if (amount < this.minTransfer) {
      throw new Error(`Amount below minimum transfer of ${this.minTransfer}`);
    }

    const fee = amount * BigInt(Math.floor(this.bridgeFeeRate * 1000)) / BigInt(1000);
    const transferId = CryptoUtil.hash(`${from}${to}${amount}${Date.now()}`);

    const transfer: BridgeTransfer = {
      id: transferId,
      fromChain,
      toChain,
      from,
      to,
      amount,
      fee,
      status: 'pending',
      sourceBlockHeight: await this.getCurrentBlockHeight(fromChain),
      validators: Array.from(this.validators.keys()),
      signatures: new Map(),
    };

    this.transfers.set(transferId, transfer);
    await this.saveTransfers();

    this.emit('transfer:initiated', transfer);
    
    this.monitorTransfer(transfer);
    
    return transfer;
  }

  private async monitorTransfer(transfer: BridgeTransfer): Promise<void> {
    const checkInterval = setInterval(async () => {
      try {
        const currentHeight = await this.getCurrentBlockHeight(transfer.fromChain);
        const confirmations = currentHeight - transfer.sourceBlockHeight;
        
        if (confirmations >= this.requiredConfirmations.get(transfer.fromChain)!) {
          transfer.status = 'confirmed';
          await this.requestValidatorSignatures(transfer);
          clearInterval(checkInterval);
        }
      } catch (error) {
        console.error('Error monitoring transfer:', error);
      }
    }, 5000);
  }

  private async requestValidatorSignatures(transfer: BridgeTransfer): Promise<void> {
    const requiredSignatures = Math.ceil(this.validators.size * 2 / 3);
    
    for (const [address, validator] of this.validators) {
      if (!validator.active) continue;
      
      try {
        const signature = await this.getValidatorSignature(validator, transfer);
        transfer.signatures.set(address, signature);
        
        if (transfer.signatures.size >= requiredSignatures) {
          await this.completeTransfer(transfer);
          break;
        }
      } catch (error) {
        console.error(`Failed to get signature from ${address}:`, error);
      }
    }
    
    await this.saveTransfers();
  }

  private async getValidatorSignature(
    validator: BridgeValidator,
    transfer: BridgeTransfer
  ): Promise<string> {
    const message = `${transfer.id}${transfer.from}${transfer.to}${transfer.amount}`;
    return CryptoUtil.hash(message + validator.address);
  }

  private async completeTransfer(transfer: BridgeTransfer): Promise<void> {
    try {
      const endpoint = transfer.toChain === 'pow' ? this.powEndpoint : this.posEndpoint;
      
      const transaction: Transaction = {
        id: CryptoUtil.hash(`bridge-${transfer.id}`),
        from: '0xBridge0000000000000000000000000000000000',
        to: transfer.to,
        amount: transfer.amount - transfer.fee,
        fee: BigInt(0),
        nonce: Date.now(),
        timestamp: Date.now(),
        signature: '',
        data: `bridge:${transfer.id}`,
      };
      
      const response = await axios.post(`${endpoint}/transaction`, {
        ...transaction,
        amount: transaction.amount.toString(),
        fee: transaction.fee.toString(),
      });
      
      if (response.data.success) {
        transfer.status = 'completed';
        transfer.targetBlockHeight = await this.getCurrentBlockHeight(transfer.toChain);
        this.emit('transfer:completed', transfer);
      } else {
        transfer.status = 'failed';
        this.emit('transfer:failed', transfer);
      }
    } catch (error) {
      console.error('Failed to complete transfer:', error);
      transfer.status = 'failed';
      this.emit('transfer:failed', transfer);
    }
    
    await this.saveTransfers();
  }

  private async getCurrentBlockHeight(chain: 'pow' | 'pos'): Promise<number> {
    try {
      const endpoint = chain === 'pow' ? this.powEndpoint : this.posEndpoint;
      const response = await axios.get(`${endpoint}/info`);
      return response.data.height;
    } catch (error) {
      console.error(`Failed to get block height for ${chain}:`, error);
      return 0;
    }
  }

  private async saveTransfers(): Promise<void> {
    const transfersData = Object.fromEntries(
      Array.from(this.transfers.entries()).map(([id, transfer]) => [
        id,
        {
          ...transfer,
          amount: transfer.amount.toString(),
          fee: transfer.fee.toString(),
          signatures: Object.fromEntries(transfer.signatures),
        },
      ])
    );
    
    await this.db.put('transfers', JSON.stringify(transfersData));
  }

  private startMonitoring(): void {
    setInterval(async () => {
      for (const [id, transfer] of this.transfers) {
        if (transfer.status === 'pending' || transfer.status === 'confirmed') {
          this.monitorTransfer(transfer);
        }
      }
    }, 30000);
  }

  async createAtomicSwap(
    initiator: string,
    participant: string,
    initiatorAmount: bigint,
    participantAmount: bigint,
    initiatorChain: 'pow' | 'pos',
    participantChain: 'pow' | 'pos',
    hashlock: string,
    timelock: number
  ): Promise<string> {
    const swapId = CryptoUtil.hash(`${initiator}${participant}${hashlock}${timelock}`);
    
    const swap = {
      id: swapId,
      initiator,
      participant,
      initiatorAmount,
      participantAmount,
      initiatorChain,
      participantChain,
      hashlock,
      timelock,
      secret: '',
      status: 'created',
      createdAt: Date.now(),
    };
    
    await this.db.put(`swap:${swapId}`, JSON.stringify({
      ...swap,
      initiatorAmount: initiatorAmount.toString(),
      participantAmount: participantAmount.toString(),
    }));
    
    this.emit('swap:created', swap);
    
    return swapId;
  }

  async redeemAtomicSwap(swapId: string, secret: string): Promise<boolean> {
    try {
      const swapData = await this.db.get(`swap:${swapId}`);
      const swap = JSON.parse(swapData);
      
      if (CryptoUtil.hash(secret) !== swap.hashlock) {
        throw new Error('Invalid secret');
      }
      
      if (Date.now() > swap.timelock) {
        throw new Error('Swap expired');
      }
      
      swap.secret = secret;
      swap.status = 'redeemed';
      
      await this.db.put(`swap:${swapId}`, JSON.stringify(swap));
      
      this.emit('swap:redeemed', { swapId, secret });
      
      return true;
    } catch (error) {
      console.error('Failed to redeem swap:', error);
      return false;
    }
  }

  getTransfer(transferId: string): BridgeTransfer | null {
    return this.transfers.get(transferId) || null;
  }

  getTransfers(status?: string): BridgeTransfer[] {
    const transfers = Array.from(this.transfers.values());
    return status
      ? transfers.filter(t => t.status === status)
      : transfers;
  }

  getBridgeStats(): {
    totalTransfers: number;
    pendingTransfers: number;
    completedTransfers: number;
    totalVolume: bigint;
    totalFees: bigint;
  } {
    let totalVolume = BigInt(0);
    let totalFees = BigInt(0);
    let pendingTransfers = 0;
    let completedTransfers = 0;
    
    this.transfers.forEach(transfer => {
      totalVolume += transfer.amount;
      totalFees += transfer.fee;
      
      if (transfer.status === 'pending' || transfer.status === 'confirmed') {
        pendingTransfers++;
      } else if (transfer.status === 'completed') {
        completedTransfers++;
      }
    });
    
    return {
      totalTransfers: this.transfers.size,
      pendingTransfers,
      completedTransfers,
      totalVolume,
      totalFees,
    };
  }

  async close(): Promise<void> {
    await this.db.close();
  }
}