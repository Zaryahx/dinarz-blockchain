import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { EventEmitter } from 'events';
import axios from 'axios';
import { logger } from '../utils/logger';

export class MiningPoolService extends EventEmitter {
  private poolServerProcess: ChildProcess | null = null;
  private isRunning: boolean = false;
  private apiPort: number = 8337;
  private stratumPort: number = 3333;
  private apiUrl: string;
  private poolInfo: any = {};
  private infoUpdateInterval: NodeJS.Timeout | null = null;
  
  constructor(apiPort?: number, stratumPort?: number) {
    super();
    if (apiPort) this.apiPort = apiPort;
    if (stratumPort) this.stratumPort = stratumPort;
    this.apiUrl = `http://localhost:${this.apiPort}`;
  }
  
  /**
   * Starts the mining pool server to allow remote miners to connect
   */
  public async startPoolServer(): Promise<boolean> {
    if (this.isRunning) {
      logger.info('Mining pool server is already running');
      return true;
    }
    
    try {
      // Path to the pool server script relative to this file
      const poolServerPath = path.resolve(__dirname, '../../../../mining/src/pool-server.ts');
      
      logger.info(`Starting mining pool server from: ${poolServerPath}`);
      
      // Environment variables for the pool server
      const env = {
        ...process.env,
        STRATUM_PORT: this.stratumPort.toString(),
        API_PORT: this.apiPort.toString(),
        MINER_FEE: '1.0',
        POW_RPC_ENDPOINT: process.env.POW_ENDPOINT || 'http://localhost:8334'
      };
      
      // Start the pool server process using ts-node
      this.poolServerProcess = spawn('npx', ['ts-node', poolServerPath], {
        env,
        stdio: 'pipe',
        detached: false
      });
      
      // Handle process output
      if (this.poolServerProcess.stdout) {
        this.poolServerProcess.stdout.on('data', (data) => {
          logger.info(`Mining pool server: ${data.toString().trim()}`);
        });
      }
      
      if (this.poolServerProcess.stderr) {
        this.poolServerProcess.stderr.on('data', (data) => {
          logger.error(`Mining pool server error: ${data.toString().trim()}`);
        });
      }
      
      // Handle process exit
      this.poolServerProcess.on('close', (code) => {
        logger.info(`Mining pool server exited with code ${code}`);
        this.isRunning = false;
        this.poolServerProcess = null;
        this.emit('poolServerStopped');
      });
      
      // Wait for the server to start
      await this.waitForPoolServer();
      
      this.isRunning = true;
      this.startInfoUpdates();
      
      logger.info('Mining pool server started successfully');
      this.emit('poolServerStarted');
      return true;
    } catch (error) {
      logger.error('Failed to start mining pool server:', error);
      return false;
    }
  }
  
  /**
   * Stops the mining pool server
   */
  public async stopPoolServer(): Promise<boolean> {
    if (!this.isRunning || !this.poolServerProcess) {
      logger.info('Mining pool server is not running');
      return true;
    }
    
    try {
      // Try to stop gracefully through API first
      try {
        await axios.post(`${this.apiUrl}/api/mining/stop`);
        logger.info('Sent stop signal to mining pool server via API');
      } catch (error) {
        logger.warn('Failed to stop mining pool server via API, will force kill');
      }
      
      // Force kill the process if it's still running
      if (this.poolServerProcess) {
        this.poolServerProcess.kill();
        logger.info('Mining pool server process killed');
      }
      
      this.isRunning = false;
      this.poolServerProcess = null;
      
      if (this.infoUpdateInterval) {
        clearInterval(this.infoUpdateInterval);
        this.infoUpdateInterval = null;
      }
      
      this.emit('poolServerStopped');
      return true;
    } catch (error) {
      logger.error('Failed to stop mining pool server:', error);
      return false;
    }
  }
  
  /**
   * Gets the current status and stats of the mining pool
   */
  public async getPoolInfo(): Promise<any> {
    if (!this.isRunning) {
      return {
        isRunning: false,
        connectionInfo: {
          stratumPort: this.stratumPort,
          apiPort: this.apiPort
        }
      };
    }
    
    try {
      const response = await axios.get(`${this.apiUrl}/api/mining/info`);
      
      // Handle possible circular references by creating a safe copy
      const safeResponseData = JSON.parse(JSON.stringify(response.data, (key, value) => {
        // Avoid circular references
        if (key === 'clients' && Array.isArray(value)) {
          return value.map(client => ({
            id: client.id,
            address: client.address,
            workerName: client.workerName,
            ip: client.ip,
            hashrate: client.hashrate,
            accepted: client.accepted,
            rejected: client.rejected,
            connected: client.connected
          }));
        }
        // Skip socket objects and other non-serializable fields
        if (key === 'socket' || key === 'parser') {
          return undefined;
        }
        return value;
      }));
      
      this.poolInfo = {
        isRunning: true,
        ...safeResponseData,
        connectionInfo: {
          stratumPort: this.stratumPort,
          apiPort: this.apiPort,
          publicIp: safeResponseData.publicIp
        }
      };
      return this.poolInfo;
    } catch (error) {
      logger.error('Failed to get mining pool info:', error);
      return {
        isRunning: this.isRunning,
        error: 'Failed to connect to mining pool server',
        connectionInfo: {
          stratumPort: this.stratumPort,
          apiPort: this.apiPort
        }
      };
    }
  }
  
  /**
   * Gets information about miners connected to the pool
   */
  public async getMiners(): Promise<any> {
    if (!this.isRunning) {
      return { miners: [] };
    }
    
    try {
      const response = await axios.get(`${this.apiUrl}/api/mining/clients`);
      return { miners: response.data };
    } catch (error) {
      logger.error('Failed to get miners info:', error);
      return { miners: [], error: 'Failed to retrieve miners information' };
    }
  }
  
  /**
   * Returns connection instructions for remote miners
   */
  public getConnectionInstructions(): any {
    const localIP = this.getLocalIPAddress();
    const publicIP = this.poolInfo?.publicIp;
    
    return {
      stratumPort: this.stratumPort,
      apiPort: this.apiPort,
      localConnections: localIP.map(ip => `stratum+tcp://${ip}:${this.stratumPort}`),
      publicConnection: publicIP ? `stratum+tcp://${publicIP}:${this.stratumPort}` : null,
      webMinerUrl: localIP.map(ip => `http://${ip}:${this.apiPort}/miner`),
      publicWebMinerUrl: publicIP ? `http://${publicIP}:${this.apiPort}/miner` : null,
      usageInstructions: "Username format: YOUR_WALLET_ADDRESS.WORKER_NAME, Password: x",
      portForwardingRequired: "To allow miners from the internet, enable port forwarding for both ports on your router"
    };
  }
  
  /**
   * Checks if the pool server is running
   */
  public isPoolRunning(): boolean {
    return this.isRunning;
  }
  
  /**
   * Waits for the pool server to start up
   */
  private async waitForPoolServer(timeout = 20000): Promise<void> {
    const startTime = Date.now();
    
    // Wait a bit before first check to give server time to initialize
    await new Promise(resolve => setTimeout(resolve, 2000));
    logger.info('Checking if mining pool server is responsive...');
    
    let attempts = 0;
    
    while (Date.now() - startTime < timeout) {
      try {
        attempts++;
        const response = await axios.get(`${this.apiUrl}/api/mining/info`, { timeout: 1000 });
        logger.info(`Mining pool server is responsive after ${attempts} attempts`);
        return;
      } catch (error: any) {
        // Log less verbose messages
        if (attempts % 5 === 0) {
          logger.info(`Server not ready yet, waiting... (${attempts} attempts)`);
        }
        // Server not ready yet, wait a bit
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    // If timeout occurs, don't throw - just warn and continue
    logger.warn(`Timeout waiting for mining pool server to start after ${attempts} attempts. Continuing anyway...`);
    this.isRunning = true; // Mark as running anyway to allow for retry
  }
  
  /**
   * Gets local IP addresses for connection instructions
   */
  private getLocalIPAddress(): string[] {
    const interfaces = require('os').networkInterfaces();
    const addresses: string[] = [];
    
    Object.keys(interfaces).forEach(iface => {
      interfaces[iface]?.forEach((details: any) => {
        if (details.family === 'IPv4' && !details.internal) {
          addresses.push(details.address);
        }
      });
    });
    
    if (addresses.length === 0) {
      addresses.push('localhost');
    }
    
    return addresses;
  }
  
  /**
   * Periodically updates pool information
   */
  private startInfoUpdates(): void {
    if (this.infoUpdateInterval) {
      clearInterval(this.infoUpdateInterval);
    }
    
    this.infoUpdateInterval = setInterval(async () => {
      try {
        await this.getPoolInfo();
      } catch (error) {
        logger.error('Failed to update pool info:', error);
      }
    }, 10000); // Update every 10 seconds
  }
}
