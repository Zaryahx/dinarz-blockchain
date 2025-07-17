import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { api } from '../utils/api';

export const bridgeCommand = new Command('bridge')
  .description('Cross-chain bridge operations');

bridgeCommand
  .command('transfer')
  .description('Transfer DNZ between chains')
  .requiredOption('-f, --from <chain>', 'Source chain (pow/pos)')
  .requiredOption('-t, --to <chain>', 'Destination chain (pow/pos)')
  .requiredOption('-a, --amount <amount>', 'Amount to transfer')
  .requiredOption('-k, --key <privateKey>', 'Your private key')
  .action(async (options) => {
    const spinner = ora('Initiating bridge transfer...').start();
    
    try {
      if (options.from === options.to) {
        throw new Error('Source and destination must be different chains');
      }
      
      const amount = parseFloat(options.amount);
      const fee = amount * 0.001; // 0.1% fee
      
      const result = await api.bridgeTransfer({
        from: options.key, // Would derive address from key
        to: options.key, // Same address on other chain
        amount: (amount * 1e18).toString(),
        fromChain: options.from,
        toChain: options.to,
      });
      
      spinner.succeed('Bridge transfer initiated');
      
      console.log(chalk.green('\n✓ Transfer Details:'));
      console.log(chalk.cyan('Transfer ID:'), result.transferId);
      console.log(chalk.cyan('From:'), options.from.toUpperCase(), 'Chain');
      console.log(chalk.cyan('To:'), options.to.toUpperCase(), 'Chain');
      console.log(chalk.cyan('Amount:'), amount, 'DNZ');
      console.log(chalk.cyan('Bridge Fee:'), fee.toFixed(4), 'DNZ');
      console.log(chalk.cyan('You will receive:'), (amount - fee).toFixed(4), 'DNZ');
      console.log(chalk.yellow('\nEstimated time: ~5 minutes'));
    } catch (error) {
      spinner.fail('Failed to initiate transfer');
      console.error(chalk.red(error));
    }
  });

bridgeCommand
  .command('status <transferId>')
  .description('Check transfer status')
  .action(async (transferId) => {
    const spinner = ora('Fetching transfer status...').start();
    
    try {
      const transfer = await api.getTransferStatus(transferId);
      
      spinner.succeed('Transfer found');
      
      console.log(chalk.green('\n✓ Transfer Status\n'));
      console.log(chalk.cyan('ID:'), transfer.id);
      console.log(chalk.cyan('Status:'), getStatusColor(transfer.status));
      console.log(chalk.cyan('From:'), transfer.fromChain.toUpperCase(), '→', transfer.toChain.toUpperCase());
      console.log(chalk.cyan('Amount:'), (parseFloat(transfer.amount) / 1e18).toFixed(4), 'DNZ');
      console.log(chalk.cyan('Fee:'), (parseFloat(transfer.fee) / 1e18).toFixed(4), 'DNZ');
      
      if (transfer.status === 'completed') {
        console.log(chalk.cyan('Completed at:'), 'Block #' + transfer.targetBlockHeight);
      } else if (transfer.status === 'confirmed') {
        console.log(chalk.cyan('Signatures:'), transfer.signatures.size, '/', Math.ceil(transfer.validators.length * 2 / 3));
      }
    } catch (error) {
      spinner.fail('Failed to fetch transfer status');
      console.error(chalk.red(error));
    }
  });

bridgeCommand
  .command('history')
  .description('View transfer history')
  .option('-l, --limit <number>', 'Number of transfers to show', '10')
  .action(async (options) => {
    const spinner = ora('Fetching transfer history...').start();
    
    try {
      const transfers = await api.getBridgeTransfers();
      
      spinner.succeed(`Found ${transfers.length} transfers`);
      
      const table = new Table({
        head: ['ID', 'From → To', 'Amount', 'Status', 'Time'],
        colWidths: [20, 15, 15, 12, 20],
      });
      
      transfers.slice(0, parseInt(options.limit)).forEach((transfer: any) => {
        table.push([
          transfer.id.substring(0, 16) + '...',
          `${transfer.fromChain} → ${transfer.toChain}`,
          (parseFloat(transfer.amount) / 1e18).toFixed(2),
          getStatusColor(transfer.status),
          new Date(transfer.timestamp).toLocaleString(),
        ]);
      });
      
      console.log('\n' + table.toString());
    } catch (error) {
      spinner.fail('Failed to fetch transfer history');
      console.error(chalk.red(error));
    }
  });

bridgeCommand
  .command('fees')
  .description('View current bridge fees')
  .action(() => {
    console.log(chalk.green('\n✓ Bridge Fee Structure\n'));
    console.log(chalk.cyan('Transfer Fee:'), '0.1% of transfer amount');
    console.log(chalk.cyan('Minimum Transfer:'), '1 DNZ');
    console.log(chalk.cyan('POW → POS Time:'), '~5 minutes (10 block confirmations)');
    console.log(chalk.cyan('POS → POW Time:'), '~5 minutes (100 block confirmations)');
    console.log(chalk.cyan('Validator Consensus:'), '14/21 validators required');
  });

function getStatusColor(status: string): string {
  switch (status) {
    case 'completed':
      return chalk.green(status);
    case 'confirmed':
      return chalk.yellow(status);
    case 'pending':
      return chalk.cyan(status);
    case 'failed':
      return chalk.red(status);
    default:
      return status;
  }
}