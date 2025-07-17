import { Worker } from 'worker_threads';
import { EventEmitter } from 'events';
import * as os from 'os';
import { Block, CryptoUtil } from '@dinarz/shared';

export interface MiningJob {
  blockTemplate: Block;
  target: bigint;
  jobId: string;
  minerAddress: string;
}

export interface MiningResult {
  jobId: string;
  nonce: number;
  hash: string;
  hashrate: bigint;
}

export class GPUMiner extends EventEmitter {
  private workers: Worker[] = [];
  private currentJob: MiningJob | null = null;
  private isRunning: boolean = false;
  private hashrates: Map<number, bigint> = new Map();
  private totalHashes: bigint = BigInt(0);
  private startTime: number = 0;
  private gpuCount: number;

  constructor(gpuCount?: number) {
    super();
    this.gpuCount = gpuCount || os.cpus().length;
  }

  async initialize(): Promise<void> {
    console.log(`Initializing GPU miner with ${this.gpuCount} workers...`);
    
    for (let i = 0; i < this.gpuCount; i++) {
      const worker = new Worker(__dirname + '/mining-worker.js', {
        workerData: {
          workerId: i,
          threadCount: Math.floor(os.cpus().length / this.gpuCount)
        }
      });

      worker.on('message', (msg) => this.handleWorkerMessage(i, msg));
      worker.on('error', (err) => this.handleWorkerError(i, err));
      worker.on('exit', (code) => this.handleWorkerExit(i, code));

      this.workers.push(worker);
    }
  }

  async startMining(job: MiningJob): Promise<void> {
    if (this.isRunning) {
      this.stopMining();
    }

    this.currentJob = job;
    this.isRunning = true;
    this.startTime = Date.now();
    this.totalHashes = BigInt(0);

    const nonceRange = Math.floor(2 ** 32 / this.workers.length);
    
    this.workers.forEach((worker, index) => {
      worker.postMessage({
        type: 'start',
        job: {
          ...job,
          startNonce: index * nonceRange,
          endNonce: (index + 1) * nonceRange - 1
        }
      });
    });

    this.emit('mining:started', {
      jobId: job.jobId,
      workers: this.workers.length,
      target: job.target.toString(16)
    });
  }

  stopMining(): void {
    this.isRunning = false;
    this.workers.forEach(worker => {
      worker.postMessage({ type: 'stop' });
    });
    this.emit('mining:stopped');
  }

  private handleWorkerMessage(workerId: number, message: any): void {
    switch (message.type) {
      case 'hashrate':
        this.hashrates.set(workerId, message.hashrate);
        this.totalHashes += message.hashes;
        this.emitHashrate();
        break;

      case 'found':
        this.handleSolution(workerId, message);
        break;

      case 'error':
        console.error(`Worker ${workerId} error:`, message.error);
        break;
    }
  }

  private handleSolution(workerId: number, message: any): void {
    if (!this.currentJob) return;

    const result: MiningResult = {
      jobId: this.currentJob.jobId,
      nonce: message.nonce,
      hash: message.hash,
      hashrate: this.getTotalHashrate()
    };

    this.emit('block:found', result);
    this.stopMining();
  }

  private emitHashrate(): void {
    const totalHashrate = this.getTotalHashrate();
    
    this.emit('mining:hashrate', {
      total: totalHashrate,
      workers: Object.fromEntries(this.hashrates),
      efficiency: this.calculateEfficiency()
    });
  }

  private getTotalHashrate(): bigint {
    if (!this.isRunning || this.totalHashes === BigInt(0)) {
      return BigInt(0);
    }

    const elapsed = Date.now() - this.startTime;
    if (elapsed === 0) return BigInt(0);

    return this.totalHashes * BigInt(1000) / BigInt(elapsed);
  }

  private calculateEfficiency(): number {
    const cpuCount = os.cpus().length;
    const expectedHashrate = BigInt(cpuCount) * BigInt(1000000); // 1 MH/s per CPU
    const actualHashrate = this.getTotalHashrate();
    
    if (expectedHashrate === BigInt(0)) return 0;
    
    return Number((actualHashrate * BigInt(100)) / expectedHashrate);
  }

  private handleWorkerError(workerId: number, error: Error): void {
    console.error(`Worker ${workerId} error:`, error);
    this.emit('worker:error', { workerId, error });
  }

  private handleWorkerExit(workerId: number, code: number): void {
    if (code !== 0) {
      console.error(`Worker ${workerId} exited with code ${code}`);
      this.emit('worker:exit', { workerId, code });
    }
  }

  async shutdown(): Promise<void> {
    this.stopMining();
    
    await Promise.all(
      this.workers.map(worker => worker.terminate())
    );
    
    this.workers = [];
  }

  getStats(): {
    isRunning: boolean;
    workers: number;
    hashrate: string;
    totalHashes: string;
    uptime: number;
    currentJob: string | null;
  } {
    return {
      isRunning: this.isRunning,
      workers: this.workers.length,
      hashrate: this.getTotalHashrate().toString(),
      totalHashes: this.totalHashes.toString(),
      uptime: this.isRunning ? Date.now() - this.startTime : 0,
      currentJob: this.currentJob?.jobId || null
    };
  }
}