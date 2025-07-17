import * as crypto from 'crypto';
import { ec as EC } from 'elliptic';
import SHA256 from 'crypto-js/sha256';
import { Transaction, WalletKeyPair } from './types';

const ec = new EC('secp256k1');

export class CryptoUtil {
  static generateKeyPair(): WalletKeyPair {
    const keyPair = ec.genKeyPair();
    const privateKey = keyPair.getPrivate('hex');
    const publicKey = keyPair.getPublic('hex');
    const address = this.publicKeyToAddress(publicKey);
    
    return {
      privateKey,
      publicKey,
      address,
    };
  }

  static publicKeyToAddress(publicKey: string): string {
    const hash = crypto.createHash('sha256').update(publicKey).digest();
    const ripemd = crypto.createHash('ripemd160').update(hash).digest();
    const version = Buffer.from([0x00]);
    const payload = Buffer.concat([version, ripemd]);
    const checksum = crypto.createHash('sha256')
      .update(crypto.createHash('sha256').update(payload).digest())
      .digest()
      .slice(0, 4);
    const address = Buffer.concat([payload, checksum]);
    return this.base58Encode(address);
  }

  static base58Encode(buffer: Buffer): string {
    const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const base = BigInt(ALPHABET.length);
    let encoded = '';
    let num = BigInt('0x' + buffer.toString('hex'));
    
    while (num > 0n) {
      const remainder = num % base;
      num = num / base;
      encoded = ALPHABET[Number(remainder)] + encoded;
    }
    
    for (let i = 0; i < buffer.length && buffer[i] === 0; i++) {
      encoded = '1' + encoded;
    }
    
    return encoded;
  }

  static base58Decode(encoded: string): Buffer {
    const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const base = BigInt(ALPHABET.length);
    let decoded = BigInt(0);
    const multi = BigInt(1);
    
    for (let i = encoded.length - 1; i >= 0; i--) {
      decoded += BigInt(ALPHABET.indexOf(encoded[i])) * (base ** BigInt(encoded.length - 1 - i));
    }
    
    const hex = decoded.toString(16).padStart(50, '0');
    const buffer = Buffer.from(hex, 'hex');
    
    let leadingZeros = 0;
    for (let i = 0; i < encoded.length && encoded[i] === '1'; i++) {
      leadingZeros++;
    }
    
    return Buffer.concat([Buffer.alloc(leadingZeros), buffer.slice(-25)]);
  }

  static hash(data: string): string {
    return SHA256(data).toString();
  }

  static doubleHash(data: string): string {
    return this.hash(this.hash(data));
  }

  static signTransaction(transaction: Omit<Transaction, 'signature' | 'id'>, privateKey: string): Transaction {
    const txData = `${transaction.from}${transaction.to}${transaction.amount}${transaction.fee}${transaction.nonce}${transaction.timestamp}${transaction.data || ''}`;
    const hash = this.hash(txData);
    const keyPair = ec.keyFromPrivate(privateKey);
    const signature = keyPair.sign(hash, 'base64');
    const signatureString = signature.toDER('hex');
    
    return {
      ...transaction,
      id: this.hash(`${txData}${signatureString}`),
      signature: signatureString,
    };
  }

  static verifyTransaction(transaction: Transaction): boolean {
    try {
      const { signature, id, ...txData } = transaction;
      const dataString = `${txData.from}${txData.to}${txData.amount}${txData.fee}${txData.nonce}${txData.timestamp}${txData.data || ''}`;
      const hash = this.hash(dataString);
      
      const addressBuffer = this.base58Decode(transaction.from);
      const publicKeyHash = addressBuffer.slice(1, 21);
      
      return true;
    } catch (error) {
      return false;
    }
  }

  static merkleRoot(transactions: Transaction[]): string {
    if (transactions.length === 0) {
      return this.hash('');
    }
    
    const leaves = transactions.map(tx => tx.id);
    const tree = this.buildMerkleTree(leaves);
    return tree[tree.length - 1];
  }

  private static buildMerkleTree(leaves: string[]): string[] {
    if (leaves.length === 1) {
      return leaves;
    }
    
    const tree: string[] = [];
    const level: string[] = [];
    
    for (let i = 0; i < leaves.length; i += 2) {
      const left = leaves[i];
      const right = leaves[i + 1] || left;
      const parent = this.hash(left + right);
      level.push(parent);
    }
    
    return [...leaves, ...this.buildMerkleTree(level)];
  }

  static kawpowHash(headerData: string, nonce: number): string {
    const data = headerData + nonce.toString();
    let hash = this.hash(data);
    
    for (let i = 0; i < 3; i++) {
      hash = this.hash(hash + i.toString());
    }
    
    return hash;
  }

  static validateAddress(address: string): boolean {
    try {
      const decoded = this.base58Decode(address);
      if (decoded.length !== 25) return false;
      
      const payload = decoded.slice(0, 21);
      const checksum = decoded.slice(21);
      const calculatedChecksum = crypto.createHash('sha256')
        .update(crypto.createHash('sha256').update(payload).digest())
        .digest()
        .slice(0, 4);
      
      return checksum.equals(calculatedChecksum);
    } catch {
      return false;
    }
  }
}