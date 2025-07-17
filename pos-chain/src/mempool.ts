import { Transaction } from '@dinarz/shared';

export class Mempool {
  private transactions: Map<string, Transaction> = new Map();
  private maxSize: number = 10000;
  private priorityIndex: Map<bigint, Set<string>> = new Map();
  private contractQueue: Transaction[] = [];

  addTransaction(transaction: Transaction): boolean {
    if (this.transactions.has(transaction.id)) {
      return false;
    }

    if (this.transactions.size >= this.maxSize) {
      this.evictLowestFeeTransaction();
    }

    this.transactions.set(transaction.id, transaction);
    
    if (transaction.data && transaction.data.startsWith('contract:')) {
      this.contractQueue.push(transaction);
    } else {
      this.addToPriorityIndex(transaction);
    }
    
    return true;
  }

  removeTransaction(txId: string): boolean {
    const tx = this.transactions.get(txId);
    if (!tx) return false;

    this.transactions.delete(txId);
    
    if (tx.data && tx.data.startsWith('contract:')) {
      const index = this.contractQueue.findIndex(t => t.id === txId);
      if (index !== -1) {
        this.contractQueue.splice(index, 1);
      }
    } else {
      this.removeFromPriorityIndex(tx);
    }
    
    return true;
  }

  getTransaction(txId: string): Transaction | null {
    return this.transactions.get(txId) || null;
  }

  getTransactions(limit?: number): Transaction[] {
    const contractTxs = this.contractQueue.slice(0, Math.min(limit ? limit / 2 : 500, this.contractQueue.length));
    
    const regularTxs = Array.from(this.transactions.values())
      .filter(tx => !tx.data || !tx.data.startsWith('contract:'))
      .sort((a, b) => {
        const feePerByteA = a.fee / BigInt(JSON.stringify(a).length);
        const feePerByteB = b.fee / BigInt(JSON.stringify(b).length);
        
        if (feePerByteB > feePerByteA) return 1;
        if (feePerByteB < feePerByteA) return -1;
        return b.timestamp - a.timestamp;
      });

    const combinedTxs = [...contractTxs, ...regularTxs];
    return limit ? combinedTxs.slice(0, limit) : combinedTxs;
  }

  private addToPriorityIndex(transaction: Transaction): void {
    const fee = transaction.fee;
    if (!this.priorityIndex.has(fee)) {
      this.priorityIndex.set(fee, new Set());
    }
    this.priorityIndex.get(fee)!.add(transaction.id);
  }

  private removeFromPriorityIndex(transaction: Transaction): void {
    const fee = transaction.fee;
    const txSet = this.priorityIndex.get(fee);
    if (txSet) {
      txSet.delete(transaction.id);
      if (txSet.size === 0) {
        this.priorityIndex.delete(fee);
      }
    }
  }

  private evictLowestFeeTransaction(): void {
    const regularTxs = Array.from(this.transactions.values())
      .filter(tx => !tx.data || !tx.data.startsWith('contract:'));
    
    if (regularTxs.length === 0) return;
    
    const fees = Array.from(this.priorityIndex.keys()).sort((a, b) => 
      a < b ? -1 : a > b ? 1 : 0
    );
    
    if (fees.length === 0) return;

    const lowestFee = fees[0];
    const txIds = this.priorityIndex.get(lowestFee);
    if (txIds && txIds.size > 0) {
      const txIdToRemove = txIds.values().next().value;
      if (txIdToRemove) {
        this.removeTransaction(txIdToRemove);
      }
    }
  }

  getContractTransactions(): Transaction[] {
    return [...this.contractQueue];
  }

  clear(): void {
    this.transactions.clear();
    this.priorityIndex.clear();
    this.contractQueue = [];
  }

  size(): number {
    return this.transactions.size;
  }

  getTotalFees(): bigint {
    let total = BigInt(0);
    for (const tx of this.transactions.values()) {
      total += tx.fee;
    }
    return total;
  }

  getStats(): {
    size: number;
    contractTxCount: number;
    regularTxCount: number;
    totalFees: bigint;
    averageFee: bigint;
    oldestTx: number;
  } {
    const txs = Array.from(this.transactions.values());
    const totalFees = this.getTotalFees();
    const averageFee = txs.length > 0 ? totalFees / BigInt(txs.length) : BigInt(0);
    const oldestTx = txs.length > 0 
      ? Math.min(...txs.map(tx => tx.timestamp))
      : Date.now();

    return {
      size: this.transactions.size,
      contractTxCount: this.contractQueue.length,
      regularTxCount: this.transactions.size - this.contractQueue.length,
      totalFees,
      averageFee,
      oldestTx,
    };
  }

  filterTransactionsByAddress(address: string): Transaction[] {
    return Array.from(this.transactions.values()).filter(
      tx => tx.from === address || tx.to === address
    );
  }

  hasConflictingTransaction(transaction: Transaction): boolean {
    for (const tx of this.transactions.values()) {
      if (tx.from === transaction.from && tx.nonce === transaction.nonce) {
        return true;
      }
    }
    return false;
  }

  getTransactionsByType(type: 'regular' | 'contract' | 'stake'): Transaction[] {
    return Array.from(this.transactions.values()).filter(tx => {
      if (type === 'regular') {
        return !tx.data || (!tx.data.startsWith('contract:') && !tx.data.startsWith('stake:'));
      } else if (type === 'contract') {
        return tx.data && tx.data.startsWith('contract:');
      } else if (type === 'stake') {
        return tx.data && tx.data.startsWith('stake:');
      }
      return false;
    });
  }
}