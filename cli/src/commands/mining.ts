import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { api } from '../utils/api';
import { spawn } from 'child_process';
import * as path from 'path';

export const miningCommand = new Command('mining')
  .description('Mining operations and management');

miningCommand
  .command('start')
  .description('Start mining')
  .requiredOption('-a, --address <address>', 'Miner wallet address')
  .option('-t, --threads <number>', 'Number of threads', '4')
  .option('-i, --intensity <number>', 'Mining intensity (1-30)', '20')
  .option('-p, --pool <url>', 'Mining pool URL', 'solo')
  .action(async (options) => {
    console.log(chalk.yellow('\n🔨 Starting Dinarz GPU Miner...\n'));
    
    const env = {
      ...process.env,
      MINER_ADDRESS: options.address,
      THREADS: options.threads,
      INTENSITY: options.intensity,
      POOL_URL: options.pool,
    };
    
    const minerPath = path.join(__dirname, '../../../../mining/dist/index.js');
    const miner = spawn('node', [minerPath], { env, stdio: 'inherit' });
    
    miner.on('error', (error) => {
      console.error(chalk.red('Failed to start miner:'), error);
    });
    
    process.on('SIGINT', () => {
      console.log(chalk.yellow('\nStopping miner...'));
      miner.kill('SIGINT');
      process.exit(0);
    });
  });

miningCommand
  .command('stats')
  .description('View mining statistics')
  .action(async () => {
    const spinner = ora('Fetching mining stats...').start();
    
    try {
      const stats = await api.getMiningStats();
      
      spinner.succeed('Mining statistics fetched');
      
      console.log(chalk.green('\n✓ Mining Statistics\n'));
      console.log(chalk.cyan('Network Hashrate:'), (parseFloat(stats.hashrate) / 1e12).toFixed(2), 'TH/s');
      console.log(chalk.cyan('Difficulty:'), stats.difficulty);
      console.log(chalk.cyan('Block Reward:'), '800 DNZ');
      console.log(chalk.cyan('Estimated Daily Earnings:'), stats.estimatedEarnings, 'DNZ');
      
      if (stats.gpus && stats.gpus.length > 0) {
        console.log(chalk.green('\n✓ GPU Status\n'));
        
        stats.gpus.forEach((gpu: any, index: number) => {
          console.log(chalk.yellow(`GPU ${index}:`), gpu.name);
          console.log('  Hashrate:', gpu.hashrate, 'MH/s');
          console.log('  Temperature:', gpu.temperature, '°C');
          console.log('  Power:', gpu.power, 'W');
          console.log('  Utilization:', gpu.utilization, '%');
          console.log();
        });
      }
    } catch (error) {
      spinner.fail('Failed to fetch mining stats');
      console.error(chalk.red(error));
    }
  });

miningCommand
  .command('pools')
  .description('List available mining pools')
  .action(() => {
    console.log(chalk.green('\n✓ Available Mining Pools\n'));
    
    const pools = [
      {
        name: 'Dinarz Official Pool',
        url: 'pool.dinarz.network:3333',
        fee: '1%',
        location: 'Global',
      },
      {
        name: 'CryptoMine Pool',
        url: 'mine.crypto.com:4444',
        fee: '2%',
        location: 'US/EU',
      },
      {
        name: 'HashPower Pool',
        url: 'hash.power.io:5555',
        fee: '1.5%',
        location: 'Asia',
      },
    ];
    
    pools.forEach(pool => {
      console.log(chalk.yellow(pool.name));
      console.log('  URL:', pool.url);
      console.log('  Fee:', pool.fee);
      console.log('  Location:', pool.location);
      console.log();
    });
  });

miningCommand
  .command('calculator')
  .description('Mining profitability calculator')
  .requiredOption('-h, --hashrate <MH/s>', 'Your hashrate in MH/s')
  .option('-p, --power <watts>', 'Power consumption in watts', '300')
  .option('-c, --cost <$/kWh>', 'Electricity cost per kWh', '0.10')
  .action(async (options) => {
    const spinner = ora('Calculating profitability...').start();
    
    try {
      const stats = await api.getMiningStats();
      const difficulty = stats.difficulty;
      
      // Calculate expected blocks per day
      const hashrate = parseFloat(options.hashrate) * 1e6;
      const networkHashrate = parseFloat(stats.hashrate);
      const blocksPerDay = (hashrate / networkHashrate) * (86400 / 120); // 120s block time
      const dnzPerDay = blocksPerDay * 800;
      
      // Calculate costs
      const powerKw = parseFloat(options.power) / 1000;
      const dailyPowerCost = powerKw * 24 * parseFloat(options.cost);
      
      spinner.succeed('Profitability calculated');
      
      console.log(chalk.green('\n✓ Mining Profitability Calculator\n'));
      console.log(chalk.cyan('Your Hashrate:'), options.hashrate, 'MH/s');
      console.log(chalk.cyan('Network Share:'), ((hashrate / networkHashrate) * 100).toFixed(4), '%');
      console.log(chalk.cyan('Expected Blocks/Day:'), blocksPerDay.toFixed(4));
      console.log(chalk.cyan('Expected DNZ/Day:'), dnzPerDay.toFixed(2));
      console.log(chalk.cyan('Power Cost/Day:'), '$' + dailyPowerCost.toFixed(2));
      
      // Note: Actual profitability would depend on DNZ price
      console.log(chalk.yellow('\nNote: Profitability in USD depends on current DNZ market price'));
    } catch (error) {
      spinner.fail('Failed to calculate profitability');
      console.error(chalk.red(error));
    }
  });