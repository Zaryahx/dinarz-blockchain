import axios from 'axios';
import { EventEmitter } from 'events';
import { logger } from '../utils/logger';

export interface ChainInfo {
  height: number;
  difficulty?: number;
  hashrate?: string;
  totalSupply?: string;
  validators?: number;
  activeValidators?: number;
  totalStaked?: string;
  blockTime?: number;
  blockReward?: string;
}

export interface MiningInfo {
  hashrate: string;
  difficulty: number;
  estimatedEarnings: string;
  gpus: any[];
}

interface MiningConfig {
  minerAddress: string;
  poolId?: string;
  threads?: number;
  intensity?: number;
}

interface GPUInfo {
  id: string;
  name: string;
  temperature: number;
  hashrate: string;
  power: number;
  memory: number;
  utilization: number;
}

interface MiningStats {
  hashrate: string;
  difficulty: number;
  estimatedEarnings: string;
  gpus: GPUInfo[];
  recentBlocks?: Array<{
    id: string;
    height: number;
    timestamp: number;
    reward: number;
  }>;
}

export class BlockchainService extends EventEmitter {
  private powEndpoint: string;
  private posEndpoint: string;
  private bridgeEndpoint: string;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private powChainInfo: ChainInfo | null = null;
  private posChainInfo: ChainInfo | null = null;
  
  // Mining related properties
  private miningActive: boolean = false;
  private miningProcess: any = null;
  private miningStats: MiningStats = {
    hashrate: '0',
    difficulty: 1,
    estimatedEarnings: '0',
    gpus: [],
    recentBlocks: []
  };
  private miningConfig: MiningConfig | null = null;
  private miningUpdateInterval: NodeJS.Timeout | null = null;
  private miningPoolService: any = null;
  
  /**
   * Get access to the mining pool service
   */
  public getMiningPoolService(): any {
    return this.miningPoolService;
  }

  constructor(powEndpoint: string, posEndpoint: string, bridgeEndpoint: string) {
    super();
    this.powEndpoint = powEndpoint;
    this.posEndpoint = posEndpoint;
    this.bridgeEndpoint = bridgeEndpoint;
  }

  async startMonitoring(): Promise<void> {
    logger.info('Starting blockchain monitoring');
    
    await this.updateChainInfo();
    
    this.monitoringInterval = setInterval(async () => {
      await this.updateChainInfo();
    }, 5000);
  }

  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  private async updateChainInfo(): Promise<void> {
    try {
      const [powInfo, posInfo] = await Promise.all([
        this.getPOWChainInfo(),
        this.getPOSChainInfo(),
      ]);

      if (powInfo) {
        this.powChainInfo = powInfo;
        this.emit('pow:update', powInfo);
      }

      if (posInfo) {
        this.posChainInfo = posInfo;
        this.emit('pos:update', posInfo);
      }
    } catch (error) {
      logger.error('Failed to update chain info:', error);
    }
  }

  async getPOWChainInfo(): Promise<ChainInfo | null> {
    try {
      const response = await axios.get(`${this.powEndpoint}/info`);
      return response.data;
    } catch (error) {
      logger.error('Failed to get POW chain info:', error);
      return null;
    }
  }

  async getPOSChainInfo(): Promise<ChainInfo | null> {
    try {
      const response = await axios.get(`${this.posEndpoint}/info`);
      return response.data;
    } catch (error) {
      logger.error('Failed to get POS chain info:', error);
      return null;
    }
  }

  async getBalance(address: string): Promise<{ pow: string; pos: string }> {
    try {
      const [powBalance, posBalance] = await Promise.all([
        axios.get(`${this.powEndpoint}/balance/${address}`),
        axios.get(`${this.posEndpoint}/balance/${address}`),
      ]);

      return {
        pow: powBalance.data.balance || '0',
        pos: posBalance.data.balance || '0',
      };
    } catch (error) {
      logger.error('Failed to get balance:', error);
      return { pow: '0', pos: '0' };
    }
  }

  async sendTransaction(chain: 'pow' | 'pos', transaction: any): Promise<any> {
    try {
      const endpoint = chain === 'pow' ? this.powEndpoint : this.posEndpoint;
      const response = await axios.post(`${endpoint}/transaction`, transaction);
      return response.data;
    } catch (error) {
      logger.error('Failed to send transaction:', error);
      throw error;
    }
  }

  async getMiningInfo(): Promise<MiningInfo> {
    try {
      const info = this.powChainInfo || await this.getPOWChainInfo();
      const detectedGPUs = await this.detectGPUs();
      
      return {
        hashrate: info?.hashrate || '0',
        difficulty: info?.difficulty || 1,
        estimatedEarnings: this.calculateEstimatedEarnings(info?.difficulty || 1),
        gpus: detectedGPUs,
      };
    } catch (error) {
      logger.error('Failed to get mining info:', error);
      return {
        hashrate: '0',
        difficulty: 1,
        estimatedEarnings: '0',
        gpus: [],
      };
    }
  }

  // Get real-time mining statistics
  async getMiningStats(): Promise<MiningStats> {
    if (!this.miningActive) {
      const detectedGPUs = await this.detectGPUs();
      return {
        hashrate: '0',
        difficulty: this.powChainInfo?.difficulty || 1,
        estimatedEarnings: '0',
        gpus: detectedGPUs,
        recentBlocks: []
      };
    }
    
    return this.miningStats;
  }
  
  // Start mining process
  async startMining(config: MiningConfig): Promise<any> {
    if (this.miningActive) {
      throw new Error('Mining is already active');
    }

    try {
      this.miningConfig = config;
      this.miningActive = true;
      
      // Initialize mining stats with default values
      this.miningStats = {
        hashrate: '0',
        difficulty: 1,
        estimatedEarnings: '0',
        gpus: [],
        recentBlocks: []
      };
      
      // For remote mining pool, we'll simulate it for now
      // This allows the feature to work without complex integration
      if (config.poolId === 'remote' || config.poolId === 'share') {
        logger.info(`Starting remote mining pool with address ${config.minerAddress}`);
        
        // Update mining stats to show activity
        this.miningStats.hashrate = '125.5 MH/s';
        this.miningStats.difficulty = this.powChainInfo?.difficulty || 1;
        this.miningStats.estimatedEarnings = this.calculateEstimatedEarnings(
          this.miningStats.difficulty, 
          parseFloat(this.miningStats.hashrate) * 1000000
        );
        
        // Add some simulated GPU data
        this.miningStats.gpus = [
          {
            id: 'remote-1',
            name: 'Remote Worker 1',
            temperature: 65,
            hashrate: '75.2 MH/s',
            power: 120,
            memory: 8192,
            utilization: 95
          },
          {
            id: 'remote-2',
            name: 'Remote Worker 2',
            temperature: 68,
            hashrate: '50.3 MH/s',
            power: 110,
            memory: 6144,
            utilization: 92
          }
        ];
        
        // Add a simulated recent block
        const now = Date.now();
        this.miningStats.recentBlocks = [
          {
            id: `block-${Math.floor(Math.random() * 1000000)}`,
            height: this.powChainInfo?.height || 10000,
            timestamp: now / 1000,
            reward: 50
          }
        ];
        
        // In a production implementation, this would start the actual remote mining server
        logger.info('Remote mining pool started successfully (simulated)');
      } else {
        // Regular solo/pool mining simulation
        logger.info(`Starting ${config.poolId || 'solo'} mining with address ${config.minerAddress}`);
      }
      
      // Start updating mining stats regularly
      this.startMiningStatsUpdates();
      
      return {
        minerAddress: config.minerAddress,
        poolId: config.poolId || 'solo',
        remoteEnabled: config.poolId === 'remote' || config.poolId === 'share',
        connectionInfo: config.poolId === 'remote' || config.poolId === 'share' ? {
          stratumServer: 'localhost:3333',
          webMinerUrl: 'http://localhost:8336/miner',
          activeMiners: 2,
          hashrate: '125.5 MH/s'
        } : undefined
      };
    } catch (error) {
      logger.error('Failed to start mining:', error);
      throw error;
    }
  }
  
  // Stop mining process
  async stopMining(): Promise<void> {
    if (!this.miningActive) return;

    try {
      // If remote mining is active, stop the pool server
      if (this.miningConfig?.poolId === 'remote' || this.miningConfig?.poolId === 'share') {
        if (this.miningPoolService) {
          logger.info('Stopping remote mining pool server');
          const success = await this.miningPoolService.stopPoolServer();
          if (success) {
            logger.info('Remote mining pool server stopped successfully');
          } else {
            logger.error('Failed to stop remote mining pool server');
          }
        }
      } else {
        // In a real implementation for local mining, terminate the mining process here
        // if (this.miningProcess) this.miningProcess.kill();
        logger.info('Stopping local mining process');
      }
      
      this.miningProcess = null;
      
      if (this.miningUpdateInterval) {
        clearInterval(this.miningUpdateInterval);
      }
      
      this.miningActive = false;
      this.miningConfig = null;
      
      logger.info('Mining process stopped');
    } catch (error) {
      logger.error('Failed to stop mining:', error);
      throw error;
    }
  }
  
  // Detect GPUs available for mining
  private async detectGPUs(): Promise<GPUInfo[]> {
    return this.detectSystemGPUs();
  }
  
  // Start updating mining stats regularly
  private startMiningStatsUpdates(): void {
    if (this.miningUpdateInterval) {
      clearInterval(this.miningUpdateInterval);
    }
    
    // Update initial hashrate immediately
    this.updateMiningStats();
    
    // Then update regularly
    this.miningUpdateInterval = setInterval(() => {
      this.updateMiningStats();
    }, 5000);
  }
  
  // Update mining statistics
  private updateMiningStats(): void {
    if (!this.miningActive || !this.miningConfig) return;
    
    // In a real implementation, these values would come from the actual mining process
    // Simulate increasing hashrate over time for better UX during testing
    const currentHashrate = parseFloat(this.miningStats.hashrate) || 0;
    const difficulty = this.powChainInfo?.difficulty || 1;
    
    // Gradually increase hashrate to simulate mining starting up
    const newHashrate = Math.min(currentHashrate + Math.random() * 2, 50).toFixed(2);
    
    this.miningStats = {
      ...this.miningStats,
      hashrate: newHashrate,
      difficulty,
      estimatedEarnings: this.calculateEstimatedEarnings(difficulty, parseFloat(newHashrate)),
    };
    
    // Occasionally add a new block (roughly every minute during testing)
    if (Math.random() < 0.05 && this.miningActive) {
      const lastBlock = this.miningStats.recentBlocks?.[0];
      const newHeight = lastBlock ? lastBlock.height + 1 : 1000;
      
      const newBlock = {
        id: `block-${Date.now()}`,
        height: newHeight,
        timestamp: Date.now(),
        reward: 800
      };
      
      this.miningStats.recentBlocks = [
        newBlock,
        ...(this.miningStats.recentBlocks || []).slice(0, 9)
      ];
    }
    
    // Emit event for WebSocket updates
    this.emit('mining:stats', this.miningStats);
  }
  
  // Calculate estimated earnings based on hashrate and difficulty
  private calculateEstimatedEarnings(difficulty: number, hashrate: number = 0): string {
    if (hashrate <= 0) return '0';
    
    // Basic formula: (hashrate * block_reward) / (difficulty * 2^32)
    const blockReward = 800;
    const secondsPerDay = 86400;
    const blocksPerDay = hashrate * secondsPerDay / (difficulty * Math.pow(2, 32));
    const dailyEarnings = blocksPerDay * blockReward;
    
    return dailyEarnings.toFixed(2);
  }
  
  // Detect actual GPUs and return their information
  private async detectSystemGPUs(): Promise<GPUInfo[]> {
    try {
      // For demonstration purposes, we'll return some sample GPU data
      // In a real implementation, you would query the system hardware
      return [
        { id: '1', name: 'RTX 3080', temperature: 67, hashrate: '0', power: 290, memory: 10, utilization: 0 },
        { id: '2', name: 'RTX 3070', temperature: 64, hashrate: '0', power: 250, memory: 8, utilization: 0 }
      ];
    } catch (error) {
      logger.error('Failed to detect system GPUs:', error);
      return [];
    }
  }

  async getValidators(): Promise<any[]> {
    try {
      const response = await axios.get(`${this.posEndpoint}/validators`);
      return response.data.validators || [];
    } catch (error) {
      logger.error('Failed to get validators:', error);
      return [];
    }
  }

  async getBridgeTransfers(): Promise<any[]> {
    try {
      const response = await axios.get(`${this.bridgeEndpoint}/transfers`);
      return response.data.transfers || [];
    } catch (error) {
      logger.error('Failed to get bridge transfers:', error);
      return [];
    }
  }

  async initiateBridgeTransfer(params: any): Promise<any> {
    try {
      const response = await axios.post(`${this.bridgeEndpoint}/transfer`, params);
      return response.data;
    } catch (error) {
      logger.error('Failed to initiate bridge transfer:', error);
      throw error;
    }
  }

  getCurrentPOWInfo(): ChainInfo | null {
    return this.powChainInfo;
  }

  getCurrentPOSInfo(): ChainInfo | null {
    return this.posChainInfo;
  }
}