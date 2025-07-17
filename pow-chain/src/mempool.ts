import { Transaction } from '@dinarz/shared';

export class Mempool {
  private transactions: Map<string, Transaction> = new Map();
  private maxSize: number = 5000;
  private priorityIndex: Map<bigint, Set<string>> = new Map();

  addTransaction(transaction: Transaction): boolean {
    if (this.transactions.has(transaction.id)) {
      return false;
    }

    if (this.transactions.size >= this.maxSize) {
      this.evictLowestFeeTransaction();
    }

    this.transactions.set(transaction.id, transaction);
    this.addToPriorityIndex(transaction);
    return true;
  }

  removeTransaction(txId: string): boolean {
    const tx = this.transactions.get(txId);
    if (!tx) return false;

    this.transactions.delete(txId);
    this.removeFromPriorityIndex(tx);
    return true;
  }

  getTransaction(txId: string): Transaction | null {
    return this.transactions.get(txId) || null;
  }

  getTransactions(limit?: number): Transaction[] {
    const sortedTxs = Array.from(this.transactions.values())
      .sort((a, b) => {
        const feePerByteA = a.fee / BigInt(JSON.stringify(a).length);
        const feePerByteB = b.fee / BigInt(JSON.stringify(b).length);
        
        if (feePerByteB > feePerByteA) return 1;
        if (feePerByteB < feePerByteA) return -1;
        return b.timestamp - a.timestamp;
      });

    return limit ? sortedTxs.slice(0, limit) : sortedTxs;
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

  clear(): void {
    this.transactions.clear();
    this.priorityIndex.clear();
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
}