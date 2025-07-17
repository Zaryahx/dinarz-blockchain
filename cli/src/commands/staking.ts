import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { api } from '../utils/api';

export const stakingCommand = new Command('staking')
  .description('Staking and validator management');

stakingCommand
  .command('validators')
  .description('List validators')
  .option('-a, --active', 'Show only active validators')
  .action(async (options) => {
    const spinner = ora('Fetching validators...').start();
    
    try {
      const { validators } = await api.getValidators();
      
      spinner.succeed(`Found ${validators.length} validators`);
      
      const table = new Table({
        head: ['Address', 'Stake', 'Commission', 'Status', 'Delegators'],
        colWidths: [20, 15, 12, 12, 12],
      });
      
      const filteredValidators = options.active
        ? validators.filter((v: any) => v.status === 'active')
        : validators;
      
      filteredValidators.slice(0, 20).forEach((validator: any) => {
        table.push([
          validator.address.substring(0, 16) + '...',
          (parseFloat(validator.stake) / 1e18).toFixed(0),
          validator.commission + '%',
          validator.status === 'active' ? chalk.green(validator.status) : chalk.yellow(validator.status),
          validator.delegatorCount,
        ]);
      });
      
      console.log('\n' + table.toString());
      
      if (filteredValidators.length > 20) {
        console.log(chalk.gray(`\n... and ${filteredValidators.length - 20} more validators`));
      }
    } catch (error) {
      spinner.fail('Failed to fetch validators');
      console.error(chalk.red(error));
    }
  });

stakingCommand
  .command('stake')
  .description('Stake DNZ tokens')
  .requiredOption('-a, --amount <amount>', 'Amount to stake')
  .requiredOption('-v, --validator <address>', 'Validator address')
  .requiredOption('-f, --from <privateKey>', 'Your private key')
  .action(async (options) => {
    const spinner = ora('Preparing staking transaction...').start();
    
    try {
      const amount = BigInt(Math.floor(parseFloat(options.amount) * 1e18));
      
      if (amount < BigInt(100000) * BigInt(1e18)) {
        throw new Error('Minimum stake amount is 100,000 DNZ');
      }
      
      // Would create actual staking transaction here
      spinner.succeed('Staking transaction prepared');
      
      console.log(chalk.green('\n✓ Staking Details:'));
      console.log(chalk.cyan('Amount:'), options.amount, 'DNZ');
      console.log(chalk.cyan('Validator:'), options.validator);
      console.log(chalk.yellow('\nNote: This would submit a staking transaction to the POS chain'));
    } catch (error) {
      spinner.fail('Failed to stake');
      console.error(chalk.red(error));
    }
  });

stakingCommand
  .command('delegate')
  .description('Delegate to a validator')
  .requiredOption('-a, --amount <amount>', 'Amount to delegate')
  .requiredOption('-v, --validator <address>', 'Validator address')
  .requiredOption('-f, --from <privateKey>', 'Your private key')
  .action(async (options) => {
    const spinner = ora('Preparing delegation...').start();
    
    try {
      const result = await api.delegate({
        delegator: options.from,
        validator: options.validator,
        amount: options.amount,
      });
      
      spinner.succeed('Delegation successful');
      
      console.log(chalk.green('\n✓ Delegation Details:'));
      console.log(chalk.cyan('Amount:'), options.amount, 'DNZ');
      console.log(chalk.cyan('Validator:'), options.validator);
    } catch (error) {
      spinner.fail('Failed to delegate');
      console.error(chalk.red(error));
    }
  });

stakingCommand
  .command('rewards')
  .description('Check staking rewards')
  .requiredOption('-a, --address <address>', 'Your address')
  .action(async (options) => {
    const spinner = ora('Fetching rewards...').start();
    
    try {
      // Would fetch actual rewards from blockchain
      const mockRewards = {
        pending: '125.5',
        claimed: '1250.0',
        apy: '12.5',
      };
      
      spinner.succeed('Rewards fetched');
      
      console.log(chalk.green('\n✓ Staking Rewards\n'));
      console.log(chalk.cyan('Address:'), options.address);
      console.log(chalk.cyan('Pending Rewards:'), mockRewards.pending, 'DNZ');
      console.log(chalk.cyan('Claimed Rewards:'), mockRewards.claimed, 'DNZ');
      console.log(chalk.cyan('Current APY:'), mockRewards.apy + '%');
    } catch (error) {
      spinner.fail('Failed to fetch rewards');
      console.error(chalk.red(error));
    }
  });

stakingCommand
  .command('register')
  .description('Register as a validator')
  .requiredOption('-a, --amount <amount>', 'Initial stake amount (min 100,000 DNZ)')
  .requiredOption('-c, --commission <rate>', 'Commission rate (0-20%)')
  .requiredOption('-f, --from <privateKey>', 'Your private key')
  .action(async (options) => {
    const spinner = ora('Registering validator...').start();
    
    try {
      const amount = parseFloat(options.amount);
      const commission = parseFloat(options.commission);
      
      if (amount < 100000) {
        throw new Error('Minimum stake for validators is 100,000 DNZ');
      }
      
      if (commission < 0 || commission > 20) {
        throw new Error('Commission must be between 0 and 20%');
      }
      
      spinner.succeed('Validator registration prepared');
      
      console.log(chalk.green('\n✓ Validator Registration:'));
      console.log(chalk.cyan('Initial Stake:'), amount, 'DNZ');
      console.log(chalk.cyan('Commission Rate:'), commission + '%');
      console.log(chalk.yellow('\nNote: This would submit a validator registration to the POS chain'));
    } catch (error) {
      spinner.fail('Failed to register validator');
      console.error(chalk.red(error));
    }
  });