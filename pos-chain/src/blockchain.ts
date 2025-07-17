import { Block, Transaction, CONSTANTS, BlockUtil, CryptoUtil, ValidatorInfo } from '@dinarz/shared';
import { Level } from 'level';
import { EventEmitter } from 'events';
import { ValidatorManager } from './validator';
import { SmartContractEngine } from './smart-contracts';
import { Mempool } from './mempool';

export class POSBlockchain extends EventEmitter {
  private db: Level<string, string>;
  private chain: Block[] = [];
  private validatorManager: ValidatorManager;
  private contractEngine: SmartContractEngine;
  private mempool: Mempool;
  private blockReward: bigint = CONSTANTS.POS_BLOCK_REWARD;
  private blockTime: number = CONSTANTS.POS_BLOCK_TIME;
  private lastBlockTime: number = Date.now();
  private totalMinted: bigint = BigInt(0);
  private ownerAddress: string = CONSTANTS.OWNER_ADDRESS;

  constructor(dbPath: string) {
    super();
    this.db = new Level(dbPath, { valueEncoding: 'json' });
    this.validatorManager = new ValidatorManager();
    this.contractEngine = new SmartContractEngine();
    this.mempool = new Mempool();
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

      await this.contractEngine.initialize();
      this.startBlockProduction();
    } catch (error) {
      console.error('Failed to initialize blockchain:', error);
      throw error;
    }
  }

  private createGenesisBlock(): Block {
    const genesisAddress = 'DZGenesisAddressPOS1234567890';
    const genesisValidator = 'DZGenesisValidatorPOS1234567890';
    
    this.validatorManager.registerValidator(genesisValidator, CONSTANTS.MIN_VALIDATOR_STAKE);
    
    return BlockUtil.createGenesisBlock('pos', genesisAddress);
  }

  private async loadChain(): Promise<void> {
    try {
      const chainData = await this.db.get('chain');
      this.chain = JSON.parse(chainData);
      
      for (let i = 0; i < this.chain.length; i++) {
        this.chain[i] = this.deserializeBlock(this.chain[i]);
      }

      const validatorsData = await this.db.get('validators');
      const validators = JSON.parse(validatorsData);
      
      for (const [address, validator] of Object.entries(validators)) {
        this.validatorManager.registerValidator(
          address,
          BigInt((validator as any).stake)
        );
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
        
        if (!this.validateBlockProducer(block)) {
          console.error('Invalid block producer');
          return false;
        }
      }
      
      this.chain.push(block);
      
      for (const tx of block.transactions) {
        this.mempool.removeTransaction(tx.id);
        
        if (tx.data && tx.data.startsWith('contract:')) {
          await this.contractEngine.processTransaction(tx);
        }
      }
      
      await this.saveChain();
      this.emit('block:added', block);
      
      const slashedValidators = this.validatorManager.checkValidatorLiveness(
        block.header.height,
        1000
      );
      
      if (slashedValidators.length > 0) {
        console.log(`Slashed validators for inactivity: ${slashedValidators.join(', ')}`);
      }
      
      return true;
    } catch (error) {
      console.error('Failed to add block:', error);
      return false;
    }
  }

  private validateBlockProducer(block: Block): boolean {
    const expectedProducer = this.validatorManager.selectBlockProducer(
      block.header.previousHash,
      block.header.height
    );
    
    if (!expectedProducer) {
      return false;
    }
    
    const coinbaseTx = block.transactions.find(tx => 
      tx.from === '0x0000000000000000000000000000000000000000'
    );
    
    return coinbaseTx?.to === expectedProducer;
  }

  private async saveChain(): Promise<void> {
    const serializedChain = this.chain.map(block => this.serializeBlock(block));
    await this.db.put('chain', JSON.stringify(serializedChain));
    
    const validators = Object.fromEntries(
      Array.from(this.validatorManager.getAllValidators().entries()).map(
        ([address, validator]) => [
          address,
          {
            ...validator,
            stake: validator.stake.toString(),
            totalRewards: validator.totalRewards.toString(),
            delegators: Object.fromEntries(
              Array.from(validator.delegators.entries()).map(
                ([delegator, amount]) => [delegator, amount.toString()]
              )
            ),
          },
        ]
      )
    );
    
    await this.db.put('validators', JSON.stringify(validators));
  }

  private startBlockProduction(): void {
    setInterval(async () => {
      if (Date.now() - this.lastBlockTime >= this.blockTime * 1000) {
        await this.produceBlock();
        this.lastBlockTime = Date.now();
      }
    }, 100);
  }

  private async produceBlock(): Promise<void> {
    const latestBlock = this.getLatestBlock();
    const blockProducer = this.validatorManager.selectBlockProducer(
      latestBlock.hash,
      latestBlock.header.height + 1
    );
    
    if (!blockProducer) {
      console.log('No active validators to produce block');
      return;
    }
    
    const transactions = this.mempool.getTransactions(1000);
    
    const coinbaseTx: Transaction = {
      id: CryptoUtil.hash(`coinbase-${Date.now()}`),
      from: '0x0000000000000000000000000000000000000000',
      to: blockProducer,
      amount: BigInt(0),
      fee: BigInt(0),
      nonce: 0,
      timestamp: Date.now(),
      signature: '',
      data: 'Block Reward',
    };
    
    const allTransactions = [coinbaseTx, ...transactions];
    
    const newBlock = BlockUtil.createBlock(
      latestBlock,
      allTransactions,
      'pos',
      1,
      blockProducer
    );
    
    const rewards = this.validatorManager.distributeRewards(this.blockReward, blockProducer);
    
    for (const [address, reward] of rewards) {
      const rewardTx: Transaction = {
        id: CryptoUtil.hash(`reward-${address}-${Date.now()}`),
        from: '0x0000000000000000000000000000000000000000',
        to: address,
        amount: reward,
        fee: BigInt(0),
        nonce: 0,
        timestamp: Date.now(),
        signature: '',
        data: 'Staking Reward',
      };
      newBlock.transactions.push(rewardTx);
    }
    
    newBlock.header.merkleRoot = CryptoUtil.merkleRoot(newBlock.transactions);
    newBlock.hash = BlockUtil.calculateBlockHash(newBlock);
    
    await this.addBlock(newBlock);
    
    this.validatorManager.updateValidatorActivity(blockProducer, newBlock.header.height);
    
    console.log(`Block ${newBlock.header.height} produced by ${blockProducer}`);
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
    
    if (transaction.data && transaction.data.startsWith('stake:')) {
      const [, action, ...params] = transaction.data.split(':');
      if (action === 'register') {
        return this.validatorManager.registerValidator(transaction.from, transaction.amount);
      } else if (action === 'delegate' && params[0]) {
        return this.validatorManager.delegate(transaction.from, params[0], transaction.amount);
      }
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

  getChainInfo(): {
    height: number;
    validators: number;
    activeValidators: number;
    totalStaked: bigint;
    blockTime: number;
    blockReward: bigint;
    totalSupply: bigint;
  } {
    const latestBlock = this.getLatestBlock();
    const validators = this.validatorManager.getValidators();
    const activeValidators = validators.filter((v: ValidatorInfo) => v.status === 'active').length;
    
    return {
      height: latestBlock.header.height,
      validators: validators.length,
      activeValidators,
      totalStaked: this.validatorManager.getTotalStaked(),
      blockTime: this.blockTime,
      blockReward: this.blockReward,
      totalSupply: this.calculateTotalSupply(),
    };
  }

  getValidatorManager(): ValidatorManager {
    return this.validatorManager;
  }

  private calculateTotalSupply(): bigint {
    const genesisSupply = BigInt(400_000_000) * BigInt(10 ** 18);
    const stakedRewards = BigInt(this.chain.length - 1) * this.blockReward;
    return genesisSupply + stakedRewards + this.totalMinted;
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

  getSmartContractEngine(): SmartContractEngine {
    return this.contractEngine;
  }

  getMempool(): Transaction[] {
    return this.mempool.getTransactions();
  }

  async close(): Promise<void> {
    await this.db.close();
  }
}