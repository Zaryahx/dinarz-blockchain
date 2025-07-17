import { Command } from 'commander';
import { CryptoUtil } from '@dinarz/shared';
import * as fs from 'fs';
import chalk from 'chalk';
import ora from 'ora';
import prompts from 'prompts';
import * as api from '../api';

export const governanceCommand = new Command('governance')
  .description('Governance and supply management commands');

governanceCommand
  .command('mint')
  .description('Mint new DNZ tokens (owner only)')
  .requiredOption('-c, --chain <chain>', 'Chain to mint on (pow/pos)')
  .requiredOption('-a, --amount <amount>', 'Amount to mint in DNZ')
  .requiredOption('-r, --recipient <address>', 'Recipient address')
  .requiredOption('-m, --message <message>', 'Reason for minting')
  .option('-k, --keyfile <path>', 'Path to owner keyfile', './wallet.json')
  .action(async (options) => {
    const spinner = ora('Preparing mint transaction...').start();
    
    try {
      // Load owner wallet
      if (!fs.existsSync(options.keyfile)) {
        spinner.fail('Owner keyfile not found');
        console.log(chalk.yellow('Use "dinarz wallet create" to create a wallet'));
        return;
      }
      
      const walletData = JSON.parse(fs.readFileSync(options.keyfile, 'utf-8'));
      
      // Confirm action
      spinner.stop();
      const confirmation = await prompts({
        type: 'confirm',
        name: 'value',
        message: `Mint ${chalk.yellow(options.amount)} DNZ to ${chalk.cyan(options.recipient)} on ${chalk.blue(options.chain.toUpperCase())} chain?`,
        initial: false,
      });
      
      if (!confirmation.value) {
        console.log(chalk.yellow('Minting cancelled'));
        return;
      }
      
      spinner.start('Minting tokens...');
      
      const result = await api.mintTokens(
        options.chain as 'pow' | 'pos',
        options.amount,
        options.recipient,
        options.message,
        walletData.address
      );
      
      spinner.succeed('Tokens minted successfully!');
      
      console.log(chalk.green('\n✓ Mint Transaction Details\n'));
      console.log(chalk.cyan('Transaction ID:'), result.transaction.id);
      console.log(chalk.cyan('Amount:'), options.amount, 'DNZ');
      console.log(chalk.cyan('Recipient:'), options.recipient);
      console.log(chalk.cyan('New Total Supply:'), result.newTotalSupply, 'DNZ');
      console.log(chalk.cyan('Reason:'), options.message);
      
    } catch (error) {
      spinner.fail('Minting failed');
      console.error(chalk.red(error));
    }
  });

governanceCommand
  .command('burn')
  .description('Burn DNZ tokens (owner only)')
  .requiredOption('-c, --chain <chain>', 'Chain to burn from (pow/pos)')
  .requiredOption('-a, --amount <amount>', 'Amount to burn in DNZ')
  .requiredOption('-m, --message <message>', 'Reason for burning')
  .option('-k, --keyfile <path>', 'Path to owner keyfile', './wallet.json')
  .action(async (options) => {
    const spinner = ora('Preparing burn transaction...').start();
    
    try {
      // Load owner wallet
      if (!fs.existsSync(options.keyfile)) {
        spinner.fail('Owner keyfile not found');
        console.log(chalk.yellow('Use "dinarz wallet create" to create a wallet'));
        return;
      }
      
      const walletData = JSON.parse(fs.readFileSync(options.keyfile, 'utf-8'));
      
      // Confirm action
      spinner.stop();
      const confirmation = await prompts({
        type: 'confirm',
        name: 'value',
        message: `Burn ${chalk.red(options.amount)} DNZ from ${chalk.blue(options.chain.toUpperCase())} chain?`,
        initial: false,
      });
      
      if (!confirmation.value) {
        console.log(chalk.yellow('Burning cancelled'));
        return;
      }
      
      spinner.start('Burning tokens...');
      
      const result = await api.burnTokens(
        options.chain as 'pow' | 'pos',
        options.amount,
        options.message,
        walletData.address
      );
      
      spinner.succeed('Tokens burned successfully!');
      
      console.log(chalk.green('\n✓ Burn Transaction Details\n'));
      console.log(chalk.cyan('Transaction ID:'), result.transaction.id);
      console.log(chalk.cyan('Amount:'), chalk.red(options.amount + ' DNZ'));
      console.log(chalk.cyan('New Total Supply:'), result.newTotalSupply, 'DNZ');
      console.log(chalk.cyan('Reason:'), options.message);
      
    } catch (error) {
      spinner.fail('Burning failed');
      console.error(chalk.red(error));
    }
  });

governanceCommand
  .command('owner')
  .description('View current owner address')
  .requiredOption('-c, --chain <chain>', 'Chain to query (pow/pos)')
  .action(async (options) => {
    const spinner = ora('Fetching owner information...').start();
    
    try {
      const owner = await api.getOwner(options.chain as 'pow' | 'pos');
      
      spinner.succeed('Owner information retrieved');
      
      console.log(chalk.green('\n✓ Chain Ownership\n'));
      console.log(chalk.cyan('Chain:'), options.chain.toUpperCase());
      console.log(chalk.cyan('Owner Address:'), chalk.yellow(owner));
      
    } catch (error) {
      spinner.fail('Failed to fetch owner');
      console.error(chalk.red(error));
    }
  });

governanceCommand
  .command('transfer-ownership')
  .description('Transfer ownership to new address (owner only)')
  .requiredOption('-c, --chain <chain>', 'Chain to transfer ownership (pow/pos)')
  .requiredOption('-n, --new-owner <address>', 'New owner address')
  .option('-k, --keyfile <path>', 'Path to current owner keyfile', './wallet.json')
  .action(async (options) => {
    const spinner = ora('Preparing ownership transfer...').start();
    
    try {
      // Load owner wallet
      if (!fs.existsSync(options.keyfile)) {
        spinner.fail('Owner keyfile not found');
        return;
      }
      
      const walletData = JSON.parse(fs.readFileSync(options.keyfile, 'utf-8'));
      
      // Confirm action
      spinner.stop();
      console.log(chalk.red('\n⚠️  WARNING: This action is irreversible!\n'));
      
      const confirmation = await prompts({
        type: 'confirm',
        name: 'value',
        message: `Transfer ownership of ${chalk.blue(options.chain.toUpperCase())} chain to ${chalk.yellow(options.newOwner)}?`,
        initial: false,
      });
      
      if (!confirmation.value) {
        console.log(chalk.yellow('Transfer cancelled'));
        return;
      }
      
      // Double confirmation
      const doubleConfirm = await prompts({
        type: 'text',
        name: 'value',
        message: `Type "${chalk.red('TRANSFER')}" to confirm:`,
      });
      
      if (doubleConfirm.value !== 'TRANSFER') {
        console.log(chalk.yellow('Transfer cancelled'));
        return;
      }
      
      spinner.start('Transferring ownership...');
      
      await api.transferOwnership(
        options.chain as 'pow' | 'pos',
        options.newOwner,
        walletData.address
      );
      
      spinner.succeed('Ownership transferred successfully!');
      
      console.log(chalk.green('\n✓ Ownership Transfer Complete\n'));
      console.log(chalk.cyan('Chain:'), options.chain.toUpperCase());
      console.log(chalk.cyan('Previous Owner:'), walletData.address);
      console.log(chalk.cyan('New Owner:'), chalk.yellow(options.newOwner));
      
    } catch (error) {
      spinner.fail('Transfer failed');
      console.error(chalk.red(error));
    }
  });

governanceCommand
  .command('supply')
  .description('View current token supply')
  .requiredOption('-c, --chain <chain>', 'Chain to query (pow/pos/both)')
  .action(async (options) => {
    const spinner = ora('Fetching supply information...').start();
    
    try {
      let powSupply = BigInt(0);
      let posSupply = BigInt(0);
      
      if (options.chain === 'pow' || options.chain === 'both') {
        const powInfo = await api.getChainInfo('pow');
        powSupply = BigInt(powInfo.totalSupply);
      }
      
      if (options.chain === 'pos' || options.chain === 'both') {
        const posInfo = await api.getChainInfo('pos');
        posSupply = BigInt(posInfo.totalSupply);
      }
      
      spinner.succeed('Supply information retrieved');
      
      console.log(chalk.green('\n✓ Token Supply Information\n'));
      
      if (options.chain === 'pow' || options.chain === 'both') {
        console.log(chalk.cyan('POW Chain Supply:'), (powSupply / BigInt(10 ** 18)).toString(), 'DNZ');
      }
      
      if (options.chain === 'pos' || options.chain === 'both') {
        console.log(chalk.cyan('POS Chain Supply:'), (posSupply / BigInt(10 ** 18)).toString(), 'DNZ');
      }
      
      if (options.chain === 'both') {
        const totalSupply = powSupply + posSupply;
        console.log(chalk.cyan('Total Supply:'), chalk.yellow((totalSupply / BigInt(10 ** 18)).toString() + ' DNZ'));
        console.log(chalk.cyan('Initial Supply:'), '4,000,000,000 DNZ');
        console.log(chalk.cyan('Max Supply:'), '100,000,000,000 DNZ');
      }
      
    } catch (error) {
      spinner.fail('Failed to fetch supply');
      console.error(chalk.red(error));
    }
  });