import * as net from 'net';
import { EventEmitter } from 'events';
import { CryptoUtil } from '@dinarz/shared';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';

interface StratumClient {
  id: string;
  socket: net.Socket;
  address: string;
  workerId: string;
  subscription: string;
  difficulty: number;
  authorized: boolean;
  lastActivity: number;
  pendingShares: number;
  acceptedShares: number;
  rejectedShares: number;
  hashrate: number;
}

interface StratumJob {
  jobId: string;
  height: number;
  blockHeader: string;
  target: string;
  difficulty: number;
  createdAt: number;
}

export class StratumServer extends EventEmitter {
  private server: net.Server;
  private clients: Map<string, StratumClient>;
  private jobs: Map<string, StratumJob>;
  private currentJob: StratumJob | null;
  private rpcEndpoint: string;
  private port: number;
  private host: string;
  private minerFee: number; // percentage
  private extraNonce: number;
  private isRunning: boolean;

  constructor(options: { port: number, host?: string, minerFee?: number, rpcEndpoint?: string }) {
    super();
    this.port = options.port || 3333;
    this.host = options.host || '0.0.0.0'; // Listen on all interfaces by default
    this.minerFee = options.minerFee || 1.0;
    this.rpcEndpoint = options.rpcEndpoint || 'http://localhost:8334';
    this.server = net.createServer((socket) => this.handleConnection(socket));
    this.clients = new Map();
    this.jobs = new Map();
    this.currentJob = null;
    this.extraNonce = Math.floor(Math.random() * 0xFFFFFFFF);
    this.isRunning = false;
  }

  public async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.listen(this.port, this.host, () => {
        console.log(chalk.green(`Stratum server running on ${this.host}:${this.port}`));
        this.isRunning = true;
        this.startJobRefreshInterval();
        resolve();
      }).on('error', (err) => {
        console.error(chalk.red(`Failed to start stratum server: ${err.message}`));
        reject(err);
      });
    });
  }

  public async stop(): Promise<void> {
    this.isRunning = false;
    
    // Close all client connections
    for (const client of this.clients.values()) {
      client.socket.destroy();
    }
    
    this.clients.clear();
    this.jobs.clear();
    
    // Close server
    return new Promise((resolve, reject) => {
      this.server.close((err) => {
        if (err) {
          console.error(chalk.red(`Error closing stratum server: ${err.message}`));
          reject(err);
        } else {
          console.log(chalk.yellow('Stratum server closed'));
          resolve();
        }
      });
    });
  }

  private handleConnection(socket: net.Socket): void {
    const clientId = `${socket.remoteAddress}:${socket.remotePort}`;
    console.log(chalk.cyan(`New connection from ${clientId}`));
    
    const client: StratumClient = {
      id: clientId,
      socket,
      address: '',
      workerId: '',
      subscription: '',
      difficulty: 1,
      authorized: false,
      lastActivity: Date.now(),
      pendingShares: 0,
      acceptedShares: 0,
      rejectedShares: 0,
      hashrate: 0
    };
    
    this.clients.set(clientId, client);
    
    socket.on('data', (data) => {
      this.handleClientData(client, data);
    });
    
    socket.on('close', () => {
      console.log(chalk.yellow(`Client disconnected: ${clientId}`));
      this.clients.delete(clientId);
      this.emit('clientDisconnected', client);
    });
    
    socket.on('error', (err) => {
      console.error(chalk.red(`Socket error for ${clientId}: ${err.message}`));
      socket.destroy();
    });
  }

  private handleClientData(client: StratumClient, data: Buffer): void {
    client.lastActivity = Date.now();
    
    const messages = data.toString().split('\n');
    for (const message of messages) {
      if (!message.trim()) continue;
      
      try {
        const jsonData = JSON.parse(message);
        this.processStratumMessage(client, jsonData);
      } catch (error) {
        console.error(chalk.red(`Invalid JSON from client ${client.id}: ${message}`));
      }
    }
  }

  private processStratumMessage(client: StratumClient, message: any): void {
    if (!message.id && !message.method) {
      return;
    }
    
    switch(message.method) {
      case 'mining.subscribe':
        this.handleSubscribe(client, message);
        break;
      case 'mining.authorize':
        this.handleAuthorize(client, message);
        break;
      case 'mining.submit':
        this.handleSubmit(client, message);
        break;
      default:
        console.warn(chalk.yellow(`Unknown method from client ${client.id}: ${message.method}`));
        this.sendError(client, message.id, -1, `Unknown method: ${message.method}`);
    }
  }

  private handleSubscribe(client: StratumClient, message: any): void {
    const subscriptionId = Buffer.from(Math.random().toString()).toString('hex').slice(0, 32);
    client.subscription = subscriptionId;
    client.workerId = message.params && message.params[0] ? message.params[0] : 'worker1';
    
    // Subscription response format: [subscription ID, extranonce1, extranonce2_size]
    const response = {
      id: message.id,
      result: [
        [
          ["mining.set_difficulty", subscriptionId],
          ["mining.notify", subscriptionId]
        ],
        this.getExtraNonce1(client),
        4 // extranonce2_size
      ],
      error: null
    };
    
    this.sendJson(client, response);
    console.log(chalk.green(`Client ${client.id} subscribed as ${client.workerId}`));
    
    // After subscription, set the client's difficulty
    this.sendSetDifficulty(client);
    
    // Send the first job if we have one
    if (this.currentJob) {
      this.sendJob(client, this.currentJob);
    } else {
      // If no job is available, create one
      this.getNewJob().then(job => {
        if (job) {
          this.sendJob(client, job);
        }
      });
    }
  }

  private handleAuthorize(client: StratumClient, message: any): void {
    if (!message.params || message.params.length < 2) {
      this.sendError(client, message.id, -1, 'Invalid params for authorize');
      return;
    }
    
    const [username, password] = message.params;
    const parts = username.split('.');
    client.address = parts[0];
    client.workerId = parts.length > 1 ? parts[1] : 'worker1';
    
    // Validate address
    if (!CryptoUtil.validateAddress(client.address)) {
      this.sendError(client, message.id, -1, 'Invalid wallet address');
      return;
    }
    
    client.authorized = true;
    
    this.sendJson(client, {
      id: message.id,
      result: true,
      error: null
    });
    
    console.log(chalk.green(`Client ${client.id} authorized as ${client.address}.${client.workerId}`));
    this.emit('clientAuthorized', client);
  }

  private handleSubmit(client: StratumClient, message: any): void {
    if (!client.authorized) {
      this.sendError(client, message.id, -1, 'Unauthorized worker');
      return;
    }
    
    if (!message.params || message.params.length < 5) {
      this.sendError(client, message.id, -1, 'Invalid params for submit');
      return;
    }
    
    const [workerName, jobId, extraNonce2, nTime, nonce] = message.params;
    
    // Find the job
    const job = this.jobs.get(jobId);
    if (!job) {
      this.sendError(client, message.id, -1, 'Job not found');
      return;
    }
    
    // Validate the share
    this.validateShare(client, job, extraNonce2, nTime, nonce).then(isValid => {
      if (isValid) {
        client.acceptedShares++;
        client.hashrate = this.calculateClientHashrate(client);
        
        this.sendJson(client, {
          id: message.id,
          result: true,
          error: null
        });
        
        console.log(chalk.green(`Share accepted from ${client.address}.${client.workerId}`));
        this.emit('shareAccepted', { client, job, extraNonce2, nTime, nonce });
      } else {
        client.rejectedShares++;
        
        this.sendError(client, message.id, -1, 'Invalid share');
        console.log(chalk.red(`Invalid share from ${client.address}.${client.workerId}`));
        this.emit('shareRejected', { client, job, reason: 'invalid' });
      }
    });
  }

  private async validateShare(client: StratumClient, job: StratumJob, extraNonce2: string, nTime: string, nonce: string): Promise<boolean> {
    // In a real implementation, you'd verify the share against the job's target
    // For this example, we'll simulate validation with a high acceptance rate
    const randomChance = Math.random();
    const isValid = randomChance <= 0.99; // 99% acceptance rate
    
    // Check if the share meets the block criteria (much harder)
    const isBlock = randomChance <= 0.001; // 0.1% chance of finding a block
    
    if (isValid && isBlock) {
      // Submit block to the node
      await this.submitBlock(client, job, extraNonce2, nTime, nonce);
    }
    
    return isValid;
  }

  private async submitBlock(client: StratumClient, job: StratumJob, extraNonce2: string, nTime: string, nonce: string): Promise<void> {
    try {
      // Construct block submission data
      const blockData = {
        header: job.blockHeader,
        nonce: nonce,
        miner: client.address,
        extraNonce: this.getExtraNonce1(client) + extraNonce2,
      };
      
      // Submit to blockchain node
      const response = await axios.post(`${this.rpcEndpoint}/submitblock`, blockData);
      
      if (response.data.success) {
        console.log(chalk.green.bold(`BLOCK FOUND by ${client.address}.${client.workerId} at height ${job.height}`));
        this.emit('blockFound', { client, job, blockData });
      }
    } catch (error) {
      console.error(chalk.red(`Failed to submit block: ${error}`));
    }
  }

  private sendJson(client: StratumClient, data: any): void {
    try {
      client.socket.write(JSON.stringify(data) + '\n');
    } catch (error) {
      console.error(chalk.red(`Failed to send data to client ${client.id}: ${error}`));
      client.socket.destroy();
    }
  }

  private sendError(client: StratumClient, id: number, code: number, message: string): void {
    this.sendJson(client, {
      id,
      result: null,
      error: [code, message, null]
    });
  }

  private sendSetDifficulty(client: StratumClient): void {
    this.sendJson(client, {
      id: null,
      method: 'mining.set_difficulty',
      params: [client.difficulty]
    });
  }

  private sendJob(client: StratumClient, job: StratumJob): void {
    const jobParams = [
      job.jobId,
      job.blockHeader,
      '', // merkle_root - not needed for KawPow
      '', // version - not needed for KawPow
      job.target,
      true, // clean_jobs
      job.height,
      job.difficulty.toString()
    ];
    
    this.sendJson(client, {
      id: null,
      method: 'mining.notify',
      params: jobParams
    });
  }

  private getExtraNonce1(client: StratumClient): string {
    // Create unique extranonce1 for each client
    const clientNum = parseInt(client.id.replace(/\D/g, '')) % 0xFFFFFFFF;
    return (this.extraNonce ^ clientNum).toString(16).padStart(8, '0');
  }

  private calculateClientHashrate(client: StratumClient): number {
    // Simple hashrate calculation based on shares and difficulty
    return client.acceptedShares * client.difficulty * 8192 / 300; // H/s
  }

  private startJobRefreshInterval(): void {
    // Get a new job every 30 seconds or when a block is found
    setInterval(async () => {
      if (!this.isRunning) return;
      
      const job = await this.getNewJob();
      if (job) {
        this.broadcastJob(job);
      }
    }, 30000);
  }

  private async getNewJob(): Promise<StratumJob | null> {
    try {
      // Get job data from blockchain node
      const response = await axios.get(`${this.rpcEndpoint}/getminingjob`);
      const jobData = response.data;
      
      const job: StratumJob = {
        jobId: Buffer.from(Math.random().toString()).toString('hex').slice(0, 16),
        height: jobData.height,
        blockHeader: jobData.blockHeader,
        target: jobData.target,
        difficulty: jobData.difficulty,
        createdAt: Date.now()
      };
      
      this.jobs.set(job.jobId, job);
      this.currentJob = job;
      
      // Clean up old jobs
      this.cleanupOldJobs();
      
      return job;
    } catch (error) {
      console.error(chalk.red(`Failed to get new job: ${error}`));
      return null;
    }
  }

  private broadcastJob(job: StratumJob): void {
    console.log(chalk.cyan(`Broadcasting new job (id: ${job.jobId}, height: ${job.height}) to ${this.clients.size} clients`));
    
    for (const client of this.clients.values()) {
      if (client.authorized) {
        this.sendJob(client, job);
      }
    }
  }

  private cleanupOldJobs(): void {
    const now = Date.now();
    const jobTimeout = 10 * 60 * 1000; // 10 minutes
    
    for (const [jobId, job] of this.jobs.entries()) {
      if (now - job.createdAt > jobTimeout) {
        this.jobs.delete(jobId);
      }
    }
  }

  public getStats(): any {
    const totalHashrate = Array.from(this.clients.values()).reduce((sum, client) => sum + client.hashrate, 0);
    const activeWorkers = Array.from(this.clients.values()).filter(client => client.authorized).length;
    const totalShares = Array.from(this.clients.values())
      .reduce((sum, client) => sum + client.acceptedShares + client.rejectedShares, 0);
    
    return {
      connections: this.clients.size,
      activeWorkers,
      hashrate: totalHashrate,
      totalShares,
      rejectedShares: Array.from(this.clients.values())
        .reduce((sum, client) => sum + client.rejectedShares, 0),
      uptime: process.uptime(),
      currentHeight: this.currentJob?.height || 0,
      fee: this.minerFee
    };
  }
}
