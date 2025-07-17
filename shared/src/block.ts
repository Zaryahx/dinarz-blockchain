import { Block, BlockHeader, Transaction } from './types';
import { CryptoUtil } from './crypto';

export class BlockUtil {
  static createBlock(
    previousBlock: Block,
    transactions: Transaction[],
    chainId: 'pow' | 'pos',
    difficulty: number,
    minerAddress?: string
  ): Block {
    const header: BlockHeader = {
      version: 1,
      previousHash: previousBlock.hash,
      merkleRoot: CryptoUtil.merkleRoot(transactions),
      timestamp: Date.now(),
      difficulty,
      nonce: 0,
      height: previousBlock.header.height + 1,
      chainId,
    };

    const block: Block = {
      header,
      transactions,
      hash: '',
    };

    block.hash = this.calculateBlockHash(block);
    return block;
  }

  static calculateBlockHash(block: Block): string {
    const headerString = this.serializeHeader(block.header);
    return CryptoUtil.doubleHash(headerString);
  }

  static serializeHeader(header: BlockHeader): string {
    return `${header.version}${header.previousHash}${header.merkleRoot}${header.timestamp}${header.difficulty}${header.nonce}${header.height}${header.chainId}`;
  }

  static validateBlock(block: Block, previousBlock: Block): boolean {
    if (block.header.previousHash !== previousBlock.hash) {
      return false;
    }

    if (block.header.height !== previousBlock.header.height + 1) {
      return false;
    }

    if (block.hash !== this.calculateBlockHash(block)) {
      return false;
    }

    const merkleRoot = CryptoUtil.merkleRoot(block.transactions);
    if (block.header.merkleRoot !== merkleRoot) {
      return false;
    }

    for (const tx of block.transactions) {
      if (!CryptoUtil.verifyTransaction(tx)) {
        return false;
      }
    }

    return true;
  }

  static createGenesisBlock(chainId: 'pow' | 'pos', genesisAddress: string): Block {
    const genesisTx: Transaction = {
      id: CryptoUtil.hash('genesis'),
      from: '0x0000000000000000000000000000000000000000',
      to: genesisAddress,
      amount: BigInt(400_000_000) * BigInt(10 ** 18),
      fee: BigInt(0),
      nonce: 0,
      timestamp: Date.now(),
      signature: '',
      data: 'Genesis Block',
    };

    const header: BlockHeader = {
      version: 1,
      previousHash: '0000000000000000000000000000000000000000000000000000000000000000',
      merkleRoot: CryptoUtil.merkleRoot([genesisTx]),
      timestamp: Date.now(),
      difficulty: 1,
      nonce: 0,
      height: 0,
      chainId,
    };

    const block: Block = {
      header,
      transactions: [genesisTx],
      hash: '',
    };

    block.hash = this.calculateBlockHash(block);
    return block;
  }

  static getDifficulty(block: Block): bigint {
    const target = BigInt(2) ** BigInt(256) / BigInt(block.header.difficulty);
    return target;
  }

  static checkProofOfWork(block: Block): boolean {
    if (block.header.chainId !== 'pow') return false;
    
    const headerString = this.serializeHeader(block.header);
    const hash = CryptoUtil.kawpowHash(headerString.slice(0, -block.header.nonce.toString().length), block.header.nonce);
    const hashBigInt = BigInt('0x' + hash);
    const target = this.getDifficulty(block);
    
    return hashBigInt <= target;
  }
}