import { CryptoUtil } from './crypto';
import { Transaction, WalletKeyPair } from './types';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export class Wallet {
  private keyPair: WalletKeyPair;
  private balance: Map<string, bigint> = new Map();

  constructor(privateKey?: string) {
    if (privateKey) {
      this.keyPair = this.importPrivateKey(privateKey);
    } else {
      this.keyPair = CryptoUtil.generateKeyPair();
    }
  }

  private importPrivateKey(privateKey: string): WalletKeyPair {
    const publicKey = this.derivePublicKey(privateKey);
    const address = CryptoUtil.publicKeyToAddress(publicKey);
    return { privateKey, publicKey, address };
  }

  private derivePublicKey(privateKey: string): string {
    const EC = require('elliptic').ec;
    const ec = new EC('secp256k1');
    const key = ec.keyFromPrivate(privateKey);
    return key.getPublic('hex');
  }

  getAddress(): string {
    return this.keyPair.address;
  }

  getPublicKey(): string {
    return this.keyPair.publicKey;
  }

  getPrivateKey(): string {
    return this.keyPair.privateKey;
  }

  getBalance(chainId: 'pow' | 'pos'): bigint {
    return this.balance.get(chainId) || BigInt(0);
  }

  updateBalance(chainId: 'pow' | 'pos', balance: bigint): void {
    this.balance.set(chainId, balance);
  }

  createTransaction(
    to: string,
    amount: bigint,
    fee: bigint,
    nonce: number,
    data?: string
  ): Transaction {
    const unsignedTx = {
      from: this.keyPair.address,
      to,
      amount,
      fee,
      nonce,
      timestamp: Date.now(),
      data,
    };

    return CryptoUtil.signTransaction(unsignedTx, this.keyPair.privateKey);
  }

  exportKeystore(password: string, outputPath: string): void {
    const salt = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
    
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    let encrypted = cipher.update(this.keyPair.privateKey, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const keystore = {
      version: 1,
      address: this.keyPair.address,
      crypto: {
        cipher: 'aes-256-cbc',
        ciphertext: encrypted,
        salt: salt.toString('hex'),
        iv: iv.toString('hex'),
        kdf: 'pbkdf2',
        kdfparams: {
          iterations: 100000,
          keylen: 32,
          digest: 'sha256',
        },
      },
    };

    fs.writeFileSync(outputPath, JSON.stringify(keystore, null, 2));
  }

  static importKeystore(keystorePath: string, password: string): Wallet {
    const keystoreContent = fs.readFileSync(keystorePath, 'utf8');
    const keystore = JSON.parse(keystoreContent);

    const salt = Buffer.from(keystore.crypto.salt, 'hex');
    const iv = Buffer.from(keystore.crypto.iv, 'hex');
    const key = crypto.pbkdf2Sync(
      password,
      salt,
      keystore.crypto.kdfparams.iterations,
      keystore.crypto.kdfparams.keylen,
      keystore.crypto.kdfparams.digest
    );

    const decipher = crypto.createDecipheriv(keystore.crypto.cipher, key, iv);
    let decrypted = decipher.update(keystore.crypto.ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return new Wallet(decrypted);
  }

  generateMnemonic(): string[] {
    const entropy = crypto.randomBytes(16);
    const wordlist = this.getWordlist();
    const mnemonic: string[] = [];
    
    const bits = entropy.toString('hex').split('').map(c => 
      parseInt(c, 16).toString(2).padStart(4, '0')
    ).join('');
    
    const checksum = crypto.createHash('sha256').update(entropy).digest();
    const checksumBits = checksum.toString('hex')[0];
    const totalBits = bits + parseInt(checksumBits, 16).toString(2).padStart(4, '0');
    
    for (let i = 0; i < totalBits.length; i += 11) {
      const index = parseInt(totalBits.slice(i, i + 11), 2);
      if (index < wordlist.length) {
        mnemonic.push(wordlist[index]);
      }
    }
    
    return mnemonic;
  }

  private getWordlist(): string[] {
    return [
      'abandon', 'ability', 'able', 'about', 'above', 'absent', 'absorb', 'abstract',
      'absurd', 'abuse', 'access', 'accident', 'account', 'accuse', 'achieve', 'acid',
    ];
  }

  static fromMnemonic(mnemonic: string[]): Wallet {
    const seed = crypto.createHash('sha512').update(mnemonic.join(' ')).digest();
    const privateKey = seed.slice(0, 32).toString('hex');
    return new Wallet(privateKey);
  }
}