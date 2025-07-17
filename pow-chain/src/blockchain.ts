import { Block, Transaction, CONSTANTS, BlockUtil, CryptoUtil } from '@dinarz/shared';
import { Level } from 'level';
import { EventEmitter } from 'events';
import { DifficultyAdjuster } from './difficulty';
import { Mempool } from './mempool';

export class POWBlockchain extends EventEmitter {
  private db: Level<string, string>;
  private chain: Block[] = [];
  private currentDifficulty: number = 1;
  private mempool: Mempool;
  private difficultyAdjuster: DifficultyAdjuster;
  private miningReward: bigint = CONSTANTS.POW_BLOCK_REWARD;
  private isMining: boolean = false;
  private miningCancelled: boolean = false;
  private totalMinted: bigint = BigInt(0);
  private ownerAddress: string = CONSTANTS.OWNER_ADDRESS;

  constructor(dbPath: string) {
    super();
    this.db = new Level(dbPath, { valueEncoding: 'json' });
    this.mempool = new Mempool();
    this.difficultyAdjuster = new DifficultyAdjuster();
  }

  async initialize(): Promise<void> {
    try {
      await this.db.open();
      await this.loadChain();
      
      // Load total minted amount
      try {
        const mintedStr = await this.db.get('totalMinted');
        this.totalMinted = BigInt(mintedStr);
      } catch (error) {
        // First time, no minted amount yet
        this.totalMinted = BigInt(0);
      }
      
      if (this.chain.length === 0) {
        const genesisBlock = this.createGenesisBlock();
        await this.addBlock(genesisBlock);
      }
      
      this.currentDifficulty = this.difficultyAdjuster.calculateDifficulty(
        this.chain,
        this.getLatestBlock()
      );
    } catch (error) {
      console.error('Failed to initialize blockchain:', error);
      throw error;
    }
  }

  private createGenesisBlock(): Block {
    const genesisAddress = 'DZGenesisAddressPOW1234567890';
    return BlockUtil.createGenesisBlock('pow', genesisAddress);
  }

  private async loadChain(): Promise<void> {
    try {
      const chainData = await this.db.get('chain');
      this.chain = JSON.parse(chainData);
      
      for (let i = 0; i < this.chain.length; i++) {
        this.chain[i] = this.deserializeBlock(this.chain[i]);
      }
    } catch (error) {
      if ((error as any).code !== 'LEVEL_NOT_FOUND') {
        throw error;
      }
    }
  }

  private deserializeBlock(blockData: any): Block {
    return {
      ...blockData,
      transactions: blockData.transactions.map((tx: any) => ({
        ...tx,
        amount: BigInt(tx.amount),
        fee: BigInt(tx.fee),
      })),
    };
  }

  private serializeBlock(block: Block): any {
    return {
      ...block,
      transactions: block.transactions.map(tx => ({
        ...tx,
        amount: tx.amount.toString(),
        fee: tx.fee.toString(),
      })),
    };
  }

  async addBlock(block: Block): Promise<boolean> {
    try {
      if (this.chain.length > 0) {
        const previousBlock = this.getLatestBlock();
        if (!BlockUtil.validateBlock(block, previousBlock)) {
          console.error('Invalid block');
          return false;
        }
        
        if (!BlockUtil.checkProofOfWork(block)) {
          console.error('Invalid proof of work');
          return false;
        }
      }
      
      this.chain.push(block);
      
      block.transactions.forEach(tx => {
        this.mempool.removeTransaction(tx.id);
      });
      
      await this.saveChain();
      this.emit('block:added', block);
      
      if (block.header.height % CONSTANTS.DIFFICULTY_ADJUSTMENT_INTERVAL === 0) {
        this.currentDifficulty = this.difficultyAdjuster.calculateDifficulty(
          this.chain,
          block
        );
      }
      
      return true;
    } catch (error) {
      console.error('Failed to add block:', error);
      return false;
    }
  }

  private async saveChain(): Promise<void> {
    const serializedChain = this.chain.map(block => this.serializeBlock(block));
    await this.db.put('chain', JSON.stringify(serializedChain));
  }

  getLatestBlock(): Block {
    return this.chain[this.chain.length - 1];
  }

  getBlockByHeight(height: number): Block | null {
    return this.chain[height] || null;
  }

  getBlockByHash(hash: string): Block | null {
    return this.chain.find(block => block.hash === hash) || null;
  }

  addTransaction(transaction: Transaction): boolean {
    if (!CryptoUtil.verifyTransaction(transaction)) {
      console.error('Invalid transaction signature');
      return false;
    }
    
    const balance = this.getBalance(transaction.from);
    const totalCost = transaction.amount + transaction.fee;
    
    if (balance < totalCost) {
      console.error('Insufficient balance');
      return false;
    }
    
    this.mempool.addTransaction(transaction);
    this.emit('transaction:added', transaction);
    return true;
  }

  getBalance(address: string): bigint {
    let balance = BigInt(0);
    
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        if (tx.to === address) {
          balance += tx.amount;
        }
        if (tx.from === address) {
          balance -= tx.amount + tx.fee;
        }
      }
    }
    
    return balance;
  }

  async mineBlock(minerAddress: string): Promise<Block | null> {
    if (this.isMining) {
      console.log('Already mining');
      return null;
    }
    
    this.isMining = true;
    this.miningCancelled = false;
    
    try {
      const transactions = this.mempool.getTransactions(100);
      
      const coinbaseTx: Transaction = {
        id: CryptoUtil.hash(`coinbase-${Date.now()}`),
        from: '0x0000000000000000000000000000000000000000',
        to: minerAddress,
        amount: this.miningReward,
        fee: BigInt(0),
        nonce: 0,
        timestamp: Date.now(),
        signature: '',
        data: 'Coinbase',
      };
      
      const allTransactions = [coinbaseTx, ...transactions];
      const previousBlock = this.getLatestBlock();
      
      const newBlock = BlockUtil.createBlock(
        previousBlock,
        allTransactions,
        'pow',
        this.currentDifficulty,
        minerAddress
      );
      
      console.log(`Mining block ${newBlock.header.height} with difficulty ${this.currentDifficulty}`);
      
      const minedBlock = await this.performMining(newBlock);
      
      if (minedBlock && !this.miningCancelled) {
        await this.addBlock(minedBlock);
        console.log(`Block ${minedBlock.header.height} mined! Hash: ${minedBlock.hash}`);
        return minedBlock;
      }
      
      return null;
    } finally {
      this.isMining = false;
    }
  }

  private async performMining(block: Block): Promise<Block | null> {
    const target = BlockUtil.getDifficulty(block);
    let nonce = 0;
    const startTime = Date.now();
    
    while (!this.miningCancelled) {
      block.header.nonce = nonce;
      block.hash = BlockUtil.calculateBlockHash(block);
      
      if (this.checkMiningTarget(block.hash, target)) {
        const endTime = Date.now();
        const hashRate = BigInt(nonce) * BigInt(1000) / BigInt(endTime - startTime);
        this.emit('mining:success', { block, hashRate });
        return block;
      }
      
      if (nonce % 10000 === 0) {
        this.emit('mining:hashrate', {
          nonce,
          hashRate: BigInt(nonce) * BigInt(1000) / BigInt(Date.now() - startTime),
        });
        
        await new Promise(resolve => setImmediate(resolve));
      }
      
      nonce++;
    }
    
    return null;
  }

  private checkMiningTarget(hash: string, target: bigint): boolean {
    const hashBigInt = BigInt('0x' + hash);
    return hashBigInt <= target;
  }

  cancelMining(): void {
    this.miningCancelled = true;
  }

  getChainInfo(): {
    height: number;
    difficulty: number;
    hashrate: bigint;
    totalSupply: bigint;
    blockReward: bigint;
  } {
    const latestBlock = this.getLatestBlock();
    const blockTime = CONSTANTS.POW_BLOCK_TIME;
    const hashrate = BigInt(this.currentDifficulty) * BigInt(2 ** 32) / BigInt(blockTime);
    
    return {
      height: latestBlock.header.height,
      difficulty: this.currentDifficulty,
      hashrate,
      totalSupply: this.calculateTotalSupply(),
      blockReward: this.miningReward,
    };
  }

  private calculateTotalSupply(): bigint {
    const genesisSupply = BigInt(400_000_000) * BigInt(10 ** 18);
    const minedSupply = BigInt(this.chain.length - 1) * this.miningReward;
    return genesisSupply + minedSupply + this.totalMinted;
  }

  async mintTokens(amount: bigint, recipient: string, reason: string, signerAddress: string): Promise<Transaction | null> {
    // Only owner can mint
    if (signerAddress !== this.ownerAddress) {
      throw new Error('Only owner can mint new tokens');
    }

    // Check max supply limit
    const currentSupply = this.calculateTotalSupply();
    if (currentSupply + amount > CONSTANTS.MAX_SUPPLY) {
      throw new Error(`Minting would exceed max supply of ${CONSTANTS.MAX_SUPPLY / BigInt(10 ** 18)} DNZ`);
    }

    // Create mint transaction
    const mintTx: Transaction = {
      id: CryptoUtil.hash(`mint${recipient}${amount}${Date.now()}`),
      from: '0x0000000000000000000000000000000000000000', // Mint from zero address
      to: recipient,
      amount: amount,
      fee: BigInt(0),
      nonce: Date.now(),
      timestamp: Date.now(),
      signature: '', // Will be signed by owner
      type: 'mint',
      data: `mint:${reason}`
    };

    // Add to mempool for inclusion in next block
    this.mempool.addTransaction(mintTx);
    this.totalMinted += amount;
    
    // Save minted amount to database
    await this.db.put('totalMinted', this.totalMinted.toString());
    
    this.emit('tokens:minted', {
      amount: amount.toString(),
      recipient,
      reason,
      newTotalSupply: this.calculateTotalSupply().toString()
    });

    return mintTx;
  }

  async burnTokens(amount: bigint, reason: string, signerAddress: string): Promise<Transaction | null> {
    // Only owner can burn
    if (signerAddress !== this.ownerAddress) {
      throw new Error('Only owner can burn tokens');
    }

    // Create burn transaction
    const burnTx: Transaction = {
      id: CryptoUtil.hash(`burn${signerAddress}${amount}${Date.now()}`),
      from: signerAddress,
      to: '0x0000000000000000000000000000000000000000', // Burn to zero address
      amount: amount,
      fee: BigInt(0),
      nonce: Date.now(),
      timestamp: Date.now(),
      signature: '',
      type: 'burn',
      data: `burn:${reason}`
    };

    this.mempool.addTransaction(burnTx);
    
    this.emit('tokens:burned', {
      amount: amount.toString(),
      reason,
      newTotalSupply: this.calculateTotalSupply().toString()
    });

    return burnTx;
  }

  setOwner(newOwnerAddress: string, currentOwnerAddress: string): void {
    if (currentOwnerAddress !== this.ownerAddress) {
      throw new Error('Only current owner can change ownership');
    }
    this.ownerAddress = newOwnerAddress;
    this.emit('ownership:transferred', {
      from: currentOwnerAddress,
      to: newOwnerAddress
    });
  }

  getOwner(): string {
    return this.ownerAddress;
  }

  getMempool(): Transaction[] {
    return this.mempool.getTransactions();
  }

  async close(): Promise<void> {
    this.cancelMining();
    await this.db.close();
  }
}