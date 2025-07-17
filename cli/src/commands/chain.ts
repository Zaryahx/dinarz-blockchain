import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { api } from '../utils/api';

export const chainCommand = new Command('chain')
  .description('Blockchain information and statistics');

chainCommand
  .command('info')
  .description('Get blockchain information')
  .option('-c, --chain <chain>', 'Specific chain (pow/pos/all)', 'all')
  .action(async (options) => {
    const spinner = ora('Fetching chain information...').start();
    
    try {
      const table = new Table({
        head: ['Property', 'POW Chain', 'POS Chain'],
        colWidths: [20, 25, 25],
      });
      
      if (options.chain === 'all' || options.chain === 'pow') {
        const powInfo = await api.getChainInfo('pow');
        if (options.chain === 'pow') {
          displaySingleChainInfo('POW', powInfo);
        }
      }
      
      if (options.chain === 'all' || options.chain === 'pos') {
        const posInfo = await api.getChainInfo('pos');
        if (options.chain === 'pos') {
          displaySingleChainInfo('POS', posInfo);
        }
      }
      
      if (options.chain === 'all') {
        const [powInfo, posInfo] = await Promise.all([
          api.getChainInfo('pow'),
          api.getChainInfo('pos'),
        ]);
        
        table.push(
          ['Height', powInfo.height, posInfo.height],
          ['Difficulty', powInfo.difficulty, 'N/A'],
          ['Validators', 'N/A', posInfo.validators],
          ['Block Time', '2 min', '3 sec'],
          ['Block Reward', '800 DNZ', '200 DNZ'],
        );
        
        spinner.succeed('Chain information fetched');
        console.log('\n' + table.toString());
      }
    } catch (error) {
      spinner.fail('Failed to fetch chain information');
      console.error(chalk.red(error));
    }
  });

chainCommand
  .command('block <identifier>')
  .description('Get block information')
  .requiredOption('-c, --chain <chain>', 'Chain (pow/pos)')
  .action(async (identifier, options) => {
    const spinner = ora('Fetching block...').start();
    
    try {
      const block = await api.getBlock(options.chain, identifier);
      
      spinner.succeed('Block fetched');
      
      console.log(chalk.green('\n✓ Block Information\n'));
      console.log(chalk.cyan('Hash:'), block.hash);
      console.log(chalk.cyan('Height:'), block.header.height);
      console.log(chalk.cyan('Timestamp:'), new Date(block.header.timestamp).toLocaleString());
      console.log(chalk.cyan('Previous Hash:'), block.header.previousHash);
      console.log(chalk.cyan('Merkle Root:'), block.header.merkleRoot);
      console.log(chalk.cyan('Transactions:'), block.transactions.length);
      
      if (options.chain === 'pow') {
        console.log(chalk.cyan('Difficulty:'), block.header.difficulty);
        console.log(chalk.cyan('Nonce:'), block.header.nonce);
      }
    } catch (error) {
      spinner.fail('Failed to fetch block');
      console.error(chalk.red(error));
    }
  });

chainCommand
  .command('tx <txId>')
  .description('Get transaction information')
  .action(async (txId) => {
    const spinner = ora('Searching for transaction...').start();
    
    try {
      // Try both chains
      let tx = null;
      let chain = null;
      
      for (const c of ['pow', 'pos'] as const) {
        try {
          const result = await api.getTransaction(c, txId);
          if (result) {
            tx = result;
            chain = c;
            break;
          }
        } catch {
          continue;
        }
      }
      
      if (!tx) {
        throw new Error('Transaction not found');
      }
      
      spinner.succeed('Transaction found');
      
      console.log(chalk.green('\n✓ Transaction Information\n'));
      console.log(chalk.cyan('TX ID:'), tx.id);
      console.log(chalk.cyan('Chain:'), chain!.toUpperCase());
      console.log(chalk.cyan('From:'), tx.from);
      console.log(chalk.cyan('To:'), tx.to);
      console.log(chalk.cyan('Amount:'), (BigInt(tx.amount) / BigInt(1e18)).toString(), 'DNZ');
      console.log(chalk.cyan('Fee:'), (BigInt(tx.fee) / BigInt(1e18)).toString(), 'DNZ');
      console.log(chalk.cyan('Timestamp:'), new Date(tx.timestamp).toLocaleString());
    } catch (error) {
      spinner.fail('Failed to fetch transaction');
      console.error(chalk.red(error));
    }
  });

chainCommand
  .command('mempool')
  .description('View mempool transactions')
  .option('-c, --chain <chain>', 'Chain (pow/pos)', 'pow')
  .action(async (options) => {
    const spinner = ora('Fetching mempool...').start();
    
    try {
      const mempool = await api.getMempool(options.chain);
      
      spinner.succeed(`Mempool fetched: ${mempool.count} transactions`);
      
      if (mempool.count === 0) {
        console.log(chalk.yellow('\nMempool is empty'));
        return;
      }
      
      const table = new Table({
        head: ['TX ID', 'From', 'To', 'Amount', 'Fee'],
        colWidths: [20, 15, 15, 15, 15],
      });
      
      mempool.transactions.slice(0, 10).forEach((tx: any) => {
        table.push([
          tx.id.substring(0, 16) + '...',
          tx.from.substring(0, 10) + '...',
          tx.to.substring(0, 10) + '...',
          (parseFloat(tx.amount) / 1e18).toFixed(4),
          (parseFloat(tx.fee) / 1e18).toFixed(6),
        ]);
      });
      
      console.log('\n' + table.toString());
      
      if (mempool.count > 10) {
        console.log(chalk.gray(`\n... and ${mempool.count - 10} more transactions`));
      }
    } catch (error) {
      spinner.fail('Failed to fetch mempool');
      console.error(chalk.red(error));
    }
  });

function displaySingleChainInfo(chain: string, info: any): void {
  console.log(chalk.green(`\n✓ ${chain} Chain Information\n`));
  console.log(chalk.cyan('Height:'), info.height);
  console.log(chalk.cyan('Total Supply:'), info.totalSupply);
  
  if (chain === 'POW') {
    console.log(chalk.cyan('Difficulty:'), info.difficulty);
    console.log(chalk.cyan('Hashrate:'), (parseFloat(info.hashrate) / 1e12).toFixed(2), 'TH/s');
    console.log(chalk.cyan('Block Reward:'), '800 DNZ');
  } else {
    console.log(chalk.cyan('Validators:'), info.validators);
    console.log(chalk.cyan('Active Validators:'), info.activeValidators);
    console.log(chalk.cyan('Total Staked:'), (parseFloat(info.totalStaked) / 1e18).toFixed(0), 'DNZ');
    console.log(chalk.cyan('Block Reward:'), '200 DNZ');
  }
}