import { Worker } from 'worker_threads';
import * as si from 'systeminformation';
import axios from 'axios';
import chalk from 'chalk';
import ora from 'ora';
import { CryptoUtil } from '@dinarz/shared';
import * as os from 'os';
import * as path from 'path';

interface MiningConfig {
  minerAddress: string;
  poolUrl: string;
  threads: number;
  intensity: number;
}

interface MiningJob {
  blockHeader: string;
  target: string;
  height: number;
  difficulty: number;
}

class GPUMiner {
  private config: MiningConfig;
  private workers: Worker[] = [];
  private isRunning: boolean = false;
  private hashrate: number = 0;
  private shares: number = 0;
  private blocksFound: number = 0;
  private rpcEndpoint: string;
  private spinner: any;

  constructor(config: MiningConfig) {
    this.config = config;
    this.rpcEndpoint = process.env.POW_RPC_ENDPOINT || 'http://localhost:8334';
  }

  async initialize(): Promise<void> {
    console.log(chalk.yellow(`
╔══════════════════════════════════════╗
║      DINARZ GPU MINER v1.0.0         ║
║        KawPow Algorithm              ║
╚══════════════════════════════════════╝
    `));

    const gpuInfo = await this.detectGPUs();
    console.log(chalk.cyan('GPUs Detected:'), gpuInfo.length);
    gpuInfo.forEach((gpu, index) => {
      console.log(chalk.green(`  GPU ${index}:`), gpu.model);
    });

    console.log(chalk.cyan('Mining Address:'), this.config.minerAddress);
    console.log(chalk.cyan('Pool:'), this.config.poolUrl);
    console.log(chalk.cyan('Threads:'), this.config.threads);
  }

  private async detectGPUs(): Promise<any[]> {
    try {
      const graphics = await si.graphics();
      return graphics.controllers.filter(gpu => 
        gpu.vram && gpu.vram >= 3072
      );
    } catch (error) {
      console.log(chalk.yellow('GPU detection not available, using CPU mining'));
      return [];
    }
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log(chalk.red('Miner is already running!'));
      return;
    }

    this.isRunning = true;
    this.spinner = ora('Starting mining...').start();

    for (let i = 0; i < this.config.threads; i++) {
      const worker = new Worker(path.join(__dirname, 'mining-worker.js'), {
        workerData: {
          threadId: i,
          intensity: this.config.intensity,
        },
      });

      worker.on('message', (msg) => this.handleWorkerMessage(msg));
      worker.on('error', (err) => console.error(chalk.red('Worker error:'), err));
      
      this.workers.push(worker);
    }

    this.startMiningLoop();
    this.startStatsReporting();
  }

  private async startMiningLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        const job = await this.getMiningJob();
        if (job) {
          this.distributeWork(job);
        }
        await new Promise(resolve => setTimeout(resolve, 5000));
      } catch (error) {
        console.error(chalk.red('Mining loop error:'), error);
      }
    }
  }

  private async getMiningJob(): Promise<MiningJob | null> {
    try {
      const response = await axios.get(`${this.rpcEndpoint}/info`);
      const { height, difficulty } = response.data;
      
      const blockHeader = this.generateBlockHeader(height + 1);
      const target = this.difficultyToTarget(difficulty);
      
      return {
        blockHeader,
        target,
        height: height + 1,
        difficulty,
      };
    } catch (error) {
      return null;
    }
  }

  private generateBlockHeader(height: number): string {
    return CryptoUtil.hash(`${height}${this.config.minerAddress}${Date.now()}`);
  }

  private difficultyToTarget(difficulty: number): string {
    const maxTarget = BigInt(2) ** BigInt(256);
    const target = maxTarget / BigInt(difficulty);
    return target.toString(16).padStart(64, '0');
  }

  private distributeWork(job: MiningJob): void {
    const nonceRange = Math.floor(4294967296 / this.workers.length);
    
    this.workers.forEach((worker, index) => {
      worker.postMessage({
        type: 'job',
        job: {
          ...job,
          startNonce: index * nonceRange,
          endNonce: (index + 1) * nonceRange,
        },
      });
    });
  }

  private handleWorkerMessage(msg: any): void {
    switch (msg.type) {
      case 'hashrate':
        this.hashrate += msg.hashrate;
        break;
      
      case 'share':
        this.shares++;
        this.submitShare(msg.share);
        break;
      
      case 'block':
        this.blocksFound++;
        this.submitBlock(msg.block);
        break;
    }
  }

  private async submitShare(share: any): Promise<void> {
    this.spinner.text = chalk.green(`Share found! Total: ${this.shares}`);
  }

  private async submitBlock(block: any): Promise<void> {
    try {
      const response = await axios.post(`${this.rpcEndpoint}/mine`, {
        minerAddress: this.config.minerAddress,
        block,
      });
      
      if (response.data.success) {
        console.log(chalk.green.bold(`\n🎉 BLOCK FOUND! Height: ${block.height}`));
        console.log(chalk.yellow(`Reward: 800 DNZ`));
      }
    } catch (error) {
      console.error(chalk.red('Failed to submit block:'), error);
    }
  }

  private startStatsReporting(): void {
    setInterval(() => {
      const stats = this.getStats();
      this.spinner.text = chalk.cyan(
        `Mining... | Hashrate: ${stats.hashrate} MH/s | Shares: ${stats.shares} | Blocks: ${stats.blocks}`
      );
    }, 1000);
  }

  private getStats() {
    return {
      hashrate: (this.hashrate / 1e6).toFixed(2),
      shares: this.shares,
      blocks: this.blocksFound,
      uptime: process.uptime(),
    };
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    this.spinner.stop();
    
    for (const worker of this.workers) {
      worker.terminate();
    }
    
    this.workers = [];
    console.log(chalk.yellow('\nMining stopped'));
  }
}

async function main() {
  const config: MiningConfig = {
    minerAddress: process.env.MINER_ADDRESS || 'DZMinerAddress123',
    poolUrl: process.env.POOL_URL || 'solo',
    threads: parseInt(process.env.THREADS || '4'),
    intensity: parseInt(process.env.INTENSITY || '20'),
  };

  if (!CryptoUtil.validateAddress(config.minerAddress)) {
    console.error(chalk.red('Invalid miner address!'));
    process.exit(1);
  }

  const miner = new GPUMiner(config);
  await miner.initialize();
  await miner.start();

  process.on('SIGINT', async () => {
    console.log(chalk.yellow('\nShutting down miner...'));
    await miner.stop();
    process.exit(0);
  });
}

if (require.main === module) {
  main().catch(console.error);
}

export { GPUMiner };