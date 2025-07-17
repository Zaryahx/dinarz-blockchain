import { Wallet, CryptoUtil } from '@dinarz/shared';
import * as bip39 from 'bip39';
import HDKey from 'hdkey';
import { Level } from 'level';
import inquirer from 'inquirer';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import QRCode from 'qrcode';

class DinarzWallet {
  private db: Level<string, string>;
  private wallet: Wallet | null = null;
  private powEndpoint: string;
  private posEndpoint: string;

  constructor() {
    this.db = new Level('./wallet-data', { valueEncoding: 'json' });
    this.powEndpoint = process.env.POW_RPC_ENDPOINT || 'http://localhost:8334';
    this.posEndpoint = process.env.POS_RPC_ENDPOINT || 'http://localhost:9334';
  }

  async initialize(): Promise<void> {
    await this.db.open();
    console.log(chalk.yellow(`
╔══════════════════════════════════════╗
║       DINARZ WALLET v1.0.0           ║
║      Dual-Chain Cryptocurrency       ║
╚══════════════════════════════════════╝
    `));
  }

  async run(): Promise<void> {
    while (true) {
      const { action } = await inquirer.prompt([
        {
          type: 'list',
          name: 'action',
          message: 'What would you like to do?',
          choices: [
            'Create New Wallet',
            'Import Wallet',
            'View Balance',
            'Send Transaction',
            'Receive',
            'Export Keystore',
            'Exit',
          ],
        },
      ]);

      switch (action) {
        case 'Create New Wallet':
          await this.createWallet();
          break;
        case 'Import Wallet':
          await this.importWallet();
          break;
        case 'View Balance':
          await this.viewBalance();
          break;
        case 'Send Transaction':
          await this.sendTransaction();
          break;
        case 'Receive':
          await this.showReceiveAddress();
          break;
        case 'Export Keystore':
          await this.exportKeystore();
          break;
        case 'Exit':
          await this.db.close();
          process.exit(0);
      }
    }
  }

  private async createWallet(): Promise<void> {
    const mnemonic = bip39.generateMnemonic();
    const seed = await bip39.mnemonicToSeed(mnemonic);
    const hdkey = HDKey.fromMasterSeed(seed);
    const childKey = hdkey.derive("m/44'/0'/0'/0/0");
    
    this.wallet = new Wallet(childKey.privateKey!.toString('hex'));
    
    console.log(chalk.green('\n✓ New wallet created successfully!\n'));
    console.log(chalk.yellow('IMPORTANT: Save your mnemonic phrase securely!'));
    console.log(chalk.cyan('Mnemonic:'), mnemonic);
    console.log(chalk.cyan('Address:'), this.wallet.getAddress());
    console.log(chalk.red('\nNEVER share your mnemonic phrase with anyone!\n'));

    await this.saveWallet();
  }

  private async importWallet(): Promise<void> {
    const { importType } = await inquirer.prompt([
      {
        type: 'list',
        name: 'importType',
        message: 'How would you like to import?',
        choices: ['Mnemonic Phrase', 'Private Key', 'Keystore File'],
      },
    ]);

    switch (importType) {
      case 'Mnemonic Phrase':
        const { mnemonic } = await inquirer.prompt([
          {
            type: 'input',
            name: 'mnemonic',
            message: 'Enter your mnemonic phrase:',
          },
        ]);
        
        if (!bip39.validateMnemonic(mnemonic)) {
          console.log(chalk.red('Invalid mnemonic phrase!'));
          return;
        }
        
        const seed = await bip39.mnemonicToSeed(mnemonic);
        const hdkey = HDKey.fromMasterSeed(seed);
        const childKey = hdkey.derive("m/44'/0'/0'/0/0");
        this.wallet = new Wallet(childKey.privateKey!.toString('hex'));
        break;

      case 'Private Key':
        const { privateKey } = await inquirer.prompt([
          {
            type: 'password',
            name: 'privateKey',
            message: 'Enter your private key:',
          },
        ]);
        this.wallet = new Wallet(privateKey);
        break;

      case 'Keystore File':
        const { keystorePath, password } = await inquirer.prompt([
          {
            type: 'input',
            name: 'keystorePath',
            message: 'Enter keystore file path:',
          },
          {
            type: 'password',
            name: 'password',
            message: 'Enter keystore password:',
          },
        ]);
        this.wallet = Wallet.importKeystore(keystorePath, password);
        break;
    }

    if (this.wallet) {
      await this.saveWallet();
      console.log(chalk.green('\n✓ Wallet imported successfully!'));
      console.log(chalk.cyan('Address:'), this.wallet.getAddress());
    }
  }

  private async viewBalance(): Promise<void> {
    if (!this.wallet) {
      console.log(chalk.red('No wallet loaded!'));
      return;
    }

    try {
      const address = this.wallet.getAddress();
      
      const [powBalance, posBalance] = await Promise.all([
        this.getBalance(address, 'pow'),
        this.getBalance(address, 'pos'),
      ]);

      console.log(chalk.yellow('\n═══ WALLET BALANCE ═══'));
      console.log(chalk.cyan('Address:'), address);
      console.log(chalk.cyan('POW Chain:'), `${powBalance} DNZ`);
      console.log(chalk.cyan('POS Chain:'), `${posBalance} DNZ`);
      console.log(chalk.cyan('Total:'), `${powBalance + posBalance} DNZ\n`);
    } catch (error) {
      console.log(chalk.red('Error fetching balance:', (error as Error).message));
    }
  }

  private async getBalance(address: string, chain: 'pow' | 'pos'): Promise<number> {
    const endpoint = chain === 'pow' ? this.powEndpoint : this.posEndpoint;
    const response = await axios.get(`${endpoint}/balance/${address}`);
    return parseFloat(response.data.balance) / 1e18;
  }

  private async sendTransaction(): Promise<void> {
    if (!this.wallet) {
      console.log(chalk.red('No wallet loaded!'));
      return;
    }

    const { chain, to, amount } = await inquirer.prompt([
      {
        type: 'list',
        name: 'chain',
        message: 'Select chain:',
        choices: ['POW', 'POS'],
      },
      {
        type: 'input',
        name: 'to',
        message: 'Recipient address:',
        validate: (input) => CryptoUtil.validateAddress(input) || 'Invalid address',
      },
      {
        type: 'number',
        name: 'amount',
        message: 'Amount (DNZ):',
        validate: (input) => input > 0 || 'Amount must be positive',
      },
    ]);

    try {
      const tx = this.wallet.createTransaction(
        to,
        BigInt(Math.floor(amount * 1e18)),
        BigInt(1e15),
        Date.now(),
      );

      const endpoint = chain === 'POW' ? this.powEndpoint : this.posEndpoint;
      const response = await axios.post(`${endpoint}/transaction`, {
        ...tx,
        amount: tx.amount.toString(),
        fee: tx.fee.toString(),
      });

      if (response.data.success) {
        console.log(chalk.green('\n✓ Transaction sent successfully!'));
        console.log(chalk.cyan('Transaction ID:'), response.data.txId);
      } else {
        console.log(chalk.red('Transaction failed!'));
      }
    } catch (error) {
      console.log(chalk.red('Error sending transaction:', (error as Error).message));
    }
  }

  private async showReceiveAddress(): Promise<void> {
    if (!this.wallet) {
      console.log(chalk.red('No wallet loaded!'));
      return;
    }

    const address = this.wallet.getAddress();
    console.log(chalk.yellow('\n═══ RECEIVE DNZ ═══'));
    console.log(chalk.cyan('Your address:'), address);
    
    const qr = await QRCode.toString(address, { type: 'terminal' });
    console.log(qr);
  }

  private async exportKeystore(): Promise<void> {
    if (!this.wallet) {
      console.log(chalk.red('No wallet loaded!'));
      return;
    }

    const { password, outputPath } = await inquirer.prompt([
      {
        type: 'password',
        name: 'password',
        message: 'Enter password for keystore:',
      },
      {
        type: 'input',
        name: 'outputPath',
        message: 'Output file path:',
        default: './keystore.json',
      },
    ]);

    this.wallet.exportKeystore(password, outputPath);
    console.log(chalk.green(`\n✓ Keystore exported to ${outputPath}`));
  }

  private async saveWallet(): Promise<void> {
    if (!this.wallet) return;
    
    await this.db.put('wallet', JSON.stringify({
      address: this.wallet.getAddress(),
      publicKey: this.wallet.getPublicKey(),
    }));
  }

  async loadWallet(): Promise<void> {
    try {
      const walletData = await this.db.get('wallet');
      console.log(chalk.yellow('Wallet found in database'));
      console.log(chalk.cyan('Address:'), JSON.parse(walletData).address);
    } catch (error) {
      console.log(chalk.yellow('No wallet found in database'));
    }
  }
}

async function main() {
  const wallet = new DinarzWallet();
  await wallet.initialize();
  await wallet.loadWallet();
  await wallet.run();
}

main().catch(console.error);