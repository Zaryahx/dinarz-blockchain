import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { Wallet, CryptoUtil } from '@dinarz/shared';
import { api } from '../utils/api';
import * as fs from 'fs';

export const walletCommand = new Command('wallet')
  .description('Wallet management commands');

walletCommand
  .command('create')
  .description('Create a new wallet')
  .option('-s, --save <path>', 'Save keystore to file')
  .action(async (options) => {
    const spinner = ora('Creating new wallet...').start();
    
    try {
      const wallet = new Wallet();
      
      spinner.succeed('Wallet created successfully!');
      
      console.log(chalk.green('\n✓ New Wallet Created\n'));
      console.log(chalk.cyan('Address:'), wallet.getAddress());
      console.log(chalk.cyan('Public Key:'), wallet.getPublicKey());
      console.log(chalk.red('\nIMPORTANT: Save your private key securely!'));
      console.log(chalk.yellow('Private Key:'), wallet.getPrivateKey());
      
      if (options.save) {
        const password = await promptPassword('Enter password for keystore:');
        wallet.exportKeystore(password, options.save);
        console.log(chalk.green(`\nKeystore saved to: ${options.save}`));
      }
    } catch (error) {
      spinner.fail('Failed to create wallet');
      console.error(chalk.red(error));
    }
  });

walletCommand
  .command('balance <address>')
  .description('Check wallet balance')
  .option('-c, --chain <chain>', 'Specific chain (pow/pos/all)', 'all')
  .action(async (address, options) => {
    const spinner = ora('Fetching balance...').start();
    
    try {
      const balances = await api.getBalance(address);
      
      spinner.succeed('Balance fetched');
      
      const table = new Table({
        head: ['Chain', 'Balance'],
        colWidths: [10, 30],
      });
      
      if (options.chain === 'all' || options.chain === 'pow') {
        table.push(['POW', `${(parseFloat(balances.pow) / 1e18).toFixed(6)} DNZ`]);
      }
      
      if (options.chain === 'all' || options.chain === 'pos') {
        table.push(['POS', `${(parseFloat(balances.pos) / 1e18).toFixed(6)} DNZ`]);
      }
      
      if (options.chain === 'all') {
        const total = (parseFloat(balances.pow) + parseFloat(balances.pos)) / 1e18;
        table.push(['TOTAL', chalk.yellow(`${total.toFixed(6)} DNZ`)]);
      }
      
      console.log('\n' + table.toString());
    } catch (error) {
      spinner.fail('Failed to fetch balance');
      console.error(chalk.red(error));
    }
  });

walletCommand
  .command('send')
  .description('Send DNZ to another address')
  .requiredOption('-f, --from <privateKey>', 'Sender private key')
  .requiredOption('-t, --to <address>', 'Recipient address')
  .requiredOption('-a, --amount <amount>', 'Amount to send')
  .requiredOption('-c, --chain <chain>', 'Chain to use (pow/pos)')
  .action(async (options) => {
    const spinner = ora('Preparing transaction...').start();
    
    try {
      if (!CryptoUtil.validateAddress(options.to)) {
        throw new Error('Invalid recipient address');
      }
      
      const wallet = new Wallet(options.from);
      const amount = BigInt(Math.floor(parseFloat(options.amount) * 1e18));
      const fee = BigInt(1e15); // 0.001 DNZ
      
      const tx = wallet.createTransaction(
        options.to,
        amount,
        fee,
        Date.now()
      );
      
      spinner.text = 'Sending transaction...';
      
      const result = await api.sendTransaction(options.chain, {
        ...tx,
        amount: tx.amount.toString(),
        fee: tx.fee.toString(),
      });
      
      spinner.succeed('Transaction sent successfully!');
      console.log(chalk.green('\n✓ Transaction Details:'));
      console.log(chalk.cyan('TX ID:'), result.txId);
      console.log(chalk.cyan('Amount:'), options.amount, 'DNZ');
      console.log(chalk.cyan('To:'), options.to);
      console.log(chalk.cyan('Chain:'), options.chain.toUpperCase());
    } catch (error) {
      spinner.fail('Transaction failed');
      console.error(chalk.red(error));
    }
  });

walletCommand
  .command('import <keystore>')
  .description('Import wallet from keystore file')
  .action(async (keystorePath) => {
    try {
      const password = await promptPassword('Enter keystore password:');
      const wallet = Wallet.importKeystore(keystorePath, password);
      
      console.log(chalk.green('\n✓ Wallet imported successfully!'));
      console.log(chalk.cyan('Address:'), wallet.getAddress());
    } catch (error) {
      console.error(chalk.red('Failed to import wallet:'), error);
    }
  });

walletCommand
  .command('validate <address>')
  .description('Validate a wallet address')
  .action((address) => {
    const isValid = CryptoUtil.validateAddress(address);
    
    if (isValid) {
      console.log(chalk.green('✓ Valid Dinarz address'));
    } else {
      console.log(chalk.red('✗ Invalid Dinarz address'));
    }
  });

async function promptPassword(message: string): Promise<string> {
  const inquirer = await import('inquirer');
  const { password } = await inquirer.default.prompt([
    {
      type: 'password',
      name: 'password',
      message,
      mask: '*',
    },
  ]);
  return password;
}