import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { StratumServer } from './stratum-server';
import chalk from 'chalk';
import os from 'os';
import * as si from 'systeminformation';
import { publicIpv4 } from 'public-ip';

interface RemoteMiningServerConfig {
  stratumPort: number;
  apiPort: number;
  host?: string;
  minerFee?: number;
  rpcEndpoint?: string;
}

export class RemoteMiningServer {
  private stratumServer: StratumServer;
  private app: express.Application;
  private server: http.Server;
  private io: SocketIOServer;
  private config: RemoteMiningServerConfig;
  private clientStats: Map<string, any>;
  private isRunning: boolean;
  private lastStats: any;
  private publicIpAddress: string | null;

  constructor(config: RemoteMiningServerConfig) {
    this.config = config;
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });
    
    this.stratumServer = new StratumServer({
      port: config.stratumPort,
      host: config.host || '0.0.0.0',
      minerFee: config.minerFee || 1.0,
      rpcEndpoint: config.rpcEndpoint
    });
    
    this.clientStats = new Map();
    this.isRunning = false;
    this.lastStats = {};
    this.publicIpAddress = null;
    
    this.setupExpress();
    this.setupSocketIO();
    this.setupStratumEvents();
  }
  
  private setupExpress(): void {
    this.app.use(cors());
    this.app.use(express.json());
    
    // API routes
    this.app.get('/api/mining/info', (req, res) => {
      res.json({
        status: this.isRunning ? 'running' : 'stopped',
        stratumPort: this.config.stratumPort,
        minerFee: this.config.minerFee || 1.0,
        publicIp: this.publicIpAddress,
        ...this.lastStats
      });
    });
    
    this.app.get('/api/mining/stats', (req, res) => {
      if (!this.isRunning) {
        return res.json({
          status: 'stopped',
          hashrate: '0',
          workers: 0,
          clients: 0,
          shares: 0,
          blocks: 0
        });
      }
      
      const stratumStats = this.stratumServer.getStats();
      const stats = {
        status: 'running',
        hashrate: (stratumStats.hashrate / 1e6).toFixed(2),
        workers: stratumStats.activeWorkers,
        clients: stratumStats.connections,
        shares: stratumStats.totalShares,
        rejectedShares: stratumStats.rejectedShares,
        blocks: 0, // Will be updated from blockchain
        uptime: this.formatUptime(stratumStats.uptime),
        minerFee: stratumStats.fee,
        currentHeight: stratumStats.currentHeight
      };
      
      this.lastStats = stats;
      res.json(stats);
    });
    
    this.app.get('/api/mining/clients', (req, res) => {
      res.json(Array.from(this.clientStats.values()));
    });
    
    this.app.post('/api/mining/start', async (req, res) => {
      if (this.isRunning) {
        return res.status(400).json({ error: 'Mining server is already running' });
      }
      
      try {
        await this.start();
        res.json({ success: true, message: 'Remote mining server started' });
      } catch (error) {
        console.error('Failed to start mining server:', error);
        res.status(500).json({ error: 'Failed to start mining server' });
      }
    });
    
    this.app.post('/api/mining/stop', async (req, res) => {
      if (!this.isRunning) {
        return res.status(400).json({ error: 'Mining server is not running' });
      }
      
      try {
        await this.stop();
        res.json({ success: true, message: 'Remote mining server stopped' });
      } catch (error) {
        console.error('Failed to stop mining server:', error);
        res.status(500).json({ error: 'Failed to stop mining server' });
      }
    });
    
    // Serve mining client
    this.app.use('/miner', express.static(path.join(__dirname, '../web-miner')));
  }
  
  private setupSocketIO(): void {
    this.io.on('connection', (socket) => {
      console.log(chalk.cyan(`New dashboard connection: ${socket.id}`));
      
      socket.on('disconnect', () => {
        console.log(chalk.yellow(`Dashboard disconnected: ${socket.id}`));
      });
    });
  }
  
  private setupStratumEvents(): void {
    this.stratumServer.on('clientConnected', (client) => {
      this.updateClientStats(client);
      this.broadcastStats();
    });
    
    this.stratumServer.on('clientDisconnected', (client) => {
      this.clientStats.delete(client.id);
      this.broadcastStats();
    });
    
    this.stratumServer.on('clientAuthorized', (client) => {
      this.updateClientStats(client);
      this.broadcastStats();
    });
    
    this.stratumServer.on('shareAccepted', (data) => {
      this.updateClientStats(data.client);
      this.broadcastStats();
    });
    
    this.stratumServer.on('shareRejected', (data) => {
      this.updateClientStats(data.client);
      this.broadcastStats();
    });
    
    this.stratumServer.on('blockFound', (data) => {
      this.updateClientStats(data.client);
      this.broadcastStats();
      
      // Notify all dashboard clients about the new block
      this.io.emit('newBlock', {
        height: data.job.height,
        miner: data.client.address,
        worker: data.client.workerId,
        timestamp: Date.now()
      });
    });
  }
  
  private updateClientStats(client: any): void {
    this.clientStats.set(client.id, {
      id: client.id,
      address: client.address,
      workerId: client.workerId,
      hashrate: client.hashrate,
      shares: client.acceptedShares,
      rejected: client.rejectedShares,
      lastSeen: Date.now()
    });
  }
  
  private broadcastStats(): void {
    if (!this.isRunning) return;
    
    const stratumStats = this.stratumServer.getStats();
    const stats = {
      hashrate: (stratumStats.hashrate / 1e6).toFixed(2),
      workers: stratumStats.activeWorkers,
      clients: stratumStats.connections,
      shares: stratumStats.totalShares,
      rejectedShares: stratumStats.rejectedShares,
      uptime: this.formatUptime(stratumStats.uptime),
      minerFee: stratumStats.fee,
      currentHeight: stratumStats.currentHeight
    };
    
    this.lastStats = stats;
    this.io.emit('stats', stats);
  }
  
  public async start(): Promise<void> {
    try {
      // Get public IP address
      try {
        this.publicIpAddress = await publicIpv4();
        console.log(chalk.green(`Public IP address: ${this.publicIpAddress}`));
      } catch (error) {
        console.warn(chalk.yellow('Could not determine public IP address.'));
        this.publicIpAddress = null;
      }
      
      // Start stratum server
      await this.stratumServer.start();
      
      // Start API server
      await new Promise<void>((resolve, reject) => {
        this.server.listen(this.config.apiPort, () => {
          console.log(chalk.green(`API server running on port ${this.config.apiPort}`));
          resolve();
        }).on('error', (err) => {
          reject(err);
        });
      });
      
      this.isRunning = true;
      this.startPeriodicTasks();
      
      // Log the connection instructions
      this.printConnectionInstructions();
      
    } catch (error) {
      console.error(chalk.red(`Failed to start remote mining server: ${error}`));
      throw error;
    }
  }
  
  public async stop(): Promise<void> {
    this.isRunning = false;
    
    try {
      await this.stratumServer.stop();
      
      await new Promise<void>((resolve, reject) => {
        this.server.close((err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
      
      console.log(chalk.yellow('Remote mining server stopped'));
    } catch (error) {
      console.error(chalk.red(`Error stopping remote mining server: ${error}`));
      throw error;
    }
  }
  
  private startPeriodicTasks(): void {
    // Broadcast stats every 5 seconds
    setInterval(() => {
      if (this.isRunning) {
        this.broadcastStats();
      }
    }, 5000);
    
    // Clean up inactive clients every minute
    setInterval(() => {
      if (!this.isRunning) return;
      
      const now = Date.now();
      for (const [clientId, stats] of this.clientStats.entries()) {
        if (now - stats.lastSeen > 10 * 60 * 1000) { // 10 minutes
          this.clientStats.delete(clientId);
        }
      }
    }, 60000);
  }
  
  private formatUptime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  
  private async printConnectionInstructions(): Promise<void> {
    // Get network interfaces
    const interfaces = os.networkInterfaces();
    const networkAddresses: string[] = [];
    
    Object.keys(interfaces).forEach((name) => {
      if (interfaces[name]) {
        for (const iface of interfaces[name]) {
          if (iface.family === 'IPv4' && !iface.internal) {
            networkAddresses.push(iface.address);
          }
        }
      }
    });
    
    console.log(chalk.green.bold('\n=== REMOTE MINING SERVER ACTIVE ==='));
    console.log(chalk.cyan('Connection Instructions:'));
    
    console.log(chalk.yellow('\nFor miners on your local network:'));
    for (const address of networkAddresses) {
      console.log(chalk.white(`- stratum+tcp://${address}:${this.config.stratumPort}`));
    }
    
    console.log(chalk.yellow('\nFor miners on the internet:'));
    if (this.publicIpAddress) {
      console.log(chalk.white(`- stratum+tcp://${this.publicIpAddress}:${this.config.stratumPort}`));
      console.log(chalk.magenta('  (Requires port forwarding on your router for port ' + this.config.stratumPort + ')'));
    } else {
      console.log(chalk.red('  Could not determine public IP address.'));
    }
    
    console.log(chalk.yellow('\nMiner Format:'));
    console.log(chalk.white('  Username: YOUR_WALLET_ADDRESS.WORKER_NAME'));
    console.log(chalk.white('  Password: x\n'));
    
    console.log(chalk.yellow('Web mining dashboard:'));
    for (const address of networkAddresses) {
      console.log(chalk.white(`  http://${address}:${this.config.apiPort}/miner`));
    }
    if (this.publicIpAddress) {
      console.log(chalk.white(`  http://${this.publicIpAddress}:${this.config.apiPort}/miner`));
      console.log(chalk.magenta('  (Requires port forwarding on your router for port ' + this.config.apiPort + ')'));
    }
    
    console.log(chalk.green.bold('\n=================================='));
  }
}

// Required imports for the class
import * as path from 'path';
